// Turn a Scout report into SonarQube's generic external-issues format, so every
// deprecated use the Scout found (including type-alias forms S1874 cannot see)
// shows up in SonarQube. Pass the output with -Dsonar.externalIssuesReportPaths=<file>.
// Usage: node crew/sonar-external.mjs <scout.json> <out.json>
import { readFileSync, writeFileSync } from 'node:fs';

export function toSonar(scout) {
  const ruleId = (symbol) => `deprecated-${symbol.replace(/ \(type alias\)$/, '').replace(/[^A-Za-z0-9]+/g, '-').toLowerCase()}`;
  const symbols = [...new Set(scout.hits.map((h) => h.symbol))];
  return {
    rules: symbols.map((symbol) => ({
      id: ruleId(symbol),
      name: `Deprecated ${scout.package} API: ${symbol}`,
      description: `Found by the Landing Crew Scout with the TypeScript type checker: this code uses ${symbol}, which ${scout.package} marks @deprecated.`,
      engineId: 'landing-crew-scout',
      cleanCodeAttribute: 'CONVENTIONAL',
      impacts: [{ softwareQuality: 'MAINTAINABILITY', severity: 'MEDIUM' }],
    })),
    issues: scout.hits.map((h) => ({
      ruleId: ruleId(h.symbol),
      primaryLocation: {
        message: `Deprecated ${scout.package} use: ${h.symbol}`,
        filePath: h.file,
        textRange: { startLine: h.line },
      },
    })),
  };
}

if (process.argv[1]?.endsWith('sonar-external.mjs')) {
  const [inFile, outFile] = process.argv.slice(2);
  if (!inFile || !outFile) { console.error('usage: sonar-external.mjs <scout.json> <out.json>'); process.exit(2); }
  const report = toSonar(JSON.parse(readFileSync(inFile, 'utf8')));
  writeFileSync(outFile, JSON.stringify(report, null, 2));
  console.log(`${report.issues.length} issues, ${report.rules.length} rules -> ${outFile}`);
}
