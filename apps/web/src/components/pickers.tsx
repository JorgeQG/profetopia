"use client";

import { useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";

/*
 * Controles compactos del cuaderno. Todos son radios o casillas nativas por dentro
 * (el formulario los lee tal cual, Tab y flechas funcionan); cambia solo cómo se ven:
 * cada pregunta ocupa una línea, para que las tres hojas midan lo mismo.
 */

export interface Option {
  value: string;
  label: ReactNode;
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
 * El círculo de tinta de cada opción. Al cargar, lo ya elegido lleva el primero (así
 * el servidor y el navegador dibujan lo mismo); cada vez que se elige algo, le toca
 * otro al azar. `drawn` cambia en cada elección para que el trazo se dibuje de nuevo.
 */
function useInkMarks(selected: string) {
  const [marks, setMarks] = useState<Record<string, { loop: number; drawn: number }>>(() => ({
    [selected]: { loop: 0, drawn: 1 },
  }));
  function pick(value: string) {
    // El azar se saca aquí, en el evento, y no dentro de setMarks (que debe ser puro).
    const loop = nextLoop(marks[value]?.loop);
    setMarks((all) => ({ ...all, [value]: { loop, drawn: (all[value]?.drawn ?? 0) + 1 } }));
  }
  return { mark: (value: string) => marks[value], pick };
}

function InkMark({ mark }: { mark: { loop: number; drawn: number } | undefined }) {
  return (
    <svg key={mark?.drawn ?? 0} className="ink-loop" viewBox="0 0 200 44" preserveAspectRatio="none" aria-hidden focusable="false">
      <path pathLength={1} d={WORD_LOOPS[mark?.loop ?? 0]} />
    </svg>
  );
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
  const ink = useInkMarks(selected);
  return (
    <fieldset className="min-w-0">
      <legend className="font-bold text-text">{legend}</legend>
      <div ref={ref} className="written" style={{ paddingTop: pad }}>
        {options.map((o) => (
          <label key={o.value} className="written-word">
            <input
              type="radio"
              name={name}
              value={o.value}
              defaultChecked={o.value === selected}
              onChange={() => {
                ink.pick(o.value);
                onChange?.(o.value);
              }}
            />
            <InkMark mark={ink.mark(o.value)} />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

const WEEKDAY_INITIALS = ["L", "M", "M", "J", "V", "S", "D"] as const;
const MONTHS = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
] as const;

function isoParts(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(y!, m! - 1, d!));
  return { day: d!, month: m! - 1, mondayIndex: (date.getUTCDay() + 6) % 7, date };
}

const monthOf = (iso: string) => iso.slice(0, 7);

type DayCell =
  | { kind: "blank"; key: string }
  | { kind: "past"; iso: string; day: number }
  | { kind: "later"; iso: string; day: number }
  | { kind: "day"; iso: string; day: number; label: string };

/** Las celdas de un mes en 6 semanas fijas (lunes primero), para que el post-it no cambie de alto. */
function monthCells(month: string, selectable: Map<string, string>, first: string): DayCell[] {
  const [y, m] = month.split("-").map(Number);
  const lead = isoParts(`${month}-01`).mondayIndex;
  const length = new Date(Date.UTC(y!, m!, 0)).getUTCDate();
  const cells: DayCell[] = Array.from({ length: lead }, (_, i) => ({ kind: "blank", key: `b${i}` }));
  for (let d = 1; d <= length; d++) {
    const iso = `${month}-${String(d).padStart(2, "0")}`;
    const label = selectable.get(iso);
    if (label) cells.push({ kind: "day", iso, day: d, label });
    else if (iso < first) cells.push({ kind: "past", iso, day: d });
    else cells.push({ kind: "later", iso, day: d });
  }
  while (cells.length < 42) cells.push({ kind: "blank", key: `a${cells.length}` });
  return cells;
}

function monthTitle(month: string, firstYear: number) {
  const [y, m] = month.split("-").map(Number);
  return `${MONTHS[m! - 1]}${y !== firstYear ? ` ${y}` : ""}`;
}

/** Una hoja del post-it: el nombre del mes, las iniciales y los días. Sin radios si solo se está doblando. */
function PostItSheet({
  month,
  cells,
  title,
  name,
  value,
  ink,
  onPick,
  nav,
}: {
  month: string;
  cells: DayCell[];
  title: string;
  name?: string;
  value: string;
  ink: ReturnType<typeof useInkMarks>;
  onPick?: (iso: string) => void;
  nav?: ReactNode;
}) {
  const live = Boolean(name && onPick);
  return (
    <div className="postit-sheet" data-month={month}>
      <div className="postit-head">
        {nav}
        <p className="postit-month">{title}</p>
      </div>
      <div className="postit-grid">
        {WEEKDAY_INITIALS.map((w, i) => (
          <span key={i} className="postit-weekday" aria-hidden>
            {w}
          </span>
        ))}
        {cells.map((c) => {
          if (c.kind === "blank") return <span key={c.key} aria-hidden />;
          if (c.kind === "past") {
            return (
              <span key={c.iso} className="postit-day postit-past" aria-hidden>
                {c.day}
                <svg viewBox="0 0 20 24" preserveAspectRatio="none" focusable="false">
                  <path d="M2 3 C8 10 13 16 19 22 M18 2 C12 9 7 15 2 23" />
                </svg>
              </span>
            );
          }
          if (c.kind === "later") {
            return (
              <span key={c.iso} className="postit-day postit-later" aria-hidden>
                {c.day}
              </span>
            );
          }
          if (!live) {
            return (
              <span key={c.iso} className={`written-word postit-day ${c.iso === value ? "is-picked" : ""}`} aria-hidden>
                {c.iso === value && <InkMark mark={ink.mark(c.iso)} />}
                {c.day}
              </span>
            );
          }
          return (
            <label key={c.iso} className="written-word postit-day">
              <input type="radio" name={name} value={c.iso} checked={c.iso === value} onChange={() => onPick?.(c.iso)} />
              <InkMark mark={ink.mark(c.iso)} />
              <span aria-hidden>{c.day}</span>
              <span className="sr-only">{c.label}</span>
            </label>
          );
        })}
      </div>
    </div>
  );
}

/**
 * La fecha como un post-it pegado en la hoja, un mes por hoja del taco. Al pasar al
 * mes siguiente, la hoja de arriba se dobla hacia arriba y se va; al volver, la del
 * mes anterior baja doblándose desde arriba y lo tapa otra vez.
 */
export function PostItCalendar({
  legend,
  name,
  days,
  selected,
}: {
  legend: string;
  name: string;
  /** Días que se pueden elegir, seguidos, como YYYY-MM-DD; `label` es la fecha completa para lectores de pantalla. */
  days: readonly { value: string; label: string }[];
  selected: string;
}) {
  const ink = useInkMarks(selected);
  const [value, setValue] = useState(selected);
  const [shown, setShown] = useState(monthOf(selected));
  // La hoja que se está doblando: "up" se va hacia arriba (avanzar), "down" baja (retroceder).
  const [flip, setFlip] = useState<{ month: string; dir: "up" | "down"; n: number } | null>(null);
  const first = days[0]!.value;
  const firstYear = Number(first.slice(0, 4));
  const selectable = new Map(days.map((d) => [d.value, d.label]));
  const months = [...new Set(days.map((d) => monthOf(d.value)))];
  const at = months.indexOf(shown);

  function go(delta: 1 | -1) {
    const target = months[at + delta];
    if (!target || flip) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setShown(target);
      return;
    }
    if (delta > 0) {
      setFlip({ month: shown, dir: "up", n: Date.now() });
      setShown(target);
    } else {
      setFlip({ month: target, dir: "down", n: Date.now() });
    }
  }

  function done() {
    if (flip?.dir === "down") setShown(flip.month);
    setFlip(null);
  }

  const pick = (iso: string) => {
    ink.pick(iso);
    setValue(iso);
  };

  const nav = (
    <>
      <button type="button" className="postit-arrow" aria-label="Mes anterior" disabled={at <= 0 || Boolean(flip)} onClick={() => go(-1)}>
        <svg viewBox="0 0 24 24" aria-hidden focusable="false"><path d="M15 4 C11 8 8 11 7 12 C9 14 12 17 15.5 20" /></svg>
      </button>
      <button
        type="button"
        className="postit-arrow postit-arrow-next"
        aria-label="Mes siguiente"
        disabled={at >= months.length - 1 || Boolean(flip)}
        onClick={() => go(1)}
      >
        <svg viewBox="0 0 24 24" aria-hidden focusable="false"><path d="M9 4 C13 8 16 11 17 12 C15 14 12 17 8.5 20" /></svg>
      </button>
    </>
  );

  return (
    <fieldset className="min-w-0">
      <legend className="font-bold text-text">{legend}</legend>
      {/* El día elegido viaja en el formulario aunque su mes no esté a la vista. */}
      {monthOf(value) !== shown && <input type="hidden" name={name} value={value} />}
      <div className="postit">
        <p className="sr-only" aria-live="polite">
          {monthTitle(shown, firstYear)}
        </p>
        <PostItSheet
          month={shown}
          cells={monthCells(shown, selectable, first)}
          title={monthTitle(shown, firstYear)}
          name={name}
          value={value}
          ink={ink}
          onPick={pick}
          nav={nav}
        />
        {flip && (
          <div key={flip.n} className="postit-flip" data-dir={flip.dir} onAnimationEnd={(e) => e.target === e.currentTarget && done()} aria-hidden>
            <PostItSheet
              month={flip.month}
              cells={monthCells(flip.month, selectable, first)}
              title={monthTitle(flip.month, firstYear)}
              value={value}
              ink={ink}
              nav={<span className="postit-arrow-space" />}
            />
          </div>
        )}
      </div>
    </fieldset>
  );
}

/**
 * La hora como un reloj dibujado a mano: las horas de 9 a 20 alrededor de la esfera
 * (de 13 a 20 en el lugar de la 1 a las 8) y una aguja que se traza hasta la elegida.
 * En el orden del documento van de la más temprana a la más tarde, así las flechas
 * del teclado recorren el día.
 */
export function WrittenClock({
  legend,
  name,
  times,
  selected,
}: {
  legend: string;
  name: string;
  /** Horas en punto, "HH:00". */
  times: readonly string[];
  selected: string;
}) {
  const ink = useInkMarks(selected);
  const [current, setCurrent] = useState(selected);
  const hourOf = (t: string) => Number(t.slice(0, 2));
  const at = (t: string, r: number) => {
    const a = ((hourOf(t) % 12) / 12) * Math.PI * 2;
    // Redondeado: el servidor y el navegador deben escribir el mismo número.
    return { x: Math.round((50 + r * Math.sin(a)) * 100) / 100, y: Math.round((50 - r * Math.cos(a)) * 100) / 100 };
  };
  const tip = at(current, 27);
  const h = hourOf(current);
  return (
    <fieldset className="min-w-0">
      <legend className="font-bold text-text">
        {legend}
        <span className="written-clock-note" aria-hidden>
          a las {h}:00 {h < 12 ? "de la mañana" : h < 20 ? "de la tarde" : "de la noche"}
        </span>
      </legend>
      <div className="written-clock-wrap">
        <div className="written-clock">
          <svg className="written-clock-face" viewBox="0 0 100 100" aria-hidden focusable="false">
            <path d="M50 4 C76 3.5 96.5 23 96 50.5 C95.5 77 75 96.5 49 96 C23 95.5 3.5 75.5 4 49 C4.5 25 23 5 52 4.5 C59 4.5 64 6 67 7.5" />
            <circle cx="50" cy="50" r="1.8" />
          </svg>
          <svg key={current} className="written-clock-hand" viewBox="0 0 100 100" aria-hidden focusable="false">
            <path pathLength={1} d={`M50 50 L${tip.x.toFixed(1)} ${tip.y.toFixed(1)}`} />
          </svg>
          {times.map((t) => {
            const p = at(t, 39);
            return (
              <label key={t} className="written-word written-clock-hour" style={{ left: `${p.x}%`, top: `${p.y}%` }}>
                <input
                  type="radio"
                  name={name}
                  value={t}
                  defaultChecked={t === selected}
                  onChange={() => {
                    ink.pick(t);
                    setCurrent(t);
                  }}
                />
                <InkMark mark={ink.mark(t)} />
                <span aria-hidden>{hourOf(t)}</span>
                <span className="sr-only">{t}</span>
              </label>
            );
          })}
        </div>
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
