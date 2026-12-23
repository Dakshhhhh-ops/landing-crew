// How a night groups its work: by group or else by file, never splitting one, at most batchSize uses where it can.
export const BATCH_SIZE = 5;

export function planBatches(hits, batchSize = BATCH_SIZE) {
  // Batches never split a file, so line numbers stay valid for every batch.
  const byFile = new Map();
  // Scenarios with one shared symptom stay together too, because one fix usually settles them all.
  for (const h of hits) byFile.set(h.group ?? h.file, [...(byFile.get(h.group ?? h.file) ?? []), h]);
  const batches = [];
  let cur = [];
  for (const fileHits of byFile.values()) {
    if (cur.length && cur.length + fileHits.length > batchSize) { batches.push(cur); cur = []; }
    cur.push(...fileHits);
  }
  if (cur.length) batches.push(cur);
  return batches.map((b, i) => ({ id: `b${String(i + 1).padStart(2, '0')}`, files: [...new Set(b.map((h) => h.file))], hits: b }));
}
