"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { signInSchema, signUpSchema } from "@profetopia/shared";
import { HOME_BY_ROLE, safeNext, type Role } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export interface FormState {
  error?: string;
  fieldErrors?: Record<string, string>;
  checkEmail?: boolean;
}

function fieldErrors(issues: readonly { path: PropertyKey[]; message: string }[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const i of issues) {
    const k = String(i.path[0] ?? "form");
    out[k] ??= i.message;
  }
  return out;
}

/** Después de entrar: si se registró como profesor y aún no tiene ficha, la crea. */
async function landingFor(next: string | null): Promise<string> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return "/entrar";
  const { data: profile } = await supabase
    .from("profiles")
    .select("role, full_name")
    .eq("id", user.id)
    .single<{ role: Role; full_name: string | null }>();
  let role: Role = profile?.role ?? "client";
  if (role === "client" && user.user_metadata?.account_kind === "provider") {
    const { error } = await supabase.rpc("become_provider", { p_display_name: profile?.full_name ?? "Profe" });
    if (!error) role = "provider";
  }
  return safeNext(next, HOME_BY_ROLE[role]);
}

export async function signIn(_prev: FormState, form: FormData): Promise<FormState> {
  const parsed = signInSchema.safeParse({ email: form.get("email"), password: form.get("password") });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error.issues) };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    if (error.code === "email_not_confirmed") {
      return { error: "Falta confirmar tu correo: abre el enlace que te enviamos." };
    }
    return { error: "El correo o la contraseña no coinciden." };
  }
  redirect(await landingFor(String(form.get("siguiente") ?? "") || null));
}

export async function signUp(_prev: FormState, form: FormData): Promise<FormState> {
  const parsed = signUpSchema.safeParse({
    kind: form.get("kind"),
    fullName: form.get("fullName"),
    email: form.get("email"),
    password: form.get("password"),
  });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error.issues) };
  const { kind, fullName, email, password } = parsed.data;
  const origin = (await headers()).get("origin") ?? "";
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: fullName, account_kind: kind },
      emailRedirectTo: origin ? `${origin}/auth/callback` : undefined,
    },
  });
  if (error) {
    if (error.code === "user_already_exists" || /already registered/i.test(error.message)) {
      return { error: "Ese correo ya tiene cuenta. Entra con tu contraseña." };
    }
    if (error.code === "weak_password") return { fieldErrors: { password: "Esa contraseña es muy débil." } };
    return { error: "No pudimos crear la cuenta. Vuelve a intentar en un momento." };
  }
  // Sin sesión: Supabase pide confirmar el correo antes de entrar.
  if (!data.session) return { checkEmail: true };
  redirect(await landingFor(null));
}
