import { describe, expect, it } from "vitest";
import { createForm } from "../src/form/form_controller";
import { objectSchema, stringSchema } from "../src/http/schema";
import { failure } from "../src/result/failure";
import { err, ok } from "../src/result/result";

type Values = { name: string; sku: string };

const schema = objectSchema({ name: stringSchema({ minLength: 1 }), sku: stringSchema({ minLength: 1 }) });

function form(overrides: Partial<Parameters<typeof createForm<Values>>[0]> = {}) {
  const submitted: Values[] = [];
  const controller = createForm<Values>({
    initial: { name: "", sku: "" },
    schema,
    onSubmit: async (values) => {
      submitted.push(values);
      return ok(undefined);
    },
    ...overrides,
  });
  return { controller, submitted };
}

describe("form", () => {
  it("blocks a submit that does not satisfy the schema, and says which field", async () => {
    const { controller, submitted } = form();
    controller.setField("name", "Brush");
    const result = await controller.submit();
    expect(result.ok).toBe(false);
    expect(submitted).toHaveLength(0);
    expect(controller.getState().status).toBe("error");
    expect(Object.keys(controller.getState().errors).length).toBeGreaterThan(0);
  });

  it("submits valid values and marks itself successful", async () => {
    const { controller, submitted } = form();
    controller.setField("name", "Brush");
    controller.setField("sku", "SKU-1");
    const result = await controller.submit();
    expect(result.ok).toBe(true);
    expect(submitted).toEqual([{ name: "Brush", sku: "SKU-1" }]);
    expect(controller.getState()).toMatchObject({ status: "success", dirty: false, submitting: false });
  });

  it("puts the server's field errors back on the fields that caused them", async () => {
    const { controller } = form({
      onSubmit: async () =>
        err(
          failure("validation", "Rejected.", {
            issues: [
              { path: "sku", message: "form.duplicate" },
              { path: "name", message: "form.tooLong" },
            ],
          }),
        ),
    });
    controller.setField("name", "Brush");
    controller.setField("sku", "SKU-1");
    await controller.submit();
    expect(controller.getState().errors).toEqual({ sku: "form.duplicate", name: "form.tooLong" });
    expect(controller.getState().status).toBe("error");
  });

  it("refuses a second submit while the first is in flight", async () => {
    let release: (() => void) | undefined;
    const { controller } = form({
      onSubmit: async () => {
        await new Promise<void>((resolve) => (release = resolve));
        return ok(undefined);
      },
    });
    controller.setField("name", "Brush");
    controller.setField("sku", "SKU-1");
    const first = controller.submit();
    const second = await controller.submit();
    expect(second.ok).toBe(false);
    release?.();
    expect((await first).ok).toBe(true);
  });

  it("clears a field error as soon as the reader edits that field", async () => {
    const { controller } = form({
      onSubmit: async () => err(failure("validation", "Rejected.", { issues: [{ path: "sku", message: "form.duplicate" }] })),
    });
    controller.setField("name", "Brush");
    controller.setField("sku", "SKU-1");
    await controller.submit();
    expect(controller.getState().errors.sku).toBe("form.duplicate");
    controller.setField("sku", "SKU-2");
    expect(controller.getState().errors.sku).toBeUndefined();
  });

  it("marks a field touched on blur and records the dirty flag", async () => {
    const { controller } = form();
    controller.setField("name", "Brush");
    expect(controller.getState().dirty).toBe(true);
    await controller.blur("name");
    expect(controller.getState().touched.name).toBe(true);
  });

  it("runs an async uniqueness check on blur and reports a taken value as a key", async () => {
    const { controller } = form({
      unique: {
        sku: async (value) => ok(value !== "TAKEN"),
      },
    });
    controller.setField("sku", "TAKEN");
    await controller.blur("sku");
    expect(controller.getState().errors.sku).toBe("form.taken");
    controller.setField("sku", "FREE");
    await controller.blur("sku");
    expect(controller.getState().errors.sku).toBeUndefined();
  });

  it("cancels the previous uniqueness check when the field changes again", async () => {
    const signals: AbortSignal[] = [];
    const { controller } = form({
      unique: {
        sku: async (value, _values, signal) => {
          signals.push(signal);
          await new Promise((resolve) => setTimeout(resolve, 5));
          return ok(value !== "TAKEN");
        },
      },
    });
    controller.setField("sku", "TAKEN");
    const first = controller.blur("sku");
    const second = controller.blur("sku");
    await Promise.all([first, second]);
    expect(signals).toHaveLength(2);
    expect(signals[0]?.aborted).toBe(true);
    expect(signals[1]?.aborted).toBe(false);
  });

  it("resets values, errors and status", async () => {
    const { controller } = form();
    controller.setField("name", "Brush");
    await controller.submit();
    controller.reset();
    expect(controller.getState()).toMatchObject({ values: { name: "", sku: "" }, errors: {}, dirty: false, status: "idle" });
  });

  it("notifies subscribers on every state change", () => {
    const { controller } = form();
    let count = 0;
    controller.subscribe(() => (count += 1));
    controller.setField("name", "a");
    controller.setField("name", "b");
    expect(count).toBe(2);
  });
});
