import Form from "next/form";
import Link from "next/link";
import { ALLOWED_DURATIONS, LEVELS, MODALITIES, MODALITY_LABELS, SUBJECTS, formatClp } from "@profetopia/shared";
import { ChipGroup } from "./chips";
import { TIMES, parseSearch, upcomingDays, type SearchInput } from "@/lib/params";
import { listAreas, searchOfferings, type Area, type Result } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: PageProps<"/">) {
  const sp = await searchParams;
  const days = upcomingDays();

  let areas: Area[] = [];
  let results: Result[] | null = null;
  let failed = false;
  try {
    areas = await listAreas();
  } catch {
    failed = true;
  }
  const input = parseSearch(sp, days, areas.map((a) => a.code));
  if (!failed) {
    try {
      results = await searchOfferings(input);
    } catch {
      failed = true;
    }
  }
  const areaName = new Map(areas.map((a) => [a.code, a.name]));

  return (
    <>
      <header className="ruled border-b border-paper-line px-5 pt-8 pb-6">
        <div className="mx-auto max-w-3xl">
          <p className="font-display text-3xl font-bold text-ink-strong">
            <span className="marker">Profetopía</span>
          </p>
          <h1 className="mt-3 max-w-md text-lg leading-snug text-text">
            Clases particulares y preuniversitario con profesores titulados, online o presenciales.
          </h1>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-5 pb-16">
        <p
          role="note"
          className="mt-5 rounded-md border border-ink/25 bg-card px-4 py-3 text-sm leading-relaxed text-text"
        >
          <strong>Demo con datos de prueba.</strong> Los profesores, sus reseñas y sus precios son inventados, y todavía
          no se puede reservar. La búsqueda sí es real: consulta la base de pruebas con las mismas reglas que tendrá
          Profetopía.
        </p>

        <SearchForm input={input} days={days} areas={areas} />

        <section aria-labelledby="resultados" className="mt-10">
          <Results input={input} results={results} failed={failed} areaName={areaName} />
        </section>
      </main>

      <footer className="border-t border-paper-line px-5 py-6 text-sm text-muted">
        <div className="mx-auto max-w-3xl">Profetopía · ambiente de pruebas, Fase 1 (base de datos y reglas de reserva).</div>
      </footer>
    </>
  );
}

function SearchForm({ input, days, areas }: { input: SearchInput; days: ReturnType<typeof upcomingDays>; areas: Area[] }) {
  return (
    <Form action="/" className="mt-8 space-y-7" aria-label="Buscar profesor">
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
      <ChipGroup
        legend="Modalidad"
        name="modalidad"
        selected={input.modality}
        options={MODALITIES.map((m) => ({ value: m, label: MODALITY_LABELS[m] }))}
      />

      <fieldset className="solo-presencial">
        <legend className="mb-2 text-sm font-bold text-muted">Comuna (clases presenciales)</legend>
        <div className="max-h-56 overflow-y-auto rounded-md border border-paper-line bg-paper p-2">
          <div className="flex flex-wrap gap-2">
            {areas.map((a) => (
              <label key={a.code} className="chip relative">
                <input type="radio" name="comuna" value={a.code} defaultChecked={a.code === (input.area ?? "nunoa")} />
                {a.name}
              </label>
            ))}
          </div>
        </div>
      </fieldset>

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
      <ChipGroup legend="Hora de inicio" name="hora" selected={input.time} options={TIMES.map((t) => ({ value: t, label: t }))} />

      <div className="grid gap-7 sm:grid-cols-2">
        <ChipGroup
          legend="Duración"
          name="duracion"
          selected={String(input.duration)}
          options={ALLOWED_DURATIONS.map((d) => ({ value: String(d), label: `${d} min` }))}
        />
        <ChipGroup
          legend="Alumnos en la clase"
          name="alumnos"
          selected={String(input.party)}
          options={[1, 2, 3, 4].map((n) => ({ value: String(n), label: String(n) }))}
        />
      </div>

      <fieldset>
        <legend className="mb-2 text-sm font-bold text-muted">Necesidades educativas especiales</legend>
        <label className="chip relative">
          <input type="checkbox" name="nee" value="si" defaultChecked={input.nee} />
          Solo profesores con experiencia en NEE
        </label>
      </fieldset>

      <div className="sticky bottom-0 -mx-5 border-t border-paper-line bg-paper/95 px-5 py-3">
        <button
          type="submit"
          className="min-h-12 w-full rounded-md bg-ink px-5 text-base font-bold text-white hover:bg-ink-strong active:translate-y-px sm:w-auto"
        >
          Buscar profesores
        </button>
      </div>
    </Form>
  );
}

function Results({
  input,
  results,
  failed,
  areaName,
}: {
  input: SearchInput;
  results: Result[] | null;
  failed: boolean;
  areaName: Map<string, string>;
}) {
  if (failed || results === null) {
    return (
      <div role="alert" className="rounded-md border border-red-800/40 bg-card px-4 py-4">
        <h2 id="resultados" className="font-display text-xl font-bold text-text">
          No pudimos consultar la base de pruebas
        </h2>
        <p className="mt-2 text-text">Puede ser un corte momentáneo. Vuelve a intentar en unos segundos.</p>
        <Link href={{ pathname: "/", query: toQuery(input) }} className="mt-3 inline-flex min-h-11 items-center font-bold text-ink underline">
          Reintentar la búsqueda
        </Link>
      </div>
    );
  }

  const alumnos = `${input.party} ${input.party === 1 ? "alumno" : "alumnos"}`;

  if (results.length === 0) {
    return (
      <div>
        <h2 id="resultados" className="font-display text-2xl font-bold text-text">
          Nadie calza con esa clase
        </h2>
        <p className="mt-2 max-w-prose leading-relaxed text-text">
          En la demo hay cinco profesores de prueba con agenda de lunes a viernes de 15:00 a 21:00 (algunos también el
          sábado en la mañana). Prueba con Matemática, Lenguaje, Inglés, Física o Biología, otra hora o la modalidad
          Online.
        </p>
      </div>
    );
  }

  return (
    <>
      <h2 id="resultados" className="font-display text-2xl font-bold text-text">
        {results.length === 1 ? "1 profesor disponible" : `${results.length} profesores disponibles`}
      </h2>
      <p className="mt-1 text-muted">
        {MODALITY_LABELS[input.modality]} · {input.duration} min · {alumnos}
      </p>
      <ul className="mt-5 space-y-4">
        {results.map((r) => (
          <li key={r.offering_id} className="rounded-md border border-paper-line bg-card p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-display text-xl font-bold text-ink-strong">{r.provider_name}</p>
                <p className="mt-0.5 text-text">{r.title}</p>
              </div>
              <p className="text-right">
                <span className="marker text-xl font-bold text-text">{formatClp(r.subtotal_clp)}</span>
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
              <li>
                {r.rating_count > 0 && r.rating_avg !== null
                  ? `Nota ${String(r.rating_avg).replace(".", ",")} de ${r.rating_count} reseñas de prueba`
                  : "Profesor nuevo, sin reseñas"}
              </li>
            </ul>
          </li>
        ))}
      </ul>
      <p className="mt-5 text-sm text-muted">La reserva y el pago llegan en las Fases 4 y 5.</p>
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
