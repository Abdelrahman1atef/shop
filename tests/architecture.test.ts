// @vitest-environment node
import { expect, it } from "vitest";
import ts from "typescript";
import { relative, resolve } from "node:path";
import { readFileSync, readdirSync } from "node:fs";

/**
 * ARCH-WEB for the workspaces monorepo:
 * app -> features -> shared -> core, no cross-feature imports, no cross-app
 * imports, packages never reach into an app, core imports nothing above it.
 */
type Zone =
  | { kind: "core" }
  | { kind: "shared"; layer: string }
  | { kind: "feature"; pkg: string; feature: string; layer: string }
  | { kind: "app"; app: string };

function zone(path: string): Zone {
  const parts = path.split("/");
  // The shared contract is a leaf: everything may import it, and it imports nothing but zod.
  if (path.startsWith("packages/contract/")) return { kind: "core" };
  if (path.startsWith("packages/core/")) return { kind: "core" };
  if (path.startsWith("packages/shared/src/features/"))
    return {
      kind: "feature",
      pkg: "packages/shared",
      feature: parts[4] ?? "",
      layer: parts[5] ?? "",
    };
  if (path.startsWith("packages/shared/"))
    return { kind: "shared", layer: parts[3] ?? "" };
  if (path.startsWith("apps/")) {
    if (parts[3] === "features")
      return {
        kind: "feature",
        pkg: "apps/" + parts[1],
        feature: parts[4] ?? "",
        layer: parts[5] ?? "",
      };
    return { kind: "app", app: parts[1] ?? "" };
  }
  throw Error("ARCH-WEB unknown root " + path);
}

const FEATURE_LAYERS: Record<string, string[]> = {
  presentation: ["state", "router", "di"],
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
    return b.kind === "core" || b.kind === "shared";
  }
  if (a.kind === "feature") {
    if (b.kind === "core") return true;
    if (b.kind === "shared") return true;
    if (b.kind === "app") return false;
    if (b.kind === "feature") {
      if (b.pkg !== a.pkg || b.feature !== a.feature) return false;
      if (b.layer === a.layer) return true;
      // Model types are shared vocabulary; datasources and repositories are not.
      if (b.layer === "data" && to.includes("/data/model/")) return true;
      return (FEATURE_LAYERS[a.layer] ?? []).includes(b.layer);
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

it("ARCH-WEB allows inward dependencies and denies cross-feature, cross-app and package-to-app imports", () => {
  expect(
    allowed(
      "apps/customer-web/src/App.tsx",
      "packages/shared/src/features/cart/di/cart_di.tsx",
    ),
  ).toBe(true);
  expect(
    allowed(
      "apps/customer-web/src/App.tsx",
      "packages/shared/src/state/use_shop.ts",
    ),
  ).toBe(true);
  expect(
    allowed(
      "packages/shared/src/state/use_shop.ts",
      "packages/core/src/result/result.ts",
    ),
  ).toBe(true);
  expect(
    allowed(
      "packages/core/src/ui/AppModal.tsx",
      "packages/shared/src/state/use_shop.ts",
    ),
  ).toBe(false);
  expect(
    allowed(
      "packages/shared/src/features/orders/di/orders_di.tsx",
      "packages/shared/src/features/products/di/products_di.tsx",
    ),
  ).toBe(false);
  expect(
    allowed(
      "apps/admin-web/src/features/settings/presentation/views/SettingsView.tsx",
      "apps/customer-web/src/App.tsx",
    ),
  ).toBe(false);
  expect(
    allowed(
      "packages/shared/src/features/orders/state/orders_store.ts",
      "apps/admin-web/src/features/settings/state/settings_store.ts",
    ),
  ).toBe(false);
  expect(
    allowed(
      "apps/customer-web/src/features/cart/presentation/views/CartView.tsx",
      "apps/customer-web/src/features/cart/data/repo/cart_repository.ts",
    ),
  ).toBe(false);
  expect(
    allowed(
      "apps/customer-web/src/features/cart/presentation/views/CartView.tsx",
      "apps/customer-web/src/features/cart/state/cart_store.ts",
    ),
  ).toBe(true);
  expect(() =>
    cycles(
      new Map([
        ["a", ["b"]],
        ["b", ["a"]],
      ]),
    ),
  ).toThrow(/cycle/);
});

it("ARCH-WEB checks production imports, re-exports and cycles in every workspace", () => {
  const roots = [
    "packages/contract/src",
    "packages/core/src",
    "packages/shared/src",
    "apps/customer-web/src",
    "apps/admin-web/src",
    "apps/supplier-web/src",
  ];
  const graph = new Map<string, string[]>();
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
      if (module && ts.isStringLiteral(module) && !module.text.endsWith(".css")) {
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
        !file.startsWith("packages/core/src/http/")
      )
        throw Error(at + " direct network call outside core/http");
      ts.forEachChild(node, visit);
    }
    visit(source);
  }
  for (const entry of [
    "apps/customer-web/src/App.tsx",
    "apps/admin-web/src/App.tsx",
    "apps/supplier-web/src/App.tsx",
  ])
    expect(graph.get(entry)?.length ?? 0).toBeGreaterThan(0);
  cycles(graph);
});
