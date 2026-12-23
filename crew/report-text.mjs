// Plain-text helpers for the morning report and its sections. Pure: no file or network access.
import { stripVTControlCharacters } from 'node:util';

export const NM = 'not measured';
// A silence longer than one Tirion call may take (30 min limit + 5 min grace) is not counted as work.
// shortcut: fixed limit, pass it in if nights run with a longer --tirion-timeout
export const GAP_MS = 35 * 60_000;

export const plain = (v) => stripVTControlCharacters(typeof v === 'string' ? v : JSON.stringify(v) ?? NM).replace(/[\p{Cc}\s]+/gu, ' ').trim();
// Anything a tool or a repo wrote goes in a code span: no markdown, HTML or mentions can act there.
export const code = (v, max = 160) => {
  const s = plain(v).replaceAll('`', "'");
  return `\`${(s.length > max ? `${s.slice(0, max)}...` : s) || '(empty)'}\``;
};
export const link = (label, url) => {
  if (!URL.canParse(url ?? '')) return label;
  const u = new URL(url);
  if (!/^https?:$/.test(u.protocol)) return label;
  u.username = u.password = '';
  return `[${label}](<${u.href}>)`;
};
export const count = (n, word) => `${n.toLocaleString('en-US')} ${word}${n === 1 ? '' : word.endsWith('ch') ? 'es' : 's'}`;
export const ids = (list) => list.slice(0, 8).map((b) => b.id).join(', ') + (list.length > 8 ? ` and ${list.length - 8} more` : '');
export const fold = (lines, max, what) => lines.length <= max ? lines
  : [...lines.slice(0, max), '', `<details><summary>${lines.length - max} more ${what}</summary>`, '', ...lines.slice(max), '', '</details>'];
export const utc = (ms) => `${new Date(ms).toISOString().slice(0, 16).replace('T', ' ')} UTC`;
export const duration = (ms) => {
  const s = Math.round(ms / 1000);
  return s < 3600 ? `${Math.floor(s / 60)} min ${s % 60} s` : `${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} min`;
};
