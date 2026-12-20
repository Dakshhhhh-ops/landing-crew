// Scout: list every call site that uses a deprecated symbol from one package,
// using the TypeScript language service of the target repo (the same check
// editors show as strikethrough; TS diagnostic 6385/6387).
// Usage: node crew/scout-deprecations.mjs <repoDir> <tsconfig> <package> [out.json]
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { resolve, relative, dirname } from 'node:path';

const [repoDir, tsconfigRel, pkg, out] = process.argv.slice(2);
if (!repoDir || !tsconfigRel || !pkg) {
  console.error('usage: scout-deprecations.mjs <repoDir> <tsconfig> <package> [out.json]');
  process.exit(2);
}
const root = resolve(repoDir);
// prefer the target repo's own TypeScript; fall back to the crew's
const ts = (() => {
  try { return createRequire(resolve(root, 'package.json'))('typescript'); }
  catch { return createRequire(import.meta.url)('typescript'); }
})();

const cfgPath = resolve(root, tsconfigRel);
const cfg = ts.readConfigFile(cfgPath, ts.sys.readFile);
if (cfg.error) throw new Error(ts.flattenDiagnosticMessageText(cfg.error.messageText, '\n'));
const parsed = ts.parseJsonConfigFileContent(cfg.config, ts.sys, dirname(cfgPath));

const host = {
  getScriptFileNames: () => parsed.fileNames,
  getScriptVersion: () => '0',
  getScriptSnapshot: (f) => (ts.sys.fileExists(f) ? ts.ScriptSnapshot.fromString(ts.sys.readFile(f)) : undefined),
  getCurrentDirectory: () => root,
  getCompilationSettings: () => parsed.options,
  getDefaultLibFileName: (o) => ts.getDefaultLibFilePath(o),
  fileExists: ts.sys.fileExists,
  readFile: ts.sys.readFile,
  readDirectory: ts.sys.readDirectory,
  directoryExists: ts.sys.directoryExists,
  getDirectories: ts.sys.getDirectories,
};
const ls = ts.createLanguageService(host, ts.createDocumentRegistry());
const checker = ls.getProgram().getTypeChecker();
const pkgDir = `/node_modules/${pkg}/`;
// SymbolFlags is a bit set: the mask test is intended
const isAlias = (sym) => (sym.flags & ts.SymbolFlags.Alias) !== 0;

const hits = [];
for (const file of parsed.fileNames) {
  if (file.includes('/node_modules/')) continue;
  const sf = ls.getProgram().getSourceFile(file);
  for (const d of ls.getSuggestionDiagnostics(file)) {
    if (!d.reportsDeprecated) continue;
    // keep only symbols declared inside the target package
    const node = findNode(sf, d.start);
    const sym = node && checker.getSymbolAtLocation(node);
    const target = sym && (isAlias(sym) ? checker.getAliasedSymbol(sym) : sym);
    const decl = target?.declarations?.[0]?.getSourceFile().fileName.replace(/\\/g, '/') ?? '';
    if (!decl.includes(pkgDir)) continue;
    // an import line is not a use; count the call sites only
    if (node && (ts.isImportSpecifier(node.parent) || ts.isImportClause(node.parent))) continue;
    const { line, character } = sf.getLineAndCharacterOfPosition(d.start);
    hits.push({
      file: relative(root, file).replace(/\\/g, '/'),
      line: line + 1,
      col: character + 1,
      symbol: sf.text.slice(d.start, d.start + d.length),
      test: /\.(test|spec)\.ts$|\/test\//.test(file),
    });
  }
}

// Second pass: values written in a deprecated type-alias form, e.g. typeorm's
// `relations: ['a']` (FindOptionsRelationByString). Editors and S1874 miss these
// because the @deprecated tag sits on a type alias, not on a called symbol.
const isDeprecatedPkgAlias = (t) =>
  t.aliasSymbol &&
  t.aliasSymbol.getJsDocTags().some((tag) => tag.name === 'deprecated') &&
  (t.aliasSymbol.declarations ?? []).some((d) => d.getSourceFile().fileName.replace(/\\/g, '/').includes(pkgDir));
for (const file of parsed.fileNames) {
  if (file.includes('/node_modules/')) continue;
  const sf = ls.getProgram().getSourceFile(file);
  (function visit(n) {
    if (ts.isArrayLiteralExpression(n)) {
      const ctx = checker.getContextualType(n);
      const members = ctx ? (ctx.isUnion() ? ctx.types : [ctx]) : [];
      const hit = members.find((t) => isDeprecatedPkgAlias(t) && checker.isTypeAssignableTo(checker.getTypeAtLocation(n), t));
      if (hit) {
        const { line, character } = sf.getLineAndCharacterOfPosition(n.getStart(sf));
        hits.push({
          file: relative(root, file).replace(/\\/g, '/'),
          line: line + 1,
          col: character + 1,
          symbol: `${hit.aliasSymbol.name} (type alias)`,
          test: /\.(test|spec)\.ts$|\/test\//.test(file),
        });
      }
    }
    ts.forEachChild(n, visit);
  })(sf);
}

function findNode(sf, pos) {
  let found;
  (function visit(n) {
    if (pos >= n.getStart(sf) && pos < n.getEnd()) { found = n; ts.forEachChild(n, visit); }
  })(sf);
  return found;
}

const bySymbol = {};
for (const h of hits) bySymbol[h.symbol] = (bySymbol[h.symbol] ?? 0) + 1;
const summary = { package: pkg, total: hits.length, inTests: hits.filter((h) => h.test).length, bySymbol };
console.log(JSON.stringify(summary, null, 2));
if (out) writeFileSync(out, JSON.stringify({ ...summary, hits }, null, 2));
