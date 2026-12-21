import { formatRating, ratingIsPassing } from "@profetopia/shared";

/*
 * La nota del profe como en una prueba corregida: el número escrito a mano, con lápiz
 * azul si aprueba (4,0 a 7,0) o rojo si no (1,0 a 3,9), encerrado en un círculo trazado
 * a mano. Hay 10 círculos distintos (cada uno con su inclinación, su temblor y su
 * cierre que se pasa de largo) y cada profe recibe siempre el mismo, según su nombre.
 */

const VARIANTS = 10;

/** PRNG pequeño y determinista: el mismo círculo en el servidor y en el navegador. */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Un óvalo imperfecto: radio que tiembla, empieza en cualquier lado y se cierra pasándose. */
function handLoop(seed: number): string {
  const rnd = mulberry32(seed * 7919 + 13);
  const cx = 50;
  const cy = 36;
  const rx = 38 + rnd() * 6;
  const ry = 25 + rnd() * 5;
  const tilt = (rnd() - 0.5) * 0.5; // inclinación de la mano
  const start = rnd() * Math.PI * 2;
  const sweep = Math.PI * 2 * (1.08 + rnd() * 0.22); // se pasa del cierre
  const steps = 14;
  const wobble = 0.05 + rnd() * 0.06;
  const pts: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = start + sweep * t;
    // El trazo se abre un poco al final, como la vuelta que no calza.
    const drift = 1 + wobble * Math.sin(a * 3 + seed) + t * (0.04 + rnd() * 0.05);
    const x = rx * drift * Math.cos(a);
    const y = ry * drift * Math.sin(a);
    pts.push([cx + x * Math.cos(tilt) - y * Math.sin(tilt), cy + x * Math.sin(tilt) + y * Math.cos(tilt)]);
  }
  // Catmull-Rom → Bézier: curva suave por los puntos.
  let d = `M${pts[0]![0].toFixed(1)} ${pts[0]![1].toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)]!;
    const p1 = pts[i]!;
    const p2 = pts[i + 1]!;
    const p3 = pts[Math.min(pts.length - 1, i + 2)]!;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0]!.toFixed(1)} ${c1[1]!.toFixed(1)} ${c2[0]!.toFixed(1)} ${c2[1]!.toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return d;
}

const LOOPS = Array.from({ length: VARIANTS }, (_, i) => ({
  d: handLoop(i + 1),
  rotate: [-7, 4, -3, 8, -5, 2, -9, 6, -2, 5][i]!,
  width: [2.2, 2.6, 2.0, 2.8, 2.4, 2.1, 2.7, 2.3, 2.5, 2.0][i]!,
}));

function pick(key: string): number {
  let h = 2166136261;
  for (const c of key) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (h >>> 0) % VARIANTS;
}

export function GradeMark({
  value,
  count,
  seedKey,
  size = 84,
}: {
  value: number | null;
  count: number;
  /** Lo que elige el círculo (el slug del profe): siempre el mismo para la misma persona. */
  seedKey: string;
  size?: number;
}) {
  if (value === null || count === 0) {
    return <span className="text-sm text-muted">Profe nuevo, sin notas todavía</span>;
  }
  const loop = LOOPS[pick(seedKey)]!;
  const pass = ratingIsPassing(value);
  const text = formatRating(value);
  return (
    <span className="inline-flex items-center gap-2">
      <span
        role="img"
        aria-label={`Nota ${text} de 7`}
        className={`grade-mark ${pass ? "grade-pass" : "grade-fail"}`}
        style={{ width: size, height: size * 0.72 }}
      >
        <svg viewBox="0 0 100 72" aria-hidden focusable="false" style={{ transform: `rotate(${loop.rotate}deg)` }}>
          <path d={loop.d} style={{ strokeWidth: loop.width }} />
        </svg>
        <span className="grade-number" style={{ fontSize: size * 0.46, transform: `rotate(${-loop.rotate / 2 - 4}deg)` }}>
          {text}
        </span>
      </span>
      <span className="text-sm text-muted">
        {count} {count === 1 ? "reseña" : "reseñas"}
      </span>
    </span>
  );
}
