/**
 * Shared brand palette for data-viz + inline styles (97th Floor 2026 refresh).
 *
 * Single source of truth for the JS side, mirroring the --snx-chart-* / semantic
 * tokens in app.css. Chart series are BRAND (red) vs COMPETITORS (sunset). Before
 * this existed, three components each defined their own competitor-color arrays
 * with four different reds — keep new chart colors here so they never drift again.
 */

// Brand accent (Red 500) + AA-safe darker step (Red 700) for text/strokes on light.
export const BRAND_RED = '#e53e2e';
export const BRAND_RED_DARK = '#c73628';

// Competitor / categorical series — the Sunset spectrum (never overshadows red).
export const SUNSET: string[] = ['#ecaa17', '#dc7906', '#e29703', '#ab350d'];

// Chart identity: your brand pops in red; competitors use sunset ambers.
export const CHART_BRAND = BRAND_RED;
export const CHART_COMPETITORS = SUNSET;

// Semantic color — trends + task/impact states ONLY (green/amber/red/neutral).
export const SEMANTIC = {
  positive: '#5a7048', // improving / resolved / good
  caution: '#dc7906', // sunset amber
  negative: '#e53e2e', // declining / high-impact / alert
  neutral: '#546264', // stable / neutral
};

// Neutral ink for chart axes / grid / labels.
export const INK = {
  strong: '#0a1717',
  muted: '#546264',
  axis: 'rgba(10, 23, 23, 0.14)',
  grid: 'rgba(10, 23, 23, 0.07)',
};
