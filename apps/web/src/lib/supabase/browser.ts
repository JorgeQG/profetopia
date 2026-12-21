"use client";

import { createBrowserClient } from "@supabase/ssr";

// Solo para subir documentos directo a Storage (Vercel limita el cuerpo de una
// petición a 4,5 MB). RLS de storage.objects decide en qué carpeta puede escribir.
export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  );
}
