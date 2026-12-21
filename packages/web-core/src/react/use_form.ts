import { useRef, useSyncExternalStore } from "react";
import { createForm, type FormController, type FormOptions, type FormState } from "../form/form_controller";

export type FieldBinding = {
  name: string;
  value: string;
  onChange: (event: { target: { value: string } }) => void;
  onBlur: () => void;
  "aria-invalid": boolean;
  "aria-describedby"?: string;
};

export type FormBinding<Values extends Record<string, unknown>> = {
  state: FormState<Values>;
  setField: FormController<Values>["setField"];
  submit: FormController<Values>["submit"];
  reset: FormController<Values>["reset"];
  /** Props for an input, including the a11y wiring the error needs. */
  field: (name: keyof Values & string) => FieldBinding;
  /** The translation key for a field's error, or undefined. */
  errorKey: (name: keyof Values & string) => string | undefined;
};

export function useForm<Values extends Record<string, unknown>>(options: FormOptions<Values>): FormBinding<Values> {
  const controllerRef = useRef<FormController<Values> | undefined>(undefined);
  controllerRef.current ??= createForm(options);
  const controller = controllerRef.current;
  const state = useSyncExternalStore(controller.subscribe, controller.getState, controller.getState);

  return {
    state,
    setField: controller.setField,
    submit: controller.submit,
    reset: controller.reset,
    errorKey: (name) => state.errors[name],
    field(name) {
      const error = state.errors[name];
      return {
        name,
        value: String(state.values[name] ?? ""),
        onChange: (event) => controller.setField(name, event.target.value as Values[keyof Values & string]),
        onBlur: () => void controller.blur(name),
        "aria-invalid": Boolean(error),
        ...(error ? { "aria-describedby": `${name}-error` } : {}),
      };
    },
  };
}
