// Which model route Tirion may use next, why a Tirion run failed, and what it may spend.
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const writeJson = (path, value) => {
  writeFileSync(`${path}.tmp`, JSON.stringify(value, null, 2));
  renameSync(`${path}.tmp`, path);
};
const readJson = (path, fallback) => (existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : fallback);
const MIN = 60_000;

// ---------- why did Tirion fail? ----------
const UNIT = { h: 60 * MIN, m: MIN, s: 1000, ms: 1 };
function retryDelay(text) {
  const m = /(?:retry|try again) in (\d[\d.hms ]*)/i.exec(text);
  return m ? [...m[1].matchAll(/(\d[\d.]{0,11})(ms|h|m|s)/g)].reduce((t, [, n, u]) => t + Number(n) * UNIT[u], 0) : null;
}

// outcome: ok | incomplete | quota | rate-limited | connection | rejected | crash | setup
export function classify({ status, error, stderr = '', stalled = false }, res = {}) {
  const text = `${res.error ?? ''}\n${stderr}`;
  if (/runs in another Tirion process/.test(text) || error || status === 2 || status === 3) return { outcome: 'setup' };
  if (status === 0) return { outcome: 'ok' };
  // Tirion retries 429 and 503 until --timeout, so exit 143 can be a provider failure too.
  if (stalled || status === 75 || (/provider request failed|while the provider was being retried/.test(text) && [1, 143].includes(status))) {
    const wait = retryDelay(text);
    if (/RESOURCE_EXHAUSTED|quota|rate.?limit|too many requests|credit_balance_exhausted|no credits remaining/i.test(text)) {
      const daily = /per[ -]day|insufficient_quota|credit_balance_exhausted|no credits remaining/i.test(text) || (wait === null ? /quota/i.test(text) : wait > 5 * MIN);
      // The model named in the message can differ from the one asked for: Google served
      // gemini-3.5-flash as gemini-3.6-flash, and the quota is counted on the served one.
      return { outcome: daily ? 'quota' : 'rate-limited', waitMs: wait ?? (daily ? 60 * MIN : MIN), quotaModel: /limit: \d+, model: ([\w.-]+\w)/.exec(text)?.[1] };
    }
    if (stalled || status === 75 || /UNAVAILABLE|INTERNAL|DEADLINE_EXCEEDED|at capacity|overloaded|server error|connection|timed? ?out/i.test(text)) return { outcome: 'connection', waitMs: MIN };
    return { outcome: 'rejected' };
  }
  // Without credit the night must go on with the next model.
  if (/provider stream failed: (?:credit_balance_exhausted|no credits remaining)/.test(text) && [1, 143].includes(status)) {
    return { outcome: 'quota', waitMs: 60 * MIN };
  }
  if (status === 1 && !res.session_id && !/tirion: session /.test(stderr)) return { outcome: 'setup' };
  return { outcome: [1, 143].includes(status) ? 'incomplete' : 'crash' };
}

// ---------- routes: the paid config set first (if chosen), then the free models in order ----------
// USD per token. Input is charged at the cache-write rate, the dearest one below 272k tokens.
const PRICES = { 'gpt-6-luna': { input: 0.125e-6, output: 0.5e-6 } };
const PAID_SETS = { luna: 'gpt-6-luna' };

export function routesOf({ configSet, models }) {
  const routes = [];
  if (configSet) {
    const model = PAID_SETS[configSet];
    if (!PRICES[model]) throw new Error(`--config-set ${configSet}: no known price, refusing to start a paid model`);
    // Found out later, each failed start would hold a full reservation.
    if (!process.env.OPENAI_API_KEY) throw new Error(`--config-set ${configSet} needs OPENAI_API_KEY`);
    // The model is pinned as well, so editing the config set cannot swap in an unpriced one.
    routes.push({ model, paid: true, args: ['--config-set', configSet, '--build-base-model', model, '--max-output-tokens', String(MAX_OUTPUT)], env: { TIRION_UTILITY_BASE_MODEL: model, TIRION_MAX_CONVERSATION_TOKENS_PER_REQUEST: String(MAX_CONVERSATION) } });
  }
  for (const model of models) {
    // the :free ending is the price check: OpenRouter never charges for these
    if (/^openrouter:[\w.-]+\/[\w.-]+:free$/.test(model)) {
      const id = model.slice('openrouter:'.length);
      routes.push({ model, paid: false, args: ['--build-provider-profile', 'openrouter', '--build-base-model', id], env: { TIRION_UTILITY_BASE_MODEL: id } });
      continue;
    }
    if (!/^gemini-[\w.-]*flash[\w.-]*$/.test(model)) throw new Error(`--models ${model}: only free Gemini Flash models and openrouter:<vendor>/<model>:free; a paid model needs --config-set`);
    routes.push({ model, paid: false, args: ['--build-provider-profile', 'google', '--build-base-model', model], env: { TIRION_UTILITY_BASE_MODEL: model } });
  }
  return routes;
}

