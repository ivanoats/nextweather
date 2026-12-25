import type { Observations } from './api/nbdc';
import Head from 'next/head';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import { useEffect, useState, useCallback, memo } from 'react';
import { css, cx } from '../../styled-system/css';
import { card, button, spinner } from '../../styled-system/recipes';
import { stack, row, label, hint, feedback } from '../components/weatherStyles';
import { motion } from 'framer-motion';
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
/** Cardinal direction label from degrees */
function degToCompass(deg: number): string {
  const dirs = [
    'N',
    'NNE',
    'NE',
    'ENE',
    'E',
    'ESE',
    'SE',
    'SSE',
    'S',
    'SSW',
    'SW',
    'WSW',
    'W',
    'WNW',
    'NW',
    'NNW',
  ];
  return dirs[Math.round(deg / 22.5) % 16];
}

/** Simple SVG compass arrow */
const WindCompass = memo(function WindCompass({
  direction,
}: Readonly<{ direction?: number }>) {
  if (direction === undefined) return null;
  return (
    <div className={css({ flexShrink: 0, color: 'ink.muted' })}>
      <svg viewBox="0 0 100 100" width="80" height="80">
        <circle
          cx="50"
          cy="50"
          r="49"
          fill="none"
          stroke="var(--colors-border-control)"
          strokeWidth="2"
        />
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
          <polygon points="50,16 43,54 50,48 57,54" fill="#3b82f6" />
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
  delay,
}: Readonly<{ title: string; value?: number; unit: string; delay: number }>) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay }}
      className={card()}
    >
      <dt className={label}>{title}</dt>
      <dd className={css({ mt: '2' })}>
        <strong
          className={css({ fontSize: 'displayLg', lineHeight: 'displayLg' })}
        >
          {value === undefined ? '—' : Math.round(value)}
        </strong>
        {value !== undefined && <span className={hint}> {unit}</span>}
      </dd>
    </motion.div>
  );
}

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
      const res = await fetch(`/api/nbdc?${params.toString()}`);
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
          maxWidth: '30rem',
          mx: 'auto',
          px: '4',
          pt: 'calc(env(safe-area-inset-top) + 1.5rem)',
          pb: 'calc(env(safe-area-inset-bottom) + 6rem)',
          fontVariantNumeric: 'tabular-nums',
        })}
      >
        {activeTab === 'conditions' && (
          <div className={stack}>
            <header
              className={css({
                display: 'flex',
                alignItems: 'center',
                gap: '3',
              })}
            >
              <Image
                src="/west-point-logo-48w.webp"
                className={css({
                  _dark: { background: '#fff', borderRadius: 'full' },
                })}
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
            </header>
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
                <span className={css({ color: 'critical' })}>⚠</span>
                <p>{error}</p>
                <button className={button()} onClick={refreshData}>
                  Try again
                </button>
              </div>
            )}
            {data && (
              <>
                <motion.section
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.3 }}
                  className={cx(card(), row)}
                >
                  <div>
                    <h2 className={label}>Wind Speed</h2>
                    <div
                      className={css({
                        display: 'flex',
                        alignItems: 'center',
                        gap: '2',
                        mt: '2',
                        flexWrap: 'wrap',
                      })}
                    >
                      <strong
                        className={css({
                          fontSize: '3.75rem',
                          lineHeight: '1',
                          fontWeight: 800,
                        })}
                      >
                        {data.windSpeed === undefined
                          ? '—'
                          : Math.round(data.windSpeed)}
                      </strong>
                      <div>
                        mph
                        {data.windDirection !== undefined && (
                          <p
                            className={css({
                              fontWeight: 650,
                              color: 'accent',
                              fontSize: 'bodySm',
                              lineHeight: 'bodySm',
                            })}
                          >
                            {degToCompass(data.windDirection)}{' '}
                            {data.windDirection}°
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                  <WindCompass direction={data.windDirection} />
                </motion.section>
                <dl
                  className={css({
                    display: 'grid',
                    gridTemplateColumns: 'repeat(2,minmax(0,1fr))',
                    gap: '3',
                  })}
                >
                  <DataCard
                    title="Gusts"
                    value={data.windGust}
                    unit="mph"
                    delay={0.05}
                  />
                  <DataCard
                    title="Air Temp"
                    value={data.airTemp}
                    unit="°F"
                    delay={0.1}
                  />
                </dl>
                <motion.section
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.3, delay: 0.15 }}
                  className={card()}
                >
                  <h2 className={label}>Tides</h2>
                  <dl>
                    {[
                      ['Current', data.currentTide && `${data.currentTide} ft`],
                      ...(
                        data.upcomingTides ?? [
                          data.nextTide,
                          data.nextTideAfter,
                        ]
                      ).map((value, index) => [
                        ['Next', '2nd', '3rd', '4th'][index],
                        value,
                      ]),
                    ].map(([title, value], i) => (
                      <motion.div
                        key={title}
                        initial={{ opacity: 0, x: -5 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.2, delay: 0.18 + i * 0.03 }}
                        className={cx(
                          row,
                          css({
                            pt: '3',
                            '&:not(:last-child)': {
                              pb: '3',
                              borderBottom: '1px solid',
                              borderBottomColor: 'border',
                            },
                          })
                        )}
                      >
                        <dt className={hint}>{title}</dt>
                        <dd
                          className={css({
                            textAlign: 'right',
                            fontWeight: 600,
                            textWrap: 'balance',
                          })}
                        >
                          {value || '—'}
                        </dd>
                      </motion.div>
                    ))}
                  </dl>
                </motion.section>
                <button
                  className={cx(
                    button({ variant: 'secondary' }),
                    css({ justifySelf: 'center' })
                  )}
                  onClick={refreshData}
                >
                  ↻ Refresh
                </button>
              </>
            )}
          </div>
        )}
        {activeTab === 'about' && <AboutTab />}

        {activeTab === 'forecast' && <ForecastTab station={station} />}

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
