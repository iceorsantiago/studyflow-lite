// The Ollama client against local mock servers (no network).
const test = require('node:test');
const assert = require('node:assert/strict');
const { mockServer, deadPort } = require('./helpers.cjs');
const { createOllama, baseUrl } = require('../../src/main/llm/ollama.cjs');

const SCHEMA = { type: 'object', properties: { ok: { type: 'boolean' } }, required: ['ok'] };

// ---- Ollama
test('ollama: only loopback endpoints are accepted', () => {
  assert.equal(baseUrl('http://localhost:11434/'), 'http://localhost:11434');
  assert.equal(baseUrl('http://[::1]:11434'), 'http://[::1]:11434');
  assert.throws(() => baseUrl('http://192.168.1.5:11434'), /Only a local/);
  assert.throws(() => baseUrl('http://localhost.evil.com:11434'), /Only a local/);
  assert.throws(() => baseUrl('file:///etc/passwd'), /Only a local/);
  assert.throws(() => baseUrl('nonsense'), /not a valid URL/);
});

test('ollama: chat sends model, schema, deterministic options and returns content', async (t) => {
  const srv = await mockServer(t, (r) => r.url === '/api/chat' && { json: { message: { content: '{"ok":true}' }, done: true, eval_count: 5 } });
  const out = await createOllama().chat({ endpoint: srv.url, model: 'qwen3:4b', system: 'sys', prompt: 'hi', schema: SCHEMA });
  assert.equal(out, '{"ok":true}');
  const body = srv.requests.find((r) => r.url === '/api/chat').body;
  assert.equal(body.model, 'qwen3:4b');
  assert.equal(body.stream, true);
  assert.deepEqual(body.format, SCHEMA);
  assert.deepEqual(body.options, { num_ctx: 6144, num_predict: 2048, temperature: 0, seed: 7 });
  assert.deepEqual(body.messages.map((m) => m.role), ['system', 'user']);
});

test('ollama: missing model, server errors and a stopped server give clear messages', async (t) => {
  const srv = await mockServer(t, (r) => (r.body?.model === 'missing' ? { status: 404, json: { error: 'model not found' } } : { status: 500, json: { error: 'out of memory' } }));
  const ollama = createOllama();
  await assert.rejects(ollama.chat({ endpoint: srv.url, model: 'missing', prompt: 'x' }), /"missing" is not downloaded yet\. Open AI setup to download it/);
  await assert.rejects(ollama.chat({ endpoint: srv.url, model: 'big', prompt: 'x' }), /Ollama returned 500: out of memory/);
  const down = `http://127.0.0.1:${await deadPort()}`;
  await assert.rejects(ollama.chat({ endpoint: down, model: 'm', prompt: 'x' }), (e) => /Ollama\) is not running/.test(e.message) && /Open AI setup/.test(e.message) && !/doctor|systemctl|ollama pull/.test(e.message));
  await assert.rejects(ollama.tags(down), /Open AI setup/);
  await assert.rejects(ollama.chat({ endpoint: srv.url, model: '', prompt: 'x' }), /Choose an Ollama model/);
});

test('ollama: status reports version, models and whether the chosen model is installed, never throws', async (t) => {
  const srv = await mockServer(t, (r) => (r.url === '/api/version' ? { json: { version: '0.40.13' } } : r.url === '/api/tags' ? { json: { models: [{ name: 'qwen3:4b' }, { name: 'llama3:latest' }] } } : null));
  const ollama = createOllama();
  assert.deepEqual(await ollama.status(srv.url, 'qwen3:4b'), { running: true, version: '0.40.13', models: ['qwen3:4b', 'llama3:latest'], modelInstalled: true });
  assert.equal((await ollama.status(srv.url, 'llama3')).modelInstalled, true);
  assert.equal((await ollama.status(srv.url, 'mistral')).modelInstalled, false);
  const down = await ollama.status(`http://127.0.0.1:${await deadPort()}`, 'x');
  assert.equal(down.running, false);
  assert.match(down.error, /not running/);
});

test('ollama: a request can be cancelled', async (t) => {
  const srv = await mockServer(t, () => ({ hang: true }));
  const ollama = createOllama();
  const pending = ollama.chat({ endpoint: srv.url, model: 'm', prompt: 'x', requestId: 'r1' });
  setTimeout(() => ollama.cancel('r1'), 50);
  await assert.rejects(pending, /cancelled/);
});

