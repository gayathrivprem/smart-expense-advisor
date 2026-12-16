/**
 * Offline cache and duplicate-free expense queue backed by IndexedDB
 * (with automatic localStorage fallback). Cleared completely on logout.
 */

const DB_NAME = "expense_advisor_offline_db";
const DB_VERSION = 1;
const CACHE_STORE = "api_cache";
const QUEUE_STORE = "expense_queue";
const FALLBACK_CACHE_KEY = "offline_api_cache_fallback";
const FALLBACK_QUEUE_KEY = "offline_expense_queue_fallback";

let syncInFlight = false;

function openDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(CACHE_STORE)) {
        db.createObjectStore(CACHE_STORE, { keyPath: "key" });
      }
      if (!db.objectStoreNames.contains(QUEUE_STORE)) {
        db.createObjectStore(QUEUE_STORE, { keyPath: "client_request_id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function makeUuid() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `off_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export async function setCachedResponse(key, data) {
  const entry = { key, data, updatedAt: new Date().toISOString() };
  try {
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(CACHE_STORE, "readwrite");
      tx.objectStore(CACHE_STORE).put(entry);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    try {
      const map = JSON.parse(localStorage.getItem(FALLBACK_CACHE_KEY) || "{}");
      map[key] = entry;
      localStorage.setItem(FALLBACK_CACHE_KEY, JSON.stringify(map));
    } catch {
      // ignore quota errors
    }
  }
}

export async function getCachedResponse(key) {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(CACHE_STORE, "readonly");
      const req = tx.objectStore(CACHE_STORE).get(key);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    try {
      const map = JSON.parse(localStorage.getItem(FALLBACK_CACHE_KEY) || "{}");
      return map[key] || null;
    } catch {
      return null;
    }
  }
}

export async function enqueueExpense(payload, categoryName = "Others") {
  const client_request_id = payload.client_request_id || makeUuid();
  const item = {
    client_request_id,
    amount: Number(payload.amount),
    category_id: Number(payload.category_id),
    description: String(payload.description || "").trim(),
    date: payload.date,
    category_name: categoryName,
    queuedAt: new Date().toISOString(),
  };

  try {
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(QUEUE_STORE, "readwrite");
      tx.objectStore(QUEUE_STORE).put(item);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    const list = JSON.parse(localStorage.getItem(FALLBACK_QUEUE_KEY) || "[]");
    list.push(item);
    localStorage.setItem(FALLBACK_QUEUE_KEY, JSON.stringify(list));
  }

  window.dispatchEvent(new Event("offline-queue-changed"));
  return {
    id: client_request_id,
    ...item,
    is_anomaly_reviewed: false,
    pending_sync: true,
    created_at: item.queuedAt,
  };
}

export async function getQueuedExpenses() {
  try {
    const db = await openDb();
    const list = await new Promise((resolve, reject) => {
      const tx = db.transaction(QUEUE_STORE, "readonly");
      const req = tx.objectStore(QUEUE_STORE).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
    return list.map((item) => ({
      id: item.client_request_id,
      ...item,
      is_anomaly_reviewed: false,
      pending_sync: true,
      created_at: item.queuedAt,
    }));
  } catch {
    try {
      const list = JSON.parse(localStorage.getItem(FALLBACK_QUEUE_KEY) || "[]");
      return list.map((item) => ({
        id: item.client_request_id,
        ...item,
        is_anomaly_reviewed: false,
        pending_sync: true,
        created_at: item.queuedAt,
      }));
    } catch {
      return [];
    }
  }
}

async function removeQueuedExpense(clientRequestId) {
  try {
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(QUEUE_STORE, "readwrite");
      tx.objectStore(QUEUE_STORE).delete(clientRequestId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    const list = JSON.parse(localStorage.getItem(FALLBACK_QUEUE_KEY) || "[]");
    const next = list.filter((i) => i.client_request_id !== clientRequestId);
    localStorage.setItem(FALLBACK_QUEUE_KEY, JSON.stringify(next));
  }
}

export async function syncQueuedExpenses(apiClient) {
  if (syncInFlight || (typeof navigator !== "undefined" && !navigator.onLine)) {
    return { synced: 0 };
  }
  const token = localStorage.getItem("token");
  if (!token) return { synced: 0 };

  const queued = await getQueuedExpenses();
  if (queued.length === 0) return { synced: 0 };

  syncInFlight = true;
  let syncedCount = 0;
  try {
    for (const item of queued) {
      try {
        await apiClient.post(
          "/expenses",
          {
            amount: item.amount,
            category_id: item.category_id,
            description: item.description,
            date: item.date,
            client_request_id: item.client_request_id,
          },
          { headers: { "X-Offline-Sync": "1" } }
        );
        await removeQueuedExpense(item.client_request_id);
        syncedCount += 1;
      } catch (err) {
        // Stop on network failure; remove item if server rejected as permanent 4xx validation error
        if (err?.response && err.response.status >= 400 && err.response.status < 500) {
          await removeQueuedExpense(item.client_request_id);
        } else {
          break;
        }
      }
    }
  } finally {
    syncInFlight = false;
  }

  if (syncedCount > 0) {
    window.dispatchEvent(new Event("offline-queue-changed"));
    window.dispatchEvent(new Event("expense-updated"));
  }
  return { synced: syncedCount };
}

export async function clearOfflineData() {
  localStorage.removeItem(FALLBACK_CACHE_KEY);
  localStorage.removeItem(FALLBACK_QUEUE_KEY);
  try {
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction([CACHE_STORE, QUEUE_STORE], "readwrite");
      tx.objectStore(CACHE_STORE).clear();
      tx.objectStore(QUEUE_STORE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore if IndexedDB unavailable
  }
  window.dispatchEvent(new Event("offline-queue-changed"));
}
