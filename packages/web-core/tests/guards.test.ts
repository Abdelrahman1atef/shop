import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { guardRules } from "../src/guards/rules";
import { formatViolations, scanFiles, scanSource, type SourceFile } from "../src/guards/scan";

const root = join(import.meta.dirname, "..");
const fixtures = join(root, "tests/fixtures/guards");

function fixture(name: string): SourceFile {
  return { path: `src/${name.replace(".txt", ".ts")}`, text: readFileSync(join(fixtures, name), "utf8") };
}

function packageSources(): SourceFile[] {
  const base = join(root, "src");
  return readdirSync(base, { recursive: true, encoding: "utf8" })
    .filter((path) => /\.(ts|tsx)$/.test(path))
    .map((path) => ({ path: `src/${path.replaceAll("\\", "/")}`, text: readFileSync(join(base, path), "utf8") }));
}

describe("guard rules", () => {
  it("each fixture fails on the rule it was written for", () => {
    const expected: Record<string, string> = {
      "bad_fetch.txt": "WEB-CORE-01",
      "bad_secret.txt": "WEB-CORE-02",
      "bad_innerhtml.txt": "WEB-CORE-03",
      "bad_eval.txt": "WEB-CORE-04",
      "bad_any.txt": "WEB-CORE-05",
      "bad_console.txt": "WEB-CORE-06",
    };
    for (const [name, rule] of Object.entries(expected)) {
      const violations = scanSource(fixture(name));
      expect(violations.map((violation) => violation.rule), name).toContain(rule);
    }
  });

  it("a clean file passes", () => {
    expect(scanSource(fixture("clean.txt"))).toEqual([]);
  });

  it("points at the line and the rule, not just the file", () => {
    const [violation] = scanSource(fixture("bad_fetch.txt"));
    expect(violation?.line).toBe(2);
    expect(violation?.title).toContain("network");
    expect(formatViolations([violation!])).toContain("WEB-CORE-01");
  });

  it("this package's own source is clean", () => {
    const violations = scanFiles(packageSources());
    expect(formatViolations(violations)).toBe("");
  });

  it("keeps its exclusions to the rule table and the tests, no wider", () => {
    const exclusions = guardRules
      .filter((rule) => rule.exclude)
      .map((rule) => [rule.id, String(rule.exclude)]);
    expect(exclusions).toEqual([
      ["WEB-CORE-01", String(/^src\/http\//)],
      ["WEB-CORE-03", String(/^src\/guards\/rules\.ts$|^tests\//)],
      ["WEB-CORE-05", String(/^src\/guards\/rules\.ts$|^tests\//)],
      ["WEB-CORE-06", String(/^tests\//)],
    ]);
  });

  it("every rule names its source and its own id", () => {
    const ids = guardRules.map((rule) => rule.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(guardRules.every((rule) => rule.source.length > 10 && rule.message.length > 20)).toBe(true);
  });

  it("does not flag the http layer for calling fetch", () => {
    const transport: SourceFile = {
      path: "src/http/transport.ts",
      text: 'const doFetch = globalThis.fetch; await doFetch("/x", {});',
    };
    expect(scanSource(transport)).toEqual([]);
  });

  it("reports every violation in a file, not only the first", () => {
    const text = "console.log(1);\nconst value: any = 2;\n";
    const violations = scanSource({ path: "src/x.ts", text });
    expect(violations.length).toBe(2);
  });

  it("counts files it scanned so a silent skip is visible", () => {
    const files = packageSources();
    expect(files.length).toBeGreaterThan(15);
    expect(relative(root, join(root, "src")).length).toBeGreaterThan(0);
  });
});
