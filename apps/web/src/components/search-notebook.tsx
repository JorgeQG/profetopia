"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, ViewTransition, type FormEvent } from "react";
import {
  ALLOWED_DURATIONS,
  LEVELS,
  MODALITIES,
  MODALITY_LABELS,
  PARTY_SIZE_LIMIT,
  SUBJECTS,
  type Modality,
} from "@profetopia/shared";
import { AreaPicker, ScrollChips, Toggle, WrittenChoice } from "./pickers";
import { Notebook } from "./notebook";
import { TIMES, type DayOption, type SearchInput } from "@/lib/search-params";

const subjectName = new Map(SUBJECTS.map((s) => [s.code as string, s.name]));
/** Como se anota en el cuaderno: corto, para que todas quepan escritas en la hoja. */
const SUBJECT_SHORT: Record<string, string> = {
  lenguaje: "Lenguaje",
  historia: "Historia",
  ciencias: "Ciencias",
};
const LEVEL_SHORT: Record<string, string> = { basica: "Básica", media: "Media", paes: "PAES", universidad: "Universidad" };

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
  const [modality, setModality] = useState<Modality>(input.modality);
  const areaName = new Map(areas.map((a) => [a.code, a.name]));

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const q = new URLSearchParams();
    for (const [k, v] of fd) {
      q.append(k, String(v));
    }
    startTransition(() => router.push(`/buscar?${q.toString()}`));
  }

  return (
    <ViewTransition name="cuaderno-busqueda" share="morph" default="none">
      <form onSubmit={onSubmit} aria-label="Buscar profesor" aria-busy={pending}>
        <Notebook
          label="Buscar profesor en tres hojas"
          opening="Tres preguntas y te muestro quién puede."
          pages={[
            {
              title: "¿Qué quieres aprender?",
              hint: "La materia y el nivel del alumno.",
              note: (f) => {
                const sub = subjectName.get(String(f.get("materia")));
                const l = LEVEL_SHORT[String(f.get("nivel"))];
                return sub ? `${sub}${l ? `, ${l.toLowerCase()}` : ""}${f.get("nee") ? " · NEE" : ""}` : null;
              },
              content: (
                <>
                  <WrittenChoice
                    legend="Materia"
                    name="materia"
                    selected={input.subject}
                    options={SUBJECTS.map((x) => ({ value: x.code, label: SUBJECT_SHORT[x.code] ?? x.name }))}
                  />
                  <WrittenChoice
                    legend="Nivel"
                    name="nivel"
                    selected={input.level}
                    options={LEVELS.map((l) => ({ value: l.code, label: LEVEL_SHORT[l.code] ?? l.name }))}
                  />
                  <Toggle
                    name="nee"
                    value="si"
                    label="Necesita apoyo NEE"
                    hint="TDAH, TEA, dislexia u otra: solo profes con experiencia."
                    defaultChecked={input.nee}
                  />
                </>
              ),
            },
            {
              title: "¿Cómo y para cuántos?",
              hint: "Online o presencial, y cuántos alumnos van juntos.",
              note: (f) => {
                const m = String(f.get("modalidad")) as Modality;
                const comuna = m !== "online" ? areaName.get(String(f.get("comuna"))) : null;
                const n = Number(f.get("alumnos"));
                return `${MODALITY_LABELS[m] ?? ""}${comuna ? `, ${comuna}` : ""} · ${n} ${n === 1 ? "alumno" : "alumnos"} · ${f.get("duracion")} min`;
              },
              content: (
                <>
                  <WrittenChoice
                    legend="Modalidad"
                    name="modalidad"
                    selected={input.modality}
                    onChange={(v) => setModality(v as Modality)}
                    options={MODALITIES.map((m) => ({ value: m, label: MODALITY_LABELS[m] }))}
                  />
                  <AreaPicker
                    name="comuna"
                    areas={areas}
                    selected={input.area ?? "nunoa"}
                    disabled={modality === "online"}
                    disabledText="no hace falta en clases online"
                  />
                  <WrittenChoice
                    legend="Alumnos"
                    name="alumnos"
                    selected={String(input.party)}
                    options={Array.from({ length: PARTY_SIZE_LIMIT }, (_, i) => ({
                      value: String(i + 1),
                      label: String(i + 1),
                    }))}
                  />
                  <WrittenChoice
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
              hint: "Día y hora de inicio, en hora de Chile.",
              content: (
                <>
                  <ScrollChips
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
                  <ScrollChips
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
