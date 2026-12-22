import "server-only";

import { DeleteObjectCommand, GetObjectCommand, HeadObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

const imageTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_IMAGE_BYTES = 15 * 1024 * 1024;
let client: S3Client | null = null;

export class GalleryStorageNotConfiguredError extends Error {
  constructor() { super("Wedding photo storage is not configured yet."); }
}

function getStorage() {
  const endpoint = process.env.TIGRIS_ENDPOINT || "https://t3.storage.dev";
  const accessKeyId = process.env.TIGRIS_ACCESS_KEY_ID;
  const secretAccessKey = process.env.TIGRIS_SECRET_ACCESS_KEY;
  const bucket = process.env.TIGRIS_BUCKET_NAME;
  if (!accessKeyId || !secretAccessKey || !bucket) throw new GalleryStorageNotConfiguredError();
  client ??= new S3Client({
    region: "auto",
    endpoint,
    credentials: { accessKeyId, secretAccessKey },
  });
  return { client, bucket };
}

export function isGalleryStorageConfigured() {
  return Boolean(process.env.TIGRIS_ACCESS_KEY_ID && process.env.TIGRIS_SECRET_ACCESS_KEY && process.env.TIGRIS_BUCKET_NAME);
}

export function isAllowedGalleryImage(contentType: string, sizeBytes: number) {
  return imageTypes.has(contentType) && Number.isInteger(sizeBytes) && sizeBytes > 0 && sizeBytes <= MAX_IMAGE_BYTES;
}

export async function createGalleryUploadUrl(objectKey: string, contentType: string, sizeBytes: number) {
  const { client: s3, bucket } = getStorage();
  return getSignedUrl(s3, new PutObjectCommand({ Bucket: bucket, Key: objectKey, ContentType: contentType, ContentLength: sizeBytes }), { expiresIn: 600 });
}

export async function createGalleryReadUrl(objectKey: string) {
  const { client: s3, bucket } = getStorage();
  return getSignedUrl(s3, new GetObjectCommand({ Bucket: bucket, Key: objectKey }), { expiresIn: 3600 });
}

export async function verifyUploadedGalleryImage(objectKey: string, contentType: string, expectedSizeBytes: number) {
  const { client: s3, bucket } = getStorage();
  const head = await s3.send(new HeadObjectCommand({ Bucket: bucket, Key: objectKey }));
  if (head.ContentLength !== expectedSizeBytes || head.ContentType !== contentType) return false;

  const object = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: objectKey, Range: "bytes=0-15" }));
  const bytes = object.Body ? await object.Body.transformToByteArray() : new Uint8Array();
  if (contentType === "image/jpeg") return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (contentType === "image/png") return bytes.length >= 8 && [137,80,78,71,13,10,26,10].every((byte, index) => bytes[index] === byte);
  if (contentType === "image/webp") return bytes.length >= 12 && String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP";
  return false;
}

export async function deleteGalleryObject(objectKey: string) {
  const { client: s3, bucket } = getStorage();
  await s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: objectKey }));
}
