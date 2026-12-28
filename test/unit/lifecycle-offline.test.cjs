// Offline by default (static check): which modules in src/main can open a network connection, and which of those
// can be reached at startup without the person asking. If a new module starts using the network, this test fails
// until it is listed here (and in docs/PRIVACY.md) on purpose.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..', '..', 'src', 'main');
const files = fs.readdirSync(root, { recursive: true }).filter((f) => f.endsWith('.cjs')).map((f) => f.split(path.sep).join('/')).sort();
const code = (f) => fs.readFileSync(path.join(root, f), 'utf8').split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');
const NET = /\bfetch\s*\(|\bfetchImpl\b|\bhttps?\.(request|get)\b|require\(['"](node:)?(https?|net|tls|dns|dgram|http2)['"]\)|\bnet\.(request|fetch|connect)\b|new WebSocket|XMLHttpRequest|sendBeacon|autoUpdater|crashReporter|@anthropic-ai\/sdk|\bsession\.[\w.]*(fetch|download)/;

// Module -> why it may use the network, and the rule that gates it.
const ALLOWED = {
  'llm/ollama.cjs': 'loopback Ollama only',
  'llm/router.cjs': 'calls Ollama through llm/ollama.cjs; no connection of its own',
  'ollama-service.cjs': 'loopback Ollama only (version probe)',
  'hardware.cjs': 'loopback Ollama only (loaded-model probe)',
  'schedule-fetch.cjs': 'only on "Fetch schedule from a link", after the person confirms the host',
  'voice.cjs': 'only on voice-typing setup (pinned, checksummed downloads)',
  'main.cjs': 'wiring and shell.openExternal on click; no request at startup (checked below)',
  'preload.cjs': 'channel names only (the word fetch appears in IPC names)'
};

test('the network-capable modules are exactly the listed ones', () => {
  const found = files.filter((f) => NET.test(code(f)));
  assert.deepEqual(found, Object.keys(ALLOWED).filter((f) => found.includes(f)).sort(), `unlisted network module(s): ${found.filter((f) => !ALLOWED[f]).join(', ')}`);
  assert.deepEqual(files.filter((f) => !ALLOWED[f] && NET.test(code(f))), []);
  for (const f of Object.keys(ALLOWED)) assert.equal(files.includes(f), true, `${f} no longer exists; update the list`);
});

test('no crash reporter, beacon, WebSocket, XHR or auto-updater code anywhere in src (UI text may say "no telemetry")', () => {
  const all = [...files.map((f) => path.join(root, f)), ...fs.readdirSync(path.join(root, '..', 'renderer')).filter((f) => /\.(js|html)$/.test(f)).map((f) => path.join(root, '..', 'renderer', f))];
  for (const f of all) assert.equal(/autoUpdater|crashReporter|sendBeacon|XMLHttpRequest|new WebSocket|gtag\(|require\(.@sentry|require\(.\w*analytics/i.test(fs.readFileSync(f, 'utf8').split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n')), false, f);
});

test('startup (app.whenReady) makes no request: only local file work', () => {
  const main = fs.readFileSync(path.join(root, 'main.cjs'), 'utf8');
  const start = main.slice(main.indexOf('app.whenReady()'), main.indexOf("app.on('before-quit'"));
  assert.ok(start.length > 200);
  assert.equal(/fetch|https?:\/\/|ollamaService\.ensure|scheduleFetch|downloadVoice|voice\.(install|setup|download)/i.test(start.replace(/\/\/.*$/gm, '')), false, 'the startup block must not start the AI, fetch or download');
  // top-level of main.cjs (outside functions) must not call any network client either
  assert.equal(/^\s*(await\s+)?(fetch|https?\.get|https?\.request)\(/m.test(main), false);
});

test('every URL literal in src/main is loopback, an environment override, or on the reviewed list of hosts', () => {
  const HOSTS = new Set(['127.0.0.1', 'localhost', '[::1]', 'github.com', 'huggingface.co', 'registry.ollama.ai', 'ollama.com']);
  const seen = [];
  for (const f of files) for (const m of code(f).matchAll(/https?:\/\/([a-z0-9.\-[\]:]+)/gi)) { const h = m[1].replace(/:\d+$/, '').toLowerCase(); if (!/^\.?$/.test(h)) seen.push([f, h]); }
  const bad = seen.filter(([, h]) => !HOSTS.has(h) && !/^(www\.)?example\.(com|org)$/.test(h) && h !== 'localhost' && !h.startsWith('[::1'));
  assert.deepEqual(bad, [], 'a URL to an unreviewed host was added; review it, then list it in docs/PRIVACY.md and here');
});

test('there is no cloud AI: no provider name, key field or cloud host is left in the source or the dependencies', () => {
  const src = path.join(root, '..'), all = fs.readdirSync(src, { recursive: true }).filter((f) => /\.(cjs|js|html)$/.test(f));
  const CLOUD = /[Aa]nthropic|OpenAI|openai|googleapis|[Gg]emini(?!Fallback|Model|Backups)|[Cc]laude(?!Model)/; // the exceptions are the settings app.js deletes
  for (const f of all) assert.doesNotMatch(fs.readFileSync(path.join(src, f), 'utf8'), CLOUD, f);
  const pkg = require('../../package.json');
  assert.deepEqual(Object.keys(pkg.dependencies).sort(), ['jszip', 'mammoth', 'pdfjs-dist', 'xlsx']);
});

test('settings of cloud and graphics features that a StudyFlow backup carries are deleted when the data loads', () => {
  const app = fs.readFileSync(path.join(root, '..', 'renderer', 'app.js'), 'utf8');
  assert.match(app, /for \(const k of FOREIGN_SETTINGS\) delete state\.settings\[k\];\r?\n\s*state\.settings\.llmProvider = 'ollama'/);
  for (const k of ['remoteEnabled', 'geminiFallback', 'sttProvider', 'sttConsent', 'gpuUse']) assert.match(app, new RegExp(`FOREIGN_SETTINGS = \\[[^\\]]*'${k}'`));
});
