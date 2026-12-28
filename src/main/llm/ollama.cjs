// Local inference through Ollama's HTTP API. Only loopback endpoints are accepted, so journal text
// can never be sent to another machine through this path.
const LOOPBACK = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);
const CHAT_TIMEOUT_MS = 600000; // a processor can need minutes for a long day
const PROBE_TIMEOUT_MS = 4000;
const NUM_CTX = 6144; // the journal prompt and a long entry fit (test/unit/journal.test.cjs); a larger one only costs memory
const MAX_ANSWER_TOKENS = 2048; // a long day needs about 700; a small model that starts repeating itself is stopped here
const KEEP_ALIVE = '5m'; // give the memory back soon: these computers have about 8 GB

// The app starts Ollama itself (ollama-service.cjs), so reaching this means starting it did not work.
// User-facing errors point at the in-app assistant ("Open AI setup"), never at developer tools.
const NOT_RUNNING = 'The local AI (Ollama) is not running and could not be started. Open AI setup to check it.';

class OllamaError extends Error {}

function baseUrl(endpoint) {
  let url;
  try { url = new URL(String(endpoint || '')); } catch { throw new Error('The Ollama address is not a valid URL.'); }
  if (!['http:', 'https:'].includes(url.protocol) || !LOOPBACK.has(url.hostname)) throw new Error('Only a local Ollama endpoint is allowed here.');
  return url.origin;
}

/** Calls onEvent for every JSON line of a streamed Ollama answer. */
async function eachLine(body, onEvent) {
  const decoder = new TextDecoder(); let buffer = '';
  const take = (line) => { let event; try { event = JSON.parse(line); } catch { return; } onEvent(event); };
  for await (const chunk of body) {
    buffer += decoder.decode(chunk, { stream: true });
    let nl;
    while ((nl = buffer.indexOf('\n')) >= 0) { take(buffer.slice(0, nl)); buffer = buffer.slice(nl + 1); }
  }
  take(buffer);
}

