import { guardRules, type GuardRule } from "./rules";

export type Violation = {
  rule: string;
  title: string;
  file: string;
  line: number;
  text: string;
  message: string;
  source: string;
};

export type SourceFile = { path: string; text: string };

function applies(rule: GuardRule, path: string): boolean {
  if (rule.include && !rule.include.test(path)) return false;
  if (rule.exclude && rule.exclude.test(path)) return false;
  return true;
}

export function scanSource(file: SourceFile, rules: readonly GuardRule[] = guardRules): Violation[] {
  const violations: Violation[] = [];
  const lines = file.text.split("\n");
  for (const rule of rules) {
    if (!applies(rule, file.path)) continue;
    lines.forEach((line, index) => {
      if (!rule.pattern.test(line)) return;
      violations.push({
        rule: rule.id,
        title: rule.title,
        file: file.path,
        line: index + 1,
        text: line.trim().slice(0, 160),
        message: rule.message,
        source: rule.source,
      });
    });
  }
  return violations;
}

export function scanFiles(files: readonly SourceFile[], rules: readonly GuardRule[] = guardRules): Violation[] {
  return files.flatMap((file) => scanSource(file, rules));
}

export function formatViolations(violations: readonly Violation[]): string {
  return violations
    .map((violation) => `${violation.file}:${violation.line} ${violation.rule} ${violation.message}`)
    .join("\n");
}
