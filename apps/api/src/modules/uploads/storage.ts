import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

export interface FileStorage {
  put(id: string, data: Buffer): Promise<void>;
  get(id: string): Promise<Buffer>;
  remove(id: string): Promise<void>;
}

export class StorageUnavailable extends Error {}

// Development only: files on this machine. Ids are database UUIDs, never user input.
export function diskStorage(folder: string): FileStorage {
  const path = (id: string) => join(folder, id);
  return {
    async put(id, data) {
      await mkdir(folder, { recursive: true });
      await writeFile(path(id), data);
    },
    get: (id) => readFile(path(id)),
    remove: (id) => rm(path(id), { force: true }),
  };
}

// A server's own disk is lost on redeploy, so production needs object storage (S3 or similar).
const refuse = async (): Promise<never> => {
  throw new StorageUnavailable();
};

export let storage: FileStorage =
  process.env.NODE_ENV === 'production'
    ? { put: refuse, get: refuse, remove: refuse }
    : diskStorage(resolve(process.env.UPLOAD_DIR ?? '.uploads'));

export function setStorage(next: FileStorage) {
  storage = next;
}
