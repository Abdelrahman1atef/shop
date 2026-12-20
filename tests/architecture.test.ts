// @vitest-environment node
import { expect, it } from "vitest";
import ts from "typescript";
import { relative, resolve } from "node:path";
import { readFileSync, readdirSync } from "node:fs";

const roots = [
  "customer-web",
  "admin-web",
  "supplier-web",
  "management",
  "core",
];
function allowed(from: string, to: string) {
  const [a, layer] = from.split("/");
  const [b, target] = to.split("/");
  if (a === "core") {
    if (b !== "core") return false;
    if (layer === "domain") return target === "domain";
    if (layer === "application")
      return ["domain", "application"].includes(target);
    if (layer === "data") return target !== "ui";
    return true;
  }
  if (b === "core") return ["domain", "ui"].includes(target);
  if (b === "management") return a !== "customer-web";
  return a === b && (layer === "app" || target === "features");
}
function cycles(graph: Map<string, string[]>) {
  const done = new Set<string>();
  function visit(node: string, path: string[]) {
    if (path.includes(node))
      throw Error("ARCH-WEB cycle " + [...path, node].join(" -> "));
    if (done.has(node)) return;
    for (const child of graph.get(node) ?? []) visit(child, [...path, node]);
    done.add(node);
  }
  for (const node of graph.keys()) visit(node, []);
}
it("ARCH-WEB allows inward dependencies and denies cross-app and reverse imports", () => {
  expect(
    allowed("supplier-web/app/main.tsx", "supplier-web/features/Supplier.tsx"),
  ).toBe(true);
  expect(
    allowed("admin-web/features/Admin.tsx", "customer-web/features/Cart.tsx"),
  ).toBe(false);
  expect(allowed("core/domain/shop.ts", "core/ui/locale.ts")).toBe(false);
  expect(allowed("management/features/a.ts", "admin-web/app/index.ts")).toBe(
    false,
  );
  expect(() =>
    cycles(
      new Map([
        ["a", ["b"]],
        ["b", ["a"]],
      ]),
    ),
  ).toThrow(/cycle/);
});
it("ARCH-WEB checks production imports, re-exports and cycles in every app", () => {
  const graph = new Map<string, string[]>();
  for (const root of roots) {
    const names = readdirSync(root, {
      recursive: true,
      encoding: "utf8",
    }).filter((p) => /\.tsx?$/.test(p));
    expect(names.length).toBeGreaterThan(0);
    for (const file of names)
      graph.set(root + "/" + file.replaceAll("\\", "/"), []);
  }
  const options = ts.getParsedCommandLineOfConfigFile(
    "tsconfig.json",
    {},
    {
      ...ts.sys,
      onUnRecoverableConfigFileDiagnostic: (d) => {
        throw Error(String(d.messageText));
      },
    },
  )!.options;
  for (const [file, edges] of graph) {
    const source = ts.createSourceFile(
      file,
      readFileSync(file, "utf8"),
      ts.ScriptTarget.Latest,
      true,
    );
    function visit(node: ts.Node) {
      const module =
        ts.isImportDeclaration(node) || ts.isExportDeclaration(node)
          ? node.moduleSpecifier
          : ts.isCallExpression(node) &&
              node.expression.kind === ts.SyntaxKind.ImportKeyword
            ? node.arguments[0]
            : undefined;
      const at =
        "ARCH-WEB " +
        file +
        ":" +
        (source.getLineAndCharacterOfPosition(node.getStart()).line + 1);
      if (
        module &&
        ts.isStringLiteral(module) &&
        !module.text.endsWith(".css")
      ) {
        const resolved = ts.resolveModuleName(
          module.text,
          resolve(file),
          options,
          ts.sys,
        ).resolvedModule;
        if (!resolved) throw Error(at + " unresolved " + module.text);
        if (!resolved.isExternalLibraryImport) {
          const child = relative(".", resolved.resolvedFileName).replaceAll(
            "\\",
            "/",
          );
          if (!allowed(file, child))
            throw Error(at + " illegal import " + child);
          if (!graph.has(child) && !child.endsWith(".json"))
            throw Error(at + " missing " + child);
          edges.push(child);
        }
      }
      if (
        ts.isCallExpression(node) &&
        ts.isIdentifier(node.expression) &&
        ["fetch", "XMLHttpRequest"].includes(node.expression.text)
      )
        throw Error(at + " direct network call");
      ts.forEachChild(node, visit);
    }
    visit(source);
  }
  for (const root of roots.slice(0, 3))
    expect(graph.get(root + "/app/main.tsx")?.length).toBeGreaterThan(0);
  cycles(graph);
});
