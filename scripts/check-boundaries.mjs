#!/usr/bin/env node
/** Fails when an app imports another app, or a package imports an app. */
import { readFileSync, readdirSync } from "node:fs";
import { join, relative, resolve, dirname } from "node:path";

const root = process.cwd();
const apps = readdirSync(join(root, "apps")).filter((name) => name.endsWith("-web"));
const packages = readdirSync(join(root, "packages"));

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? walk(path) : [path];
  });
}

const problems = [];
for (const app of apps) {
  const own = join(root, "apps", app, "src");
  for (const file of walk(own).filter((f) => /\.tsx?$/.test(f))) {
    const source = readFileSync(file, "utf8");
    for (const match of source.matchAll(/from\s+"([^"]+)"/g)) {
      const spec = match[1];
      if (!spec.startsWith(".")) {
        const other = apps.find((name) => spec.startsWith("@shop/" + name));
        if (other && other !== app)
          problems.push(`${relative(root, file)} imports ${spec} (cross-app)`);
        if (packages.some((p) => spec.startsWith("@shop/" + p)) === false && spec.startsWith("@shop/"))
          problems.push(`${relative(root, file)} imports unknown package ${spec}`);
        continue;
      }
      const target = resolve(dirname(file), spec);
      const inApps = relative(root, target).startsWith("apps/");
      if (inApps) {
        const owner = relative(root, target).split("/")[1];
        if (owner !== app)
          problems.push(`${relative(root, file)} reaches into apps/${owner}`);
      }
      if (relative(root, target).startsWith(".."))
        problems.push(`${relative(root, file)} escapes the repo (${spec})`);
    }
  }
}
for (const pkg of packages) {
  const own = join(root, "packages", pkg, "src");
  for (const file of walk(own).filter((f) => /\.tsx?$/.test(f))) {
    const source = readFileSync(file, "utf8");
    for (const match of source.matchAll(/from\s+"([^"]+)"/g)) {
      const spec = match[1];
      if (spec.startsWith("@shop/") && apps.some((a) => spec.startsWith("@shop/" + a)))
        problems.push(`${relative(root, file)} imports an app (${spec})`);
      if (spec.startsWith(".") && relative(root, resolve(dirname(file), spec)).startsWith("apps/"))
        problems.push(`${relative(root, file)} reaches into an app (${spec})`);
    }
  }
}
if (problems.length) {
  console.error("Boundary violations:\n" + problems.join("\n"));
  process.exit(1);
}
console.log("Workspace boundaries OK: " + apps.length + " apps, " + packages.length + " packages");
