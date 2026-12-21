"use client";

import { useState } from "react";
import {
  DOCUMENT_MAX_BYTES,
  DOCUMENT_MIME_TYPES,
  PROVIDER_DOCUMENT_LABELS,
  type ProviderDocumentKind,
} from "@profetopia/shared";
import { registerDocument } from "@/app/actions/provider";
import { createClient } from "@/lib/supabase/browser";

type Status = { state: "idle" | "uploading" | "done" | "error"; message?: string; fileName?: string };

/**
 * Sube el archivo directo del navegador al bucket privado (Vercel no acepta cuerpos
 * de más de 4,5 MB) y después lo registra. RLS de Storage solo deja escribir en la
 * carpeta del propio profesor.
 */
export function DocumentUpload({
  kind,
  providerId,
  existing,
  onChange,
}: {
  kind: ProviderDocumentKind;
  providerId: string;
  existing: string | null;
  onChange: (kind: ProviderDocumentKind, ok: boolean) => void;
}) {
  const [status, setStatus] = useState<Status>(existing ? { state: "done", fileName: existing } : { state: "idle" });
  const label = PROVIDER_DOCUMENT_LABELS[kind];
  const inputId = `doc-${kind}`;

  async function upload(file: File) {
    if (file.size > DOCUMENT_MAX_BYTES) {
      setStatus({ state: "error", message: "El archivo pesa más de 10 MB." });
      return;
    }
    if (!(DOCUMENT_MIME_TYPES as readonly string[]).includes(file.type)) {
      setStatus({ state: "error", message: "Sube un PDF o una foto (JPG, PNG, WEBP o HEIC)." });
      return;
    }
    setStatus({ state: "uploading", fileName: file.name });
    const ext = (file.name.split(".").pop() ?? "pdf").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5) || "pdf";
    const path = `${providerId}/${kind}-${Date.now()}.${ext}`;
    const supabase = createClient();
    const { error } = await supabase.storage.from("provider-documents").upload(path, file, { contentType: file.type });
    if (error) {
      setStatus({ state: "error", message: "No se pudo subir. Revisa tu conexión y vuelve a intentar." });
      return;
    }
    const res = await registerDocument(kind, path, file.name);
    if (res.error) {
      setStatus({ state: "error", message: res.error });
      return;
    }
    setStatus({ state: "done", fileName: file.name });
    onChange(kind, true);
  }

  return (
    <div className="rounded-xl border border-paper-line bg-sheet p-4">
      <p className="font-bold text-text">{label.title}</p>
      <p className="text-sm text-muted">{label.hint}</p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <label htmlFor={inputId} className="btn btn-secondary min-h-11">
          {status.state === "done" ? "Cambiar archivo" : "Elegir archivo"}
        </label>
        <input
          id={inputId}
          type="file"
          accept={DOCUMENT_MIME_TYPES.join(",")}
          className="sr-only"
          disabled={status.state === "uploading"}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void upload(f);
            e.target.value = "";
          }}
        />
        <p aria-live="polite" className="min-w-0 text-sm break-words">
          {status.state === "uploading" && <span className="text-muted">Subiendo {status.fileName}…</span>}
          {status.state === "done" && <span className="font-bold text-ok">✓ {status.fileName}</span>}
          {status.state === "error" && <span className="font-bold text-danger">{status.message}</span>}
          {status.state === "idle" && <span className="text-muted">Falta subirlo.</span>}
        </p>
      </div>
    </div>
  );
}
