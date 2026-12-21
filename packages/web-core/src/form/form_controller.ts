import type { Failure, FieldIssue } from "../result/failure";
import { failure } from "../result/failure";
import { err, ok, type Result } from "../result/result";
import type { Schema } from "../http/schema";

/**
 * Form logic, framework-free so it can be tested without a renderer and bound
 * to any component library.
 *
 * Two rules shape it. Errors are keys, never copy, so the same form speaks both
 * languages. And the server's own field errors are mapped back onto the fields
 * that caused them, because a form that shows one banner for five fields makes
 * the reader guess which one to fix.
 */
export type FieldErrors = Record<string, string>;

export type FormStatus = "idle" | "editing" | "submitting" | "error" | "success";

export type FormState<Values> = {
  values: Values;
  errors: FieldErrors;
  touched: Record<string, boolean>;
  dirty: boolean;
  status: FormStatus;
  submitting: boolean;
  formError?: Failure;
};

export type UniqueCheck<Values> = (
  value: unknown,
  values: Values,
  signal: AbortSignal,
) => Promise<Result<boolean, Failure>>;

export type FormOptions<Values extends Record<string, unknown>> = {
  initial: Values;
  schema?: Schema<Values>;
  /** Cross-field or business checks the schema cannot express. */
  validate?: (values: Values) => FieldErrors;
  /** Async uniqueness per field, run on blur with the previous check cancelled. */
  unique?: Partial<Record<keyof Values & string, UniqueCheck<Values>>>;
  onSubmit: (values: Values) => Promise<Result<void, Failure>>;
  onChange?: (state: FormState<Values>) => void;
};

export type FormController<Values extends Record<string, unknown>> = {
  getState(): FormState<Values>;
  subscribe(listener: (state: FormState<Values>) => void): () => void;
  setField(name: keyof Values & string, value: Values[keyof Values & string]): void;
  blur(name: keyof Values & string): Promise<void>;
  validate(): Result<Values, Failure>;
  submit(): Promise<Result<void, Failure>>;
  reset(values?: Values): void;
  setServerErrors(issues: FieldIssue[]): void;
};

function issuesToErrors(issues: FieldIssue[]): FieldErrors {
  const errors: FieldErrors = {};
  for (const problem of issues) {
    const path = problem.path.split(".")[0] ?? "";
    if (!path) continue;
    errors[path] = problem.message;
  }
  return errors;
}

export function createForm<Values extends Record<string, unknown>>(
  options: FormOptions<Values>,
): FormController<Values> {
  let state: FormState<Values> = {
    values: options.initial,
    errors: {},
    touched: {},
    dirty: false,
    status: "idle",
    submitting: false,
  };
  const listeners = new Set<(state: FormState<Values>) => void>();
  const pending = new Map<string, AbortController>();

  function publish(next: FormState<Values>) {
    state = next;
    options.onChange?.(state);
    for (const listener of [...listeners]) listener(state);
  }

  function validateValues(values: Values): Result<Values, Failure> {
    if (options.schema) {
      const parsed = options.schema.safeParse(values);
      if (!parsed.success) {
        const issues = parsed.error.issues.map((problem) => ({
          path: problem.path.join("."),
          message: problem.message,
        }));
        return err(failure("validation", "Some fields are not valid.", { issues }));
      }
    }
    if (options.validate) {
      const errors = options.validate(values);
      const issues = Object.entries(errors).map(([path, message]) => ({ path, message }));
      if (issues.length > 0) return err(failure("validation", "Some fields are not valid.", { issues }));
    }
    return ok(values);
  }

  const controller: FormController<Values> = {
    getState: () => state,

    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    setField(name, value) {
      const values = { ...state.values, [name]: value } as Values;
      const errors = { ...state.errors };
      delete errors[name];
      publish({
        ...state,
        values,
        errors,
        dirty: true,
        status: state.status === "success" ? "editing" : state.status === "idle" ? "editing" : state.status,
      });
    },

    async blur(name) {
      const touched = { ...state.touched, [name]: true };
      publish({ ...state, touched });
      const check = options.unique?.[name];
      if (!check) return;
      pending.get(name)?.abort();
      const abort = new AbortController();
      pending.set(name, abort);
      const result = await check(state.values[name], state.values, abort.signal);
      if (abort.signal.aborted) return;
      pending.delete(name);
      if (!result.ok) {
        if (result.error.code === "cancelled") return;
        publish({ ...state, formError: result.error });
        return;
      }
      if (!result.value) {
        publish({ ...state, errors: { ...state.errors, [name]: "form.taken" } });
      }
    },

    validate() {
      const result = validateValues(state.values);
      if (!result.ok) {
        const errors = issuesToErrors(result.error.issues ?? []);
        publish({ ...state, errors, status: "error", formError: result.error });
      }
      return result;
    },

    async submit() {
      if (state.submitting) {
        return err(failure("conflict", "This form is already submitting."));
      }
      const validated = validateValues(state.values);
      if (!validated.ok) {
        publish({
          ...state,
          errors: issuesToErrors(validated.error.issues ?? []),
          status: "error",
          formError: validated.error,
        });
        return err(validated.error);
      }
      publish({ ...state, submitting: true, status: "submitting", formError: undefined });
      const result = await options.onSubmit(validated.value);
      if (result.ok) {
        publish({ ...state, submitting: false, status: "success", dirty: false, errors: {}, formError: undefined });
        return result;
      }
      const issues = result.error.issues ?? [];
      publish({
        ...state,
        submitting: false,
        status: "error",
        errors: issues.length > 0 ? issuesToErrors(issues) : state.errors,
        formError: result.error,
      });
      return result;
    },

    reset(values) {
      for (const abort of pending.values()) abort.abort();
      pending.clear();
      publish({
        values: values ?? options.initial,
        errors: {},
        touched: {},
        dirty: false,
        status: "idle",
        submitting: false,
      });
    },

    setServerErrors(issues) {
      publish({ ...state, errors: { ...state.errors, ...issuesToErrors(issues) }, status: "error" });
    },
  };

  return controller;
}
