/*
 * La marca: un lápiz y el círculo de la nota forman la "p", con un 7 adentro.
 * El 7 va en azul porque el rojo del cuaderno es para las notas bajo 4,0.
 * Los archivos de public/ y app/ (logo, íconos, favicon) usan los mismos trazos.
 */
export function LogoMark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true" focusable="false">
      <g fill="none" stroke="var(--ink)" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14 24C19 13 29.5 6 41 7.2 52.5 8.5 60 17.5 58.8 28.5 57.6 39.5 48 46.8 36.8 45.8 29.5 45.1 24 42 20 37" />
        <path d="M33 19.5C37 20.3 42 20.2 47.5 18.8 43 24.5 40 30 38.8 36.5" />
      </g>
      <g stroke="var(--ink)" strokeLinejoin="round">
        <path d="M10 13.5a6 6 0 0 1 12 0V46L16 60 10 46Z" fill="var(--marker)" strokeWidth="4" />
        <path d="M10 18.5h12" strokeWidth="4" />
        <path d="M13.2 53.5h5.6L16 60Z" fill="var(--ink)" strokeWidth="2" />
      </g>
    </svg>
  );
}
