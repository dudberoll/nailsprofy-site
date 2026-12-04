const database = () => new Promise<IDBDatabase>((resolve, reject) => {
  const request = indexedDB.open('nailsprofi-demo-photos', 1);
  request.onupgradeneeded = () => request.result.createObjectStore('originals');
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});

export async function readOriginal(id: string): Promise<Blob | undefined> {
  const db = await database();
  try { return await new Promise((resolve, reject) => {
    const request = db.transaction('originals').objectStore('originals').get(id);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  }); } finally { db.close(); }
}

export async function saveOriginal(id: string, photo: Blob): Promise<void> {
  const db = await database();
  try { await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction('originals', 'readwrite');
    transaction.objectStore('originals').put(photo, id);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  }); } finally { db.close(); }
}
