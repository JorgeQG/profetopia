"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

export interface NotebookPage {
  title: string;
  hint?: string;
  content: ReactNode;
  /** Lo que el cuaderno anota a mano en el margen después de responder esta hoja. */
  note?: (form: FormData) => string | null;
}

type Anim = "turn" | "return" | "under" | null;

/**
 * Formulario en hojas de cuaderno. Al avanzar, la hoja se despega, se curva hacia la
 * espiral y pasa al otro lado (se ve su reverso), proyectando sombra sobre la que
 * aparece. Lo respondido queda escrito a mano en el margen de la hoja siguiente.
 * El cuaderno mide siempre lo mismo (la hoja más alta).
 *
 * Va dentro de un <form> que pone el padre; aquí solo se navega y se valida.
 * Accesibilidad: las hojas que no se ven quedan `inert`, el número de hoja se
 * anuncia y el foco pasa al título de la hoja nueva. Con prefers-reduced-motion
 * todo cambia al instante (globals.css).
 */
export function Notebook({
  pages,
  submit,
  label,
  opening,
}: {
  pages: readonly NotebookPage[];
  submit: ReactNode;
  label: string;
  /** Nota a mano de la primera hoja (las siguientes muestran lo respondido). */
  opening?: string;
}) {
  const [current, setCurrent] = useState(0);
  const [anims, setAnims] = useState<Record<number, Anim>>({});
  const [reveal, setReveal] = useState<number | null>(null);
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [groupError, setGroupError] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const stack = useRef<HTMLDivElement>(null);
  const sheets = useRef<(HTMLDivElement | null)[]>([]);
  const headings = useRef<(HTMLHeadingElement | null)[]>([]);
  const last = pages.length - 1;

  // Alto fijo: el de la hoja más alta, medido sin estirar. Así el cuaderno no cambia
  // de tamaño al elegir ni al dar vuelta la hoja, y la página no se mueve.
  useLayoutEffect(() => {
    const box = stack.current;
    if (!box) return;
    const fit = () => {
      let max = 0;
      for (const sheet of sheets.current) {
        if (!sheet) continue;
        const body = sheet.querySelector<HTMLElement>("[data-nb-body]");
        const nav = sheet.querySelector<HTMLElement>("[data-nb-nav]");
        const cs = getComputedStyle(sheet);
        const h =
          (body?.offsetHeight ?? 0) + (nav?.offsetHeight ?? 0) + 28 + parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
        max = Math.max(max, h);
      }
      box.style.height = `${Math.ceil(max)}px`;
    };
    fit();
    const ro = new ResizeObserver(fit);
    for (const sheet of sheets.current) {
      sheet?.querySelectorAll("[data-nb-body], [data-nb-nav]").forEach((el) => ro.observe(el));
    }
    return () => ro.disconnect();
  }, []);

  function validate(index: number): boolean {
    const sheet = sheets.current[index];
    if (!sheet) return true;
    for (const group of sheet.querySelectorAll<HTMLFieldSetElement>("fieldset[data-min-one]")) {
      if (group.disabled || group.offsetParent === null) continue;
      const boxes = group.querySelectorAll<HTMLInputElement>("input[type=checkbox]");
      if (boxes.length && ![...boxes].some((b) => b.checked)) {
        setGroupError(group.dataset.minOne ?? "Marca al menos una opción.");
        boxes[0]!.focus();
        return false;
      }
    }
    for (const el of sheet.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input, textarea")) {
      if (!el.checkValidity()) {
        el.reportValidity();
        return false;
      }
    }
    setGroupError(null);
    return true;
  }

  function go(to: number) {
    if (to === current || to < 0 || to > last) return;
    if (to > current) {
      for (let i = current; i < to; i++) {
        if (!validate(i)) return;
      }
      const form = root.current?.closest("form");
      if (form) {
        const fd = new FormData(form);
        const next: Record<number, string> = {};
        pages.forEach((p, i) => {
          const n = i < to ? p.note?.(fd) : null;
          if (n) next[i] = n;
        });
        setNotes(next);
      }
      const turning: Record<number, Anim> = {};
      for (let i = current; i < to; i++) turning[i] = "turn";
      setAnims(turning);
      setReveal(to);
    } else {
      const returning: Record<number, Anim> = {};
      returning[to] = "return";
      // La hoja que se tapa sigue a la vista mientras la otra baja encima.
      returning[current] = "under";
      setAnims(returning);
      setReveal(null);
    }
    setGroupError(null);
    setCurrent(to);
    window.setTimeout(() => headings.current[to]?.focus({ preventScroll: true }), 40);
    // En el teléfono, el título de la hoja nueva queda a la vista.
    const top = root.current?.getBoundingClientRect().top ?? 0;
    if (top < 0) root.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const earlierNotes = Object.entries(notes)
    .filter(([i]) => Number(i) < current)
    .map(([, n]) => n);

  return (
    <div
      ref={root}
      className="notebook"
      role="group"
      aria-label={label}
      onKeyDown={(e) => {
        // Enter en un campo de una hoja intermedia da vuelta la hoja en vez de enviar.
        const t = e.target as HTMLElement;
        if (e.key === "Enter" && current < last && t.tagName === "INPUT") {
          e.preventDefault();
          go(current + 1);
        }
      }}
    >
      <p className="sr-only" aria-live="polite">
        Hoja {current + 1} de {pages.length}: {pages[current]!.title}
      </p>
      <div ref={stack} className="notebook-stack">
        {pages.map((page, i) => {
          const state = i < current ? "past" : i === current ? "current" : "future";
          return (
            <div
              key={page.title}
              ref={(el) => {
                sheets.current[i] = el;
              }}
              className="sheet"
              data-state={state}
              data-anim={anims[i] ?? undefined}
              data-reveal={reveal === i ? "true" : undefined}
              inert={state !== "current"}
              aria-hidden={state !== "current"}
              onAnimationEnd={(e) => {
                if (e.target === e.currentTarget) setAnims((a) => ({ ...a, [i]: null }));
              }}
            >
              <div className="sheet-back" aria-hidden />
              <div className="sheet-shadow" aria-hidden />
              <div className="sheet-front relative">
                <div data-nb-body>
                <div className="notes-strip mb-2" aria-label={i === 0 ? undefined : "Lo que respondiste"}>
                  {i === 0 && opening && <p className="margin-note">{opening}</p>}
                  {i === current &&
                    earlierNotes.map((n, k) => (
                      <p key={`${k}-${n}`} className={`margin-note ${k === earlierNotes.length - 1 ? "writing" : ""}`}>
                        {n}
                      </p>
                    ))}
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <h2
                    ref={(el) => {
                      headings.current[i] = el;
                    }}
                    tabIndex={-1}
                    className="font-display text-2xl leading-tight font-bold text-ink-strong outline-none sm:text-3xl"
                  >
                    {page.title}
                  </h2>
                  <span className="shrink-0 font-display text-lg font-bold text-muted" aria-hidden>
                    {i + 1}/{pages.length}
                  </span>
                </div>
                {page.hint && <p className="mt-1 text-muted">{page.hint}</p>}

                <div className="mt-5 space-y-6">{page.content}</div>

                {i === current && groupError && (
                  <p role="alert" className="mt-5 font-bold text-danger">
                    {groupError}
                  </p>
                )}

                </div>

                <div data-nb-nav className="mt-auto flex flex-wrap items-center gap-3 pt-7">
                  {i > 0 && (
                    <button type="button" className="btn btn-secondary" onClick={() => go(i - 1)}>
                      Hoja anterior
                    </button>
                  )}
                  {i < last ? (
                    <button type="button" className="btn btn-primary grow sm:grow-0" onClick={() => go(i + 1)}>
                      Dar vuelta la hoja
                    </button>
                  ) : (
                    submit
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

    </div>
  );
}