function createOllama({ fetchImpl = fetch, log } = {}) {
  const inflight = new Map();

  async function get(endpoint, route) {
    const origin = baseUrl(endpoint);
    let response;
    try { response = await fetchImpl(`${origin}${route}`, { signal: AbortSignal.timeout(PROBE_TIMEOUT_MS) }); }
    catch { throw new Error(NOT_RUNNING); }
    if (!response.ok) throw new Error(`Ollama returned ${response.status}`);
    return response.json();
  }

  /** Installed models, as Ollama's /api/tags returns them. */
  const tags = (endpoint) => get(endpoint, '/api/tags');

  /** Running? Which version? Is the chosen model installed? Never throws. */
  async function status(endpoint, model) {
    try {
      const [version, list] = await Promise.all([get(endpoint, '/api/version'), get(endpoint, '/api/tags')]);
      const names = (list.models || []).map((m) => m.name || m.model).filter(Boolean);
      const wanted = String(model || '').trim();
      const installed = !wanted || names.some((n) => n === wanted || n === `${wanted}:latest` || n.split(':')[0] === wanted);
      return { running: true, version: version.version || '', models: names, modelInstalled: installed };
    } catch (error) {
      return { running: false, error: error.message, models: [], modelInstalled: false };
    }
  }

  // Everything runs in this much context: the Lite journal prompt is budgeted to fit (core.js). Every request
  // uses the same options, because different ones make Ollama load the model again.
  const runOptions = () => ({ num_ctx: NUM_CTX, num_predict: MAX_ANSWER_TOKENS, temperature: 0, seed: 7 });
  // Models that "think" before answering spend minutes on it on a processor, so thinking is switched off for them.
  // Ollama rejects the option for other models, so the model is asked once what it can do.
  const thinkers = new Map();
  async function thinkOption(origin, model) {
    if (!thinkers.has(model)) {
      try {
        const r = await fetchImpl(`${origin}/api/show`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ model }), signal: AbortSignal.timeout(PROBE_TIMEOUT_MS) });
        if (!r.ok) return {};
        thinkers.set(model, ((await r.json()).capabilities || []).includes('thinking'));
      } catch { return {}; }
    }
    return thinkers.get(model) ? { think: false } : {};
  }
  async function chat({ endpoint, model, prompt, schema, system, requestId }) {
    const origin = baseUrl(endpoint);
    if (!model) throw new Error('Choose an Ollama model in Settings.');
    const controller = new AbortController();
    if (requestId) inflight.set(requestId, controller);
    const started = Date.now();
    let content = '', last = null;
    try {
      const think = await thinkOption(origin, model);
      // Streamed, because Node's fetch gives up after 5 minutes without a reply, and a slow processor can need longer.
      const response = await fetchImpl(`${origin}/api/chat`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          model, stream: true, keep_alive: KEEP_ALIVE, ...think,
          ...(schema ? { format: schema } : {}),
          options: runOptions(),
          messages: [...(system ? [{ role: 'system', content: system }] : []), { role: 'user', content: prompt }]
        }),
        signal: AbortSignal.any([AbortSignal.timeout(CHAT_TIMEOUT_MS), controller.signal])
      });
      if (response.status === 404) throw new OllamaError(`The AI model "${model}" is not downloaded yet. Open AI setup to download it.`);
      if (!response.ok) {
        const detail = (await response.json().catch(() => ({})))?.error || '';
        throw new OllamaError(`Ollama returned ${response.status}${detail ? `: ${detail}` : ''}`);
      }
      await eachLine(response.body, (event) => {
        if (event.error) throw new OllamaError(`Ollama stopped: ${event.error}`);
        content += event.message?.content || '';
        if (event.done) last = event;
      });
      if (!last) throw new OllamaError('Ollama stopped before it finished the answer. Try again.');
      if (last.done_reason === 'length') throw new OllamaError('The AI model did not finish its answer. Try a shorter text, or write it in two parts.');
    } catch (error) {
      if (error instanceof OllamaError) throw error;
      if (controller.signal.aborted) throw new Error('Ollama request cancelled.');
      if (error?.name === 'TimeoutError') throw new Error('Ollama took too long to answer. Try again.');
      throw new Error(NOT_RUNNING);
    } finally {
      if (requestId) inflight.delete(requestId);
    }
    log?.info('ollama chat', { model, ms: Date.now() - started, promptTokens: last.prompt_eval_count, evalCount: last.eval_count, tokPerS: last.eval_duration ? +(last.eval_count / (last.eval_duration / 1e9)).toFixed(1) : null });
    return content;
  }

  /**
   * Vectors for short texts from a small embedding network, always on the processor and RAM (num_gpu 0) so the
   * chat model keeps the graphics card. Used to link what the person said to the things they track by meaning.
   */
  async function embed(endpoint, model, input) {
    const origin = baseUrl(endpoint);
    const texts = (Array.isArray(input) ? input : []).map((x) => String(x).slice(0, 2000)).slice(0, 400);
    if (!model || !texts.length) return [];
    const response = await fetchImpl(`${origin}/api/embed`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ model, input: texts, keep_alive: KEEP_ALIVE, options: { num_gpu: 0 } }), signal: AbortSignal.timeout(60000) });
    if (!response.ok) throw new Error(`Ollama returned ${response.status}`);
    const data = await response.json();
    return Array.isArray(data.embeddings) ? data.embeddings : [];
  }

  /**
   * Downloads a model through Ollama (/api/pull, streamed). onProgress({ status, completed, total }) is called as
   * layers arrive. Cancel with cancel(requestId). Resolves true when Ollama reports success.
   */
  async function pull({ endpoint, model, requestId, onProgress = () => {} }) {
    const origin = baseUrl(endpoint);
    if (!/^[a-z0-9][a-z0-9._/-]*(:[a-z0-9._-]+)?$/i.test(String(model || ''))) throw new Error('That is not a valid model name.');
    const controller = new AbortController();
    if (requestId) inflight.set(requestId, controller);
    try {
      let response;
      try { response = await fetchImpl(`${origin}/api/pull`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ model, stream: true }), signal: controller.signal }); }
      catch { if (controller.signal.aborted) throw new Error('Download cancelled.'); throw new Error(NOT_RUNNING); }
      if (!response.ok || !response.body) { const detail = (await response.json().catch(() => ({})))?.error || ''; throw new Error(`Ollama could not download "${model}"${detail ? `: ${detail}` : ` (${response.status})`}.`); }
      let done = false;
      try {
        await eachLine(response.body, (event) => {
          if (event.error) throw new Error(`Ollama could not download "${model}": ${event.error}`);
          onProgress({ status: String(event.status || ''), completed: Number(event.completed) || 0, total: Number(event.total) || 0 });
          if (event.status === 'success') done = true;
        });
      } catch (error) { if (controller.signal.aborted) throw new Error('Download cancelled.'); throw error; }
      if (!done) throw new Error(`The download of "${model}" stopped before it finished. Try again; finished parts are kept.`);
      log?.info('ollama pull', { model });
      return true;
    } finally { if (requestId) inflight.delete(requestId); }
  }

  function cancel(requestId) { inflight.get(requestId)?.abort(); inflight.delete(requestId); return true; }

  return { tags, status, chat, pull, cancel, embed };
}

module.exports = { createOllama, baseUrl, NOT_RUNNING, NUM_CTX };
