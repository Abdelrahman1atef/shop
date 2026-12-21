/**
 * The machine-checkable half of the forbidden-practices rules.
 *
 * A rule that only exists in a document is enforced by memory. These are the
 * ones a regex can catch reliably, each tied to the rule it comes from, and each
 * proven by a fixture that must fail (see tests/guards.test.ts). A guard that
 * has never failed on purpose is a guard nobody can trust.
 */
export type GuardRule = {
  id: string;
  title: string;
  /** What the scanner looks for, line by line. */
  pattern: RegExp;
  /** Only files whose path matches are checked. */
  include?: RegExp;
  /** Files that legitimately contain the pattern. */
  exclude?: RegExp;
  message: string;
  /** Where the rule comes from. */
  source: string;
};

export const guardRules: GuardRule[] = [
  {
    id: "WEB-CORE-01",
    title: "No direct network call outside the http layer",
    pattern: /\b(fetch|XMLHttpRequest)\s*\(/,
    include: /\.(ts|tsx|mjs|js)$/,
    exclude: /^src\/http\//,
    message: "Call the typed client instead of fetch; the client validates the response and preserves the headers.",
    source: ".agents/rules/react/02-state-networking.md (central Axios, strict runtime schemas)",
  },
  {
    id: "WEB-CORE-02",
    title: "No credential-shaped key in a browser store",
    pattern: /(localStorage|sessionStorage)\.(setItem|getItem)\(\s*["'`][^"'`]*(token|secret|password|credential|auth|card|cvv|ssn)/i,
    include: /\.(ts|tsx|mjs|js)$/,
    message: "Credentials belong in an HttpOnly cookie or a server session, never in reach of script.",
    source: ".agents/rules/global/06-forbidden-practices.md (stored browser secrets)",
  },
  {
    id: "WEB-CORE-03",
    title: "No raw HTML injection",
    pattern: /dangerouslySetInnerHTML|\binnerHTML\s*=|document\.write\(/,
    include: /\.(ts|tsx|mjs|js)$/,
    // This file holds the patterns themselves, so it quotes the very strings it
    // looks for. The exclusion is this one path, asserted in tests/guards.test.ts.
    exclude: /^src\/guards\/rules\.ts$|^tests\//,
    message: "Render text as text. Raw HTML is an XSS surface, and the payload may come from a URL or an API.",
    source: ".agents/rules/global/02-security-and-permissions.md (XSS, untrusted input)",
  },
  {
    id: "WEB-CORE-04",
    title: "No dynamic code evaluation",
    pattern: /\beval\s*\(|new\s+Function\s*\(/,
    include: /\.(ts|tsx|mjs|js)$/,
    message: "Evaluated strings cannot be typed or reviewed; parse data with a schema instead.",
    source: ".agents/rules/global/06-forbidden-practices.md",
  },
  {
    id: "WEB-CORE-05",
    title: "No blanket any",
    pattern: /:\s*any\b|\bas\s+any\b|<any>/,
    include: /\.(ts|tsx)$/,
    exclude: /^src\/guards\/rules\.ts$|^tests\//,
    message: "A blanket any turns off the check that makes the contract worth having. Use a schema or a generic.",
    source: ".agents/rules/global/05-coding-standards.md (no blanket any)",
  },
  {
    id: "WEB-CORE-06",
    title: "No console noise in shipped code",
    pattern: /console\.(log|debug|info)\(/,
    include: /\.(ts|tsx)$/,
    exclude: /^tests\//,
    message: "Log through the telemetry hook, which has consent and redaction; a console line ships to every reader.",
    source: ".agents/rules/global/03-errors-logging.md (no sensitive data in logs)",
  },
];
