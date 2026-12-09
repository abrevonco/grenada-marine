import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import type { FileStorage } from "../../domain/ports";

/**
 * Stores uploads under <root>/<tenantId>/<key>. Suitable for local development
 * and single-server deployments; use object storage behind the same interface
 * on serverless hosts, where the filesystem is not persistent.
 */
export function createLocalFileStorage(root: string): FileStorage {
  const resolve = (tenantId: string, key: string) => {
    if (!/^[0-9a-f-]{36}$/i.test(tenantId) || !/^[\w.-]+$/.test(key) || key.includes("..")) {
      throw new Error("Invalid storage path.");
    }
    return path.join(root, tenantId, key);
  };
  return {
    async put(tenantId, key, bytes) {
      const file = resolve(tenantId, key);
      await mkdir(path.dirname(file), { recursive: true });
      await writeFile(file, bytes);
    },
    async get(tenantId, key) {
      return new Uint8Array(await readFile(resolve(tenantId, key)));
    },
    async delete(tenantId, key) {
      await rm(resolve(tenantId, key), { force: true });
    },
  };
}

/** In-memory storage for tests. */
export function createMemoryFileStorage(): FileStorage {
  const files = new Map<string, Uint8Array>();
  return {
    async put(t, k, b) {
      files.set(`${t}/${k}`, b);
    },
    async get(t, k) {
      const f = files.get(`${t}/${k}`);
      if (!f) throw new Error("not found");
      return f;
    },
    async delete(t, k) {
      files.delete(`${t}/${k}`);
    },
  };
}
