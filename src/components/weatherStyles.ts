import { css } from '../../styled-system/css';

export const stack = css({
  display: 'grid',
  gridTemplateColumns: 'minmax(0, 1fr)',
  gap: '4',
});
export const row = css({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '2',
});
export const heading = css({
  fontSize: 'displaySm',
  lineHeight: 'displaySm',
  fontWeight: 750,
});
export const label = css({
  fontSize: 'label',
  lineHeight: 'label',
  fontWeight: 650,
  color: 'ink.muted',
  textTransform: 'uppercase',
  letterSpacing: '0.06em',
});
export const hint = css({
  color: 'ink.muted',
  fontSize: 'bodySm',
  lineHeight: 'bodySm',
});
export const feedback = css({
  display: 'flex',
  flexDirection: 'column',
  gap: '3',
  alignItems: 'center',
  justifyContent: 'center',
  minH: '200px',
  textAlign: 'center',
});
