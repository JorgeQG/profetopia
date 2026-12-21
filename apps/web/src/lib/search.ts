import "server-only";
import { createClient as createAnonClient } from "@supabase/supabase-js";
import { cacheLife } from "next/cache";
import { supabaseEnv } from "./supabase/env";
import { chileToIso, type SearchInput } from "./search-params";

export interface Area {
  code: string;
  name: string;
}

export interface SearchResult {
  offering_id: string;
  provider_slug: string;
  provider_name: string;
  title: string;
  home_area_code: string | null;
  nee_experience: boolean;
  subtotal_clp: number;
  rating_avg: number | null;
  rating_count: number;
  photo_path: string | null;
}

/** Sin sesión (anon): la búsqueda y los catálogos son públicos y no dependen de quién mira. */
function anonClient() {
  const { url, key } = supabaseEnv();
  return createAnonClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export async function listAreas(): Promise<Area[]> {
  "use cache";
  cacheLife("days");
  const supabase = anonClient();
  const { data, error } = await supabase.from("areas").select("code, name").order("name");
  if (error) throw new Error(`areas: ${error.message}`);
  return data as Area[];
}

export async function searchOfferings(input: SearchInput): Promise<SearchResult[]> {
  const supabase = anonClient();
  const { data, error } = await supabase.rpc("search_offerings", {
    p_subject_code: input.subject,
    p_level_code: input.level,
    p_modality: input.modality,
    p_area_code: input.area,
    p_starts_at: chileToIso(input.day, input.time),
    p_duration_min: input.duration,
    p_party_size: input.party,
    p_needs_nee: input.nee,
  });
  if (error) throw new Error(`search_offerings: ${error.message}`);
  return data as SearchResult[];
}

export interface FeaturedOffering {
  offering_id: string;
  provider_slug: string;
  provider_name: string;
  title: string;
  subject_code: string;
  levels: string[];
  modalities: string[];
  from_per_hour_clp: number;
  nee_experience: boolean;
  rating_avg: number | null;
  rating_count: number;
  photo_path: string | null;
}

/** Clases que hoy pueden aparecer en una búsqueda (featured_offerings, pública). */
export async function featuredOfferings(limit = 6): Promise<FeaturedOffering[]> {
  "use cache";
  cacheLife("minutes");
  const { data, error } = await anonClient().rpc("featured_offerings", { p_limit: limit });
  if (error) throw new Error(`featured_offerings: ${error.message}`);
  return data as FeaturedOffering[];
}
