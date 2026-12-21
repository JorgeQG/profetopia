"use client";

import { useState } from "react";
import { setProviderPhoto } from "@/app/actions/provider";
import { PROVIDER_PHOTO_BUCKET, providerPhotoUrl } from "@/lib/photos";
import { createClient } from "@/lib/supabase/browser";

const MAX_SIDE = 640;

/** Recorta al centro en cuadrado y achica a 640 px en WEBP: pesa poco y carga rápido en el teléfono. */
async function toSquareWebp(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const out = Math.min(side, MAX_SIDE);
  const canvas = document.createElement("canvas");
  canvas.width = out;
  canvas.height = out;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, out, out);
  bitmap.close();
  return await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob"))), "image/webp", 0.85),
  );
}

export function PhotoUpload({
  providerId,
  name,
  currentPath,
}: {
  providerId: string;
  name: string;
  currentPath: string | null;
}) {
  const [path, setPath] = useState(currentPath);
  const [state, setState] = useState<{ kind: "idle" | "busy" | "done" | "error"; msg?: string }>({ kind: "idle" });
  const url = providerPhotoUrl(path);
  const inputId = `foto-${providerId}`;

  async function upload(file: File) {
    if (!file.type.startsWith("image/")) {
      setState({ kind: "error", msg: "Elige una foto (JPG, PNG, WEBP o HEIC)." });
      return;
    }
    setState({ kind: "busy" });
    try {
      const blob = await toSquareWebp(file);
      const newPath = `${providerId}/foto-${Date.now()}.webp`;
      const supabase = createClient();
      const { error } = await supabase.storage
        .from(PROVIDER_PHOTO_BUCKET)
        .upload(newPath, blob, { contentType: "image/webp" });
      if (error) throw error;
      const res = await setProviderPhoto(newPath);
      if (res.error) throw new Error(res.error);
      setPath(newPath);
      setState({ kind: "done", msg: "Foto guardada." });
    } catch {
      setState({ kind: "error", msg: "No se pudo subir la foto. Prueba con otra o revisa tu conexión." });
    }
  }

  return (
    <div className="flex items-center gap-4">
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element -- vista previa inmediata de la foto recién subida
        <img src={url} alt={`Foto de ${name}`} width={72} height={72} className="size-18 shrink-0 rounded-full object-cover" />
      ) : (
        <span aria-hidden className="inline-flex size-18 shrink-0 items-center justify-center rounded-full border-2 border-dashed border-edge text-sm text-muted">
          Sin foto
        </span>
      )}
      <div className="min-w-0">
        <p className="font-bold text-text">Tu foto</p>
        <p className="text-sm text-muted">De frente y con buena luz. La ven los apoderados en tus clases.</p>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <label htmlFor={inputId} className="btn btn-secondary min-h-11">
            {path ? "Cambiar foto" : "Subir foto"}
          </label>
          <input
            id={inputId}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/heic"
            className="sr-only"
            disabled={state.kind === "busy"}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void upload(f);
              e.target.value = "";
            }}
          />
          <span aria-live="polite" className="text-sm">
            {state.kind === "busy" && <span className="text-muted">Subiendo…</span>}
            {state.kind === "done" && <span className="font-bold text-ok">✓ {state.msg}</span>}
            {state.kind === "error" && <span className="font-bold text-danger">{state.msg}</span>}
          </span>
        </div>
      </div>
    </div>
  );
}
