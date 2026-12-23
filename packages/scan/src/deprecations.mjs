// Every call site that uses a deprecated symbol from one package, through the TypeScript language service
// of the target repo (the same check editors show as strikethrough; TS diagnostic 6385/6387).
import { resolve, relative, dirname } from 'node:path';

export function readProject(ts, root, tsconfig) {
  const cfgPath = resolve(root, tsconfig);
  const cfg = ts.readConfigFile(cfgPath, ts.sys.readFile);
  if (cfg.error) throw new Error(ts.flattenDiagnosticMessageText(cfg.error.messageText, '\n'));
  return ts.parseJsonConfigFileContent(cfg.config, ts.sys, dirname(cfgPath));
}

export const ownFiles = (parsed) => parsed.fileNames.filter((file) => !file.includes('/node_modules/'));

export function findDeprecations(ts, root, tsconfig, pkg) {
  const parsed = readProject(ts, root, tsconfig);
  const ls = ts.createLanguageService(languageHost(ts, root, parsed), ts.createDocumentRegistry());
  const ctx = { ts, root, ls, checker: ls.getProgram().getTypeChecker(), pkgDir: `/node_modules/${pkg}/` };
  const files = ownFiles(parsed);
  return [...files.flatMap((file) => deprecatedCalls(ctx, file)), ...files.flatMap((file) => deprecatedAliasValues(ctx, file))];
}

const languageHost = (ts, root, parsed) => ({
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
});

const hitAt = (root, file, sf, pos, symbol) => {
  const { line, character } = sf.getLineAndCharacterOfPosition(pos);
  return {
    file: relative(root, file).replace(/\\/g, '/'),
    line: line + 1,
    col: character + 1,
    symbol,
    test: /\.(test|spec)\.ts$|\/test\//.test(file),
  };
};

// The file that declares the symbol at node, following an import alias to its target.
function declFileOf({ ts, checker }, node) {
  const sym = node && checker.getSymbolAtLocation(node);
  // SymbolFlags is a bit set: the mask test is intended
  const isAlias = sym && (sym.flags & ts.SymbolFlags.Alias) !== 0;
  const target = isAlias ? checker.getAliasedSymbol(sym) : sym;
  return target?.declarations?.[0]?.getSourceFile().fileName.replace(/\\/g, '/') ?? '';
}

function deprecatedCalls(ctx, file) {
  const { ts, ls } = ctx;
  const sf = ls.getProgram().getSourceFile(file);
  const hits = [];
  for (const d of ls.getSuggestionDiagnostics(file)) {
    if (!d.reportsDeprecated) continue;
    // keep only symbols declared inside the target package
    const node = findNode(ts, sf, d.start);
    if (!declFileOf(ctx, node).includes(ctx.pkgDir)) continue;
    // an import line is not a use; count the call sites only
    if (node && (ts.isImportSpecifier(node.parent) || ts.isImportClause(node.parent))) continue;
    hits.push(hitAt(ctx.root, file, sf, d.start, sf.text.slice(d.start, d.start + d.length)));
  }
  return hits;
}

// Second pass: values written in a deprecated type-alias form, e.g. typeorm's
// `relations: ['a']` (FindOptionsRelationByString). Editors and S1874 miss these
// because the @deprecated tag sits on a type alias, not on a called symbol.
function deprecatedAliasValues(ctx, file) {
  const { ts, ls, checker, pkgDir } = ctx;
  const sf = ls.getProgram().getSourceFile(file);
  const isDeprecatedPkgAlias = (t) =>
    t.aliasSymbol &&
    t.aliasSymbol.getJsDocTags().some((tag) => tag.name === 'deprecated') &&
    (t.aliasSymbol.declarations ?? []).some((d) => d.getSourceFile().fileName.replace(/\\/g, '/').includes(pkgDir));
  const hits = [];
  (function visit(n) {
    if (ts.isArrayLiteralExpression(n)) {
      const hit = membersOf(checker.getContextualType(n)).find((t) => isDeprecatedPkgAlias(t) && checker.isTypeAssignableTo(checker.getTypeAtLocation(n), t));
      if (hit) hits.push(hitAt(ctx.root, file, sf, n.getStart(sf), `${hit.aliasSymbol.name} (type alias)`));
    }
    ts.forEachChild(n, visit);
  })(sf);
  return hits;
}

function membersOf(type) {
  if (!type) return [];
  return type.isUnion() ? type.types : [type];
}

function findNode(ts, sf, pos) {
  let found;
  (function visit(n) {
    if (pos >= n.getStart(sf) && pos < n.getEnd()) { found = n; ts.forEachChild(n, visit); }
  })(sf);
  return found;
}
