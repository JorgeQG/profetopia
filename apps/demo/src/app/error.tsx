"use client";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto max-w-3xl px-5 py-16">
      <h1 className="font-display text-2xl font-bold text-text">Algo falló al mostrar la demo</h1>
      <p className="mt-2 text-text">No es tu conexión: es un error de la página. Intenta de nuevo.</p>
      <button
        type="button"
        onClick={reset}
        className="mt-4 min-h-12 rounded-md bg-ink px-5 font-bold text-white hover:bg-ink-strong active:translate-y-px"
      >
        Volver a cargar
      </button>
    </main>
  );
}
