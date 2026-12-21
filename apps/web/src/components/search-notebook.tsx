"use client";

import { useRouter } from "next/navigation";
import { useTransition, ViewTransition, type FormEvent } from "react";
import {
  ALLOWED_DURATIONS,
  LEVELS,
  MODALITIES,
  MODALITY_LABELS,
  PARTY_SIZE_LIMIT,
  SUBJECTS,
  type Modality,
} from "@profetopia/shared";
import { ChipGroup, InkLoop } from "./chips";
import { Notebook } from "./notebook";
import { TIMES, type DayOption, type SearchInput } from "@/lib/search-params";

const subjectName = new Map(SUBJECTS.map((s) => [s.code as string, s.name]));
const levelName = new Map(LEVELS.map((l) => [l.code as string, l.name]));

/**
 * El cuaderno de búsqueda. Al enviar, la navegación a /buscar va dentro de una
 * transición de React: el cuaderno (ViewTransition "cuaderno-busqueda") se
 * transforma en el resumen de la búsqueda y los resultados suben a su lugar.
 */
export function SearchNotebook({
  input,
  days,
  areas,
}: {
  input: SearchInput;
  days: readonly DayOption[];
  areas: readonly { code: string; name: string }[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const areaName = new Map(areas.map((a) => [a.code, a.name]));

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const q = new URLSearchParams();
    for (const [k, v] of fd) {
      if (k === "comuna" && fd.get("modalidad") === "online") continue;
      q.append(k, String(v));
    }
    startTransition(() => router.push(`/buscar?${q.toString()}`));
  }

  return (
    <ViewTransition name="cuaderno-busqueda" share="morph" default="none">
      <form onSubmit={onSubmit} aria-label="Buscar profesor" aria-busy={pending}>
        <Notebook
          label="Buscar profesor en tres hojas"
          pages={[
            {
              title: "¿Qué quieres aprender?",
              tab: "Qué",
              hint: "La materia y el nivel del alumno.",
              note: (f) => {
                const s = subjectName.get(String(f.get("materia")));
                const l = levelName.get(String(f.get("nivel")));
                return s ? `${s}${l ? `, ${l.toLowerCase()}` : ""}${f.get("nee") ? " · NEE" : ""}` : null;
              },
              content: (
                <>
                  <ChipGroup
                    legend="Materia"
                    name="materia"
                    selected={input.subject}
                    options={SUBJECTS.map((s) => ({ value: s.code, label: s.name }))}
                  />
                  <ChipGroup
                    legend="Nivel"
                    name="nivel"
                    selected={input.level}
                    options={LEVELS.map((l) => ({ value: l.code, label: l.name }))}
                  />
                  <fieldset>
                    <legend className="mb-1 font-bold text-text">Necesidades educativas especiales</legend>
                    <p className="mb-2 text-sm text-muted">TDAH, TEA, dislexia u otra. Te mostramos solo profes con experiencia.</p>
                    <label className="chip">
                      <input type="checkbox" name="nee" value="si" defaultChecked={input.nee} />
                      <InkLoop />
                      El alumno necesita apoyo NEE
                    </label>
                  </fieldset>
                </>
              ),
            },
            {
              title: "¿Cómo y para cuántos?",
              tab: "Cómo",
              hint: "Online o presencial, y cuántos alumnos van juntos.",
              note: (f) => {
                const m = String(f.get("modalidad")) as Modality;
                const comuna = m !== "online" ? areaName.get(String(f.get("comuna"))) : null;
                const n = Number(f.get("alumnos"));
                return `${MODALITY_LABELS[m] ?? ""}${comuna ? ` en ${comuna}` : ""} · ${n} ${n === 1 ? "alumno" : "alumnos"} · ${f.get("duracion")} min`;
              },
              content: (
                <>
                  <ChipGroup
                    legend="Modalidad"
                    name="modalidad"
                    selected={input.modality}
                    options={MODALITIES.map((m) => ({ value: m, label: MODALITY_LABELS[m] }))}
                  />
                  <fieldset className="solo-presencial">
                    <legend className="mb-1 font-bold text-text">Comuna</legend>
                    <p className="mb-2 text-sm text-muted">Donde será la clase presencial.</p>
                    <div className="max-h-52 overflow-y-auto rounded-xl border border-paper-line bg-paper/60 p-3">
                      <div className="flex flex-wrap gap-2">
                        {areas.map((a) => (
                          <label key={a.code} className="chip">
                            <input type="radio" name="comuna" value={a.code} defaultChecked={a.code === (input.area ?? "nunoa")} />
                            <InkLoop />
                            {a.name}
                          </label>
                        ))}
                      </div>
                    </div>
                  </fieldset>
                  <ChipGroup
                    legend="Alumnos en la clase"
                    name="alumnos"
                    selected={String(input.party)}
                    options={Array.from({ length: PARTY_SIZE_LIMIT }, (_, i) => ({ value: String(i + 1), label: String(i + 1) }))}
                  />
                  <ChipGroup
                    legend="Duración"
                    name="duracion"
                    selected={String(input.duration)}
                    options={ALLOWED_DURATIONS.map((d) => ({ value: String(d), label: `${d} min` }))}
                  />
                </>
              ),
            },
            {
              title: "¿Cuándo?",
              tab: "Cuándo",
              hint: "Día y hora de inicio, en hora de Chile.",
              content: (
                <>
                  <ChipGroup
                    legend="Día"
                    name="dia"
                    selected={input.day}
                    options={days.map((d) => ({
                      value: d.value,
                      label: (
                        <span className="flex flex-col leading-tight">
                          <span className="text-xs capitalize">{d.weekday}</span>
                          <span>{d.date}</span>
                        </span>
                      ),
                    }))}
                  />
                  <ChipGroup
                    legend="Hora de inicio"
                    name="hora"
                    selected={input.time}
                    options={TIMES.map((t) => ({ value: t, label: t }))}
                  />
                </>
              ),
            },
          ]}
          submit={
            <button type="submit" className="btn btn-primary grow sm:grow-0" disabled={pending}>
              {pending ? "Buscando profes…" : "Buscar profesores"}
            </button>
          }
        />
      </form>
    </ViewTransition>
  );
}
