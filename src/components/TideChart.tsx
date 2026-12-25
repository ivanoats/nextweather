import type { TideEvent } from '../pages/api/nbdc';

const pacific = { timeZone: 'America/Los_Angeles' };
const day = new Intl.DateTimeFormat('en-US', {
  ...pacific,
  month: 'numeric',
  day: 'numeric',
  year: 'numeric',
});
const time = new Intl.DateTimeFormat('en-US', {
  ...pacific,
  hour: 'numeric',
  minute: '2-digit',
  timeZoneName: 'short',
});

function TidePlot({ events }: Readonly<{ events: TideEvent[] }>) {
  const heights = events.map(({ height }) => Number(height));
  const last = events.at(-1);
  if (!last) return null;
  const start = events[0].at;
  const duration = last.at - start;
  if (duration <= 0 || heights.some((h) => !Number.isFinite(h))) return null;

  const top = Math.max(0, ...heights);
  const bottom = Math.min(0, ...heights);
  const y = (h: number) => 8 + (84 * (top - h)) / (top - bottom || 1);
  const points = events.map(({ at }, i) => ({
    x: (100 * (at - start)) / duration,
    y: y(heights[i]),
    at,
  }));
  // Horizontal tangents at highs and lows keep the guide within the predicted range.
  let curve = `M0 ${points[0].y}`;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const dx = (b.x - a.x) / 3;
    curve += ` C${a.x + dx} ${a.y} ${b.x - dx} ${b.y} ${b.x} ${b.y}`;
  }

  return (
    <div className="tide-plot" aria-hidden="true">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <path d={`${curve} V100 H0 Z`} fill="currentColor" opacity=".14" />
        <path
          d={`M0 ${y(0)} H100`}
          stroke="var(--colors-ink-muted)"
          strokeDasharray="4 4"
          vectorEffect="non-scaling-stroke"
        />
        <path
          d={curve}
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <span className="datum" style={{ top: `${y(0)}%` }}>
        0 ft
      </span>
      {points.map(({ x, y, at }, i) => (
        <span
          key={at}
          className="tide-mark"
          style={{ left: `${x}%`, top: `${y}%` }}
        >
          <b className={events[i].type === 'H' ? 'above' : 'below'}>
            {events[i].height}
          </b>
        </span>
      ))}
    </div>
  );
}

export default function TideChart({
  events,
}: Readonly<{ events: TideEvent[] }>) {
  return (
    <>
      {events.length > 1 && <TidePlot events={events} />}
      <dl className="tide-list">
        {events.map(({ at, height, type }) => (
          <div key={at}>
            <dt>{type === 'H' ? 'High' : 'Low'}</dt>
            <dd>
              <time dateTime={new Date(at).toISOString()}>
                <span>{day.format(at)}</span> <span>{time.format(at)}</span>
              </time>{' '}
              <strong>{height} ft</strong>
            </dd>
          </div>
        ))}
      </dl>
      <p className="tide-note">
        Heights relative to MLLW. {events.length > 1 && 'Curve is approximate.'}
      </p>
    </>
  );
}
