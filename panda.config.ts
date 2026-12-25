import { defineConfig } from '@pandacss/dev';
import { verdantPreset } from '@sustainablewebsites/verdant-design';

export default defineConfig({
  preflight: true,
  include: ['./src/**/*.{ts,tsx}', './stories/**/*.tsx'],
  outdir: 'styled-system',
  presets: ['@pandacss/preset-base', verdantPreset],
  theme: { extend: { breakpoints: { sm: '40rem', md: '48rem', lg: '64rem' } } },
  // SVG labels and chart tooltips also read the theme variables directly.
  optimize: { removeUnusedKeyframes: true },
});
