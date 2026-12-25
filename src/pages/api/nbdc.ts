import axios from 'axios';
import type { NextApiRequest, NextApiResponse } from 'next';

import metersPerSecondToMph, { celsiusToFahrenheit } from '../../util/convert';
import cache, { CACHE_TTL, generateCacheKey } from '../../util/cache';
import { sanitizeStationId } from '../../util/validate-station-id';

// NDBC Realtime2 data format column indices
// #YY  MM DD hh mm WDIR WSPD GST  WVHT   DPD   APD MWD   PRES  ATMP  WTMP  DEWP VIS PTDY  TIDE
const NDBC_COLUMNS = {
  WDIR: 5, // Wind direction (degrees True)
  WSPD: 6, // Wind speed (m/s)
  GST: 7, // Wind gust (m/s)
  ATMP: 13, // Air temperature (°C)
} as const;
export type Observations = {
  stationId?: string;
  windSpeed?: number;
  windDirection?: number;
  windGust?: number;
  airTemp?: number;
  currentTide?: string;
  tideTrend?: 'Rising' | 'Falling' | 'Steady';
  westPointCurrent?: { at: number; signedKnots: number };
  upcomingTides?: string[];
  tideEvents?: TideEvent[];
  nextTide?: string;
  nextTideAt?: number;
  nextTideAfter?: string;
};

export type TideEvent = { at: number; height: string; type: string };

export type Tide = {
  metadata: TideMetadata;
  data: TideDataEntity[]; //| null;
};
export type TideMetadata = {
  id: string;
  name: string;
  lat: string;
  lon: string;
};
export type TideDataEntity = {
  t: string;
  v: string;
  s: string;
  f: string;
  q: string;
};
export type Predictions = {
  predictions: PredictionsEntity[]; //| null;
};
export type PredictionsEntity = {
  t: string;
  v: string;
  type: string;
};

export type WeatherAPIerror = {
  errors: unknown[];
};

const parseValue = (val: string): number | null => {
  return val === 'MM' ? null : Number.parseFloat(val);
};

const parseNdbcObservations = (
  weatherStation: string,
  rawWeatherData: string
): Observations => {
  const lines = rawWeatherData.split('\n');
  const dataLines = lines.filter(
    (line) => line.trim() && !line.startsWith('#')
  );

  if (dataLines.length === 0) {
    throw new Error('No data available from NDBC');
  }

  const latestData = dataLines[0].trim().split(/\s+/);
  const observations: Observations = {
    stationId: String(weatherStation),
  };

  const windSpeed = parseValue(latestData[NDBC_COLUMNS.WSPD]);
  if (windSpeed !== null) {
    observations.windSpeed = metersPerSecondToMph(windSpeed);
  }

  const windDir = parseValue(latestData[NDBC_COLUMNS.WDIR]);
  if (windDir !== null) {
    observations.windDirection = windDir;
  }

  const windGust = parseValue(latestData[NDBC_COLUMNS.GST]);
  if (windGust !== null) {
    observations.windGust = metersPerSecondToMph(windGust);
  }

  const airTemp = parseValue(latestData[NDBC_COLUMNS.ATMP]);
  if (airTemp !== null) {
    observations.airTemp = celsiusToFahrenheit(airTemp);
  }

  return observations;
};

// NOAA PUG1515 bin 15 is 16 ft below the surface, west of West Point.
// Positive major-axis velocities are flood, negative velocities are ebb.
async function getWestPointCurrent(
  weatherStation: string,
  tideStationId: string
) {
  if (weatherStation !== 'WPOW1' || tideStationId !== '9447130')
    return undefined;
  const at = Math.floor(Date.now() / 60000) * 60000;
  const minute = new Date(at).toISOString().slice(0, 16).replace('T', ' ');
  const { data } = await axios.get<{
    current_predictions?: {
      cp?: { Time: string; Depth: string; Velocity_Major: number }[];
    };
  }>('https://api.tidesandcurrents.noaa.gov/api/prod/datagetter', {
    timeout: 2500,
    params: {
      product: 'currents_predictions',
      station: 'PUG1515',
      bin: 15,
      begin_date: minute.replaceAll('-', ''),
      range: 1,
      interval: 6,
      time_zone: 'gmt',
      units: 'english',
      format: 'json',
      application: 'westpointwinddotcom',
    },
  });
  const sample = data.current_predictions?.cp?.[0];
  if (
    sample?.Time === minute &&
    sample.Depth === '16' &&
    Number.isFinite(sample.Velocity_Major)
  ) {
    return { at, signedKnots: sample.Velocity_Major };
  }
}

async function getCurrentTide(
  tideUri: string
): Promise<Pick<Observations, 'currentTide' | 'tideTrend'>> {
  const { data } = await axios.get<Tide>(tideUri);
  const latest = data.data?.at(-1);
  if (!latest?.v?.trim() || !Number.isFinite(Number(latest.v))) return {};
  const level = { currentTide: latest.v };
  // Compare two six-minute intervals. Don't infer a trend across gaps or stale reports.
  const previous = data.data.at(-3);
  if (!previous?.v?.trim() || !Number.isFinite(Number(previous.v)))
    return level;
  const at = Date.parse(latest.t.replace(' ', 'T') + 'Z');
  const earlier = Date.parse(previous.t.replace(' ', 'T') + 'Z');
  const age = Date.now() - at;
  if (at - earlier !== 12 * 60000 || age < 0 || age > 18 * 60000) return level;
  const change = Number(latest.v) - Number(previous.v);
  if (change === 0) return { ...level, tideTrend: 'Steady' };
  return {
    ...level,
    tideTrend: change > 0 ? 'Rising' : 'Falling',
  };
}

