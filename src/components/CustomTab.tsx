import { useState, useRef, useEffect, useCallback } from 'react';
import { fieldInput, button } from '../../styled-system/recipes';
import { hint } from './weatherStyles';

interface CustomTabProps {
  readonly initialStation?: string;
  readonly initialTideStation?: string;
  readonly onApply: (station: string, tideStation: string) => void;
}

/** Custom tab allowing users to input weather and tide station IDs */
export default function CustomTab({
  initialStation = 'WPOW1',
  initialTideStation = '9447130',
  onApply,
}: CustomTabProps) {
  const [station, setStation] = useState(initialStation);
  const [tideStation, setTideStation] = useState(initialTideStation);
  const [saved, setSaved] = useState(false);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  // Memoize handleApply to maintain stable reference for button onClick
  const handleApply = useCallback(() => {
    if (!station.trim() || !tideStation.trim()) return;
    onApply(station.trim(), tideStation.trim());
    setSaved(true);
    // Clear any existing timeout before setting a new one
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
    timeoutRef.current = setTimeout(() => setSaved(false), 2000);
  }, [station, tideStation, onApply]);

  return (
    <div className="station-page">
      <header>
        <h1>Custom Station</h1>
      </header>
      <div className="station-layout">
        <section className="station-fields">
          <p>Enter NOAA station IDs to monitor a different location.</p>
          <div>
            <label htmlFor="weather">Weather Station ID</label>
            <input
              id="weather"
              className={fieldInput()}
              value={station}
              onChange={(e) => setStation(e.target.value)}
              placeholder="e.g. WPOW1"
              aria-label="Weather Station ID"
              aria-describedby="weather-help"
            />
            <p id="weather-help" className={hint}>
              NDBC station ID (e.g. WPOW1, SISW1, 46087)
            </p>
          </div>
          <div>
            <label htmlFor="tide">Tide Station ID</label>
            <input
              id="tide"
              className={fieldInput()}
              value={tideStation}
              onChange={(e) => setTideStation(e.target.value)}
              placeholder="e.g. 9447130"
              aria-label="Tide Station ID"
              aria-describedby="tide-help"
            />
            <p id="tide-help" className={hint}>
              NOAA tide station number (e.g. 9447130)
            </p>
          </div>
          <button
            className={button()}
            onClick={handleApply}
            aria-label="Apply station settings"
          >
            {saved ? '✓ Applied' : 'Apply & Switch to Conditions'}
          </button>
        </section>
        <section className="station-reference">
          <h2>Finding Station IDs</h2>
          <div className="station-directory">
            <h3>
              <a
                href="https://www.ndbc.noaa.gov/"
                target="_blank"
                rel="noopener noreferrer"
              >
                NDBC station locator
              </a>
            </h3>
            <p>Find your nearest buoy or coastal station at ndbc.noaa.gov.</p>
          </div>
          <div className="station-directory">
            <h3>
              <a
                href="https://tidesandcurrents.noaa.gov/tide_predictions.html"
                target="_blank"
                rel="noopener noreferrer"
              >
                NOAA tide stations
              </a>
            </h3>
            <p>Find tide station IDs at tidesandcurrents.noaa.gov.</p>
          </div>
        </section>
      </div>
    </div>
  );
}
