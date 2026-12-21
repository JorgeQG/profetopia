import "server-only";
import type { VerificationStatus } from "@profetopia/shared";
import { createClient } from "./supabase/server";

export interface OwnProvider {
  id: string;
  slug: string;
  display_name: string;
  bio: string | null;
  verification_status: VerificationStatus;
  verified_at: string | null;
  credentials_valid_until: string | null;
  modalities: string[];
  features: string[];
  home_area_code: string | null;
  degree_title: string | null;
  degree_institution: string | null;
  submitted_at: string | null;
  review_note: string | null;
  photo_path: string | null;
}

export async function getOwnProvider(profileId: string): Promise<OwnProvider | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("providers")
    .select(
      "id, slug, display_name, bio, verification_status, verified_at, credentials_valid_until, modalities, features, home_area_code, degree_title, degree_institution, submitted_at, review_note, photo_path",
    )
    .eq("profile_id", profileId)
    .maybeSingle<OwnProvider>();
  return data;
}

export const dateCl = new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Santiago" });