const tideTime = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Los_Angeles',
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  timeZoneName: 'short',
});

const getTidePredictions = async (tideStationId: string) => {
  // From UTC midnight, cover at least 48 hours even late in the day.
  const beginDate = new Date(Date.now())
    .toISOString()
    .slice(0, 10)
    .replaceAll('-', '');
  const predictionsUri = `https://tidesandcurrents.noaa.gov/api/datagetter?product=predictions&application=westpointwinddotcom&begin_date=${beginDate}&range=72&datum=MLLW&station=${tideStationId}&time_zone=gmt&units=english&interval=hilo&format=json`;
  const { data } = await axios.get<Predictions>(predictionsUri);
  return data.predictions ?? [];
};

function getNextTides(predictions: PredictionsEntity[]) {
  const now = Date.now();
  const upcoming = predictions
    .map(({ t, v, type }) => ({
      at: Date.parse(`${t.replace(' ', 'T')}:00Z`),
      v,
      type,
    }))
    .filter(({ at }) => at > now)
    .sort((a, b) => a.at - b.at)
    .slice(0, 4);

  if (!upcoming.length) return {};
  const upcomingTides = upcoming.map(
    ({ at, v, type }) => `${tideTime.format(at)} ${v} ft ${type}`
  );
  return {
    upcomingTides,
    tideEvents: upcoming.map(({ at, v, type }) => ({ at, height: v, type })),
    nextTideAt: upcoming[0].at,
    // Keep the original fields for existing API clients.
    nextTide: upcomingTides[0],
    nextTideAfter: upcomingTides[1] ?? 'Unavailable',
  };
}

const fetchWeatherData = async (
  weatherStation: string,
  ndbcUri: string
): Promise<Observations> => {
  const { data: rawWeatherData } = await axios.get<string>(ndbcUri);
  return parseNdbcObservations(weatherStation, rawWeatherData);
};

const setCorsHeaders = (res: NextApiResponse): void => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Origin, X-Requested-With, Content-Type, Accept'
  );
};

// Expire cached readings when the next tide becomes due.
function observationTtl(nextTideAt?: number) {
  if (!nextTideAt) return CACHE_TTL.NBDC;
  const remaining = Math.floor((nextTideAt - Date.now()) / 1000);
  return Math.max(0, Math.min(CACHE_TTL.NBDC, remaining));
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<Observations | WeatherAPIerror>
) {
  // Sanitize user input to prevent SSRF attacks (CWE-918)
  // Only allow alphanumeric station IDs to prevent path traversal and URL injection
  const weatherStation = sanitizeStationId(
    req.query.station as string | undefined,
    'WPOW1'
  );
  const tideStationId = sanitizeStationId(
    req.query.tideStation as string | undefined,
    '9447130'
  );

  // Generate cache key based on station parameters
  const cacheKey = generateCacheKey('nbdc', {
    station: weatherStation,
    tideStation: tideStationId,
  });

  // Check cache first
  const cachedData = cache.get<Observations>(cacheKey);
  if (
    cachedData &&
    (!cachedData.nextTideAt || cachedData.nextTideAt > Date.now())
  ) {
    setCorsHeaders(res);
    // Add cache hit header for debugging
    res.setHeader('X-Cache', 'HIT');
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json(cachedData);
    return;
  }

  // NDBC switched from SOS protocol to direct text files
  // See: https://www.ndbc.noaa.gov/data/realtime2/
  const ndbcUri = `https://www.ndbc.noaa.gov/data/realtime2/${weatherStation}.txt`;
  const tideUri = `https://tidesandcurrents.noaa.gov/api/datagetter?station=${tideStationId}&product=water_level&datum=mllw&time_zone=gmt&units=english&format=json&range=1&application=westpointwinddotcom`;

  // Run all API calls in parallel and collect results/errors
  const [weatherResult, currentTideResult, nextTidesResult, currentResult] =
    await Promise.allSettled([
      fetchWeatherData(weatherStation, ndbcUri),
      getCurrentTide(tideUri),
      getTidePredictions(tideStationId),
      getWestPointCurrent(weatherStation, tideStationId),
    ]);

  const errors: unknown[] = [];
  let observations: Observations = {};

  if (weatherResult.status === 'fulfilled') {
    observations = { ...observations, ...weatherResult.value };
  } else {
    errors.push(weatherResult.reason);
  }

  // A missing current prediction must never hide the other readings.
  if (currentResult.status === 'fulfilled' && currentResult.value) {
    observations.westPointCurrent = currentResult.value;
  }

  if (currentTideResult.status === 'fulfilled') {
    Object.assign(observations, currentTideResult.value);
  } else {
    errors.push(currentTideResult.reason);
  }

  if (nextTidesResult.status === 'fulfilled') {
    Object.assign(observations, getNextTides(nextTidesResult.value));
  } else {
    errors.push(nextTidesResult.reason);
  }

  setCorsHeaders(res);

  if (errors.length === 0) {
    const ttl = observationTtl(observations.nextTideAt);
    if (ttl > 0) cache.set(cacheKey, observations, ttl);
    // Add cache miss header for debugging
    res.setHeader('X-Cache', 'MISS');
    // Add Cache-Control header for HTTP caching
    res.setHeader(
      'Cache-Control',
      `public, max-age=${ttl}, s-maxage=${ttl}, must-revalidate`
    );
    res.status(200).json(observations);
  } else {
    console.log(errors);
    res.status(500).json({ errors });
  }
}
