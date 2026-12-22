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
 * Treinta círculos trazados a mano para encerrar lo elegido en el cuaderno. Cada vez que se elige
 * una, le toca uno al azar (nunca el mismo que tenía), así no hay dos iguales seguidos.
 * Se calculan una sola vez y de forma determinista, para que el servidor y el
 * navegador dibujen lo mismo al cargar.
 */
function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const LOOP_VARIANTS = 30;

function wordLoop(i: number): string {
  const rnd = seeded(i * 7919 + 101);
  const rx = 90 + rnd() * 8;
  const ry = 17 + rnd() * 5;
  const tilt = (rnd() - 0.5) * 0.12;
  const start = rnd() * Math.PI * 2;
  // Cuánto da la vuelta: menos de 1 queda abierto, más de 1 se pasa del cierre.
  const sweep = Math.PI * 2 * (0.93 + rnd() * 0.37);
  const wobble = 0.03 + rnd() * 0.05;
  const flare = 0.02 + rnd() * 0.08; // la vuelta final se abre un poco
  const tail = i % 3 === 2; // algunos rematan con una colita hacia afuera
  const steps = 16;
  const pts: [number, number][] = [];
  for (let k = 0; k <= steps; k++) {
    const t = k / steps;
    const ang = start + sweep * t;
    const r = 1 + wobble * Math.sin(ang * 3 + i) + t * flare + (tail && k === steps ? 0.18 : 0);
    const x = rx * r * Math.cos(ang);
    const y = ry * r * Math.sin(ang);
    pts.push([100 + x * Math.cos(tilt) - y * Math.sin(tilt), 22 + x * Math.sin(tilt) + y * Math.cos(tilt)]);
  }
  let d = `M${pts[0]![0].toFixed(1)} ${pts[0]![1].toFixed(1)}`;
  for (let k = 0; k < pts.length - 1; k++) {
    const p0 = pts[Math.max(0, k - 1)]!;
    const p1 = pts[k]!;
    const p2 = pts[k + 1]!;
    const p3 = pts[Math.min(pts.length - 1, k + 2)]!;
    d += ` C${(p1[0] + (p2[0] - p0[0]) / 6).toFixed(1)} ${(p1[1] + (p2[1] - p0[1]) / 6).toFixed(1)} ${(p2[0] - (p3[0] - p1[0]) / 6).toFixed(1)} ${(p2[1] - (p3[1] - p1[1]) / 6).toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return d;
}

const WORD_LOOPS = Array.from({ length: LOOP_VARIANTS }, (_, i) => wordLoop(i));

/** Otro círculo al azar, distinto del que la palabra tenía. */
function nextLoop(previous: number | undefined): number {
  const n = Math.floor(Math.random() * (WORD_LOOPS.length - 1));
  return previous === undefined || n < previous ? n : n + 1;
}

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
  // El círculo de cada palabra y cuántas veces se ha trazado (para volver a dibujarlo).
  // Al cargar, la elegida lleva el primero: así el servidor y el navegador coinciden.
  const [loops, setLoops] = useState<Record<string, { loop: number; drawn: number }>>(() => ({
    [selected]: { loop: 0, drawn: 1 },
  }));
  return (
    <fieldset className="min-w-0">
      <legend className="font-bold text-text">{legend}</legend>
      <div ref={ref} className="written" style={{ paddingTop: pad }}>
        {options.map((o) => {
          const mark = loops[o.value];
          return (
            <label key={o.value} className="written-word">
              <input
                type="radio"
                name={name}
                value={o.value}
                defaultChecked={o.value === selected}
                onChange={() => {
                  // El azar se saca aquí, en el evento, y no dentro de setLoops (que debe ser puro).
                  const loop = nextLoop(mark?.loop);
                  setLoops((all) => ({ ...all, [o.value]: { loop, drawn: (all[o.value]?.drawn ?? 0) + 1 } }));
                  onChange?.(o.value);
                }}
              />
              {/* key: al volver a elegirla, el trazo nuevo se dibuja desde cero. */}
              <svg key={mark?.drawn ?? 0} className="ink-loop" viewBox="0 0 200 44" preserveAspectRatio="none" aria-hidden focusable="false">
                <path pathLength={1} d={WORD_LOOPS[mark?.loop ?? 0]} />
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
