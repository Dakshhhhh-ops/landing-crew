// How each model has done this night, in Omega's ToolHealthLedger on a FileToolHealthStore (runs/<night>/model-health.json).
// Each Tirion call adds one outcome for its model: ok when it answered or changed files, empty when it used its requests and
// changed nothing, error when it failed. A model that is unhealthy after MIN_CALLS calls goes after the other free models.
// It is an order, not a ban: the quota, rate-limit and stall rules of crew/providers.mjs still decide what may run at all.
import { join } from 'node:path';
import { FileToolHealthStore, ToolHealthLedger, isUnhealthy } from '@future-agi/omega-core';

const MIN_CALLS = 3;
const SHARE = 0.5; // unhealthy when more than half of its calls failed or changed nothing

// A quota or rate-limit answer is not the model's fault, and a Tirion that could not start says nothing about it.
const ERRORS = new Set(['crash', 'rejected', 'connection']);
export function healthOutcome(outcome, changed) {
  if (outcome === 'ok') return 'ok';
  if (outcome === 'incomplete') return changed ? 'ok' : 'empty';
  return ERRORS.has(outcome) ? 'error' : null;
}

const bad = (r) => r.emptyCalls + r.errorCalls;

export function openModelHealth(runDir, routes, say) {
  const ledger = new ToolHealthLedger(new FileToolHealthStore(join(runDir, 'model-health.json')));
  const unhealthy = (model) => isUnhealthy(ledger.get(model), SHARE, MIN_CALLS);
  const late = (route) => !route.paid && unhealthy(route.model);
  const order = (list) => [...list.filter((r) => !late(r)), ...list.filter(late)];
  let last = routes.map((r) => r.model).join(', ');

  function why() {
    const sick = routes.filter(late).map((r) => ledger.get(r.model));
    if (!sick.length) return 'every model is healthy again, so the models go in their given order';
    return `${sick.map((r) => `${r.name} failed or changed nothing in ${bad(r)} of ${r.calls} calls`).join('; ')}, so the other free models go first`;
  }

  return {
    // changed: whether this call changed files; only asked when the call ran out of requests
    record(model, outcome, changed = () => false) {
      const health = healthOutcome(outcome, outcome === 'incomplete' && changed());
      if (health) ledger.recordCall(model, health);
    },
    // The routes to try, best first. Says once why, each time the order of all routes changes.
    order(list = routes) {
      const now = order(routes).map((r) => r.model).join(', ');
      if (now !== last) say('models.reordered', { order: now, reason: why() });
      last = now;
      return order(list);
    },
    // One short line for the morning report, or null when no call was recorded.
    summary() {
      const seen = ledger.list();
      if (!seen.length) return null;
      const behind = new Set(routes.filter(late).map((r) => r.model));
      return seen.map((r) => `${r.name} ${r.calls} calls, ${r.calls - bad(r)} ok, ${r.emptyCalls} empty, ${r.errorCalls} failed${behind.has(r.name) ? ' (tried last)' : ''}`).join('; ');
    },
  };
}
