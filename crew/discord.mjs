export function discordMessage({ night, summary, boxes, reportUrl }) {
  const total = summary.committed + summary.refused + summary.deferred + summary.unfinished;
  const sections = [
    ['Proven', boxes.proven],
    ['Not proven', boxes.notProven],
    ['Your decision', boxes.decisions],
  ].flatMap(([title, lines]) => [
    `**${title}**`,
    ...lines.slice(0, 5),
    ...(lines.length > 5 ? [`and ${lines.length - 5} more`] : []),
  ]);
  const text = [
    `**${summary.verdict}** ${night}: ${summary.committed} of ${total} batches landed`,
    ...sections,
    ...(reportUrl ? [reportUrl] : []),
  ].join('\n');
  if (text.length <= 1900) return text;
  let shortened = '';
  for (const character of text) {
    if (shortened.length + character.length > 1897) break;
    shortened += character;
  }
  return `${shortened}...`;
}

export async function sendToDiscord(url, content) {
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ content, allowed_mentions: { parse: [] } }),
      signal: AbortSignal.timeout(10_000),
    });
    return response.ok;
  } catch {
    return false;
  }
}
