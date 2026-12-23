// SonarQube gate for one batch: scan, wait for that exact analysis, read its quality
// gate and the issues it introduced. Only a computed, passing gate returns OK.
//
// The free plan analyses the main branch and pull requests into it, nothing else, so
// the normal call passes pullRequest (a real GitHub PR number) and branch. The scanner
// diffs commits, so the batch must be committed and pushed before this runs.
//
// Env: SONAR_SCANNER_CMD (shell command, default "npx --yes @sonar/scan@5.1.0")
//      SONAR_SCANNER_JSON_PARAMS (the scanner's own variable: extra analysis parameters)
//      SONAR_GATE_TIMEOUT seconds for the scan and again for the analysis (default 900)
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { refutedPrompt } from './repair-prompt.mjs';

const PAGE = 500;
const POLL_MS = 3000;

export async function sonarGate({ repo, projectKey, organization, token, hostUrl = 'https://sonarcloud.io', branch, pullRequest, externalIssues, changedFiles, params = {} }) {
  const result = { status: 'ERROR', reason: '', conditions: [], issues: [], analysisId: null, dashboardUrl: null };
  if (!token) return { ...result, status: 'SKIPPED', reason: 'SONAR_TOKEN is not set: this batch was NOT scanned by SonarQube' };

  const host = hostUrl.replace(/\/$/, '');
  const timeoutMs = Number(process.env.SONAR_GATE_TIMEOUT ?? 900) * 1000;
  const work = mkdtempSync(join(tmpdir(), 'sonar-gate-'));
  try {
    const scannerWork = join(work, 'scannerwork');
    const scan = await runScanner(work, timeoutMs, token, {
      ...params,
      'sonar.host.url': host,
      'sonar.projectKey': projectKey,
      'sonar.organization': organization,
      'sonar.projectBaseDir': resolve(repo),
      'sonar.working.directory': scannerWork,
      ...(externalIssues && { 'sonar.externalIssuesReportPaths': resolve(externalIssues) }),
      ...(pullRequest
        ? { 'sonar.pullrequest.key': String(pullRequest), ...(branch && { 'sonar.pullrequest.branch': branch }) }
        : branch && { 'sonar.branch.name': branch }),
    });
    if (scan.error) throw new Error(scan.error);

    const meta = Object.fromEntries(readFileSync(join(scannerWork, 'report-task.txt'), 'utf8').split(/\r?\n/).filter(Boolean)
      .map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));
    if (!meta.ceTaskId) throw new Error('the scanner reported no analysis task');
    result.dashboardUrl = meta.dashboardUrl ?? null;

    const deadline = Date.now() + timeoutMs;
    const get = (path, params) => getJson(`${host}/api/${path}?${new URLSearchParams(params)}`, token, deadline);

    let task;
    while (!['SUCCESS', 'FAILED', 'CANCELED'].includes(task?.status)) {
      if (task) await pause(deadline, `analysis task ${meta.ceTaskId} still ${task.status}`);
      ({ task } = await get('ce/task', { id: meta.ceTaskId }));
    }
    if (task.status !== 'SUCCESS') throw new Error(`analysis task ${task.status}: ${task.errorMessage ?? 'no message'}`);
    if (!task.analysisId) throw new Error('the analysis task has no analysisId');
    result.analysisId = task.analysisId;

    const { projectStatus } = await get('qualitygates/project_status', { analysisId: task.analysisId });
    result.conditions = projectStatus.conditions ?? [];

    const scope = pullRequest ? { pullRequest } : { sinceLeakPeriod: 'true', ...(branch && { branch }) };
    const found = [];
    for (let p = 1, total = 1; (p - 1) * PAGE < total; p += 1) {
      const page = await get('issues/search', { componentKeys: projectKey, ...scope, resolved: 'false', ps: PAGE, p });
      found.push(...page.issues);
      total = page.paging.total;
    }
    const mine = changedFiles && new Set(changedFiles.map((f) => f.replaceAll('\\', '/')));
    result.issues = found
      .map((i) => ({
        key: i.key,
        rule: i.rule,
        severity: i.impacts?.[0]?.severity ?? i.severity,
        file: i.component.slice(i.component.indexOf(':') + 1),
        line: i.line ?? null,
        message: i.message,
      }))
      .filter((i) => !mine || mine.has(i.file));

    // Set last, so an error anywhere above can never leave OK behind.
    const failed = result.conditions.filter((c) => c.status === 'ERROR').map((c) => `${c.metricKey} ${c.actualValue} (limit ${c.errorThreshold})`);
    if (projectStatus.status === 'OK') {
      result.status = 'OK';
      result.reason = `quality gate passed${projectStatus.ignoredConditions ? '; coverage and duplication ignored by SonarQube (under 20 new lines)' : ''}`;
    } else if (projectStatus.status === 'ERROR') {
      result.reason = `quality gate failed: ${failed.join(', ')}`;
    } else {
      result.reason = `quality gate not computed (${projectStatus.status})`;
    }
  } catch (e) {
    result.reason = `SonarQube check did not finish: ${e.message}`.replaceAll(token, '***');
  } finally {
    rmSync(work, { recursive: true, force: true, maxRetries: 5 });
  }
  return result;
}

