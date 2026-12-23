// A batch the Verifier or SonarQube refused goes back to Tirion as Omega's unverified handoff: the refusal is its refutation,
// and buildReconciliationPrompt writes it into the prompt. Omega's fixed words ask Tirion to re-run a check and give proof;
// the crew runs every check itself, so the crew's rules come after Omega's block and say that they win.
import { buildReconciliationPrompt, makeVerifiedHandoff } from '@future-agi/omega-core';

const LAST = 'Where the block from the independent verifier above says to run a check or emit proof, the rules above win: run nothing they forbid, give no proof, and leave the checking to the crew, which runs every check itself.';

// role: who refused. refusal: its lines. context: what Tirion works on, shown before the refusal. rules: shown after it.
export function refutedPrompt({ role, refusal, context = '', rules }) {
  const reason = refusal.join('\n');
  const handoff = makeVerifiedHandoff({ verified: false, refutation: { role, reason } });
  // Omega cuts each field at 1200 characters unless told otherwise; a refusal must reach Tirion whole.
  const block = buildReconciliationPrompt(handoff, context, { maxFieldChars: reason.length });
  return [block, [...rules, LAST].join('\n')].join('\n\n');
}
