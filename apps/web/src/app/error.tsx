"use client";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto max-w-3xl px-5 pt-10 pb-16">
      <h1 className="font-display text-3xl font-bold text-text">Algo salió mal</h1>
      <p className="mt-3 text-text">No pudimos cargar esta página. Vuelve a intentar en unos segundos.</p>
      <button type="button" onClick={reset} className="btn btn-primary mt-5">
        Reintentar
      </button>
    </main>
  );
}
