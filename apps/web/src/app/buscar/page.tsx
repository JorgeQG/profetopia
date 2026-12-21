import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { ViewTransition } from "react";
import { LEVELS, MODALITY_LABELS, SUBJECTS, formatClp } from "@profetopia/shared";
import { GradeMark } from "@/components/grade-mark";
import { ProviderAvatar } from "@/components/provider-avatar";
import { listAreas, searchOfferings, type SearchResult } from "@/lib/search";
import { parseSearch, upcomingDays, type SearchInput } from "@/lib/search-params";

export const metadata: Metadata = { title: "Profesores disponibles" };

// La navegación espera los resultados (sin pantalla de carga intermedia) para que el
// cuaderno se transforme directo en el resumen: ver <ViewTransition> abajo.
export const instant = false;

export default async function SearchPage({ searchParams }: PageProps<"/buscar">) {
  await connection();
  const sp = await searchParams;
  const days = upcomingDays();
  const areasOrNull = await listAreas().catch(() => null);
  const areas = areasOrNull ?? [];
  const input = parseSearch(sp, days, areas.map((a) => a.code));
  const results = areasOrNull === null ? null : await searchOfferings(input).catch(() => null);
  const areaName = new Map(areas.map((a) => [a.code, a.name]));
  const day = days.find((d) => d.value === input.day);

  return (
    <main className="mx-auto max-w-3xl px-5 pt-8 pb-16">
      <ViewTransition name="cuaderno-busqueda" share="morph" default="none">
      <section aria-label="Tu búsqueda" className="rounded-2xl border border-paper-line bg-sheet px-4 py-3">
        <p className="leading-relaxed text-text">
          <strong>{SUBJECTS.find((s) => s.code === input.subject)?.name}</strong>,{" "}
          {LEVELS.find((l) => l.code === input.level)?.name.toLowerCase()} · {MODALITY_LABELS[input.modality]}
          {input.area ? ` en ${areaName.get(input.area) ?? input.area}` : ""} ·{" "}
          {day ? `${day.weekday} ${day.date}` : input.day} a las {input.time} · {input.duration} min ·{" "}
          {input.party} {input.party === 1 ? "alumno" : "alumnos"}
          {input.nee ? " · con apoyo NEE" : ""}
        </p>
        <Link href={{ pathname: "/", query: toQuery(input) }} className="mt-1 inline-flex min-h-11 items-center font-bold text-ink underline">
          Cambiar la búsqueda
        </Link>
      </section>
      </ViewTransition>

      <ViewTransition enter="slide-up" default="none">
        <section aria-labelledby="resultados" className="mt-8">
          <Results input={input} results={results} areaName={areaName} />
        </section>
      </ViewTransition>
    </main>
  );
}

function Results({
  input,
  results,
  areaName,
}: {
  input: SearchInput;
  results: SearchResult[] | null;
  areaName: Map<string, string>;
}) {
  if (results === null) {
    return (
      <div role="alert" className="rounded-2xl border border-danger/40 bg-sheet px-4 py-4">
        <h1 id="resultados" className="font-display text-2xl font-bold text-text">
          No pudimos buscar ahora
        </h1>
        <p className="mt-2 text-text">Puede ser un corte momentáneo. Vuelve a intentar en unos segundos.</p>
        <Link href={{ pathname: "/buscar", query: toQuery(input) }} className="btn btn-secondary mt-4">
          Reintentar la búsqueda
        </Link>
      </div>
    );
  }

  if (results.length === 0) {
    return (
      <div>
        <h1 id="resultados" className="font-display text-3xl font-bold text-text">
          Nadie calza con esa clase
        </h1>
        <p className="mt-3 max-w-prose leading-relaxed text-text">
          Ningún profe tiene libre ese horario con esas condiciones. Prueba otra hora (la mayoría hace clases de 15:00 a
          21:00), otro día o la modalidad Online.
        </p>
        <Link href={{ pathname: "/", query: toQuery(input) }} className="btn btn-primary mt-5">
          Cambiar la búsqueda
        </Link>
      </div>
    );
  }

  const alumnos = `${input.party} ${input.party === 1 ? "alumno" : "alumnos"}`;
  return (
    <>
      <h1 id="resultados" className="font-display text-3xl font-bold text-text">
        {results.length === 1 ? "1 profe disponible" : `${results.length} profes disponibles`}
      </h1>
      <ul className="mt-5 space-y-4">
        {results.map((r) => (
          <li key={r.offering_id} className="rounded-2xl border border-paper-line bg-sheet p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <ProviderAvatar name={r.provider_name} photoPath={r.photo_path} size={64} />
                <div className="min-w-0">
                  <p className="font-display text-2xl leading-tight font-bold text-ink-strong">{r.provider_name}</p>
                  <p className="mt-0.5 text-text">{r.title}</p>
                </div>
              </div>
              <p className="text-right">
                <span className="marker text-2xl font-bold text-text">{formatClp(r.subtotal_clp)}</span>
                <span className="block text-sm text-muted">
                  {input.duration} min · {alumnos}
                </span>
              </p>
            </div>
            <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
              {r.home_area_code && input.modality === "at_provider" && (
                <li>Clases en {areaName.get(r.home_area_code) ?? r.home_area_code}</li>
              )}
              {r.nee_experience && <li className="font-bold text-ink">Experiencia en NEE</li>}
              <li className="flex w-full items-center pt-1">
                <GradeMark value={r.rating_avg === null ? null : Number(r.rating_avg)} count={r.rating_count} seedKey={r.provider_slug} />
              </li>
            </ul>
          </li>
        ))}
      </ul>
      <p className="mt-5 text-sm text-muted">Reservar y pagar llega en la Fase 4.</p>
    </>
  );
}

function toQuery(input: SearchInput): Record<string, string> {
  return {
    materia: input.subject,
    nivel: input.level,
    modalidad: input.modality,
    ...(input.area ? { comuna: input.area } : {}),
    dia: input.day,
    hora: input.time,
    duracion: String(input.duration),
    alumnos: String(input.party),
    ...(input.nee ? { nee: "si" } : {}),
  };
}
