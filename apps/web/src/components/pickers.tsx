"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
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

/*
 * Las tres maneras de cerrar el círculo a mano. Cada palabra las usa en orden:
 * la 1.ª vez que se elige, la 1; la siguiente, la 2; luego la 3, y vuelve a la 1.
 */
const WORD_LOOPS = [
  // Se pasa del punto de partida y sigue un trecho por encima.
  "M14 27 C6 12 60 3 108 5 C160 7 197 13 194 26 C191 39 140 43 92 41 C44 39 4 33 8 20 C11 11 40 6 70 6",
  // No alcanza a cerrar: queda una abertura arriba a la izquierda.
  "M42 5 C90 0 170 2 192 15 C204 28 165 42 100 42 C42 42 4 36 5 23 C6 16 10 12 19 9",
  // Cierra y remata con una colita hacia afuera, arriba a la derecha.
  "M190 14 C170 3 60 1 24 8 C2 14 2 34 40 40 C90 46 170 42 192 30 C200 22 196 12 178 6 C188 2 198 -2 206 -7",
] as const;

/** Renglones del cuaderno: 32 px entre líneas; la primera cae a 24 px del borde de la hoja (globals.css: .sheet). */
const RULE_STEP = 32;
const RULE_ROW_TOP = 24;

/**
 * Corre el bloque hacia abajo lo justo para que cada fila de palabras quede apoyada
 * en un renglón de la hoja, por mucho que cambie lo de arriba (título, fuentes).
 */
function useOnTheRules() {
  const ref = useRef<HTMLDivElement>(null);
  const [pad, setPad] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    const sheet = el?.closest<HTMLElement>(".sheet");
    if (!el || !sheet) return;
    const measure = () => {
      let top = 0;
      let n: HTMLElement | null = el;
      while (n && n !== sheet) {
        top += n.offsetTop;
        n = n.offsetParent as HTMLElement | null;
      }
      if (n === sheet) setPad((((RULE_ROW_TOP - top) % RULE_STEP) + RULE_STEP) % RULE_STEP);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el.closest("[data-nb-body]") ?? sheet);
    void document.fonts?.ready.then(measure);
    return () => ro.disconnect();
  }, []);
  return { ref, pad };
}

/**
 * Elección única escrita a mano sobre los renglones, sin caja de campo: la palabra
 * elegida queda encerrada en un círculo de tinta. Por dentro son radios nativos.
 */
export function WrittenChoice({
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
  const { ref, pad } = useOnTheRules();
  // Cuántas veces se ha elegido cada palabra: decide cuál de los 3 cierres le toca.
  const [times, setTimes] = useState<Record<string, number>>(() => ({ [selected]: 1 }));
  return (
    <fieldset className="min-w-0">
      <legend className="font-bold text-text">{legend}</legend>
      <div ref={ref} className="written" style={{ paddingTop: pad }}>
        {options.map((o) => {
          const n = times[o.value] ?? 0;
          return (
            <label key={o.value} className="written-word">
              <input
                type="radio"
                name={name}
                value={o.value}
                defaultChecked={o.value === selected}
                onChange={() => {
                  setTimes((t) => ({ ...t, [o.value]: (t[o.value] ?? 0) + 1 }));
                  onChange?.(o.value);
                }}
              />
              {/* key: al volver a elegirla, el trazo nuevo se dibuja desde cero. */}
              <svg key={n} className="ink-loop" viewBox="0 0 200 44" preserveAspectRatio="none" aria-hidden focusable="false">
                <path pathLength={1} d={WORD_LOOPS[Math.max(0, n - 1) % WORD_LOOPS.length]} />
              </svg>
              {o.label}
            </label>
          );
        })}
      </div>
    </fieldset>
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
  const labelId = useId();
  const { ref, pad } = useOnTheRules();

  return (
    <div>
      <p id={labelId} className="font-bold text-text">
        Comuna
      </p>
      {/* Escrita en la hoja como las demás respuestas; al tocarla se abre el buscador. */}
      <div ref={ref} className="written" style={{ paddingTop: pad }}>
        <button
          type="button"
          className="written-word written-pick"
          disabled={disabled}
          aria-haspopup="dialog"
          aria-describedby={labelId}
          onClick={() => {
            setQuery("");
            dialog.current?.showModal();
          }}
        >
          <span className="min-w-0 truncate">{disabled ? disabledText : (current?.name ?? "elegir comuna")}</span>
          {!disabled && <span className="written-pick-hint">cambiar</span>}
        </button>
      </div>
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
