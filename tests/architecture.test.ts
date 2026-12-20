// @vitest-environment node
import { expect, it } from "vitest";
import ts from "typescript";
import { relative, resolve } from "node:path";
import { readFileSync, readdirSync } from "node:fs";

/**
 * ARCH-WEB for the feature-first tree:
 * app -> features -> shared -> core, features never import each other,
 * apps never import each other, core imports nothing above itself.
 */
type Zone =
  | { kind: "core" }
  | { kind: "shared"; layer: string }
  | { kind: "feature"; feature: string; layer: string }
  | { kind: "app"; app: string };

function zone(path: string): Zone {
  const parts = path.split("/");
  if (path.startsWith("packages/core/")) return { kind: "core" };
  if (path.startsWith("packages/shared/src/features/"))
    return {
      kind: "feature",
      feature: parts[4] ?? "",
      layer: parts[5] ?? "",
    };
  if (path.startsWith("packages/shared/"))
    return { kind: "shared", layer: parts[3] ?? "" };
  if (path.startsWith("apps/"))
    return {
      kind: "feature",
      feature: parts[1] ?? "",
      layer: parts[4] ?? "",
    };
  throw Error("ARCH-WEB unknown root " + path);
}

const FEATURE_LAYERS: Record<string, string[]> = {
  presentation: ["state", "router", "di"],
  // A screen-state hook resolves its repository from the feature composition root.
  state: ["data", "di"],
  di: ["data", "state"],
  router: ["presentation", "state"],
  data: [],
};

export function allowed(from: string, to: string): boolean {
  const a = zone(from);
  const b = zone(to);
  if (a.kind === "core") return b.kind === "core";
  if (a.kind === "shared") {
    if (b.kind === "core") return true;
    if (b.kind === "shared") return true;
    return false;
  }
  if (a.kind === "feature") {
    if (b.kind === "core" || b.kind === "shared") return true;
    if (b.kind === "app") return false;
    if (b.kind === "feature") {
      if (b.feature !== a.feature) return false;
      // Model types are shared vocabulary; datasources and repositories are not.
      if (b.layer === "data" && to.includes("/data/model/")) return true;
      if (b.layer === a.layer || b.layer === "") return true;
      const allowedLayers = FEATURE_LAYERS[a.layer];
      if (!allowedLayers) return false;
      return allowedLayers.includes(b.layer);
    }
  }
  if (a.kind === "app") {
    if (b.kind === "app") return a.app === b.app;
    return true;
  }
  return false;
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

it("ARCH-WEB allows inward dependencies and denies cross-feature and cross-app imports", () => {
  expect(allowed("src/app/customer/App.tsx", "src/features/cart/di/cart_di.tsx")).toBe(true);
  expect(allowed("src/features/cart/di/cart_di.tsx", "src/shared/state/use_shop.ts")).toBe(true);
  expect(allowed("src/shared/state/use_shop.ts", "src/core/result/result.ts")).toBe(true);
  expect(allowed("src/core/ui/AppModal.tsx", "src/shared/state/use_shop.ts")).toBe(false);
  expect(allowed("src/features/cart/state/cart_store.ts", "src/features/orders/di/orders_di.tsx")).toBe(false);
  expect(allowed("src/features/cart/presentation/views/CartView.tsx", "src/features/cart/data/repo/cart_repository.ts")).toBe(false);
  expect(allowed("src/app/admin/App.tsx", "src/app/customer/App.tsx")).toBe(false);
  expect(allowed("src/features/catalog/presentation/views/CatalogView.tsx", "src/features/catalog/state/catalog_store.ts")).toBe(true);
  expect(() =>
    cycles(
      new Map([
        ["a", ["b"]],
        ["b", ["a"]],
      ]),
    ),
  ).toThrow(/cycle/);
});

it("ARCH-WEB checks production imports, re-exports and cycles in the source tree", () => {
  const graph = new Map<string, string[]>();
  const roots = ["packages/core/src", "packages/shared/src", "apps/customer-web/src", "apps/admin-web/src", "apps/supplier-web/src"];
  const files = roots.flatMap((root) =>
    readdirSync(root, { recursive: true, encoding: "utf8" })
      .filter((path) => /\.tsx?$/.test(path))
      .map((path) => root + "/" + path.replaceAll("\\", "/")),
  );
  expect(files.length).toBeGreaterThan(100);
  for (const file of files) graph.set(file, []);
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
          if (!allowed(file, child)) throw Error(at + " illegal import " + child);
          if (!graph.has(child) && !child.endsWith(".json"))
            throw Error(at + " missing " + child);
          edges.push(child);
        }
      }
      if (
        ts.isCallExpression(node) &&
        ts.isIdentifier(node.expression) &&
        ["fetch", "XMLHttpRequest"].includes(node.expression.text) &&
        !file.startsWith("src/core/http/")
      )
        throw Error(at + " direct network call outside core/http");
      ts.forEachChild(node, visit);
    }
    visit(source);
  }
  for (const app of ["customer", "admin", "supplier"])
    expect(
      graph.get("src/app/" + app + "/App.tsx")?.length ?? 0,
    ).toBeGreaterThan(0);
  cycles(graph);
});