test('SF-012: a model download streams progress, reports Ollama errors and can be cancelled', async (t) => {
  const { createOllama } = require('../../src/main/llm/ollama.cjs');
  const http = require('node:http');
  const lines = [{ status: 'pulling manifest' }, { status: 'downloading', completed: 100, total: 1000 }, { status: 'downloading', completed: 1000, total: 1000 }, { status: 'verifying sha256 digest' }, { status: 'success' }];
  let mode = 'ok';
  const server = http.createServer(async (req, res) => {
    let body = ''; for await (const c of req) body += c;
    const { model } = JSON.parse(body);
    res.writeHead(200, { 'content-type': 'application/x-ndjson' });
    if (mode === 'error') { res.end(JSON.stringify({ error: `pull model manifest: file does not exist (${model})` }) + '\n'); return; }
    if (mode === 'hang') { res.write(JSON.stringify(lines[1]) + '\n'); return; }
    for (const l of lines) { res.write(JSON.stringify(l) + '\n'); await new Promise((r) => setTimeout(r, 5)); }
    res.end();
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  t.after(() => { server.closeAllConnections(); server.close(); });
  const endpoint = `http://127.0.0.1:${server.address().port}`, ollama = createOllama();
  const seen = [];
  assert.equal(await ollama.pull({ endpoint, model: 'qwen2.5:3b', onProgress: (p) => seen.push(p) }), true);
  assert.deepEqual(seen.map((p) => p.status), lines.map((l) => l.status));
  assert.equal(seen[2].completed / seen[2].total, 1);
  mode = 'error';
  await assert.rejects(ollama.pull({ endpoint, model: 'nope:1b' }), /could not download "nope:1b": pull model manifest/);
  await assert.rejects(ollama.pull({ endpoint, model: 'bad name; rm' }), /not a valid model name/);
  mode = 'hang';
  const p = ollama.pull({ endpoint, model: 'qwen3:4b', requestId: 'r1' });
  setTimeout(() => ollama.cancel('r1'), 50);
  await assert.rejects(p, /Download cancelled/);
  await assert.rejects(ollama.pull({ endpoint: 'http://example.com', model: 'x' }), /Only a local Ollama endpoint/);
});

test('ollama: thinking is switched off for models that have it, and the option is not sent to others', async (t) => {
  const srv = await mockServer(t, (r) => (r.url === '/api/show' ? { json: { capabilities: r.body.model === 'thinker' ? ['completion', 'thinking'] : ['completion'] } } : { json: { message: { content: 'ok' }, done: true } }));
  const ollama = createOllama();
  for (const model of ['thinker', 'thinker', 'plain']) await ollama.chat({ endpoint: srv.url, model, prompt: 'hi' });
  const chats = srv.requests.filter((r) => r.url === '/api/chat').map((r) => r.body);
  assert.deepEqual(chats.map((b) => b.think), [false, false, undefined]);
  assert.equal(srv.requests.filter((r) => r.url === '/api/show').length, 2, 'each model is asked once');
});

// A stand-in for a streamed Ollama answer, one chunk at a time, split in awkward places.
const streamed = (...chunks) => async (url) => (/api\/show/.test(url) ? { ok: false } : { ok: true, status: 200, body: (async function* () { for (const c of chunks) yield Buffer.from(c); })() });

test('ollama: a streamed answer is put together, also when a line or a character is split between chunks', async () => {
  const line = Buffer.from('{"message":{"content":"mañana"}}\n'), cut = line.indexOf(0xc3) + 1;
  const fetchImpl = streamed('{"message":{"content":"a "}}\n', line.subarray(0, cut), line.subarray(cut), '{"message":{"content":""},"done":true,"done_reason":"stop"}\n');
  assert.equal(await createOllama({ fetchImpl }).chat({ endpoint: 'http://127.0.0.1:1', model: 'm', prompt: 'x' }), 'a mañana');
});

test('ollama: an answer that runs on, breaks off or fails half way is an error with the real reason', async () => {
  const ask = (...chunks) => createOllama({ fetchImpl: streamed(...chunks) }).chat({ endpoint: 'http://127.0.0.1:1', model: 'm', prompt: 'x' });
  await assert.rejects(ask('{"message":{"content":"{"}}\n', '{"done":true,"done_reason":"length"}\n'), /did not finish its answer/);
  await assert.rejects(ask('{"message":{"content":"{"}}\n'), /stopped before it finished/);
  await assert.rejects(ask('{"error":"out of memory"}\n'), /Ollama stopped: out of memory/);
});
