import { useMemo } from 'react';
import { css, cx } from '../../styled-system/css';
import { card } from '../../styled-system/recipes';
import {
  generateForecastSummary,
  type ForecastPeriod,
  type CurrentConditions,
} from '../util/forecast-summary';
/** Forecast summary card with natural language description */
export default function ForecastSummary({
  periods,
  currentConditions,
}: Readonly<{
  periods: ForecastPeriod[];
  currentConditions?: CurrentConditions;
}>) {
  const summary = useMemo(
    () => generateForecastSummary(periods, currentConditions),
    [periods, currentConditions]
  );

  return (
    <p
      className={cx(
        card(),
        css({ background: 'accent', color: 'accent.ink', fontWeight: 600 })
      )}
    >
      {summary}
    </p>
  );
}