// conditions: the quality gate's failed conditions; a failed new_coverage is fixed with tests in testFiles; uncovered: the changed lines no test runs, as file:line
export const MAX_REPAIRS = 2;
export const MAX_COVERAGE_REPAIRS = 4;

// May the Gate send a batch back once more? Two repairs for anything. When untested code is all that is left and the last
// repair raised the coverage, up to four: a model often writes one test at a time. The limit itself never moves.
export function mayRepairAgain(rounds, scans) {
  if (rounds < MAX_REPAIRS) return true;
  const [before, now] = scans.slice(-2);
  return rounds < MAX_COVERAGE_REPAIRS && Boolean(now?.onlyCoverage) && now.coverage > before.coverage;
}

// What mayRepairAgain needs to know about one scan.
export function coverageOf({ issues, conditions }) {
  const failed = conditions.filter((c) => c.status === 'ERROR');
  const coverage = Number(conditions.find((c) => c.metricKey === 'new_coverage')?.actualValue ?? Number.NaN);
  return { coverage: Number.isNaN(coverage) ? null : coverage, onlyCoverage: !issues.length && failed.length > 0 && failed.every((c) => c.metricKey === 'new_coverage') };
}

// The tools of SonarQube's MCP server, as Tirion names them when the server is configured as "sonarqube".
export const SONAR_MCP = 'mcp__sonarqube__';

// The MCP server is optional: with it Tirion reads the rules and issues itself; the pasted lines are the fallback.
function mcpLines(issues, { projectKey, pullRequest } = {}) {
  if (!issues.length || !projectKey) return [];
  const keys = issues.map((i) => i.key).filter(Boolean);
  const where = [`projectKeys: ["${projectKey}"]`, ...(pullRequest ? [`pullRequest: "${pullRequest}"`] : []), ...(keys.length ? [`issueKey: [${keys.map((k) => `"${k}"`).join(', ')}]`] : [])];
  return [`If you have SonarQube's MCP tools, use them before you edit: read each rule with ${SONAR_MCP}show_rule (key: the rule key above) and the issues with ${SONAR_MCP}search_sonar_issues_in_projects (${where.join(', ')}). Without them, the rule keys and messages above are enough.`];
}

// sonar: { projectKey, pullRequest } of the scan that found the issues
export function tirionFixPrompt(issues, files, conditions = [], testFiles = [], uncovered = [], sonar = {}) {
  const coverage = conditions.some((c) => c.metricKey === 'new_coverage') && testFiles.length;
  const refusal = [
    ...(issues.length ? ['SonarQube found these issues in the change you just made. Fix exactly these and nothing else:',
      ...issues.map((i) => `- ${i.file}${i.line ? `:${i.line}` : ''} [${i.rule}, ${i.severity}] ${i.message}`)] : []),
    ...(conditions.length ? ['SonarQube\'s quality gate failed on the change you just made:',
      ...conditions.map((c) => `- ${c.metricKey} is ${c.actualValue}, the limit is ${c.errorThreshold}`)] : []),
  ];
  return refutedPrompt({ role: 'SonarQube quality gate', refusal, rules: [
    ...mcpLines(issues, sonar),
    ...(coverage ? [`new_coverage is the share of your new lines that tests run. Add tests that run every line you added or changed and check its result, in ${testFiles.join(', ')} (create it if it does not exist, follow the style of the tests near it, remove nothing).`] : []),
    ...(coverage && uncovered.length ? [`No test runs these lines of your change yet: ${uncovered.join(', ')}. Cover all of them now, with as many tests as that takes, not just the first one.`] : []),
    `Edit only these files: ${[...new Set([...files, ...(coverage ? testFiles : [])])].join(', ')}.`,
    'Fix the cause and keep behaviour exactly the same. Never hide a finding: no NOSONAR, eslint-disable, @ts-ignore, @ts-expect-error or `any`, and never skip, delete or weaken a test.',
    'If a finding cannot be fixed without changing behaviour, leave that code alone and say why.',
    'Do not run builds, tests or linters, and never run a git command that changes anything (add, commit, reset, checkout, restore, stash). The crew verifies and commits your change itself; if you did commit, it has already undone that commit and kept your edits.',
  ] });
}

