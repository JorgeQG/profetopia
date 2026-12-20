import "server-only";
import { chileToIso, type SearchInput } from "./params";

// Lectura pública de la base de PRUEBAS con la clave publicable: RLS y los
// permisos de la base deciden qué se ve (anon solo puede usar search_offerings
// y leer materias, niveles y comunas).

export interface Area {
  code: string;
  name: string;
}

export interface Result {
  offering_id: string;
  provider_slug: string;
  provider_name: string;
  title: string;
  home_area_code: string | null;
  nee_experience: boolean;
  subtotal_clp: number;
  rating_avg: number | null;
  rating_count: number;
}

function config() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("Faltan NEXT_PUBLIC_SUPABASE_URL o NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
  return { url, headers: { apikey: key, "Content-Type": "application/json" } };
}

export async function listAreas(): Promise<Area[]> {
  const { url, headers } = config();
  const res = await fetch(`${url}/rest/v1/areas?select=code,name&order=name`, {
    headers,
    next: { revalidate: 86_400 },
  });
  if (!res.ok) throw new Error(`areas: ${res.status}`);
  return (await res.json()) as Area[];
}

export async function searchOfferings(input: SearchInput): Promise<Result[]> {
  const { url, headers } = config();
  const res = await fetch(`${url}/rest/v1/rpc/search_offerings`, {
    method: "POST",
    headers,
    cache: "no-store",
    body: JSON.stringify({
      p_subject_code: input.subject,
      p_level_code: input.level,
      p_modality: input.modality,
      p_area_code: input.area,
      p_starts_at: chileToIso(input.day, input.time),
      p_duration_min: input.duration,
      p_party_size: input.party,
      p_needs_nee: input.nee,
    }),
  });
  if (!res.ok) throw new Error(`search_offerings: ${res.status}`);
  return (await res.json()) as Result[];
}
