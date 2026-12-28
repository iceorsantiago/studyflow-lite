'use strict';
// The contrast promise in src/renderer/tokens.css, measured from the file itself (WCAG 2.x relative luminance).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const css = fs.readFileSync(path.join(__dirname, '../../src/renderer/tokens.css'), 'utf8');
const root = css.slice(css.indexOf(':root{'), css.indexOf('.sf-hero{'));
const token = (name) => {
  const m = root.match(new RegExp(`--sf-${name}:\\s*(#[0-9A-Fa-f]{6})`));
  assert.ok(m, `--sf-${name} is a plain hex colour`);
  return m[1];
};
const luminance = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => { const [x, y] = [luminance(token(a)), luminance(token(b))].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const check = (fronts, backs, min) => {
  for (const f of fronts) for (const b of backs) assert.ok(ratio(f, b) >= min, `${f} on ${b} is ${ratio(f, b).toFixed(2)}:1, needs ${min}:1`);
};
const GREYS = ['ground', 'surface', 'raised', 'soft'];

test('text tokens are 4.5:1 or better on every grey', () => {
  check(['text', 'muted', 'quiet', 'accent', 'accent-2', 'accent-3', 'danger', 'warn', 'ok', 'info'], GREYS, 4.5);
});

test('text on tinted and filled backgrounds is 4.5:1 or better', () => {
  check(['on-primary'], ['primary', 'primary-dim', 'primary-hi', 'danger', 'danger-mid', 'warn-mid', 'ok-mid'], 4.5);
  check(['text', 'accent-2', 'accent-3', 'accent'], ['wash-1', 'wash-2'], 4.5);
  check(['text'], ['line', 'danger-bg', 'warn-bg', 'ok-bg', 'info-bg'], 4.5);
  check(['accent-3'], ['line'], 4.5);
  check(['danger'], ['danger-bg'], 4.5);
  check(['warn'], ['warn-bg'], 4.5);
});

test('control borders, the focus ring and chart fills are 3:1 or better', () => {
  check(['edge', 'hint'], GREYS, 3);
  check(['primary', 'ok-mid', 'danger-mid', 'warn-mid', 'info-mid', 'plan'], ['ground', 'surface', 'raised'], 3);
});
