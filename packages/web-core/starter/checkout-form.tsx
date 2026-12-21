import { useForm } from "../src/react/use_form";
import { objectSchema, stringSchema } from "../src/http/schema";
import { failure } from "../src/result/failure";
import { err, ok } from "../src/result/result";
import { retrySafe } from "../src/trust/intent";
import { assertServerTotals } from "../src/trust/totals";
import { client, intents, telemetry } from "./app.client";
import { formatters } from "./app.config";

const schema = objectSchema({
  name: stringSchema({ minLength: 2 }),
  phone: stringSchema({ minLength: 7, pattern: /^\+?[0-9]{7,15}$/ }),
  address: stringSchema({ minLength: 8 }),
});

type CheckoutValues = { name: string; phone: string; address: string };

/**
 * A form that submits with one intent id per attempt, never sends a price, and
 * replaces its own preview with the server's total before anything is confirmed.
 */
export function CheckoutForm({ previewMinor }: { previewMinor: number }) {
  const form = useForm<CheckoutValues>({
    initial: { name: "", phone: "", address: "" },
    schema,
    onSubmit: async (values) => {
      const intentId = intents.current("checkout");
      const response = await retrySafe(
        (id) =>
          client.post("orders", { ...values, intentId: id }, objectSchema({ totalMinor: stringSchema() }), {
            intentId: id,
          }),
        { intentId, attempts: 2, isRetryable: (error) => String(error).includes("network") },
      ).catch((error: unknown) => err(failure("network", String(error))));

      if (!response.ok) return err(failure("network", "The order was not placed."));
      const checked = assertServerTotals({
        serverTotalMinor: Number(response.value.data.totalMinor),
        clientPreviewMinor: previewMinor,
      });
      if (!checked.ok) return err(checked.error);
      intents.clear("checkout");
      telemetry.funnel("purchase", { totalMinor: checked.value });
      return ok(undefined);
    },
  });

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void form.submit();
      }}
    >
      <label htmlFor="name">Name</label>
      <input id="name" {...form.field("name")} />
      {form.errorKey("name") ? <p id="name-error">{form.errorKey("name")}</p> : null}

      <label htmlFor="phone">Phone</label>
      <input id="phone" {...form.field("phone")} />

      <label htmlFor="address">Address</label>
      <input id="address" {...form.field("address")} />

      <p>{formatters.money(previewMinor)}</p>
      <button type="submit" disabled={form.state.submitting}>
        {form.state.submitting ? "Placing order…" : "Place order"}
      </button>
      {form.state.formError ? <p role="alert">{form.state.formError.code}</p> : null}
    </form>
  );
}
