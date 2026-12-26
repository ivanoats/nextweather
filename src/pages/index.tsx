import { degToCompass } from '../util/compass';
import type { Observations } from './api/nbdc';
import Head from 'next/head';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import { useEffect, useState, useCallback, memo } from 'react';
import { css, cx } from '../../styled-system/css';
import { card, button, spinner } from '../../styled-system/recipes';
import { row, hint, feedback } from '../components/weatherStyles';
import TideChart, { TideStatus } from '../components/TideChart';
import TabBar, { type TabId } from '../components/TabBar';

function LoadingTab() {
  return (
    <div className={feedback}>
      <span className={spinner({ preview: true })} />
    </div>
  );
}

const AboutTab = dynamic(() => import('../components/AboutTab'), {
  loading: LoadingTab,
});
const CustomTab = dynamic(() => import('../components/CustomTab'), {
  loading: LoadingTab,
});
const ForecastTab = dynamic(() => import('../components/ForecastTab'), {
  loading: LoadingTab,
});
/** Simple SVG compass arrow */
const WindCompass = memo(function WindCompass({
  direction,
}: Readonly<{ direction?: number }>) {
  if (direction === undefined) return null;
  return (
    <div className={css({ flexShrink: 0, color: 'ink.muted' })}>
      <svg aria-hidden="true" viewBox="0 0 100 100" width="80" height="80">
        <circle
          cx="50"
          cy="50"
          r="49"
          fill="none"
          stroke="var(--colors-border-control)"
          strokeWidth="0.8"
        />
        {Array.from({ length: 36 }, (_, i) => i * 10)
          .filter((angle) => angle % 90 !== 0)
          .map((angle) => (
            <path
              key={angle}
              transform={`rotate(${angle} 50 50)`}
              d={angle % 30 === 0 ? 'M50 2v6' : 'M50 2v3'}
              stroke="currentColor"
              strokeWidth="0.6"
            />
          ))}
        {/* Cardinal labels */}
        <text
          x="50"
          y="14"
          textAnchor="middle"
          fontSize="10"
          fill="currentColor"
          fontWeight="bold"
        >
          N
        </text>
        <text
          x="50"
          y="94"
          textAnchor="middle"
          fontSize="10"
          fill="currentColor"
          fontWeight="bold"
        >
          S
        </text>
        <text
          x="10"
          y="54"
          textAnchor="middle"
          fontSize="10"
          fill="currentColor"
          fontWeight="bold"
        >
          W
        </text>
        <text
          x="90"
          y="54"
          textAnchor="middle"
          fontSize="10"
          fill="currentColor"
          fontWeight="bold"
        >
          E
        </text>
        {/* Arrow */}
        <g transform={`rotate(${direction}, 50, 50)`}>
          <polygon
            points="50,16 43,54 50,48 57,54"
            fill="var(--colors-accent)"
          />
          <polygon
            points="50,84 43,54 50,60 57,54"
            fill="currentColor"
            opacity="0.4"
          />
        </g>
      </svg>
    </div>
  );
});

function DataCard({
  title,
  value,
  unit,
}: Readonly<{ title: string; value?: number; unit: string }>) {
  return (
    <div>
      <dt>{title}</dt>
      <dd>
        <strong>{value === undefined ? '—' : Math.round(value)}</strong>
        {value !== undefined && <span> {unit}</span>}
      </dd>
    </div>
  );
}

const tideLabels = ['Next', '2nd', '3rd', '4th'];
const REFRESH_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes

