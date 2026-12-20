import type { ReactNode } from "react";

interface Option {
  value: string;
  label: ReactNode;
}

export function ChipGroup({
  legend,
  name,
  options,
  selected,
  className = "",
}: {
  legend: string;
  name: string;
  options: readonly Option[];
  selected: string | null;
  className?: string;
}) {
  return (
    <fieldset className={className}>
      <legend className="mb-2 text-sm font-bold text-muted">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <label key={o.value} className="chip relative">
            <input type="radio" name={name} value={o.value} defaultChecked={o.value === selected} />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
