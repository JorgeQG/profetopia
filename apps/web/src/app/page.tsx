import { connection } from "next/server";
import { Suspense } from "react";
import { SearchNotebook } from "@/components/search-notebook";
import { listAreas } from "@/lib/search";
import { parseSearch, upcomingDays } from "@/lib/search-params";

export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <main className="mx-auto max-w-3xl px-5 pt-8 pb-16">
      <h1 className="max-w-xl font-display text-4xl leading-[1.1] font-bold text-ink-strong sm:text-5xl">
        Encuentra un profe <span className="marker">titulado</span> para la clase que necesitas
      </h1>
      <p className="mt-4 max-w-lg text-lg leading-relaxed text-text">
        Clases particulares y preuniversitario PAES, online, a domicilio o donde el profe. Responde tres preguntas y te
        mostramos solo a quienes pueden ese día.
      </p>
      <div className="mt-8">
        <Suspense fallback={<NotebookPlaceholder />}>
          <SearchSection searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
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
      <div className="notebook-stack">
        <div className="sheet min-h-96" data-state="current">
          <p className="font-display text-2xl font-bold text-ink-strong">Abriendo el cuaderno…</p>
        </div>
      </div>
    </div>
  );
}
