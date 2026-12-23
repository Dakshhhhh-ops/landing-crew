// Makes the pages in docs/docs/ from the Markdown files, so a reader can stay on the site.
// Usage: npm i --no-save marked@15.0.7 github-slugger@2.0.0 && node docs/docs/build.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { posix } from 'node:path';
import { Marked } from 'marked';
import GithubSlugger from 'github-slugger';

const REPO = 'https://github.com/Dakshhhhh-ops/landing-crew';
const GROUPS = [
  ['Judge tour', [['JUDGES.md', 'Two minutes for judges'], ['docs/scoring/README.md', 'Criteria and evidence'], ['docs/sponsors/README.md', 'Sponsor integrations'], ['docs/tech-stack.md', 'Technology stack'], ['docs/experiments.md', 'Repeat the experiments'], ['docs/build-journal.md', 'Engineering journal']]],
  ['Scorecard', [['docs/scoring/tirion-and-sonarqube.md', 'Tirion and SonarQube'], ['docs/scoring/omega.md', 'Omega recovery'], ['docs/scoring/integration.md', 'One repair in detail'], ['docs/scoring/trust.md', 'Trust and safeguards'], ['docs/scoring/demo.md', 'Film companion'], ['docs/scoring/morning-report.md', 'Morning decision']]],
  ['Start here', [['docs/three-runs.md', 'The three long runs'], ['docs/finishing-the-upgrade.md', 'Finishing the upgrade'], ['docs/how-it-works.md', 'How it works']]],
  ['Evidence', [['docs/behaviour-findings.md', 'Behaviour, old and new'], ['docs/migration-verification.md', 'The same upgrade, three ways'], ['docs/sonar-repair-evidence.md', 'SonarQube refusals and repairs'], ['docs/recovery-evidence.md', 'Recovery after a kill'], ['docs/evaluation-results.md', 'How well the checks work'], ['docs/second-target.md', 'The Zod attempt'], ['runs/README.md', 'Every raw log']]],
  ['The tools', [['docs/omega.md', 'Omega, part by part'], ['docs/built-with-tirion.md', 'Built with Tirion'], ['docs/sonarqube-setup.md', 'SonarQube setup'], ['docs/run-overnight.md', 'Leave it on overnight']]],
  ['Morning reports', [['docs/morning-reports/README.md', 'The newer form'], ['docs/morning-reports/run-1-deprecations.md', 'Run 1, deprecations'], ['docs/morning-reports/run-2-sonar-bugs.md', 'Run 2, SonarQube bugs'], ['docs/morning-reports/run-3-zod-compile-errors.md', 'Run 3, compile errors'], ['docs/morning-reports/run-3-zod-behaviour.md', 'Run 3, behaviour'], ['docs/morning-reports/run-3-sonar-bugs.md', 'Run 3, SonarQube bugs'], ['docs/morning-reports/run-3-web-bugs.md', 'Run 3, web pages']]],
];
function pageOf(file) {
  const name = file.endsWith('README.md') ? posix.basename(posix.dirname(file)) : posix.basename(file, '.md');
  const score = file.startsWith('docs/scoring/') && !file.endsWith('README.md');
  return (score ? 'score-' : '') + name + '.html';
}
const all = GROUPS.flatMap(([, docs]) => docs);
const pages = new Map(all.map(([file]) => [file, pageOf(file)]));
if (new Set(pages.values()).size !== pages.size) throw new Error('Duplicate documentation page name');
const esc = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');

