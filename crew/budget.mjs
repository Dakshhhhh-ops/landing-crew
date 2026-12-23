// The night's token budget over every model (LC_NIGHT_TOKENS), held in Omega's spend budget ledger.
// Each Tirion attempt is written to runs/<night>/budget.json before it starts and booked there once when it ends, so a
// restarted night starts from what is booked, and an attempt cut off by a kill is booked at its estimate on the next check.
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createSpendBudgetLedger, evaluateSpendBudget, settleSpendBudgetCall } from '@future-agi/omega-core';

export const BUDGET_REACHED = 'night budget reached';
const ZERO = { inputTokens: 0, outputTokens: 0, totalTokens: 0, usd: 0 };
const MODEL = 'tirion'; // a token limit only: no price is looked up

// null when unset: then the night has no budget and nothing changes
export function nightTokens(text = process.env.LC_NIGHT_TOKENS) {
  if (!text) return null;
  if (!/^\d{1,15}$/.test(text) || Number(text) < 1) throw new Error(`LC_NIGHT_TOKENS must be a whole number of tokens above 0, not "${text}"`);
  return Number(text);
}

const add = (s, b) => ({ ...s, inputTokens: s.inputTokens + b.inputTokens, outputTokens: s.outputTokens + b.outputTokens, totalTokens: s.totalTokens + b.totalTokens });
const bookedOf = (state) => Object.values(state.attempts).map((a) => a.booked).filter(Boolean);
const estimateOf = (u) => ({ inputTokens: u.inputTokens, reservedOutputTokens: u.outputTokens, totalTokens: u.totalTokens });
// The largest attempt booked so far this night; with none booked it is 0, so the first attempt always starts.
const largest = (state) => estimateOf(bookedOf(state).reduce((big, b) => (b.totalTokens > big.totalTokens ? b : big), ZERO));
const usageOf = (turn) => turn && { inputTokens: turn.input_tokens, outputTokens: turn.output_tokens };

export function openBudget(runDir, limit, log) {
  const path = join(runDir, 'budget.json');
  const state = existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : { attempts: {} };
  const policy = { maxRunTokens: limit };
  const save = () => {
    writeFileSync(`${path}.tmp`, JSON.stringify(state, null, 2));
    renameSync(`${path}.tmp`, path);
  };
  const fromBooked = () => createSpendBudgetLedger({ policy, initialSpend: bookedOf(state).reduce((sum, b) => add(sum, b), ZERO) });
  let ledger = fromBooked();

  let open = null; // the attempt now running: one Tirion at a time
  function book(key, usage, why) {
    const a = state.attempts[key];
    if (!a || a.booked) return; // booked once, whatever happens after
    const spent = ledger.snapshot();
    // Without an earlier attempt there is no estimate, and 0 is never booked: an unreported attempt then takes what is left.
    const rest = Math.max(1, limit - spent.totalTokens);
    const estimate = a.estimate.totalTokens > 0 ? a.estimate : { inputTokens: rest, reservedOutputTokens: 0, totalTokens: rest };
    const s = settleSpendBudgetCall({ policy, spent, estimate, usage, modelId: MODEL });
    a.booked = s.chargedUsage;
    save();
    ledger = fromBooked();
    log('budget.settled', { batch: a.batch, attempt: a.attempt, tokens: a.booked.totalTokens, used: ledger.snapshot().totalTokens, limit, ...(s.usedEstimate && { estimated: true, reason: why }) });
  }

  return {
    // Whether one more attempt fits; when it does, the attempt is written down before its worker starts.
    admits(batchId, attempt) {
      for (const [key, a] of Object.entries(state.attempts)) if (!a.booked) book(key, undefined, 'the night stopped during this attempt; booked the estimate');
      const spent = ledger.snapshot();
      const estimate = largest(state);
      const fits = evaluateSpendBudget({ policy, spent, estimate }).status === 'ok';
      log('budget.checked', { batch: batchId, attempt, used: spent.totalTokens, estimate: estimate.totalTokens, limit, fits });
      if (fits) {
        open = String(Object.keys(state.attempts).length + 1); // never reused, so a booked attempt stays as it is
        state.attempts[open] = { batch: batchId, attempt, estimate };
        save();
      }
      return fits;
    },
    // What Tirion reported for the attempt just ended (its usage.turn); nothing reported books the estimate.
    settle(turn) {
      if (open) book(open, usageOf(turn), 'Tirion reported no usage; booked the estimate');
      open = null;
    },
    used: () => ledger.snapshot().totalTokens,
    limit,
  };
}
