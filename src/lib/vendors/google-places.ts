import "server-only";

import { VENDOR_CATEGORIES, type VendorCategory, type WeddingVendorResult } from "@/lib/vendors/types";

type GooglePlace = {
  id?: unknown;
  displayName?: { text?: unknown };
  formattedAddress?: unknown;
  googleMapsUri?: unknown;
  websiteUri?: unknown;
  nationalPhoneNumber?: unknown;
  internationalPhoneNumber?: unknown;
};

function safeWebUrl(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 2000) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

function shortText(value: unknown, maxLength: number): string {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

export class VendorSearchError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

export async function searchGooglePlaces({
  category,
  searchTerm,
  searchArea,
}: {
  category: VendorCategory;
  searchTerm: string;
  searchArea: string;
}): Promise<WeddingVendorResult[]> {
  const apiKey = process.env.GOOGLE_MAPS_API_KEY?.trim();
  if (!apiKey) throw new VendorSearchError("Vendor search needs GOOGLE_MAPS_API_KEY in the server environment.", 503);

  const categoryInfo = VENDOR_CATEGORIES.find((item) => item.value === category);
  if (!categoryInfo) throw new VendorSearchError("Choose a valid vendor category.", 400);
  const location = searchArea.trim();
  if (location.length < 2 || location.length > 200) throw new VendorSearchError("Enter a search area between 2 and 200 characters.", 400);

  const service = category === "OTHER" ? searchTerm : categoryInfo.query;
  const textQuery = `${service} near ${location}`;
  let response: Response;
  try {
    response = await fetch("https://places.googleapis.com/v1/places:searchText", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": apiKey,
        "X-Goog-FieldMask": "places.id,places.displayName,places.formattedAddress,places.googleMapsUri,places.websiteUri,places.nationalPhoneNumber,places.internationalPhoneNumber",
      },
      body: JSON.stringify({ textQuery, pageSize: 10, regionCode: "IN", languageCode: "en" }),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    throw new VendorSearchError("Google Maps could not be reached. Please try again.", 503);
  }

  let payload: { places?: GooglePlace[]; error?: { status?: unknown; message?: unknown } };
  try {
    payload = await response.json() as { places?: GooglePlace[] };
  } catch {
    throw new VendorSearchError("Google Maps returned an unreadable response. Please try again shortly.", 503);
  }
  if (response.status === 429) throw new VendorSearchError("Google Maps search has reached its daily demo limit. Please try again tomorrow.", 429);
  if (!response.ok) {
    const providerStatus = typeof payload.error?.status === "string"
      ? payload.error.status
      : "unknown";
    console.error("Google Places vendor search failed with status", response.status, providerStatus);
    const providerMessage = typeof payload.error?.message === "string"
      ? payload.error.message.replaceAll(apiKey, "[redacted]").replace(/[\u0000-\u001f\u007f]/g, " ").slice(0, 240)
      : "";
    const message = response.status === 400
      ? `Google Maps rejected this search (${providerStatus}). ${providerMessage || "Check the search area and Places API access."}`
      : response.status === 403
        ? "Google Maps denied this request. Check that this key can use Places API (New)."
        : "Vendor results are temporarily unavailable. Please try again shortly.";
    throw new VendorSearchError(message, 503);
  }

  const places = Array.isArray(payload.places) ? payload.places : [];
  return places.flatMap((place) => {
    const id = shortText(place.id, 200);
    const name = shortText(place.displayName?.text, 180);
    const mapsUrl = safeWebUrl(place.googleMapsUri);
    if (!id || !name || !mapsUrl) return [];
    return [{
      id,
      name,
      category: categoryInfo.label,
      address: shortText(place.formattedAddress, 300),
      mapsUrl,
      websiteUrl: safeWebUrl(place.websiteUri),
      phone: shortText(place.internationalPhoneNumber ?? place.nationalPhoneNumber, 40) || null,
    } satisfies WeddingVendorResult];
  });
}
