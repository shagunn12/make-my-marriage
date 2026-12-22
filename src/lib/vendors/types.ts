export const VENDOR_CATEGORIES = [
  { value: "PHOTOGRAPHER", label: "Photographer", query: "wedding photographer" },
  { value: "VIDEOGRAPHER", label: "Videographer", query: "wedding videographer" },
  { value: "CATERER", label: "Caterer", query: "wedding caterer" },
  { value: "DECORATOR", label: "Decorator", query: "wedding decorator" },
  { value: "MAKEUP_ARTIST", label: "Makeup artist", query: "bridal makeup artist" },
  { value: "ENTERTAINMENT", label: "Music & entertainment", query: "wedding music entertainment" },
  { value: "VENUE", label: "Venue", query: "wedding venue" },
  { value: "OTHER", label: "Other wedding service", query: "" },
] as const;

export type VendorCategory = (typeof VENDOR_CATEGORIES)[number]["value"];

export type WeddingVendorResult = {
  id: string;
  name: string;
  category: string;
  address: string;
  mapsUrl: string;
  websiteUrl: string | null;
  phone: string | null;
};
