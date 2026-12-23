import Link from "next/link";
import { Suspense } from "react";
import { getSessionUser, HOME_BY_ROLE } from "@/lib/auth";
import { signOut } from "@/app/actions/session";
import { LogoMark } from "@/components/logo";

const PLACE_LABEL = { client: "Mi cuenta", provider: "Mi panel", admin: "Equipo" } as const;

export function SiteHeader() {
  return (
    <header className="border-b border-paper-line">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-3 sm:gap-3 sm:px-5">
        <div className="flex items-center gap-6">
          <Link href="/" className="flex min-h-11 items-center gap-1 font-display text-lg font-bold text-ink-strong sm:gap-2 sm:text-2xl">
            <LogoMark className="size-9 shrink-0 sm:size-10" />
            <span className="max-[359px]:sr-only">Profetopía</span>
          </Link>
          <nav aria-label="Secciones" className="hidden items-center gap-5 md:flex">
            <Link href="/#como-funciona" className="inline-flex min-h-11 items-center text-text hover:text-ink hover:underline">
              Cómo funciona
            </Link>
            <Link href="/#para-profes" className="inline-flex min-h-11 items-center text-text hover:text-ink hover:underline">
              Para profes
            </Link>
          </nav>
        </div>
        <Suspense fallback={<span className="h-11" />}>
          <SessionNav />
        </Suspense>
      </div>
    </header>
  );
}

async function SessionNav() {
  const user = await getSessionUser();
  if (!user) {
    return (
      <nav aria-label="Cuenta" className="flex items-center gap-1 whitespace-nowrap">
        <Link href="/entrar" className="inline-flex min-h-11 items-center px-2 sm:px-3 font-bold text-ink hover:underline">
          Entrar
        </Link>
        <Link href="/registro" className="btn btn-secondary min-h-11 px-3! text-[0.9375rem] sm:px-4! sm:text-base">
          Crear cuenta
        </Link>
      </nav>
    );
  }
  return (
    <nav aria-label="Cuenta" className="flex items-center gap-1">
      <Link
        href={HOME_BY_ROLE[user.role]}
        className="inline-flex min-h-11 items-center px-3 font-bold text-ink hover:underline"
      >
        {PLACE_LABEL[user.role]}
      </Link>
      <form action={signOut}>
        <button type="submit" className="inline-flex min-h-11 items-center px-3 text-muted hover:text-text hover:underline">
          Salir
        </button>
      </form>
    </nav>
  );
}
