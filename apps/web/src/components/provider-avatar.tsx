import Image from "next/image";
import { providerPhotoUrl } from "@/lib/photos";

// Sin foto: iniciales sobre uno de los tres papeles de la marca (azul, amarillo, rosado),
// elegido por el nombre para que cada profe tenga siempre el mismo.
const PAPERS = ["bg-[#dfe6f8] text-ink-strong", "bg-[#fde9a8] text-text", "bg-[#f6d2cf] text-text"] as const;

function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : "")).toUpperCase();
}

export function ProviderAvatar({
  name,
  photoPath,
  size = 56,
  priority = false,
}: {
  name: string;
  photoPath: string | null;
  size?: number;
  priority?: boolean;
}) {
  const url = providerPhotoUrl(photoPath);
  const box = { width: size, height: size };
  if (url) {
    return (
      <Image
        src={url}
        alt={`Foto de ${name}`}
        width={size}
        height={size}
        priority={priority}
        className="shrink-0 rounded-full object-cover ring-2 ring-sheet"
        style={box}
      />
    );
  }
  const paper = PAPERS[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % PAPERS.length]!;
  return (
    <span
      role="img"
      aria-label={`${name}, sin foto todavía`}
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-display font-bold ring-2 ring-sheet ${paper}`}
      style={{ ...box, fontSize: size * 0.38 }}
    >
      {initials(name)}
    </span>
  );
}
