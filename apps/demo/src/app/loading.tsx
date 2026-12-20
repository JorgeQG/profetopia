export default function Loading() {
  return (
    <main className="mx-auto max-w-3xl px-5 py-16" aria-busy="true">
      <p role="status" className="font-display text-2xl font-bold text-ink-strong">
        <span className="marker">Buscando profesores…</span>
      </p>
      <p className="mt-2 text-muted">Revisando agendas, comunas y precios en la base de pruebas.</p>
    </main>
  );
}