// ---------- spend: one ledger for the whole project, whatever the night is called ----------
export const SPEND_CAP_USD = 3;
// Worst case for one attempt. Tirion refuses to send a conversation over MAX_CONVERSATION tokens and
// caps output at MAX_OUTPUT; 50k more covers its system prompt and tool list (about 25k measured over a
// whole small run), so no request gets near the 272k tokens where rates double. Two extra requests
// cover context compaction, which --max-model-requests does not count.
const MAX_CONVERSATION = 60_000;
const MAX_OUTPUT = 8_000;
const perRequest = (p) => (MAX_CONVERSATION + 50_000) * p.input + MAX_OUTPUT * p.output;
export const reservationUsd = (model, maxRequests) => (maxRequests + 2) * perRequest(PRICES[model]);

const ledgerPath = () => process.env.LANDING_CREW_SPEND_FILE ?? join(homedir(), '.landing-crew-spend.json');
export function ledgerEntries() {
  const entries = readJson(ledgerPath(), []);
  if (!Array.isArray(entries) || entries.some((e) => !(Number.isFinite(e.usd) && e.usd >= 0))) throw new Error(`spend ledger is damaged, refusing to spend: ${ledgerPath()}`);
  return entries;
}
export const spentUsd = () => ledgerEntries().reduce((n, e) => n + e.usd, 0);
const affordable = (model, maxRequests) => spentUsd() + reservationUsd(model, maxRequests) <= SPEND_CAP_USD;

// Written before Tirion starts; stays as spent unless settle() gets real usage.
// shortcut: no lock, so one paid night at a time; add a lock before running two in parallel.
export function reserve({ night, batch, session, model, maxRequests }) {
  if (!affordable(model, maxRequests)) throw new Error('spend cap');
  const entries = ledgerEntries();
  const id = `${night}/${batch}/${Date.now()}`;
  entries.push({ id, ts: new Date().toISOString(), night, batch, session, model, input: null, output: null, usd: reservationUsd(model, maxRequests), status: 'reserved' });
  writeJson(ledgerPath(), entries);
  return id;
}

// Returns a model name when Tirion ran something we have no price for.
export function settle(id, { status, error, res, session }) {
  const entries = ledgerEntries();
  const e = entries.find((x) => x.id === id);
  e.session = session ?? e.session;
  if (error?.syscall?.startsWith('spawn')) Object.assign(e, { usd: 0, status: 'never started' });
  const ran = res.effective_model ?? e.model;
  const price = PRICES[ran];
  const turn = res.usage?.turn;
  if (price && [turn?.input_tokens, turn?.output_tokens, turn?.estimated_usd_micros].every(Number.isFinite)) {
    // usage.turn covers this run only (usage.session is the running total); output includes reasoning.
    const usd = Math.max(turn.estimated_usd_micros / 1e6, turn.input_tokens * price.input + turn.output_tokens * price.output)
      + (turn.unpriced_provider_calls ?? 0) * perRequest(price);
    // a run that was cut off may have had a request in flight that it did not report
    Object.assign(e, { input: turn.input_tokens, output: turn.output_tokens, usd: [0, 1].includes(status) ? usd : Math.max(usd, e.usd), status: 'settled' });
  }
  e.model = ran;
  writeJson(ledgerPath(), entries);
  return price ? null : ran;
}

// ---------- what is unavailable, and until when (kept on disk, so a restart does not ask again) ----------
export function providerState(runDir) {
  const path = join(runDir, 'providers.json');
  const state = readJson(path, { down: {}, requests: [] });
  const save = () => writeJson(path, state);
  return {
    // until null = no known end: only a new start of the night clears a rejected model
    markDown(model, reason, waitMs) { state.down[model] = { reason, until: waitMs == null ? null : new Date(Date.now() + waitMs).toISOString() }; save(); },
    forgetRejected() { for (const [m, d] of Object.entries(state.down)) if (d.reason === 'rejected') delete state.down[m]; save(); },
    addRequests(n) { state.requests.push({ ts: new Date().toISOString(), n }); save(); },
    // the cap covers a rolling 24 hours, so a night continued the next day gets a new allowance
    requestsLeft(max) {
      const recent = state.requests.filter((r) => Date.parse(r.ts) > Date.now() - 24 * 60 * MIN);
      return { left: max - recent.reduce((n, r) => n + r.n, 0), retryAt: recent.length ? new Date(Date.parse(recent[0].ts) + 24 * 60 * MIN).toISOString() : null };
    },
    pick(routes, maxRequests) {
      const blocked = [];
      for (const route of routes) {
        const d = state.down[route.model];
        if (d && (d.until === null || Date.parse(d.until) > Date.now())) blocked.push({ reason: `${route.model}: ${d.reason}`, until: d.until, short: ['connection', 'rate-limited'].includes(d.reason) });
        else if (route.paid && !affordable(route.model, maxRequests)) blocked.push({ reason: 'spend cap', until: null });
        else return { route };
      }
      const next = blocked.filter((b) => b.until).sort((a, b) => a.until.localeCompare(b.until))[0];
      return { reasons: blocked.map((b) => b.reason), retryAt: next?.until ?? null, short: next?.short ?? false };
    },
  };
}
