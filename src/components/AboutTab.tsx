import Image from 'next/image';

export default function AboutTab() {
  return (
    <div className="station-page">
      <header>
        <Image
          src="/west-point-logo-48w.webp"
          className="station-logo"
          alt=""
          width={32}
          height={32}
        />
        <h1>About WestPointWind</h1>
      </header>
      <div className="station-layout">
        <div className="station-intro">
          <p>
            WestPointWind is a weather station data aggregator built for
            human-powered watercraft enthusiasts, including kayakers, sailors,
            and paddleboarders who need accurate wind and tide conditions at a
            glance.
          </p>
          <p>
            The app pulls real-time data from NOAA sources including the
            National Data Buoy Center (NDBC) for wind observations and NOAA
            Tides &amp; Currents for tide levels and predictions.
          </p>
          <p>
            Data refreshes automatically every 5 minutes so you always have the
            latest conditions before heading out on the water.
          </p>
        </div>

        <section className="station-reference">
          <h2>Data Sources</h2>
          <dl>
            <div>
              <dt>Wind &amp; Temperature</dt>
              <dd>NDBC Realtime Observations</dd>
            </div>
            <div>
              <dt>Tide Levels</dt>
              <dd>NOAA Tides &amp; Currents</dd>
            </div>
            <div>
              <dt>Refresh Interval</dt>
              <dd>Every 5 minutes</dd>
            </div>
          </dl>
          <h2>Default Station</h2>
          <dl>
            <div>
              <dt>Weather Station</dt>
              <dd>WPOW1 (West Point, WA)</dd>
            </div>
            <div>
              <dt>Tide Station</dt>
              <dd>9447130 (Seattle)</dd>
            </div>
          </dl>
          <p>Use the Custom tab to monitor a different station.</p>
        </section>
        <section className="station-creator">
          <h2>About the Creator</h2>
          <div>
            <Image
              src="/ivan-on-oc.jpg"
              alt="Ivan Storck paddling an outrigger canoe"
              width={432}
              height={768}
              sizes="(max-width: 32rem) 36vw, 160px"
            />
            <p>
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
            <p>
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
        </section>
      </div>
    </div>
  );
}