const METRICS = 'bugs,vulnerabilities,code_smells,coverage,duplicated_lines_density,violations';

// The project's numbers on the main branch, or on one pull request. null if SonarQube could not be read within a minute.
export async function sonarMeasures({ token, projectKey, hostUrl = 'https://sonarcloud.io', pullRequest }) {
  const query = new URLSearchParams({ component: projectKey, metricKeys: METRICS, ...(pullRequest && { pullRequest: String(pullRequest) }) });
  try {
    const { component } = await getJson(`${hostUrl.replace(/\/$/, '')}/api/measures/component?${query}`, token, Date.now() + 60_000);
    return Object.fromEntries(component.measures.map((m) => [m.metric, m.value]));
  } catch {
    return null;
  }
}

// A rule's name and the start of its description as plain text, for a prompt. null if it could not be read.
export async function sonarRule({ token, organization, hostUrl = 'https://sonarcloud.io', key }) {
  const query = new URLSearchParams({ key, ...(organization && { organization }) });
  try {
    const { rule } = await getJson(`${hostUrl.replace(/\/$/, '')}/api/rules/show?${query}`, token, Date.now() + 60_000);
    const html = rule.htmlDesc ?? rule.descriptionSections?.[0]?.content ?? '';
    const text = html.replace(/<h\d>Why is this an issue\?<\/h\d>/i, '').replace(/<[^<>]*>/g, ' ')
      .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
      .replace(/\s+/g, ' ').trim();
    return { name: rule.name, text: text.length > 400 ? `${text.slice(0, 400).replace(/\s\S*$/, '')}...` : text };
  } catch {
    return null;
  }
}

// Parameters travel in the environment: no shell quoting, and the token is never on a command line.
// It runs outside the repo so npx ignores the project's own package manager settings.
function runScanner(cwd, timeoutMs, token, params) {
  const env = {
    ...process.env,
    SONAR_TOKEN: token,
    SONAR_SCANNER_JSON_PARAMS: JSON.stringify({ ...JSON.parse(process.env.SONAR_SCANNER_JSON_PARAMS ?? '{}'), ...params }),
  };
  return new Promise((done) => {
    const win = process.platform === 'win32';
    const child = spawn(process.env.SONAR_SCANNER_CMD ?? 'npx --yes @sonar/scan@5.1.0', { cwd, env, shell: true, detached: !win, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    let tail = '';
    const keep = (chunk) => { tail = (tail + chunk).slice(-2000); };
    child.stdout.on('data', keep);
    child.stderr.on('data', keep);
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      // the scanner starts a Java child, so stop the whole tree
      if (win) spawnSync(join(process.env.SystemRoot, 'System32', 'taskkill.exe'), ['/pid', String(child.pid), '/T', '/F']);
      else process.kill(-child.pid, 'SIGKILL');
    }, timeoutMs);
    child.on('error', (e) => { clearTimeout(timer); done({ error: `scanner did not start: ${e.message}` }); });
    child.on('close', (code) => {
      clearTimeout(timer);
      if (timedOut) done({ error: `scanner timed out after ${timeoutMs / 1000}s` });
      else done(code === 0 ? {} : { error: `scanner exited ${code}: ${tail.trim()}` });
    });
  });
}

async function pause(deadline, why) {
  if (Date.now() + POLL_MS > deadline) throw new Error(`timed out: ${why}`);
  await sleep(POLL_MS);
}

// Network errors, 429 and 5xx are retried until the deadline; any other HTTP error is final.
async function getJson(url, token, deadline) {
  const name = new URL(url).pathname;
  for (;;) {
    let why;
    try {
      const signal = AbortSignal.timeout(Math.max(1, Math.min(30_000, deadline - Date.now())));
      const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, signal });
      if (res.ok) return await res.json();
      why = `${name} returned HTTP ${res.status}`;
      if (res.status !== 429 && res.status < 500) throw Object.assign(new Error(why), { final: true });
    } catch (e) {
      if (e.final) throw e;
      why = `${name}: ${e.cause?.code ?? e.message}`;
    }
    await pause(deadline, why);
  }
}
