/** The uploaded font as kept in this browser. */
export interface StoredUserFont {
  /** File name without its extension, for display only. */
  name: string;
  bytes: ArrayBuffer;
}

const DB_NAME = 'pfsense-ui-fonts';
const STORE = 'fonts';
const KEY = 'user';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('font storage is blocked by another tab'));
  });
}

/** Runs one request and resolves once its transaction is really committed. */
async function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = db.transaction(STORE, mode);
      const request = action(transaction.objectStore(STORE));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    db.close();
  }
}

export async function readUserFont(): Promise<StoredUserFont | null> {
  const record = await run<unknown>('readonly', (store) => store.get(KEY));
  const font = record as Partial<StoredUserFont> | undefined;
  return typeof font?.name === 'string' && font.bytes instanceof ArrayBuffer ? { name: font.name, bytes: font.bytes } : null;
}

export async function writeUserFont(font: StoredUserFont): Promise<void> {
  await run('readwrite', (store) => store.put(font, KEY));
}

export async function deleteUserFont(): Promise<void> {
  await run('readwrite', (store) => store.delete(KEY));
}
