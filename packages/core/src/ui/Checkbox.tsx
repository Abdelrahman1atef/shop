import { useId } from "react";

/**
 * A checkbox with its label and a target a thumb can hit: the box is 24px, and
 * the label around it keeps the whole control at the standard control height.
 */
export function Checkbox({
  label,
  checked,
  onChange,
  disabled = false,
  className = "",
  name,
  value,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  className?: string;
  name?: string;
  value?: string;
}) {
  const id = useId();
  return (
    <label className={"check" + (className ? " " + className : "")} htmlFor={id}>
      <input
        id={id}
        type="checkbox"
        name={name}
        value={value}
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span>{label}</span>
    </label>
  );
}
