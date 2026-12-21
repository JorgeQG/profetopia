"use client";

import { useRef, useState, type ReactNode } from "react";

export interface NotebookPage {
  title: string;
  hint?: string;
  content: ReactNode;
}

/**
 * Formulario en hojas de cuaderno: tres preguntas por hoja y, al avanzar, la hoja
 * se da vuelta hacia arriba (CSS 3D, ver .sheet en globals.css). Va dentro de un
 * <form> que pone el padre; aquí solo se navega y se valida la hoja actual.
 *
 * Accesibilidad: las hojas que no se ven quedan `inert` (fuera del Tab y del lector),
 * el número de hoja se anuncia y el foco pasa al título de la hoja nueva.
 * Con prefers-reduced-motion el cambio es instantáneo.
 */
export function Notebook({
  pages,
  submit,
  label,
}: {
  pages: readonly NotebookPage[];
  /** Botón (o botones) de la última hoja. */
  submit: ReactNode;
  label: string;
}) {
  const [current, setCurrent] = useState(0);
  const [groupError, setGroupError] = useState<string | null>(null);
  const sheets = useRef<(HTMLDivElement | null)[]>([]);
  const headings = useRef<(HTMLHeadingElement | null)[]>([]);
  const last = pages.length - 1;

  function validate(index: number): boolean {
    const sheet = sheets.current[index];
    if (!sheet) return true;
    // Grupos de casillas donde hay que marcar al menos una.
    for (const group of sheet.querySelectorAll<HTMLFieldSetElement>("fieldset[data-min-one]")) {
      if (group.disabled || group.closest("[hidden]")) continue;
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
    if (to > current && !validate(current)) return;
    setGroupError(null);
    setCurrent(to);
    // Después del giro, el foco va al título de la hoja nueva.
    window.setTimeout(() => headings.current[to]?.focus(), 30);
  }

  return (
    <div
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
      <div className="notebook-stack">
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
              inert={state !== "current"}
              aria-hidden={state !== "current"}
            >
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
                <span className="shrink-0 text-sm font-bold text-muted" aria-hidden>
                  {i + 1}/{pages.length}
                </span>
              </div>
              {page.hint && <p className="mt-1 text-muted">{page.hint}</p>}

              <div className="mt-6 space-y-7">{page.content}</div>

              {i === current && groupError && (
                <p role="alert" className="mt-5 font-bold text-danger">
                  {groupError}
                </p>
              )}

              <div className="mt-8 flex flex-wrap items-center gap-3">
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

              <ol className="mt-6 flex gap-2" aria-hidden>
                {pages.map((p, j) => (
                  <li
                    key={p.title}
                    className={`h-1.5 w-8 rounded-full ${j <= current ? "bg-ink" : "bg-paper-line"}`}
                  />
                ))}
              </ol>
            </div>
          );
        })}
      </div>
    </div>
  );
}
