import { createClient } from '@supabase/supabase-js';

export type Bucket = 'originals' | 'previews';

/** File storage boundary. Production uses Supabase Storage; tests use memory. */
export interface StorageAdapter {
  /** One-time link the browser uses to upload straight to storage (bypasses the 4.5 MB API limit). */
  createSignedUpload(bucket: Bucket, path: string): Promise<{ signedUrl: string; token: string }>;
  download(bucket: Bucket, path: string): Promise<Buffer | null>;
  put(bucket: Bucket, path: string, bytes: Buffer, contentType: string): Promise<void>;
  remove(bucket: Bucket, paths: string[]): Promise<void>;
  /** Short-lived private link (admin only). */
  createSignedDownload(bucket: Bucket, path: string, seconds: number): Promise<string>;
  /** Only meaningful for the public 'previews' bucket. */
  publicUrl(path: string): string;
}

export function createSupabaseStorage(url: string, serviceRoleKey: string): StorageAdapter {
  const client = createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return {
    async createSignedUpload(bucket, path) {
      const { data, error } = await client.storage.from(bucket).createSignedUploadUrl(path);
      if (error) throw new Error(`Storage error: ${error.message}`);
      return { signedUrl: data.signedUrl, token: data.token };
    },
    async download(bucket, path) {
      const { data, error } = await client.storage.from(bucket).download(path);
      if (error) return null;
      return Buffer.from(await data.arrayBuffer());
    },
    async put(bucket, path, bytes, contentType) {
      const { error } = await client.storage
        .from(bucket)
        .upload(path, bytes, { contentType, upsert: false });
      if (error) throw new Error(`Storage error: ${error.message}`);
    },
    async remove(bucket, paths) {
      if (paths.length === 0) return;
      const { error } = await client.storage.from(bucket).remove(paths);
      if (error) throw new Error(`Storage error: ${error.message}`);
    },
    async createSignedDownload(bucket, path, seconds) {
      const { data, error } = await client.storage.from(bucket).createSignedUrl(path, seconds);
      if (error) throw new Error(`Storage error: ${error.message}`);
      return data.signedUrl;
    },
    publicUrl(path) {
      return client.storage.from('previews').getPublicUrl(path).data.publicUrl;
    },
  };
}

export function createMemoryStorage() {
  const files = new Map<string, Buffer>();
  const key = (bucket: Bucket, path: string) => `${bucket}/${path}`;
  const adapter: StorageAdapter = {
    createSignedUpload: (bucket, path) =>
      Promise.resolve({ signedUrl: `memory://upload/${key(bucket, path)}`, token: 't' }),
    download: (bucket, path) => Promise.resolve(files.get(key(bucket, path)) ?? null),
    put(bucket, path, bytes) {
      files.set(key(bucket, path), bytes);
      return Promise.resolve();
    },
    remove(bucket, paths) {
      for (const path of paths) files.delete(key(bucket, path));
      return Promise.resolve();
    },
    createSignedDownload: (bucket, path, seconds) =>
      Promise.resolve(`memory://signed/${key(bucket, path)}?expires=${seconds}`),
    publicUrl: (path) => `https://cdn.test/previews/${path}`,
  };
  return { adapter, files };
}