function target(href, from, image) {
  const site = 'https://dakshhhhh-ops.github.io/landing-crew/';
  if (href.startsWith(site)) return '../' + href.slice(site.length);
  if (/^(https?:|mailto:|#)/.test(href)) return href;
  const [path, hash] = href.split('#');
  const file = posix.normalize(posix.join(posix.dirname(from), decodeURI(path)));
  const tail = hash ? `#${hash}` : '';
  if (file.startsWith('docs/certificate/')) return '../' + file.slice(5) + tail;
  if (pages.has(file)) return pages.get(file) + tail;
  if (image) return `https://raw.githubusercontent.com/Dakshhhhh-ops/landing-crew/main/${file}`;
  return `${REPO}/${posix.extname(file) ? 'blob' : 'tree'}/main/${file}${tail}`;
}

function render(file) {
  const slugger = new GithubSlugger();
  const heads = [];
  const marked = new Marked({ gfm: true });
  marked.use({ renderer: {
    code({ lang }) {
      if (lang !== 'mermaid') return false;
      return '<p><a href="' + REPO + '/blob/main/' + file + '">View the workflow diagram on GitHub ↗</a></p>';
    },
    heading({ tokens, depth }) {
      const text = this.parser.parseInline(tokens);
      const plain = text.replaceAll(/<[^>]*>/g, '').replaceAll('&amp;', '&').replaceAll('&#39;', "'").replaceAll('&quot;', '"');
      const id = slugger.slug(plain);
      if (depth === 2) heads.push([id, plain]);
      return `<h${depth} id="${id}">${text}</h${depth}>\n`;
    },
    link({ href, tokens }) { return `<a href="${esc(target(href, file))}">${this.parser.parseInline(tokens)}</a>`; },
    image({ href, text }) { return `<img src="${esc(target(href, file, true))}" alt="${esc(text)}" loading="lazy">`; },
    table(token) {
      const row = (cells, tag) => `<tr>${cells.map((c) => `<${tag}>${this.parser.parseInline(c.tokens)}</${tag}>`).join('')}</tr>`;
      return `<div class="table" tabindex="0"><table><thead>${row(token.header, 'th')}</thead><tbody>${token.rows.map((r) => row(r, 'td')).join('\n')}</tbody></table></div>\n`;
    },
  } });
  return { body: marked.parse(readFileSync(file, 'utf8')), heads };
}

const menu = (current) => GROUPS.map(([name, docs]) => `<p>${name}</p><ul>${docs.map(([file, title]) => `<li><a href="${pages.get(file)}"${file === current ? ' aria-current="page"' : ''}>${title}</a></li>`).join('')}</ul>`).join('\n');
const shell = (title, current, main) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} | Landing Crew docs</title>
<meta name="description" content="Landing Crew: ${esc(title)}">
<link rel="stylesheet" href="docs.css">
</head>
<body>
<a class="skip" href="#main">Skip to the page</a>
<header><a class="name" href="../">Landing Crew</a><a href="./"${current ? '' : ' aria-current="page"'}>Docs</a><a href="../morning/">Dashboard</a><a href="../certificate/">Certificate</a><a class="end" href="${REPO}">Repository</a></header>
<div class="frame">
<nav aria-label="Docs"><details open><summary>All pages</summary>
${menu(current)}
</details></nav>
<main id="main">
${main}
</main>
</div>
<script>if (matchMedia('(max-width: 900px)').matches) document.querySelector('nav details').open = false;</script>
</body>
</html>
`;

all.forEach(([file, title], i) => {
  const { body, heads } = render(file);
  const toc = heads.length > 2 ? `<details class="toc"><summary>On this page</summary><ul>${heads.map(([id, h]) => `<li><a href="#${id}">${esc(h)}</a></li>`).join('')}</ul></details>` : '';
  const next = all[i + 1];
  writeFileSync(`docs/docs/${pages.get(file)}`, shell(title, file, `<article>
${body.replace('</h1>', `</h1>\n${toc}`)}
</article>
<p class="after"><a href="${REPO}/blob/main/${file}">This page on GitHub</a>${next ? `<a class="next" href="${pages.get(next[0])}">Next: ${next[1]}</a>` : ''}</p>`));
});

const about = {
  'docs/three-runs.md': '8 h 4 min, 4 h 20 min and 6 h 30 min, hour by hour.', 'docs/finishing-the-upgrade.md': 'What the first run left open, and how it was fixed.', 'docs/how-it-works.md': 'Each role, each check, and every limit.',
  'docs/behaviour-findings.md': 'The bug that compiled, and how we found it.', 'docs/migration-verification.md': 'The stuck branch, the first run and the final one, checked the same way.', 'docs/sonar-repair-evidence.md': 'Each time SonarQube said no, and how it ended.', 'docs/recovery-evidence.md': 'Killed in the middle of an edit, and back in the same session.', 'docs/evaluation-results.md': 'Bugs we planted: which were caught, and which got through.', 'runs/README.md': 'Where to find the log of each night.',
  'docs/omega.md': 'Where each part is used, and what goes wrong without it.', 'docs/built-with-tirion.md': 'Each change and its session.', 'docs/sonarqube-setup.md': 'What to set before the first night.', 'docs/run-overnight.md': 'The settings to check before you go to bed.',
};
writeFileSync('docs/docs/index.html', shell('Evidence and guides', null, `<h1>Evidence and guides</h1>
<p class="lead">Every claim about the crew, with the log or the check behind it.</p>
${GROUPS.map(([name, docs]) => `<h2>${name}</h2><ul class="cards">${docs.map(([file, title]) => `<li><a href="${pages.get(file)}"><strong>${title}</strong>${about[file] ? `<span>${about[file]}</span>` : ''}</a></li>`).join('')}</ul>`).join('\n')}`));
console.log(`${all.length + 1} pages`);
