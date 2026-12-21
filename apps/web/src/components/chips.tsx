import type { ReactNode } from "react";

export interface ChipOption {
  value: string;
  label: ReactNode;
  disabled?: boolean;
}

/**
 * Trazo a mano que encierra lo elegido. Solo se ve dentro del cuaderno (globals.css:
 * .ink-loop); pathLength=1 permite dibujarlo con stroke-dashoffset.
 */
export function InkLoop() {
  return (
    <svg className="ink-loop" viewBox="0 0 200 44" preserveAspectRatio="none" aria-hidden focusable="false">
      <path
        pathLength={1}
        d="M12 24 C8 9 52 3 104 4 C158 5 196 11 194 24 C192 37 146 42 96 40 C46 38 5 33 9 19 C12 10 36 6 64 6"
      />
    </svg>
  );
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
            <InkLoop />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
