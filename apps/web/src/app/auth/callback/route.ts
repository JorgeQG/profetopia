import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

/** Regreso desde el correo de confirmación: cambia el código por una sesión. */
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL("/entrar/listo", request.url));
  }
  return NextResponse.redirect(new URL("/entrar?error=enlace", request.url));
}
