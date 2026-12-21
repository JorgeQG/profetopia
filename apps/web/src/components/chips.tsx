import type { ReactNode } from "react";

export interface ChipOption {
  value: string;
  label: ReactNode;
  disabled?: boolean;
}

/** Grupo de chips de elección única (radio) o múltiple (checkbox). Sin select nativo. */
export function ChipGroup({
  legend,
  name,
  options,
  selected,
  multiple = false,
  minOneMessage,
  className = "",
  hint,
}: {
  legend: string;
  name: string;
  options: readonly ChipOption[];
  selected: string | readonly string[] | null;
  multiple?: boolean;
  /** Solo para múltiple: exige al menos una casilla al avanzar de hoja. */
  minOneMessage?: string;
  className?: string;
  hint?: string;
}) {
  const isSelected = (v: string) => (Array.isArray(selected) ? selected.includes(v) : selected === v);
  return (
    <fieldset className={className} data-min-one={multiple && minOneMessage ? minOneMessage : undefined}>
      <legend className="mb-1 font-bold text-text">{legend}</legend>
      {hint && <p className="mb-2 text-sm text-muted">{hint}</p>}
      <div className="mt-2 flex flex-wrap gap-2">
        {options.map((o) => (
          <label key={o.value} className="chip">
            <input
              type={multiple ? "checkbox" : "radio"}
              name={name}
              value={o.value}
              defaultChecked={isSelected(o.value)}
              disabled={o.disabled}
            />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
