"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { InkLoop } from "./chips";

/*
 * Controles compactos del cuaderno. Todos son radios o casillas nativas por dentro
 * (el formulario los lee tal cual, Tab y flechas funcionan); cambia solo cómo se ven:
 * cada pregunta ocupa una línea, para que las tres hojas midan lo mismo.
 */

export interface Option {
  value: string;
  label: ReactNode;
}

/** Fila que se desliza de lado. La opción elegida queda a la vista al abrir. */
export function ScrollChips({
  legend,
  name,
  options,
  selected,
}: {
  legend: string;
  name: string;
  options: readonly Option[];
  selected: string;
}) {
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = row.current?.querySelector<HTMLElement>("label:has(input:checked)");
    const box = row.current;
    if (el && box) box.scrollLeft = el.offsetLeft - box.clientWidth / 2 + el.clientWidth / 2;
  }, []);
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1 font-bold text-text">{legend}</legend>
      <div ref={row} className="hscroll">
        {options.map((o) => (
          <label key={o.value} className="chip shrink-0">
            <input
              type="radio"
              name={name}
              value={o.value}
              defaultChecked={o.value === selected}
              onChange={(e) => e.currentTarget.closest("label")?.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" })}
            />
            <InkLoop />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Selector segmentado: 2 a 4 opciones cortas en una línea. */
export function Segmented({
  legend,
  name,
  options,
  selected,
  onChange,
}: {
  legend: string;
  name: string;
  options: readonly Option[];
  selected: string;
  onChange?: (value: string) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-1 font-bold text-text">{legend}</legend>
      <div className="seg" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
        {options.map((o) => (
          <label key={o.value} className="seg-item">
            <input
              type="radio"
              name={name}
              value={o.value}
              defaultChecked={o.value === selected}
              onChange={() => onChange?.(o.value)}
            />
            <InkLoop />
            <span>{o.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Contador con − y +. Manda su valor en un input oculto. */
export function Stepper({
  label,
  name,
  min,
  max,
  initial,
  unit,
}: {
  label: string;
  name: string;
  min: number;
  max: number;
  initial: number;
  unit: (n: number) => string;
}) {
  const [n, setN] = useState(initial);
  const id = useId();
  return (
    <div className="flex items-center justify-between gap-3">
      <span id={id} className="font-bold text-text">
        {label}
      </span>
      <div className="stepper" role="group" aria-labelledby={id}>
        <button type="button" aria-label={`Menos ${label.toLowerCase()}`} disabled={n <= min} onClick={() => setN(n - 1)}>
          −
        </button>
        <output aria-live="polite" className="min-w-20 text-center font-bold text-ink-strong">
          {unit(n)}
        </output>
        <button type="button" aria-label={`Más ${label.toLowerCase()}`} disabled={n >= max} onClick={() => setN(n + 1)}>
          +
        </button>
        <input type="hidden" name={name} value={n} />
      </div>
    </div>
  );
}

/** Interruptor de sí o no (una casilla por dentro). */
export function Toggle({
  name,
  value,
  label,
  hint,
  defaultChecked,
}: {
  name: string;
  value: string;
  label: string;
  hint?: string;
  defaultChecked: boolean;
}) {
  return (
    <label className="toggle">
      <span className="min-w-0">
        <span className="block font-bold text-text">{label}</span>
        {hint && <span className="block text-sm text-muted">{hint}</span>}
      </span>
      <input type="checkbox" role="switch" name={name} value={value} defaultChecked={defaultChecked} />
      <span className="toggle-track" aria-hidden />
    </label>
  );
}

/**
 * Comuna: un botón que abre una hoja con buscador (dialog nativo: Esc cierra).
 * Los radios viven dentro del dialog, que está dentro del form, así que se envían igual.
 */
export function AreaPicker({
  name,
  areas,
  selected,
  disabled,
  disabledText,
}: {
  name: string;
  areas: readonly { code: string; name: string }[];
  selected: string;
  disabled: boolean;
  disabledText: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [value, setValue] = useState(selected);
  const [query, setQuery] = useState("");
  const current = areas.find((a) => a.code === value);
  const norm = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const shown = areas.filter((a) => norm(a.name).includes(norm(query)));
  const titleId = useId();

  return (
    <div>
      <p className="mb-1 font-bold text-text">Comuna</p>
      <button
        type="button"
        className="picker-btn"
        disabled={disabled}
        aria-haspopup="dialog"
        onClick={() => {
          setQuery("");
          dialog.current?.showModal();
        }}
      >
        <span className="min-w-0 truncate">{disabled ? disabledText : (current?.name ?? "Elegir comuna")}</span>
        {!disabled && <span aria-hidden className="text-ink">Cambiar</span>}
      </button>
      {/* Sin comuna enviada cuando no hace falta (online). */}
      <dialog
        ref={dialog}
        className="area-dialog"
        aria-labelledby={titleId}
        onClick={(e) => {
          if (e.target === e.currentTarget) dialog.current?.close();
        }}
      >
        <div className="flex items-center justify-between gap-3">
          <h3 id={titleId} className="font-display text-2xl font-bold text-ink-strong">
            ¿En qué comuna?
          </h3>
          <button type="button" className="btn btn-secondary min-h-11 px-3" onClick={() => dialog.current?.close()}>
            Listo
          </button>
        </div>
        <label className="field mt-4">
          <span>Buscar comuna</span>
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} autoComplete="off" />
        </label>
        <div className="mt-3 flex-1 overflow-y-auto" role="radiogroup" aria-label="Comunas">
          {shown.length === 0 && <p className="p-3 text-muted">No hay comunas con ese nombre en la Región Metropolitana.</p>}
          {areas.map((a) => (
            <label key={a.code} className="area-option" hidden={!shown.includes(a)}>
              <input
                type="radio"
                name={name}
                value={a.code}
                checked={a.code === value}
                disabled={disabled}
                onChange={() => {
                  setValue(a.code);
                  dialog.current?.close();
                }}
              />
              {a.name}
            </label>
          ))}
        </div>
      </dialog>
    </div>
  );
}
