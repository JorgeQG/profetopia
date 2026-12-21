import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "./supabase/server";

export type Role = "client" | "provider" | "admin";

export interface SessionUser {
  id: string;
  email: string;
  role: Role;
  fullName: string | null;
  phone: string | null;
  /** Lo que eligió al registrarse; sirve si confirmó el correo antes de crear su ficha. */
  intendedKind: string | null;
}

export const HOME_BY_ROLE: Readonly<Record<Role, string>> = {
  client: "/cuenta",
  provider: "/panel",
  admin: "/admin",
};

/** Una lectura por petición (React cache). getUser() valida el token con Supabase. */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: profile } = await supabase
    .from("profiles")
    .select("role, full_name, phone")
    .eq("id", user.id)
    .single<{ role: Role; full_name: string | null; phone: string | null }>();
  if (!profile) return null;
  const kind = user.user_metadata?.account_kind;
  return {
    id: user.id,
    email: user.email ?? "",
    role: profile.role,
    fullName: profile.full_name,
    phone: profile.phone,
    intendedKind: typeof kind === "string" ? kind : null,
  };
});

/**
 * Puerta de cada página privada. Sin sesión → /entrar (y vuelve). Con otro rol →
 * a su propio lugar. Debajo de esto, RLS vuelve a decidir fila por fila.
 */
export async function requireRole(role: Role, from: string): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect(`/entrar?siguiente=${encodeURIComponent(from)}`);
  if (user.role !== role) redirect(HOME_BY_ROLE[user.role]);
  return user;
}

/** Solo rutas internas conocidas: evita redirigir a otro sitio con ?siguiente=. */
export function safeNext(next: string | null | undefined, fallback: string): string {
  if (!next || !next.startsWith("/") || next.startsWith("//")) return fallback;
  return ["/cuenta", "/panel", "/admin", "/buscar"].some((p) => next === p || next.startsWith(`${p}/`) || next.startsWith(`${p}?`))
    ? next
    : fallback;
}
