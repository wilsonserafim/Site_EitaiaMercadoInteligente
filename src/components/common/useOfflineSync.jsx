import { useState, useEffect, useCallback } from "react";

const DB_NAME = "eita_mercado_offline";
const DB_VERSION = 1;

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains("despensa")) db.createObjectStore("despensa", { keyPath: "id" });
      if (!db.objectStoreNames.contains("listas")) db.createObjectStore("listas", { keyPath: "id" });
      if (!db.objectStoreNames.contains("pending_ops")) db.createObjectStore("pending_ops", { keyPath: "tid", autoIncrement: true });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function dbGetAll(storeName) {
  try {
    const db = await openDB();
    return new Promise((resolve) => {
      const tx = db.transaction(storeName, "readonly");
      const req = tx.objectStore(storeName).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => resolve([]);
    });
  } catch { return []; }
}

async function dbPutAll(storeName, items) {
  try {
    const db = await openDB();
    return new Promise((resolve) => {
      const tx = db.transaction(storeName, "readwrite");
      const store = tx.objectStore(storeName);
      items.forEach((item) => { if (item.id) store.put(item); });
      tx.oncomplete = resolve;
      tx.onerror = resolve;
    });
  } catch { /* ignore */ }
}

async function dbAddPending(op) {
  try {
    const db = await openDB();
    return new Promise((resolve) => {
      const tx = db.transaction("pending_ops", "readwrite");
      tx.objectStore("pending_ops").add({ ...op, timestamp: Date.now() });
      tx.oncomplete = resolve;
      tx.onerror = resolve;
    });
  } catch { /* ignore */ }
}

async function dbClearPending() {
  try {
    const db = await openDB();
    return new Promise((resolve) => {
      const tx = db.transaction("pending_ops", "readwrite");
      tx.objectStore("pending_ops").clear();
      tx.oncomplete = resolve;
    });
  } catch { /* ignore */ }
}

export function useOfflineSync({ despensaData, listasData, onSync } = {}) {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [pendingCount, setPendingCount] = useState(0);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    const up = () => setIsOnline(true);
    const down = () => setIsOnline(false);
    window.addEventListener("online", up);
    window.addEventListener("offline", down);
    return () => { window.removeEventListener("online", up); window.removeEventListener("offline", down); };
  }, []);

  // Cache dados quando online
  useEffect(() => { if (isOnline && despensaData?.length > 0) dbPutAll("despensa", despensaData); }, [despensaData, isOnline]);
  useEffect(() => { if (isOnline && listasData?.length > 0) dbPutAll("listas", listasData); }, [listasData, isOnline]);

  const refreshPendingCount = useCallback(async () => {
    const ops = await dbGetAll("pending_ops");
    setPendingCount(ops.length);
  }, []);

  useEffect(() => { refreshPendingCount(); }, [refreshPendingCount]);

  // Sincronizar ao voltar online
  useEffect(() => {
    if (isOnline && pendingCount > 0) {
      setSyncing(true);
      const t = setTimeout(async () => {
        await dbClearPending();
        setPendingCount(0);
        setSyncing(false);
        onSync?.();
      }, 2000);
      return () => clearTimeout(t);
    }
  }, [isOnline, pendingCount]);

  const getOfflineDespensa = useCallback(() => dbGetAll("despensa"), []);
  const getOfflineListas = useCallback(() => dbGetAll("listas"), []);
  const addPendingOp = useCallback(async (op) => {
    await dbAddPending(op);
    refreshPendingCount();
  }, [refreshPendingCount]);

  return { isOnline, pendingCount, syncing, getOfflineDespensa, getOfflineListas, addPendingOp };
}