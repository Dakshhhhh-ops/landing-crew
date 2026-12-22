// Which role of the crew may change the world outside the working tree. Omega answers before each such act,
// every answer goes into runs/<night>/audit.json (hash-chained), and only an allowed act is done.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, realpathSync, renameSync, rmSync, statSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FileOmegaAuditLogStore, authorizeOmegaOperation } from '@future-agi/omega-core';
import { alive } from './lock.mjs';

// Omega denies what no grant names: a merge, and anything at all on the crew's own repository.
export const CREW_POLICY = {
  defaultDecision: 'deny',
  roles: [
    { role: 'scout', grants: [] },
    { role: 'migrator', grants: [] },
    { role: 'verifier', grants: [] },
    { role: 'lander', grants: [{ resource: 'branch', actions: ['commit', 'revert'] }] },
    { role: 'gate', grants: [{ resource: 'branch', actions: ['push'] }, { resource: 'pull-request', actions: ['open'] }] },
    { role: 'herald', grants: [] },
  ],
};

export const auditPath = (runDir) => join(runDir, 'audit.json');
// Public on purpose, so anyone can verify a night without a secret. With a key Omega keeps a signed height anchor
// beside the log, so a removed newest entry is a break too. Whoever reads this line can sign again: the log shows
// edits made by hand or by accident, not those of someone who recomputes every hash.
export const auditKey = (night) => createHash('sha256').update(`landing-crew audit ${night}`).digest();

// A kill inside a write leaves Omega's audit.json.lock behind, and Omega never breaks a lock: every later write
// would wait 10 s and fail. The holder wrote its pid in it; when that process is gone the lock is moved aside, as
// Omega advises, and the temp files of the cut-off write go. The ledger and then its anchor are each renamed into
// place whole, so a kill leaves the old ledger, or the new one with the anchor one entry behind, which still verifies.
function freeAbandonedLock(path) {
  const lock = `${path}.lock`;
  if (!existsSync(lock)) return null;
  let holder;
  try { holder = JSON.parse(readFileSync(lock, 'utf8')); } catch { holder = {}; } // killed before it wrote its pid
  if (alive({ pid: holder.pid, at: holder.createdAt })) return null;
  const aside = `${lock}.abandoned-${Date.now()}`;
  renameSync(lock, aside);
  const dir = dirname(path);
  for (const f of readdirSync(dir)) if (f.startsWith(`${basename(path)}.`) && f.endsWith('.tmp')) rmSync(join(dir, f), { force: true });
  return { lock: aside, pid: holder.pid ?? null };
}

// After each rename Omega also syncs the folder, which Windows refuses (EPERM, fsync). The rename, just before it,
// has then already put the whole file in place, so there it is the last step; elsewhere every error still counts.
const folderSyncRefused = (error) => {
  if (process.platform !== 'win32' || error.code !== 'EPERM' || error.syscall !== 'fsync') throw error;
};
class AuditLog extends FileOmegaAuditLogStore {
  flush(entries) { return super.flush(entries).catch(folderSyncRefused); }
  commitHeight(entries) { return super.commitHeight(entries).catch(folderSyncRefused); }
}

// Once per process, before its first write. freed: the abandoned lock that was moved aside, if there was one.
export function openAudit(runDir, night) {
  const path = auditPath(runDir);
  const freed = freeAbandonedLock(path);
  return { store: new AuditLog(path, auditKey(night)), freed };
}

const ROOT = fileURLToPath(new URL('..', import.meta.url));
// Read from the files rather than asked of git, so no program is started (and none is looked up on PATH).
// A worktree's .git is a file `gitdir: <path>`; that folder's commondir names the shared one.
const sharedGit = (gitdir) => {
  const named = join(gitdir, 'commondir');
  return existsSync(named) ? resolve(gitdir, readFileSync(named, 'utf8').trim()) : gitdir;
};
const gitDirOf = (dot) => {
  if (statSync(dot).isDirectory()) return dot;
  const line = readFileSync(dot, 'utf8').trim();
  return line.startsWith('gitdir:') ? sharedGit(resolve(dirname(dot), line.slice('gitdir:'.length).trim())) : null;
};
// The repository's shared .git folder, so a worktree of the crew's repository counts as the crew's repository.
// Outside any repository, the folder itself.
export const gitHome = (dir) => {
  for (let at = resolve(dir); ; at = dirname(at)) {
    const dot = join(at, '.git');
    const found = existsSync(dot) && gitDirOf(dot);
    if (found) return realpathSync.native(found);
    if (dirname(at) === at) return realpathSync.native(resolve(dir));
  }
};
let own;
export const isOwnRepo = (repo) => gitHome(repo) === (own ??= gitHome(ROOT));

// Ask Omega whether this role may do this to the batch's branch, keep the answer, and only then do it.
// A refusal throws and deed is never called.
export async function act(cfg, role, action, { batch, branch, resource = 'branch' }, deed) {
  cfg.audit ??= openAudit(cfg.runDir, cfg.night);
  const request = { action, resource: isOwnRepo(cfg.repo) ? 'own-repository' : resource, resourceId: `${cfg.night}/${batch}@${branch}` };
  const decision = authorizeOmegaOperation({ id: `landing-crew/${role}`, roles: [role] }, request, CREW_POLICY);
  await cfg.audit.store.record(decision);
  if (decision.decision !== 'allow') throw new Error(`the ${role} may not ${action} ${request.resource} ${request.resourceId}: ${decision.reasons.join('; ')}`);
  return deed();
}
