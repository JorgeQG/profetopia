import { NextResponse, type NextRequest } from "next/server";
import { HOME_BY_ROLE, getSessionUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

/** Con la sesión recién creada: crea la ficha de profesor si hace falta y lleva a su lugar. */
export async function GET(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.redirect(new URL("/entrar", request.url));
  if (user.role === "client" && user.intendedKind === "provider") {
    const supabase = await createClient();
    const { error } = await supabase.rpc("become_provider", { p_display_name: user.fullName ?? "Profe" });
    if (!error) return NextResponse.redirect(new URL("/panel", request.url));
  }
  return NextResponse.redirect(new URL(HOME_BY_ROLE[user.role], request.url));
}
