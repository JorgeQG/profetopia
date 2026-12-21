/** URL pública de la foto de un profesor (bucket público provider-photos). */
export function providerPhotoUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  return base ? `${base}/storage/v1/object/public/provider-photos/${path}` : null;
}

export const PROVIDER_PHOTO_BUCKET = "provider-photos";
