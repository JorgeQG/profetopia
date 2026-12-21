"use client";

import Form from "next/form";
import { ALLOWED_DURATIONS, LEVELS, MODALITIES, MODALITY_LABELS, PARTY_SIZE_LIMIT, SUBJECTS } from "@profetopia/shared";
import { ChipGroup } from "./chips";
import { Notebook } from "./notebook";
import { TIMES, type DayOption, type SearchInput } from "@/lib/search-params";

export function SearchNotebook({
  input,
  days,
  areas,
}: {
  input: SearchInput;
  days: readonly DayOption[];
  areas: readonly { code: string; name: string }[];
}) {
  return (
    <Form action="/buscar" aria-label="Buscar profesor">
      <Notebook
        label="Buscar profesor en tres hojas"
        pages={[
          {
            title: "¿Qué quieres aprender?",
            hint: "La materia y el nivel del alumno.",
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
                    El alumno necesita apoyo NEE
                  </label>
                </fieldset>
              </>
            ),
          },
          {
            title: "¿Cómo y para cuántos?",
            hint: "Online o presencial, y cuántos alumnos van juntos.",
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
                  <div className="max-h-52 overflow-y-auto rounded-xl border border-paper-line bg-paper/60 p-2">
                    <div className="flex flex-wrap gap-2">
                      {areas.map((a) => (
                        <label key={a.code} className="chip">
                          <input type="radio" name="comuna" value={a.code} defaultChecked={a.code === (input.area ?? "nunoa")} />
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
          <button type="submit" className="btn btn-primary grow sm:grow-0">
            Buscar profesores
          </button>
        }
      />
    </Form>
  );
}
