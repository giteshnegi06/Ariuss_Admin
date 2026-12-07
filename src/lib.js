/* Formatting + shared constants. The API stores times as UTC "YYYY-MM-DD HH:MM:SS". */
export const TZ = -new Date().getTimezoneOffset();
export const fromSql = (s) => (s ? new Date(s.replace(" ", "T") + "Z") : null);
export const toSql = (d) => d.toISOString().slice(0, 19).replace("T", " ");

const pad = (n) => String(n).padStart(2, "0");
// <input type="datetime-local"> works in local time
export const toLocalInput = (s) => { const d = fromSql(s); return d ? `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}` : ""; };
export const fromLocalInput = (v) => (v ? toSql(new Date(v)) : null);

/* 12-hour clock with a clear AM/PM, e.g. "10:00 AM", "4:30 PM" */
export const clock = (d) => d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true });
export const fmtTime = (s) => { const d = fromSql(s); return d ? clock(d) : ""; };
export const fmtDate = (s, o = {}) => fromSql(s)?.toLocaleDateString("en-IN", { day: "numeric", month: "short", ...o }) ?? "";
export const fmtDateTime = (s) => (s ? `${fmtDate(s)}, ${fmtTime(s)}` : "");

export function ago(s) {
  const d = fromSql(s);
  if (!d) return "";
  const m = Math.round((Date.now() - d) / 6e4);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const dd = Math.round(h / 24);
  return dd < 7 ? `${dd}d ago` : fmtDate(s);
}

export function relDay(s) {
  const d = fromSql(s);
  if (!d) return "";
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const diff = Math.round((new Date(d).setHours(0, 0, 0, 0) - today) / 864e5);
  if (diff === 0) return `Today, ${fmtTime(s)}`;
  if (diff === 1) return `Tomorrow, ${fmtTime(s)}`;
  if (diff === -1) return `Yesterday, ${fmtTime(s)}`;
  return fmtDateTime(s);
}

export const initials = (n = "") => n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();

export const SOURCES = { enquiry: "Enquiry", contact: "Contact", franchise: "Franchise" };
export const STATUSES = { new: "New", contacted: "Contacted", quoted: "Quoted", won: "Won", lost: "Lost" };
export const STAGES = { apply: "Applied", call: "Call", site_visit: "Site visit", agreement: "Agreement", build: "We build", launch: "Launch" };

export const telHref = (p) => `tel:${String(p || "").replace(/[^\d+]/g, "")}`;
export const waHref = (p, text = "") => {
  let d = String(p || "").replace(/\D/g, "");
  if (d.length === 10) d = `91${d}`;
  return `https://wa.me/${d}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
};
