#!/usr/bin/env node
import { createRequire } from "node:module";
import { readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const apps = ["customer-web", "admin-web", "supplier-web"];
const scanFailure =
  /Failed to run dependency scan|The following dependencies are imported but could not be resolved|Could not resolve/i;

function sourceFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

function bareImports(appRoot) {
  const imports = new Set();
  for (const file of sourceFiles(join(appRoot, "src"))) {
    const scriptKind = file.endsWith(".tsx")
      ? ts.ScriptKind.TSX
      : ts.ScriptKind.TS;
    const source = ts.createSourceFile(
      file,
      readFileSync(file, "utf8"),
      ts.ScriptTarget.Latest,
      true,
      scriptKind,
    );
    const visit = (node) => {
      const specifier =
        (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
        node.moduleSpecifier &&
        ts.isStringLiteral(node.moduleSpecifier)
          ? node.moduleSpecifier.text
          : ts.isCallExpression(node) &&
              node.expression.kind === ts.SyntaxKind.ImportKeyword &&
              node.arguments[0] &&
              ts.isStringLiteral(node.arguments[0])
            ? node.arguments[0].text
            : null;
      if (
        specifier &&
        !specifier.startsWith(".") &&
        !specifier.startsWith("/") &&
        !specifier.startsWith("node:")
      ) {
        const name = specifier.startsWith("@")
          ? specifier.split("/").slice(0, 2).join("/")
          : specifier.split("/")[0];
        if (!name.startsWith("@shop/")) imports.add(name);
      }
      ts.forEachChild(node, visit);
    };
    visit(source);
  }
  return imports;
}

function assertDirectDependencies(name, appRoot) {
  const manifest = JSON.parse(
    readFileSync(join(appRoot, "package.json"), "utf8"),
  );
  const declared = new Set(Object.keys(manifest.dependencies ?? {}));
  const missing = [...bareImports(appRoot)].filter(
    (dependency) => !declared.has(dependency),
  );
  if (missing.length)
    throw new Error(
      `${name} imports but does not directly declare: ${missing.join(", ")}`,
    );
}

async function checkApp(name) {
  const rootUrl = new URL(`../apps/${name}/`, import.meta.url);
  const root = fileURLToPath(rootUrl);
  assertDirectDependencies(name, root);
  const appRequire = createRequire(
    new URL(`../apps/${name}/package.json`, import.meta.url),
  );
  const { createLogger, createServer } = await import(
    pathToFileURL(appRequire.resolve("vite")).href
  );
  const errors = [];
  const logger = createLogger("info", { allowClearScreen: false });
  const logError = logger.error.bind(logger);
  logger.error = (message, options) => {
    errors.push(String(message));
    logError(message, options);
  };
  const cacheDir = join(tmpdir(), `shop-vite-deps-${name}-${process.pid}`);
  let server;

  try {
    server = await createServer({
      root,
      configFile: fileURLToPath(
        new URL(`../apps/${name}/vite.config.ts`, import.meta.url),
      ),
      customLogger: logger,
      cacheDir,
      optimizeDeps: { force: true },
      server: { middlewareMode: true },
    });
    const optimizer = server.environments.client.depsOptimizer;
    if (!optimizer)
      throw new Error(`${name}: Vite dependency optimizer did not initialize`);
    await optimizer.init();
    const scan = optimizer.scanProcessing;
    if (!scan) throw new Error(`${name}: Vite dependency scan did not start`);
    await scan;

    const failures = errors.filter((message) => scanFailure.test(message));
    if (failures.length) {
      throw new Error(
        `${name}: Vite reported unresolved dependencies during its scan:\n${failures.join("\n")}`,
      );
    }
    console.log(`${name}: Vite dependency scan passed`);
  } finally {
    if (server) await server.close();
    rmSync(cacheDir, { recursive: true, force: true });
  }
}

for (const app of apps) await checkApp(app);
