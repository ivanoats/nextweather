import { useMemo } from 'react';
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

  return <p className="forecast-summary">{summary}</p>;
}
