import { useCallback, useEffect, useState } from 'react';
import { compassPoints } from '../util/compass';
import { button, spinner } from '../../styled-system/recipes';
import { row, hint, feedback } from './weatherStyles';
import ForecastSummary from './ForecastSummary';

import {
  AreaChart,
  CartesianGrid,
  ReferenceDot,
  Area,
  ResponsiveContainer,
  YAxis,
  Tooltip,
  XAxis,
} from 'recharts';
import {
  type ForecastPeriod,
  type CurrentConditions,
} from '../util/forecast-summary';

type ForecastData = {
  stationId: string;
  latitude: number;
  longitude: number;
  periods: ForecastPeriod[];
};

interface ForecastTabProps {
  readonly station?: string;
}

function formatHour(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function formatDay(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleDateString([], {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

function formatShortHour(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleTimeString([], { hour: 'numeric' });
}

function windRange(value: string) {
  if (/^calm$/i.test(value.trim())) return { low: 0, high: 0 };
  const speeds = value.match(/\d+(?:\.\d+)?/g)?.map(Number);
  if (!speeds?.length) return null;
  return { low: Math.min(...speeds), high: Math.max(...speeds) };
}

function WindComparison({
  forecast,
  observed,
}: Readonly<{
  forecast?: string;
  observed?: number;
}>) {
  if (!forecast || observed == null || !Number.isFinite(observed)) return null;
  const range = windRange(forecast);
  if (!range) return null;

  // Use the same whole mph as Conditions and compare to the nearest range edge.
  const actual = Math.round(observed);
  const difference = actual - Math.min(range.high, Math.max(range.low, actual));
  if (difference === 0) return null;
  const significant = Math.abs(difference) >= 5;
  const direction = difference > 0 ? 'higher' : 'lower';

  return (
    <div className="wind-comparison" role={significant ? 'alert' : 'status'}>
      <strong>Actual conditions are {direction} than predicted</strong>
      <p>
        Measured {actual} mph. Forecast for this hour is {forecast}.
      </p>
    </div>
  );
}

/** Plot the upper end when NWS reports a range, keeping the full text in the rows. */
function WindSparkline({ periods }: Readonly<{ periods: ForecastPeriod[] }>) {
  const chartData = periods.map((p) => {
    const range = windRange(p.windSpeed);
    return {
      time: formatShortHour(p.startTime),
      wind: range?.high ?? null,
      range: range?.low !== range?.high,
      period: p,
    };
  });
  const speeds = chartData.flatMap(({ wind }) => (wind === null ? [] : [wind]));
  if (!speeds.length) return null;
  const maxWind = Math.max(...speeds);
  const minWind = Math.min(...speeds);
  const hasRanges = chartData.some((d) => d.range);
  const step = [1, 2, 5, 10, 20].find((n) => n * 5 >= maxWind) ?? 50;
  const ticks = Array.from(
    { length: Math.max(1, Math.ceil(maxWind / step)) + 1 },
    (_, i) => i * step
  );
  const peak = chartData.findIndex((d) => d.wind === maxWind);
  const peakTime = periods[peak].startTime;
  const steady =
    minWind === maxWind &&
    !hasRanges &&
    speeds.length === periods.length &&
    speeds.length > 1;
  const tick = { fontSize: 12, fill: 'var(--colors-ink-muted)' };
  return (
    <div className="wind-trend">
      <h2>
        Wind speed <span>mph</span>
      </h2>
      <p>
        {steady
          ? `Steady at ${maxWind} mph`
          : `Peak of ${maxWind} mph at ${formatHour(peakTime)} on ${formatDay(peakTime)}`}
      </p>
      {hasRanges && <p>Chart shows the upper end of each wind range.</p>}
      <div
        role="img"
        aria-label={`Hourly wind forecast ranging from ${minWind} to ${maxWind} mph`}
      >
        <ResponsiveContainer width="100%" height={180}>
          <AreaChart
            data={chartData}
            margin={{ top: 12, right: 22, bottom: 0, left: 0 }}
          >
            <defs>
              <linearGradient id="windGradient" x1="0" y1="0" x2="0" y2="1">
                <stop
                  offset="0%"
                  stopColor="var(--colors-accent)"
                  stopOpacity={0.24}
                />
                <stop
                  offset="100%"
                  stopColor="var(--colors-accent)"
                  stopOpacity={0.02}
                />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke="var(--colors-border)" />
            <YAxis
              domain={[0, ticks.at(-1) ?? step]}
              ticks={ticks}
              interval={0}
              width={30}
              tick={tick}
              axisLine={false}
              tickLine={false}
              allowDecimals={false}
            />
            <XAxis
              tickFormatter={(i: number) => chartData[i]?.time ?? ''}
              tick={tick}
              axisLine={false}
              tickLine={false}
              interval="preserveStartEnd"
              minTickGap={14}
            />
            <Tooltip
              isAnimationActive={false}
              itemStyle={{ color: 'var(--colors-ink)' }}
              contentStyle={{
                fontSize: 14,
                borderRadius: 8,
                backgroundColor: 'var(--colors-surface-200)',
                color: 'var(--colors-ink)',
                border: '1px solid var(--colors-border)',
              }}
              formatter={(_, __, item) => [
                item.payload.period.windSpeed,
                'Wind',
              ]}
              labelFormatter={(_, items) => items[0]?.payload.time}
            />
            <Area
              type="linear"
              dataKey="wind"
              stroke="var(--colors-accent)"
              fill="url(#windGradient)"
              strokeWidth={2.5}
              dot={false}
              activeDot={{ r: 4 }}
              isAnimationActive={false}
            />
            {!steady && (
              <ReferenceDot
                x={peak}
                y={maxWind}
                r={5}
                fill="var(--colors-accent)"
                stroke="var(--colors-surface-200)"
                strokeWidth={2}
              />
            )}
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function ForecastRow({ period }: Readonly<{ period: ForecastPeriod }>) {
  const hour = formatHour(period.startTime);
  const summary = `${hour}: ${period.shortForecast}, wind ${period.windSpeed} ${period.windDirection}, ${period.temperature}°${period.temperatureUnit}`;
  const bearing = compassPoints.indexOf(period.windDirection);
  return (
    <li aria-label={summary}>
      <div className="forecast-hour">
        <time dateTime={period.startTime}>{hour}</time>
        <span>{period.shortForecast}</span>
      </div>
      <strong>{period.windSpeed}</strong>
      <span className="wind-from">
        {bearing >= 0 && (
          <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20">
            <circle
              cx="10"
              cy="10"
              r="9"
              fill="none"
              stroke="var(--colors-border-control)"
            />
            <path
              transform={`rotate(${bearing * 22.5} 10 10)`}
              d="M10 2.5 14 14 10 12 6 14Z"
              fill="var(--colors-accent)"
            />
          </svg>
        )}
        {period.windDirection}
      </span>
      <span>
        {period.temperature}°{period.temperatureUnit}
      </span>
    </li>
  );
}

/** Forecast tab showing hourly wind forecast from NWS (HRRR-based) */
export default function ForecastTab({ station = 'WPOW1' }: ForecastTabProps) {
  return <StationForecast key={station} station={station} />;
}

function StationForecast({ station }: { readonly station: string }) {
  const [data, setData] = useState<ForecastData | null>(null);
  const [currentConditions, setCurrentConditions] =
    useState<CurrentConditions | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [refreshCount, setRefreshCount] = useState(0);
  const [checkedAt, setCheckedAt] = useState(0);
  const currentPeriod = data?.periods.find(
    (period) =>
      Date.parse(period.startTime) <= checkedAt &&
      checkedAt < Date.parse(period.endTime)
  );

  useEffect(() => {
    let active = true;
    async function fetchForecast() {
      // Fetch both forecast and current conditions in parallel
      const [forecastRes, currentRes] = await Promise.allSettled([
        fetch(`/api/forecast?${new URLSearchParams({ station })}`),
        fetch(`/api/nbdc?${new URLSearchParams({ station })}`),
      ]);

      if (forecastRes.status === 'rejected') {
        const reason = forecastRes.reason;
        const message =
          reason instanceof Error ? reason.message : String(reason);
        throw new Error(
          `Failed to fetch forecast: ${message || 'Network error'}`
        );
      }
      if (!forecastRes.value.ok) {
        throw new Error(
          `Failed to fetch forecast (${forecastRes.value.status})`
        );
      }
      const forecast: ForecastData = await forecastRes.value.json();
      if (!active) return;
      setCheckedAt(Date.now());
      setData(forecast);

      // Handle current conditions (non-critical, can fail silently)
      if (currentRes.status === 'fulfilled' && currentRes.value.ok) {
        const json = await currentRes.value.json();
        if (!active) return;
        setCurrentConditions({
          windSpeed: json.windSpeed,
          windGust: json.windGust,
          windDirection: json.windDirection,
        });
      }
      setLoading(false);
    }

    fetchForecast().catch((err: unknown) => {
      if (!active) return;
      setError(err instanceof Error ? err.message : 'Unknown error');
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [station, refreshCount]);

  const refreshForecast = useCallback(() => {
    setError(null);
    setLoading(true);
    setCurrentConditions(null);
    setRefreshCount((count) => count + 1);
  }, []);

  // A cached NWS response can still start with the previous hour.
  useEffect(() => {
    if (loading || error || !currentPeriod) return;
    const delay = Date.parse(currentPeriod.endTime) - Date.now();
    const timer = setTimeout(refreshForecast, Math.max(0, delay));
    return () => clearTimeout(timer);
  }, [currentPeriod, loading, error, refreshForecast]);

  return (
    <div className="forecast">
      <header className={row}>
        <div>
          <h1>Wind Forecast</h1>
          <p className={hint}>24-hour hourly forecast from NWS</p>
          {data && <p className={hint}>Station {data.stationId}</p>}
        </div>
        {!loading && (
          <button
            className={button({ variant: 'secondary' })}
            onClick={refreshForecast}
            aria-label="Refresh forecast"
          >
            ↻ Refresh
          </button>
        )}
      </header>
      {loading && (
        <output className={feedback}>
          <span aria-hidden="true" className={spinner({ preview: true })} />
          <span>Fetching forecast…</span>
        </output>
      )}
      {error && !loading && (
        <div className={feedback} role="alert">
          <p>{error}</p>
          <button className={button()} onClick={refreshForecast}>
            Try again
          </button>
        </div>
      )}
      {data && !loading && (
        <div className="forecast-layout">
          <div className="forecast-overview">
            <ForecastSummary
              periods={data.periods}
              currentConditions={currentConditions ?? undefined}
            />
            <WindComparison
              forecast={currentPeriod?.windSpeed}
              observed={currentConditions?.windSpeed}
            />
            <WindSparkline periods={data.periods} />
          </div>
          {data.periods.length > 0 && (
            <div className="forecast-hours">
              {groupByDay(data.periods).map(([day, periods]) => (
                <section key={day}>
                  <div className="forecast-columns">
                    <h2>{day}</h2>
                    <span>Wind</span>
                    <span>From</span>
                    <span>Temp</span>
                  </div>
                  <ul aria-label={`Forecast for ${day}`}>
                    {periods.map((period) => (
                      <ForecastRow key={period.startTime} period={period} />
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** Group forecast periods by day label */
function groupByDay(periods: ForecastPeriod[]): [string, ForecastPeriod[]][] {
  const groups: Map<string, ForecastPeriod[]> = new Map();
  for (const period of periods) {
    const day = formatDay(period.startTime);
    const existing = groups.get(day);
    if (existing) {
      existing.push(period);
    } else {
      groups.set(day, [period]);
    }
  }
  return Array.from(groups.entries());
}
