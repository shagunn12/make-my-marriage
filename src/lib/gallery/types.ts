export type GalleryScopeType = "MAIN" | "EVENT";

export type GalleryEvent = {
  id: string;
  name: string;
  date: string | null;
  venueName: string;
};

export type GalleryLinkSummary = {
  id: string;
  scopeType: GalleryScopeType;
  eventId: string | null;
  eventName: string | null;
  createdAt: string;
};

export type GalleryPhoto = {
  id: string;
  eventId: string;
  eventName: string;
  contentType: string;
  sizeBytes: number;
  createdAt: string;
  imageUrl: string;
};

export type GalleryAlbum = {
  event: GalleryEvent;
  photos: GalleryPhoto[];
  hasMore: boolean;
  nextOffset: number;
};

export type PublicGallery = {
  weddingName: string;
  brideName: string;
  groomName: string;
  scopeType: GalleryScopeType;
  selectedEventId: string | null;
  events: GalleryEvent[];
  albums: GalleryAlbum[];
  storageReady: boolean;
};
