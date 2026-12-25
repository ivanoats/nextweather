import { css, cx } from '../../styled-system/css';
import { card } from '../../styled-system/recipes';
import { stack, row, hint, heading } from './weatherStyles';
import { motion } from 'framer-motion';
import Image from 'next/image';
const sectionTitle = css({ fontWeight: 700, mb: '2' });
const copy = css({ fontSize: 'bodySm', lineHeight: 'body' });

/** About tab content describing the NextWeather app */
export default function AboutTab() {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.2 }}
    >
      <div className={stack}>
        <div className={card()}>
          <div
            className={css({
              display: 'flex',
              alignItems: 'center',
              gap: '3',
              mb: '3',
            })}
          >
            <div className={css({ flexShrink: 0 })}>
              <Image
                src="/west-point-logo-48w.webp"
                className={css({
                  _dark: { background: '#fff', borderRadius: 'full' },
                })}
                alt="west point wind"
                width={32}
                height={32}
              />
            </div>
            <h1 className={heading}>About WestPointWind</h1>
          </div>
          <div className={css({ display: 'grid', gap: '3' })}>
            <p className={copy}>
              WestPointWind is a weather station data aggregator built for
              human-powered watercraft enthusiasts — kayakers, sailors, and
              paddleboarders who need accurate wind and tide conditions at a
              glance.
            </p>
            <p className={copy}>
              The app pulls real-time data from NOAA sources including the
              National Data Buoy Center (NDBC) for wind observations and NOAA
              Tides &amp; Currents for tide levels and predictions.
            </p>
            <p className={copy}>
              Data refreshes automatically every 5 minutes so you always have
              the latest conditions before heading out on the water.
            </p>
          </div>
        </div>

        <div className={card()}>
          <h2 className={sectionTitle}>Data Sources</h2>
          <div className={css({ display: 'grid', gap: '2' })}>
            <DataSourceRow
              label="Wind & Temperature"
              value="NDBC Realtime Observations"
            />
            <DataSourceRow label="Tide Levels" value="NOAA Tides & Currents" />
            <DataSourceRow label="Refresh Interval" value="Every 5 minutes" />
          </div>
        </div>

        <div className={card()}>
          <h2 className={sectionTitle}>Default Station</h2>
          <div className={css({ display: 'grid', gap: '2' })}>
            <DataSourceRow
              label="Weather Station"
              value="WPOW1 (West Point, WA)"
            />
            <DataSourceRow label="Tide Station" value="9447130 (Seattle)" />
          </div>
          <p className={cx(hint, css({ mt: '3' }))}>
            Use the Custom tab to monitor a different station.
          </p>
        </div>

        <div className={card()}>
          <h2 className={sectionTitle}>About the Creator</h2>
          <div className={css({ display: 'grid', gap: '3' })}>
            <div
              className={css({
                position: 'relative',
                width: '100%',
                height: '300px',
                borderRadius: 'md',
                overflow: 'hidden',
              })}
            >
              <Image
                src="/ivan-on-oc.jpg"
                alt="Ivan Storck paddling an outrigger canoe"
                fill
                style={{ objectFit: 'cover' }}
              />
            </div>
            <p className={copy}>
              Developed by{' '}
              <a
                href="https://ivanstorck.com"
                target="_blank"
                rel="noopener noreferrer"
              >
                Ivan Storck
              </a>
              , a software engineer and avid paddler based in Seattle.
              WestPointWind was born out of a desire for a simple,
              mobile-friendly way to check local conditions before heading out
              on the water.
            </p>
            <p className={copy}>
              If you have feedback or suggestions for improving the app, please
              reach out on{' '}
              <a
                href="https://github.com/ivanoats/nextweather/issues"
                target="_blank"
                rel="noopener noreferrer"
              >
                GitHub
              </a>
              .
            </p>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

function DataSourceRow({
  label,
  value,
}: Readonly<{ label: string; value: string }>) {
  return (
    <div className={row}>
      <p className={hint}>{label}</p>
      <p
        className={css({
          textAlign: 'right',
          fontSize: 'bodySm',
          lineHeight: 'bodySm',
          fontWeight: 600,
        })}
      >
        {value}
      </p>
    </div>
  );
}
