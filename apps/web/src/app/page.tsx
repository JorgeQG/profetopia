import { APP_NAME } from "@profetopia/shared";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 px-6 py-24 text-center">
      <h1 className="text-4xl font-semibold tracking-tight">{APP_NAME}</h1>
      <p className="max-w-sm text-lg text-zinc-600">
        Clases particulares y preuniversitario con profesores titulados, online o
        presenciales.
      </p>
      <p className="text-sm text-zinc-500">Muy pronto.</p>
    </main>
  );
}
