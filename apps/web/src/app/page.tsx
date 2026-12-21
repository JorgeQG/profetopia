import Link from "next/link";
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { LEVELS, MODALITY_LABELS, SUBJECTS, formatClp, type Modality } from "@profetopia/shared";
import { ProviderAvatar } from "@/components/provider-avatar";
import { SearchNotebook } from "@/components/search-notebook";
import { featuredOfferings, listAreas } from "@/lib/search";
import { parseSearch, upcomingDays } from "@/lib/search-params";

const subjectName = new Map(SUBJECTS.map((s) => [s.code as string, s.name]));
const levelName = new Map(LEVELS.map((l) => [l.code as string, l.name]));

export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <main>
      {/* ── Portada: la promesa a la izquierda, el cuaderno a la derecha ── */}
      <section className="mx-auto grid max-w-6xl gap-10 px-5 pt-8 pb-16 lg:grid-cols-[1fr_1.15fr] lg:gap-14 lg:pt-14">
        <div className="lg:sticky lg:top-8 lg:self-start">
          <h1 className="font-display text-4xl leading-[1.05] font-bold text-ink-strong sm:text-6xl">
            Un profe <span className="marker">titulado</span>, para la clase que necesitas.
          </h1>
          <p className="mt-5 max-w-lg text-lg leading-relaxed text-text">
            Particulares y preuniversitario PAES, online, a domicilio o donde el profe. Responde tres preguntas y te
            mostramos solo a quienes pueden ese día, a esa hora.
          </p>
          <ul className="mt-7 space-y-4">
            <Pledge title="El precio que ves es el que pagas.">Con el pago, la clase queda reservada.</Pledge>
            <Pledge title="Profes titulados y revisados.">
              Cédula, título, inhabilidades para trabajar con menores y antecedentes.
            </Pledge>
            <Pledge title="Cancela con más de 48 horas">y te devolvemos el 100%.</Pledge>
          </ul>
        </div>
        <div id="buscar" className="scroll-mt-6">
          <Suspense fallback={<NotebookPlaceholder />}>
            <SearchSection searchParams={searchParams} />
          </Suspense>
        </div>
      </section>

      {/* ── Clases publicadas (reales, desde la base) ── */}
      <section aria-labelledby="destacadas" className="border-t border-paper-line bg-sheet/60 py-16">
        <div className="mx-auto max-w-6xl px-5">
          <h2 id="destacadas" className="font-display text-3xl font-bold text-ink-strong sm:text-4xl">
            Clases publicadas
          </h2>
          <p className="mt-2 max-w-xl text-lg text-text">De profes verificados. Elige una y te mostramos sus horarios libres.</p>
          <Suspense fallback={<p className="mt-6 text-muted">Cargando clases…</p>}>
            <Featured />
          </Suspense>
        </div>
      </section>

      {/* ── Cómo funciona ── */}
      <section id="como-funciona" aria-labelledby="como" className="scroll-mt-6 py-16">
        <div className="mx-auto max-w-6xl px-5">
          <h2 id="como" className="font-display text-3xl font-bold text-ink-strong sm:text-4xl">
            Cómo funciona
          </h2>
          <p className="mt-2 text-lg text-text">Sin ir y venir de mensajes.</p>
          <ol className="mt-10 grid gap-10 md:grid-cols-3">
            <Step n="1" title="Cuéntanos qué necesitas">
              Materia, nivel, modalidad, día y hora, cuántos alumnos y si necesita apoyo NEE. Toma menos de un minuto.
            </Step>
            <Step n="2" title="Elige a tu profe">
              Solo ves profes con ese horario libre y que llegan a tu comuna. El precio que ves es el que pagas.
            </Step>
            <Step n="3" title="Paga y listo">
              El pago reserva la clase. El profe confirma que recibió los datos dentro de 12 horas, o antes de la clase si
              es más pronto.
            </Step>
          </ol>
        </div>
      </section>

      {/* ── Modalidades ── */}
      <section aria-labelledby="modalidades" className="border-t border-paper-line py-16">
        <div className="mx-auto max-w-6xl px-5">
          <h2 id="modalidades" className="font-display text-3xl font-bold text-ink-strong sm:text-4xl">
            Donde te acomode
          </h2>
          <div className="mt-8 grid gap-4 md:grid-cols-[1.3fr_1fr_1fr]">
            <Mode title="Online" lead>
              Videollamada desde la casa. El enlace llega cuando el profe confirma la clase.
            </Mode>
            <Mode title="A domicilio">El profe va a tu casa, en las comunas que cubre. Sin cobro de traslado aparte.</Mode>
            <Mode title="Donde el profe">En su espacio de clases. La dirección exacta te llega al confirmar.</Mode>
          </div>
          <p className="mt-5 text-muted">
            También para grupos chicos: hasta 4 alumnos juntos, y el valor por alumno baja. Paquetes de clases y cursos
            PAES con cupos: próximamente.
          </p>
        </div>
      </section>

      {/* ── Garantías ── */}
      <section
        id="garantias"
        aria-labelledby="garantias-t"
        className="scroll-mt-6 border-t border-paper-line bg-sheet/60 py-16"
      >
        <div className="mx-auto grid max-w-6xl gap-10 px-5 lg:grid-cols-2">
          <div>
            <h2 id="garantias-t" className="font-display text-3xl font-bold text-ink-strong sm:text-4xl">
              Reglas claras antes de pagar
            </h2>
            <dl className="mt-8 space-y-6">
              <div>
                <dt className="text-lg font-bold text-text">Profes verificados</dt>
                <dd className="mt-1 leading-relaxed text-text">
                  Antes de aparecer, el equipo revisa su cédula, su título de pedagogía o del área, el certificado de
                  inhabilidades para trabajar con menores y el de antecedentes. Las materias se aprueban una por una.
                </dd>
              </div>
              <div>
                <dt className="text-lg font-bold text-text">Tu horario, reservado</dt>
                <dd className="mt-1 leading-relaxed text-text">
                  Cuando empiezas a pagar, ese horario queda tomado para ti durante 30 minutos. Nadie más puede tomarlo.
                </dd>
              </div>
              <div>
                <dt className="text-lg font-bold text-text">La información NEE, protegida</dt>
                <dd className="mt-1 leading-relaxed text-text">
                  Lo que cuentas de las necesidades del alumno solo lo ve el profe de esa clase, después de confirmarla.
                </dd>
              </div>
            </dl>
          </div>
          <div className="sheet self-start">
            <h3 className="font-display text-2xl font-bold text-ink-strong">Si hay que cancelar</h3>
            <table className="mt-4 w-full text-left text-text">
              <caption className="sr-only">Devolución según cuándo se cancela</caption>
              <thead>
                <tr className="border-b border-paper-line text-sm text-muted">
                  <th scope="col" className="py-2 font-bold">
                    Cuándo
                  </th>
                  <th scope="col" className="py-2 text-right font-bold">
                    Te devolvemos
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-paper-line">
                  <td className="py-3">Más de 48 horas antes</td>
                  <td className="py-3 text-right text-xl font-bold">
                    <span className="marker">100%</span>
                  </td>
                </tr>
                <tr className="border-b border-paper-line">
                  <td className="py-3">48 horas antes o menos</td>
                  <td className="py-3 text-right text-xl font-bold">0%</td>
                </tr>
                <tr>
                  <td className="py-3">Si cancela o no llega el profe</td>
                  <td className="py-3 text-right text-xl font-bold">
                    <span className="marker">100%</span>
                  </td>
                </tr>
              </tbody>
            </table>
            <p className="mt-3 text-sm text-muted">Con más de 48 horas también puedes reagendar sin costo.</p>
          </div>
        </div>
      </section>

      {/* ── Para profes: el único bloque en tinta ── */}
      <section id="para-profes" aria-labelledby="profes" className="scroll-mt-6 bg-ink-strong py-16 text-white">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 lg:grid-cols-[1fr_1.2fr]">
          <div>
            <h2 id="profes" className="font-display text-3xl font-bold sm:text-4xl">
              ¿Eres profe titulado/a?
            </h2>
            <p className="mt-3 text-lg leading-relaxed text-white/90">
              Profetopía busca alumnos, cobra y coordina. Tú haces clases.
            </p>
            <Link href="/registro?como=profe" className="btn mt-6 bg-marker text-text hover:bg-[#ffd92e]">
              Postular como profe
            </Link>
          </div>
          <ul className="space-y-5 text-lg leading-relaxed">
            <li>
              <strong>Eliges tu comisión</strong>, entre 15% y 30% del valor sin impuesto. Una más alta mejora tu
              posición, aunque tus calificaciones pesan más.
            </li>
            <li>
              <strong>Empiezas con 7%</strong> en tus primeras 3 clases durante tus primeros 3 meses.
            </li>
            <li>
              <strong>Tú defines</strong> materias, niveles, precios, horario, anticipación mínima, comunas y margen de
              traslado.
            </li>
            <li>
              <strong>Las clases llegan pagadas</strong> y te pagamos los martes y viernes, contra boleta de honorarios.
            </li>
          </ul>
        </div>
      </section>

      {/* ── Preguntas frecuentes ── */}
      <section id="preguntas" aria-labelledby="faq" className="scroll-mt-6 py-16">
        <div className="mx-auto max-w-3xl px-5">
          <h2 id="faq" className="font-display text-3xl font-bold text-ink-strong sm:text-4xl">
            Preguntas frecuentes
          </h2>
          <div className="mt-8 divide-y divide-paper-line border-y border-paper-line">
            {FAQ.map(([q, a]) => (
              <details key={q} className="group py-2">
                <summary className="flex min-h-12 items-center justify-between gap-4 text-lg font-bold text-text">
                  {q}
                  <span aria-hidden className="text-2xl text-ink transition-transform group-open:rotate-45">
                    +
                  </span>
                </summary>
                <p className="pb-4 leading-relaxed text-text">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}

const FAQ: readonly (readonly [string, string])[] = [
  [
    "¿Cuándo queda reservada la clase?",
    "Cuando pagas. Mientras pagas, el horario queda tomado para ti 30 minutos. Después, el profe confirma que recibió los datos dentro de 12 horas, o antes de la clase si es más pronto.",
  ],
  [
    "¿Todos los profes son titulados?",
    "Sí. Tienen título de pedagogía o un título profesional del área que enseñan. El equipo revisa su cédula, su título, el certificado de inhabilidades para trabajar con menores y el de antecedentes, y aprueba cada materia según el título.",
  ],
  [
    "¿Qué incluye el precio?",
    "La clase completa por la duración que elegiste. En las clases a domicilio no se cobra traslado aparte: el precio que ves es el total.",
  ],
  [
    "¿Pueden ir varios alumnos juntos?",
    "Sí, hasta 4 en la misma clase. Cada profe define cuánto baja el valor por alumno cuando son más.",
  ],
  [
    "¿Puedo cancelar o cambiar la hora?",
    "Con más de 48 horas de anticipación te devolvemos el 100% o reagendas sin costo. Con 48 horas o menos no hay devolución. Si reservas una clase para dentro de 48 horas o menos, te lo avisamos antes de pagar.",
  ],
  ["¿Qué pasa si el profe cancela?", "Te devolvemos el 100% y el equipo aplica una penalización al profe."],
  [
    "¿Quién ve la información NEE del alumno?",
    "Solo el profe de esa clase, desde que la confirma, y el equipo de Profetopía cuando hace falta para resolver un problema.",
  ],
  [
    "¿En qué comunas hay clases presenciales?",
    "Por ahora, en la Región Metropolitana: cada profe elige a qué comunas va. Las clases online son desde cualquier lugar.",
  ],
];

function Pledge({ title, children }: { title: string; children: ReactNode }) {
  return (
    <li className="flex gap-3">
      <span aria-hidden className="font-hand mt-0.5 text-3xl leading-none text-ink">
        ✓
      </span>
      <p className="text-lg leading-snug text-text">
        <strong>{title}</strong> {children}
      </p>
    </li>
  );
}

function Step({ n, title, children }: { n: string; title: string; children: ReactNode }) {
  return (
    <li>
      <span aria-hidden className="font-hand block text-7xl leading-none text-ink">
        {n}
      </span>
      <h3 className="mt-2 font-display text-2xl font-bold text-text">{title}</h3>
      <p className="mt-2 leading-relaxed text-text">{children}</p>
    </li>
  );
}

function Mode({ title, lead = false, children }: { title: string; lead?: boolean; children: ReactNode }) {
  return (
    <div className={`rounded-2xl border p-6 ${lead ? "border-ink/40 bg-sheet" : "border-paper-line bg-sheet/60"}`}>
      <h3 className={`font-display font-bold text-ink-strong ${lead ? "text-3xl" : "text-2xl"}`}>{title}</h3>
      <p className="mt-2 leading-relaxed text-text">{children}</p>
    </div>
  );
}

async function Featured() {
  const items = await featuredOfferings(6).catch(() => null);
  if (items === null) {
    return <p className="mt-6 text-text">No pudimos cargar las clases ahora. Usa el cuaderno de arriba para buscar.</p>;
  }
  if (items.length === 0) {
    return <p className="mt-6 text-text">Todavía no hay clases publicadas.</p>;
  }
  return (
    <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((o) => {
        const level = o.levels.includes("paes") ? "paes" : o.levels[0]!;
        const mode = (o.modalities[0] ?? "online") as Modality;
        return (
          <li key={o.offering_id}>
            <Link
              href={{ pathname: "/", query: { materia: o.subject_code, nivel: level, modalidad: mode }, hash: "buscar" }}
              className="flex h-full flex-col rounded-2xl border border-paper-line bg-sheet p-5 transition-colors hover:border-ink"
            >
              <span className="flex items-center gap-3">
                <ProviderAvatar name={o.provider_name} photoPath={o.photo_path} size={60} />
                <span className="min-w-0">
                  <span className="block font-bold text-text">{o.provider_name}</span>
                  <span className="block text-sm font-bold text-muted">
                    {subjectName.get(o.subject_code) ?? o.subject_code}
                  </span>
                </span>
              </span>
              <span className="mt-3 font-display text-xl leading-snug font-bold text-ink-strong">{o.title}</span>
              <span className="mt-1 text-sm text-muted">
                {o.levels.map((l) => levelName.get(l) ?? l).join(", ")} ·{" "}
                {o.modalities.map((m) => MODALITY_LABELS[m as Modality] ?? m).join(", ")}
              </span>
              <span className="mt-auto flex items-end justify-between gap-3 pt-4">
                <span>
                  <span className="text-sm text-muted">Desde</span>{" "}
                  <span className="marker text-xl font-bold text-text">{formatClp(o.from_per_hour_clp)}</span>
                  <span className="text-sm text-muted"> la hora</span>
                </span>
                {o.nee_experience && <span className="text-sm font-bold text-ink">Experiencia NEE</span>}
              </span>
              <span className="mt-2 text-sm text-muted">
                {o.rating_count > 0 && o.rating_avg !== null
                  ? `Nota ${String(o.rating_avg).replace(".", ",")} (${o.rating_count} reseñas de prueba)`
                  : "Profe nuevo, sin reseñas"}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

async function SearchSection({ searchParams }: { searchParams: PageProps<"/">["searchParams"] }) {
  // Los días dependen de hoy: se calculan en cada petición.
  await connection();
  const [sp, areas] = await Promise.all([searchParams, listAreas().catch(() => [])]);
  const days = upcomingDays();
  const input = parseSearch(sp, days, areas.map((a) => a.code));
  return <SearchNotebook input={input} days={days} areas={areas} />;
}

function NotebookPlaceholder() {
  return (
    <div className="notebook" aria-busy="true">
      <div className="sheet min-h-96">
        <p className="font-display text-2xl font-bold text-ink-strong">Abriendo el cuaderno…</p>
      </div>
    </div>
  );
}