export default function Home() {
  const [data, setData] = useState<Observations | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [activeTab, setActiveTab] = useState<TabId>('conditions');
  const [station, setStation] = useState('WPOW1');
  const [tideStation, setTideStation] = useState('9447130');

  const [refreshCount, setRefreshCount] = useState(0);
  const refreshData = useCallback(() => {
    setError(null);
    setRefreshCount((count) => count + 1);
  }, []);

  useEffect(() => {
    let active = true;
    async function fetchData() {
      const params = new URLSearchParams({ station, tideStation });
      const res = await fetch(`/api/nbdc?${params.toString()}`, {
        cache: 'no-store',
      });
      if (!res.ok) throw new Error(`Failed to fetch data (${res.status})`);
      const json: Observations = await res.json();
      if (!active) return;
      setData(json);
      setLastUpdated(new Date());
      setLoading(false);
    }

    fetchData().catch((err: unknown) => {
      if (!active) return;
      setError(err instanceof Error ? err.message : 'Unknown error');
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [station, tideStation, refreshCount]);

  useEffect(() => {
    const interval = setInterval(refreshData, REFRESH_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [refreshData, station, tideStation]);

  useEffect(() => {
    if (!data?.nextTideAt) return;
    const delay = data.nextTideAt - Date.now();
    const timer = setTimeout(refreshData, Math.max(0, delay));
    return () => clearTimeout(timer);
  }, [data?.nextTideAt, refreshData]);

  function handleApplyCustom(newStation: string, newTideStation: string) {
    setStation(newStation);
    setTideStation(newTideStation);
    setData(null);
    setLoading(true);
    refreshData();
    setActiveTab('conditions');
  }

  return (
    <>
      <Head>
        <title>West Point Wind</title>
        <meta
          name="description"
          content="Real-time wind and tide conditions for West Point, Seattle. Live weather data for kayakers, sailors, and paddleboarders."
        />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, viewport-fit=cover"
        />
        <meta
          name="theme-color"
          key="light"
          media="(prefers-color-scheme: light)"
          content="#faf8f3"
        />
        <meta
          name="theme-color"
          key="dark"
          media="(prefers-color-scheme: dark)"
          content="#15140f"
        />
        <link
          rel="apple-touch-icon"
          sizes="180x180"
          href="/apple-touch-icon.png"
        />
        <link
          rel="icon"
          type="image/png"
          sizes="32x32"
          href="/favicon-32x32.png"
        />
        <link
          rel="icon"
          type="image/png"
          sizes="16x16"
          href="/favicon-16x16.png"
        />
        <link rel="manifest" href="/site.webmanifest" />
      </Head>

      <main
        className={css({
          maxWidth: '64rem',
          mx: 'auto',
          px: '4',
          pt: 'calc(env(safe-area-inset-top) + 1.5rem)',
          pb: 'calc(env(safe-area-inset-bottom) + 6rem)',
          fontVariantNumeric: 'tabular-nums',
        })}
      >
        {activeTab === 'conditions' && (
          <div className="conditions">
            <header
              className={css({
                display: 'flex',
                alignItems: 'center',
                gap: '3',
              })}
            >
              <Image
                src="/west-point-logo-48w.webp"
                className="station-logo"
                alt="west point wind"
                width={48}
                height={48}
                priority
              />
              <div className={css({ flexGrow: 1 })}>
                <h1
                  className={css({
                    fontSize: 'displayMd',
                    lineHeight: 'displayMd',
                    fontWeight: 800,
                  })}
                >
                  West Point Wind
                </h1>
                <div className={cx(row, css({ flexWrap: 'wrap' }))}>
                  <p className={hint}>
                    {data?.stationId
                      ? `Station ${data.stationId}`
                      : 'Loading station…'}
                  </p>
                  {lastUpdated && (
                    <time className={hint}>
                      {lastUpdated.toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </time>
                  )}
                </div>
              </div>
              {data && (
                <button
                  className={button({ variant: 'secondary' })}
                  onClick={refreshData}
                >
                  ↻ Refresh
                </button>
              )}
            </header>
            <noscript>
              Enable JavaScript to load live wind and tide readings.
            </noscript>
            {loading && !data && (
              <output className={feedback}>
                <span
                  aria-hidden="true"
                  className={spinner({ preview: true })}
                />
                <span>Fetching conditions…</span>
              </output>
            )}
            {error && !data && (
              <div className={cx(card(), feedback)} role="alert">
                <p>{error}</p>
                <button className={button()} onClick={refreshData}>
                  Try again
                </button>
              </div>
            )}
            {data && (
              <div className="instruments">
                <section className="wind">
                  <div className="wind-reading">
                    <div>
                      <h2>Wind Speed</h2>
                      <strong>
                        {data.windSpeed === undefined
                          ? '—'
                          : Math.round(data.windSpeed)}
                      </strong>{' '}
                      mph
                      {data.windDirection !== undefined && (
                        <p>
                          {degToCompass(data.windDirection)}{' '}
                          {data.windDirection}°
                        </p>
                      )}
                    </div>
                    <WindCompass direction={data.windDirection} />
                  </div>
                  <dl>
                    <DataCard title="Gusts" value={data.windGust} unit="mph" />
                    <DataCard title="Air Temp" value={data.airTemp} unit="°F" />
                  </dl>
                </section>
                <section className="tides">
                  <div className={row}>
                    <h2>Tides</h2>
                    <dl className="level">
                      <dt>Level</dt>
                      <dd>
                        {data.currentTide ? `${data.currentTide} ft` : '—'}
                      </dd>
                    </dl>
                  </div>
                  <TideStatus
                    trend={data.tideTrend}
                    current={data.westPointCurrent}
                  />
                  {data.tideEvents?.length ? (
                    <TideChart events={data.tideEvents} />
                  ) : (
                    <dl className="legacy-tides">
                      {(
                        data.upcomingTides ?? [
                          data.nextTide,
                          data.nextTideAfter,
                        ]
                      ).map((value, index) => (
                        <div key={tideLabels[index]}>
                          <dt>{tideLabels[index]}</dt>
                          <dd>{value || '—'}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                  {station === 'WPOW1' && tideStation === '9447130' && (
                    <a
                      className="current-schedule"
                      href="https://openwaters.io/currents/en/us/wa/west-point/"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Slack water and peak currents on OpenWaters
                    </a>
                  )}
                </section>
              </div>
            )}
          </div>
        )}
        {activeTab === 'about' && <AboutTab />}

        {activeTab === 'forecast' && (
          <ForecastTab
            station={station}
            currentConditions={data ?? undefined}
            onRefreshConditions={refreshData}
          />
        )}

        {activeTab === 'custom' && (
          <CustomTab
            initialStation={station}
            initialTideStation={tideStation}
            onApply={handleApplyCustom}
          />
        )}
      </main>

      <TabBar activeTab={activeTab} onTabChange={setActiveTab} />
    </>
  );
}
