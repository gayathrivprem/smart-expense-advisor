import axios from "axios";
import {
  enqueueExpense,
  getCachedResponse,
  setCachedResponse,
} from "../utils/offlineStore";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "/api",
  headers: {
    "Content-Type": "application/json",
  },
});

function buildCacheKey(config) {
  const url = config?.url || "";
  const params = config?.params ? JSON.stringify(config.params) : "";
  return `${url}::${params}`;
}

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  async (response) => {
    const method = (response.config?.method || "get").toLowerCase();
    const url = response.config?.url || "";
    const isBlob = response.config?.responseType === "blob";
    if (method === "get" && !isBlob && !url.startsWith("/auth/")) {
      await setCachedResponse(buildCacheKey(response.config), response.data);
    }
    return response;
  },
  async (error) => {
    const config = error.config || {};
    const method = (config.method || "get").toLowerCase();
    const url = config.url || "";
    const isNetworkError = !error.response;

    if (error.response?.status === 401) {
      const path = window.location.pathname;
      if (path !== "/login" && path !== "/register" && path !== "/admin/login") {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
      }
      return Promise.reject(error);
    }

    // Offline GET fallback: return last loaded data
    if (isNetworkError && method === "get" && config.responseType !== "blob" && !url.startsWith("/auth/")) {
      const cached = await getCachedResponse(buildCacheKey(config));
      if (cached) {
        window.dispatchEvent(
          new CustomEvent("offline-cache-used", { detail: { updatedAt: cached.updatedAt } })
        );
        return {
          data: cached.data,
          status: 200,
          statusText: "OK (Offline Cache)",
          headers: { "x-from-offline-cache": "true" },
          config,
        };
      }
    }

    // Offline POST /expenses queueing (skip if already a sync replay)
    const isSyncReplay = Boolean(config.headers?.["X-Offline-Sync"]);
    if (isNetworkError && method === "post" && url === "/expenses" && !isSyncReplay) {
      try {
        const body = typeof config.data === "string" ? JSON.parse(config.data) : config.data;
        const catsCached = await getCachedResponse("/categories::");
        const catName =
          catsCached?.data?.find((c) => Number(c.id) === Number(body.category_id))?.name ||
          "Others";
        const queuedItem = await enqueueExpense(body, catName);
        return {
          data: queuedItem,
          status: 202,
          statusText: "Accepted (Offline Queued)",
          headers: { "x-offline-queued": "true" },
          config,
        };
      } catch {
        // fall through to normal error
      }
    }

    return Promise.reject(error);
  }
);

export default api;
