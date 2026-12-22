// Stand-in for crew/behaviour/skeptic.mjs in keyless tests, which have no seerr to send its requests to. Same arguments;
// logs every call to FAKE_TIRION_LOG as a Skeptic call and writes FAKE_SKEPTIC_RESULT as its answer.
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';

const [before, after, diff, out] = process.argv.slice(2);
const model = process.argv[process.argv.indexOf('--model') + 1];
appendFileSync(process.env.FAKE_TIRION_LOG, `${JSON.stringify({ batch: 'skeptic', model, before, after, diff: readFileSync(diff, 'utf8') })}\n`);
writeFileSync(out, process.env.FAKE_SKEPTIC_RESULT);
