import type { ProjectMaterialItem } from '../types';

const storeName = 'packages';

function openMaterialDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('grouve-evaluation-materials', 1);
    request.onupgradeneeded = () => request.result.createObjectStore(storeName);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function withMaterialFiles<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const database = await openMaterialDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction(storeName, mode);
      const request = run(transaction.objectStore(storeName));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error ?? new Error('Could not access the uploaded files.'));
    });
  } finally {
    database.close();
  }
}

export function saveMaterialFiles(materialId: string, files: Record<string, File>) {
  return withMaterialFiles('readwrite', (store) => store.put(files, materialId));
}

export async function loadMaterialFile(materialId: string, item: ProjectMaterialItem): Promise<File> {
  if (item.file?.demoText !== undefined) {
    return new File([item.file.demoText], item.file.name, { type: item.file.type });
  }
  const files: Record<string, File> | undefined = await withMaterialFiles('readonly', (store) => store.get(materialId));
  const file = files?.[item.id];
  if (!file) throw new Error('This file is unavailable in this browser.');
  return file;
}

export function clearMaterialFiles() {
  return withMaterialFiles('readwrite', (store) => store.clear());
}
