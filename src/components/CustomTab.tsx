import { useState, useRef, useEffect, useCallback } from 'react';
import { css, cx } from '../../styled-system/css';
import { card, fieldInput, button } from '../../styled-system/recipes';
import { stack, hint, label, heading } from './weatherStyles';
import { motion } from 'framer-motion';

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
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.2 }}
      className={stack}
    >
      <section className={cx(card(), stack)}>
        <div>
          <h1 className={heading}>Custom Station</h1>
          <p className={hint}>
            Enter NOAA station IDs to monitor a different location.
          </p>
        </div>
        <div>
          <label htmlFor="weather" className={label}>
            Weather Station ID
          </label>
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
          <label htmlFor="tide" className={label}>
            Tide Station ID
          </label>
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
      </section>
      <button
        className={button()}
        onClick={handleApply}
        aria-label="Apply station settings"
      >
        {saved ? '✓ Applied' : 'Apply & Switch to Conditions'}
      </button>
      <section
        className={cx(
          card(),
          css({
            display: 'grid',
            gap: '2',
            fontSize: 'bodySm',
            lineHeight: 'bodySm',
          })
        )}
      >
        <h2 className={css({ fontWeight: 700 })}>Finding Station IDs</h2>
        <p>
          <strong>Weather stations:</strong> Visit the NDBC station locator at
          ndbc.noaa.gov to find your nearest buoy or coastal station.
        </p>
        <p>
          <strong>Tide stations:</strong> Find tide station IDs at
          tidesandcurrents.noaa.gov under the station listings.
        </p>
      </section>
    </motion.div>
  );
}
