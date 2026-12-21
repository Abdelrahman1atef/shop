/**
 * The runtime check every response must pass before anything above this layer
 * sees it. The shape is deliberately the same one zod already returns
 * (`safeParse` with `success`/`data`/`error.issues`), so a project that already
 * has zod passes its schemas straight in with no adapter and no second schema
 * language. The package itself carries no validator dependency.
 */
export type SchemaIssue = { path: (string | number)[]; message: string };

export type SchemaParse<T> =
  | { success: true; data: T }
  | { success: false; error: { issues: SchemaIssue[]; message?: string } };

export interface Schema<T> {
  safeParse(value: unknown): SchemaParse<T>;
}

export function issue(path: (string | number)[], message: string): SchemaIssue {
  return { path, message };
}

function fail<T>(issues: SchemaIssue[]): SchemaParse<T> {
  return { success: false, error: { issues } };
}

export const unknownSchema: Schema<unknown> = {
  safeParse(value) {
    return { success: true, data: value };
  },
};

/** Accepts an empty body, for a DELETE that answers 204. */
export const voidSchema: Schema<void> = {
  safeParse(value) {
    return value === undefined || value === null
      ? { success: true, data: undefined }
      : fail([issue([], "Expected an empty body.")]);
  },
};

export type StringRules = { minLength?: number; maxLength?: number; pattern?: RegExp; trim?: boolean };

export function stringSchema(rules: StringRules = {}): Schema<string> {
  return {
    safeParse(value) {
      if (typeof value !== "string") return fail([issue([], "Expected a string.")]);
      const text = rules.trim ? value.trim() : value;
      if (rules.minLength !== undefined && text.length < rules.minLength) {
        return fail([issue([], `Expected at least ${rules.minLength} characters.`)]);
      }
      if (rules.maxLength !== undefined && text.length > rules.maxLength) {
        return fail([issue([], `Expected at most ${rules.maxLength} characters.`)]);
      }
      if (rules.pattern && !rules.pattern.test(text)) return fail([issue([], "Unexpected format.")]);
      return { success: true, data: text };
    },
  };
}

export function numberSchema(): Schema<number> {
  return {
    safeParse(value) {
      return typeof value === "number" && Number.isFinite(value)
        ? { success: true, data: value }
        : fail([issue([], "Expected a number.")]);
    },
  };
}

export function booleanSchema(): Schema<boolean> {
  return {
    safeParse(value) {
      return typeof value === "boolean" ? { success: true, data: value } : fail([issue([], "Expected a boolean.")]);
    },
  };
}

export function literalSchema<T extends string | number | boolean>(expected: T): Schema<T> {
  return {
    safeParse(value) {
      return value === expected
        ? { success: true, data: expected }
        : fail([issue([], `Expected ${String(expected)}.`)]);
    },
  };
}

export function arraySchema<T>(item: Schema<T>): Schema<T[]> {
  return {
    safeParse(value) {
      if (!Array.isArray(value)) return fail([issue([], "Expected a list.")]);
      const out: T[] = [];
      const issues: SchemaIssue[] = [];
      value.forEach((entry, index) => {
        const parsed = item.safeParse(entry);
        if (parsed.success) out.push(parsed.data);
        else for (const problem of parsed.error.issues) issues.push(issue([index, ...problem.path], problem.message));
      });
      return issues.length > 0 ? fail(issues) : { success: true, data: out };
    },
  };
}

export type Shape = Record<string, Schema<unknown>>;

export function objectSchema<S extends Shape>(
  shape: S,
): Schema<{ [K in keyof S]: S[K] extends Schema<infer U> ? U : never }> {
  type Out = { [K in keyof S]: S[K] extends Schema<infer U> ? U : never };
  return {
    safeParse(value) {
      if (value === null || typeof value !== "object" || Array.isArray(value)) {
        return fail([issue([], "Expected an object.")]);
      }
      const record = value as Record<string, unknown>;
      const out: Record<string, unknown> = {};
      const issues: SchemaIssue[] = [];
      for (const [key, schema] of Object.entries(shape)) {
        const parsed = schema.safeParse(record[key]);
        if (parsed.success) out[key] = parsed.data;
        else for (const problem of parsed.error.issues) issues.push(issue([key, ...problem.path], problem.message));
      }
      return issues.length > 0 ? fail(issues) : { success: true, data: out as Out };
    },
  };
}

/** Envelope helper for the {status, message, data} contract, when a project uses one. */
export function envelopeSchema<T>(data: Schema<T>): Schema<T> {
  return {
    safeParse(value) {
      if (value === null || typeof value !== "object" || Array.isArray(value)) {
        return fail([issue([], "Expected an envelope object.")]);
      }
      const envelope = value as Record<string, unknown>;
      if (envelope.status === false) {
        const message = typeof envelope.message === "string" ? envelope.message : "Rejected.";
        return fail([issue([], message)]);
      }
      return data.safeParse(envelope.data);
    },
  };
}
