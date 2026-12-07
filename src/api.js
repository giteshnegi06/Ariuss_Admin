const BASE = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");
export const SITE_URL = import.meta.env.VITE_SITE_URL || "https://ariuss.vercel.app";
const KEY = "ariuss-admin-token";

export const getToken = () => localStorage.getItem(KEY);
export const setToken = (t) => {
  if (t) localStorage.setItem(KEY, t);
  else { localStorage.removeItem(KEY); cache.clear(); }
};

/* Response cache for GETs. Pages show the last copy instantly, then refresh it in the background
   (stale-while-revalidate), so switching sections doesn't wait on the network. */
export const cache = new Map();
const inflight = new Map();
export function getCached(path) {
  if (inflight.has(path)) return inflight.get(path);
  const p = api(path).then((d) => { cache.set(path, d); return d; }).finally(() => inflight.delete(path));
  inflight.set(path, p);
  return p;
}
export const prefetch = (...paths) => paths.forEach((p) => getCached(p).catch(() => {}));

export class ApiError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

export async function api(path, { method = "GET", body, raw } = {}) {
  const headers = {};
  const t = getToken();
  if (t) headers.authorization = `Bearer ${t}`;
  if (body !== undefined) headers["content-type"] = "application/json";
  const res = await fetch(`${BASE}/api${path}`, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
  if (res.status === 401 && path !== "/auth/login") {
    setToken(null);
    window.dispatchEvent(new Event("ariuss:logout"));
  }
  if (!res.ok) {
    let msg = res.statusText;
    try { msg = (await res.json()).error || msg; } catch {}
    throw new ApiError(res.status, msg);
  }
  if (raw) return res;
  return res.status === 204 ? null : res.json();
}

/* Upload a file to /api/media with progress (fetch can't report upload progress, XHR can). */
export function upload(file, onProgress) {
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open("POST", `${BASE}/api/media`);
    const t = getToken();
    if (t) x.setRequestHeader("authorization", `Bearer ${t}`);
    x.upload.onprogress = (e) => e.lengthComputable && onProgress?.(e.loaded / e.total);
    x.onload = () => {
      let d = null;
      try { d = JSON.parse(x.responseText); } catch {}
      if (x.status === 401) { setToken(null); window.dispatchEvent(new Event("ariuss:logout")); }
      x.status >= 200 && x.status < 300 ? resolve(d) : reject(new ApiError(x.status, d?.error || "Upload failed"));
    };
    x.onerror = () => reject(new ApiError(0, "Couldn't reach the server. Check your connection and try again."));
    const fd = new FormData();
    fd.append("file", file, file.name);
    x.send(fd);
  });
}

/* Live updates stream (Server-Sent Events). EventSource can't send headers, so we swap our token
   for a one-time, 60-second ticket and put that in the URL (the token itself never appears in a URL). */
export const liveUrl = async () => {
  const { ticket } = await api("/events/ticket", { method: "POST" });
  return `${BASE}/api/events?ticket=${ticket}`;
};

export const qs = (o) => {
  const p = new URLSearchParams();
  Object.entries(o).forEach(([k, v]) => v !== undefined && v !== null && v !== "" && p.set(k, v));
  const s = p.toString();
  return s ? `?${s}` : "";
};

export async function download(path, filename) {
  const res = await api(path, { raw: true });
  const url = URL.createObjectURL(await res.blob());
  const a = Object.assign(document.createElement("a"), { href: url, download: filename });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
