export type PendingShot = {
  id: string;
  userId: string;
  bucket: string;
  path: string;
  body: Blob;
  /** Epoch ms when queued; older records without it stay valid. */
  createdAt?: number;
};

const databaseName = "potoo-storage-queue";
const storeName = "shots";
export const SHOT_QUEUE_TTL_MS = 24 * 60 * 60 * 1000;

let cachedFactory: IDBFactory | undefined;
let cachedDbPromise: Promise<IDBDatabase> | undefined;

function resetConnection(db?: IDBDatabase) {
  db?.close();
  cachedDbPromise = undefined;
  cachedFactory = undefined;
}

function openDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") {
    return Promise.reject(new Error("IndexedDB is unavailable"));
  }
  if (cachedDbPromise && cachedFactory === indexedDB) {
    return cachedDbPromise;
  }
  const factory = indexedDB;
  cachedFactory = factory;
  const promise = new Promise<IDBDatabase>((resolve, reject) => {
    const request = factory.open(databaseName, 1);
    let blocked = false;
    request.onupgradeneeded = () => {
      const store = request.result.createObjectStore(storeName, { keyPath: "id" });
      store.createIndex("userId", "userId");
    };
    request.onblocked = () => {
      blocked = true;
      resetConnection();
      reject(new Error("IndexedDB is blocked"));
    };
    request.onerror = () => {
      resetConnection();
      reject(request.error ?? new Error("IndexedDB open failed"));
    };
    request.onsuccess = () => {
      const db = request.result;
      if (blocked) {
        db.close();
        return;
      }
      db.onversionchange = () => resetConnection(db);
      db.onclose = () => {
        if (cachedDbPromise === promise) resetConnection();
      };
      resolve(db);
    };
  });
  cachedDbPromise = promise;
  return promise;
}

async function transaction<T>(
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await openDatabase();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const request = operation(tx.objectStore(storeName));
    tx.oncomplete = () => resolve(request.result);
    tx.onabort = () =>
      reject(tx.error ?? request.error ?? new Error("IndexedDB transaction aborted"));
    tx.onerror = () =>
      reject(tx.error ?? request.error ?? new Error("IndexedDB transaction failed"));
  });
}

async function pruneExpired(now = Date.now(), ttlMs = SHOT_QUEUE_TTL_MS): Promise<number> {
  const db = await openDatabase();
  return new Promise<number>((resolve, reject) => {
    let removed = 0;
    const tx = db.transaction(storeName, "readwrite");
    const store = tx.objectStore(storeName);
    const cursorRequest = store.openCursor();
    cursorRequest.onsuccess = () => {
      const cursor = cursorRequest.result;
      if (!cursor) return;
      const record = cursor.value as PendingShot;
      if (typeof record.createdAt === "number" && now - record.createdAt > ttlMs) {
        cursor.delete();
        removed += 1;
      }
      cursor.continue();
    };
    tx.oncomplete = () => resolve(removed);
    tx.onabort = () =>
      reject(tx.error ?? cursorRequest.error ?? new Error("IndexedDB prune aborted"));
    tx.onerror = () =>
      reject(tx.error ?? cursorRequest.error ?? new Error("IndexedDB prune failed"));
  });
}

export const shotQueue = {
  async add(shot: PendingShot): Promise<void> {
    await transaction("readwrite", (store) =>
      store.add({ ...shot, createdAt: shot.createdAt ?? Date.now() }),
    );
  },
  async list(userId: string): Promise<PendingShot[]> {
    await pruneExpired();
    return transaction("readonly", (store) => store.index("userId").getAll(userId));
  },
  async remove(id: string): Promise<void> {
    await transaction("readwrite", (store) => store.delete(id));
  },
  pruneExpired,
};
