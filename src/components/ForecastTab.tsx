import { useEffect, useState } from 'react';
import { css, cx } from '../../styled-system/css';
import { card, button, spinner } from '../../styled-system/recipes';
import { stack, row, hint, label, heading, feedback } from './weatherStyles';
import ForecastSummary from './ForecastSummary';
import { motion } from 'framer-motion';
import {
  AreaChart,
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

/** Parse wind speed string like "10 mph" to a number */
function parseWindSpeed(ws: string): number {
  const windSpeedMatch = /(\d+)/.exec(ws);
  return windSpeedMatch ? Number.parseInt(windSpeedMatch[1], 10) : 0;
}

/** Check if forecasted wind differs significantly from current conditions */
function isWindDifferent(
  forecastPeriod: ForecastPeriod | undefined,
  currentConditions: CurrentConditions | undefined
): { isDifferent: boolean; message: string } | null {
  if (!forecastPeriod || currentConditions?.windSpeed == null) {
    return null;
  }

  const forecastSpeed = parseWindSpeed(forecastPeriod.windSpeed);
  const currentSpeed = currentConditions.windSpeed;
  const speedDiff = Math.abs(forecastSpeed - currentSpeed);
  const SIGNIFICANT_DIFFERENCE = 5; // 5+ mph difference is significant

  if (speedDiff >= SIGNIFICANT_DIFFERENCE) {
    const direction = currentSpeed > forecastSpeed ? 'higher' : 'lower';
    return {
      isDifferent: true,
      message: `Current wind is ${Math.round(currentSpeed)} mph, but forecast shows ${Math.round(forecastSpeed)} mph for this hour. Actual conditions are ${direction} than predicted.`,
    };
  }

  return null;
}

/** Wind speed sparkline chart */
function WindSparkline({ periods }: Readonly<{ periods: ForecastPeriod[] }>) {
  const chartData = periods.map((p) => ({
    time: formatShortHour(p.startTime),
    wind: parseWindSpeed(p.windSpeed),
    gust: p.windSpeed.includes('-')
      ? parseWindSpeed(p.windSpeed.split('-')[1])
      : undefined,
  }));

  const maxWind = Math.max(...chartData.map((d) => d.gust ?? d.wind));
  const minWind = Math.min(...chartData.map((d) => d.wind));

  return (
    <div
      className={css({
        minWidth: 0,
        overflowX: 'clip',
      })}
      role="img"
      aria-label={`Wind speed sparkline chart ranging from ${minWind} to ${maxWind} mph over the next 24 hours`}
    >
      <p className={label}>Wind Speed Trend</p>
      <ResponsiveContainer width="100%" height={80}>
        <AreaChart
          data={chartData}
          margin={{ top: 4, right: 18, bottom: 0, left: 18 }}
        >
          <defs>
            <linearGradient id="windGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.25} />
              <stop offset="100%" stopColor="#3b82f6" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <YAxis domain={[Math.max(0, minWind - 2), maxWind + 2]} hide />
          <XAxis
            dataKey="time"
            tick={{ fontSize: 10, fill: 'var(--colors-ink-muted)' }}
            axisLine={false}
            tickLine={false}
            interval="preserveStartEnd"
            minTickGap={12}
          />
          <Tooltip
            itemStyle={{ color: 'var(--colors-ink)' }}
            contentStyle={{
              fontSize: 12,
              borderRadius: 8,
              backgroundColor: 'var(--colors-surface-200)',
              color: 'var(--colors-ink)',
              border: '1px solid var(--colors-border)',
            }}
            formatter={(value) => [`${value ?? 0} mph`, 'Wind']}
            labelFormatter={(label) => label ?? ''}
          />
          <Area
            type="monotone"
            dataKey="wind"
            stroke="#3b82f6"
            fill="url(#windGradient)"
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 3, fill: '#3b82f6' }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

function weatherIcon(forecast: string, isDaytime: boolean): string {
  const lower = forecast.toLowerCase();
  if (lower.includes('rain') || lower.includes('shower')) return '🌧️';
  if (lower.includes('thunder') || lower.includes('storm')) return '⛈️';
  if (lower.includes('snow')) return '🌨️';
  if (lower.includes('fog') || lower.includes('mist')) return '🌫️';
  if (lower.includes('cloud') || lower.includes('overcast')) return '☁️';
  if (lower.includes('partly') || lower.includes('mostly'))
    return isDaytime ? '⛅' : '☁️';
  return isDaytime ? '☀️' : '🌙';
}

/** Single forecast row */
function ForecastRow({
  period,
  delay = 0,
}: Readonly<{ period: ForecastPeriod; delay?: number }>) {
  const summary = `${formatHour(period.startTime)}: ${period.shortForecast}, wind ${period.windSpeed} ${period.windDirection}, ${period.temperature}°${period.temperatureUnit}`;
  return (
    <motion.li
      role="listitem"
      aria-label={summary}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.2, delay }}
      className={css({
        display: 'grid',
        gridTemplateColumns: 'auto 1fr auto auto',
        gap: '2',
        alignItems: 'center',
        py: '3',
        borderBottom: '1px solid',
        borderBottomColor: 'border',
        fontSize: 'bodySm',
        lineHeight: 'bodySm',
      })}
    >
      <span aria-hidden="true" role="img">
        {weatherIcon(period.shortForecast, period.isDaytime)}
      </span>
      <div>
        <strong>{formatHour(period.startTime)}</strong>
        <p className={hint}>{period.shortForecast}</p>
      </div>
      <div className={css({ textAlign: 'right' })}>
        <strong className={css({ color: 'accent' })}>{period.windSpeed}</strong>
        <p className={hint}>{period.windDirection}</p>
      </div>
      <strong>
        {period.temperature}°{period.temperatureUnit}
      </strong>
    </motion.li>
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

  function refreshForecast() {
    setError(null);
    setLoading(true);
    setCurrentConditions(null);
    setRefreshCount((count) => count + 1);
  }

  const windComparison = isWindDifferent(
    data?.periods[0],
    currentConditions ?? undefined
  );
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.2 }}
      className={cx(card(), stack)}
    >
      <header>
        <div className={row}>
          <h1 className={heading}>Wind Forecast</h1>
          {!loading && (
            <button
              className={button({ variant: 'secondary' })}
              onClick={refreshForecast}
              aria-label="Refresh forecast"
            >
              ↻
            </button>
          )}
        </div>
        <p className={hint}>
          24-hour hourly forecast from NWS
          {data ? ` · Station ${data.stationId}` : ''}
        </p>
      </header>
      {loading && (
        <output className={feedback}>
          <span aria-hidden="true" className={spinner({ preview: true })} />
          <span>Fetching forecast…</span>
        </output>
      )}
      {error && !loading && (
        <div className={feedback} role="alert">
          <span aria-hidden="true" className={css({ color: 'critical' })}>
            ⚠
          </span>
          <p>{error}</p>
          <button className={button()} onClick={refreshForecast}>
            Try again
          </button>
        </div>
      )}
      {data && !loading && (
        <>
          <ForecastSummary
            periods={data.periods}
            currentConditions={currentConditions ?? undefined}
          />
          {windComparison?.isDifferent && (
            <div
              role="alert"
              className={css({
                color: 'warning',
                fontSize: 'bodySm',
                lineHeight: 'bodySm',
              })}
            >
              <strong>⚠️ Wind Conditions Differ</strong>
              <p>{windComparison.message}</p>
            </div>
          )}
          <WindSparkline periods={data.periods} />
          {groupByDay(data.periods).map(([day, periods]) => (
            <section key={day}>
              <h3 className={label}>{day}</h3>
              <ul
                className={css({ listStyleType: 'disc' })}
                aria-label={`Forecast for ${day}`}
              >
                {periods.map((period, i) => (
                  <ForecastRow
                    key={period.startTime}
                    period={period}
                    delay={i * 0.01}
                  />
                ))}
              </ul>
            </section>
          ))}
        </>
      )}
    </motion.div>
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
