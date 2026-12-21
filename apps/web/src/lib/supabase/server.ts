import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { supabaseEnv } from "./env";

/**
 * Cliente con la sesión del usuario (cookies) y la clave publicable: RLS decide
 * qué ve y qué escribe. La service role key nunca se usa aquí.
 */
export async function createClient() {
  // La sesión es de cada petición (y supabase-js lee la hora): nunca se prerenderiza.
  await connection();
  const { url, key } = supabaseEnv();
  const store = await cookies();
  return createServerClient(url, key, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          for (const { name, value, options } of list) store.set(name, value, options);
        } catch {
          // Desde un Server Component no se escriben cookies: el proxy renueva la sesión.
        }
      },
    },
  });
}
