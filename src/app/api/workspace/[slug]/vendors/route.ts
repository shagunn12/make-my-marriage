import "server-only";

import { getAuthenticatedUser, getManagementMembership } from "@/lib/auth/session";
import { isSameOriginRequest, jsonError, readJsonObject } from "@/lib/auth/request";
import { searchGooglePlaces, VendorSearchError } from "@/lib/vendors/google-places";
import { claimVendorSearchQuota } from "@/lib/vendors/quota";
import { VENDOR_CATEGORIES, type VendorCategory } from "@/lib/vendors/types";

export const runtime = "nodejs";

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }): Promise<Response> {
  if (!isSameOriginRequest(request)) return jsonError("Request could not be validated.", 403);
  const { slug } = await params;
  const user = await getAuthenticatedUser();
  if (!user) return jsonError("Please sign in to search for vendors.", 401);
  const membership = await getManagementMembership(user.id, slug);
  if (!membership) return jsonError("You don’t have access to these wedding vendors.", 404);

  const body = await readJsonObject(request);
  if (!body || typeof body.category !== "string" || !VENDOR_CATEGORIES.some((item) => item.value === body.category)) {
    return jsonError("Choose a valid vendor category.", 400);
  }
  const category = body.category as VendorCategory;
  const searchTerm = typeof body.searchTerm === "string" ? body.searchTerm.trim() : "";
  const searchArea = typeof body.searchArea === "string" ? body.searchArea.trim() : "";
  if (searchArea.length < 2 || searchArea.length > 200) return jsonError("Enter a search area between 2 and 200 characters.", 400);
  if (category === "OTHER" && (searchTerm.length < 2 || searchTerm.length > 100)) {
    return jsonError("Describe the wedding service you’re looking for, using 2 to 100 characters.", 400);
  }

  let quota: Awaited<ReturnType<typeof claimVendorSearchQuota>>;
  try {
    quota = await claimVendorSearchQuota(user.id, membership.weddingId.toHexString());
  } catch {
    console.error("Wedding vendor search quota could not be checked.");
    return jsonError("Vendor search is temporarily unavailable. Please try again shortly.", 503);
  }
  if (quota === "user") return jsonError("Your hourly vendor search limit (8 searches) has been reached. Please try again later.", 429);
  if (quota === "wedding") return jsonError("This wedding’s daily vendor search limit (30 searches) has been reached. Please try again after the daily reset.", 429);
  if (quota === "app") return jsonError("Today’s shared app vendor search limit has been reached. Please try again after the daily reset.", 429);

  try {
    const results = await searchGooglePlaces({
      category,
      searchTerm,
      searchArea,
    });
    return Response.json({ results }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof VendorSearchError) return jsonError(error.message, error.status);
    console.error("Wedding vendor search failed.");
    return jsonError("Vendor results are temporarily unavailable. Please try again shortly.", 503);
  }
}
