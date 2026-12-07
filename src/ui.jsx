import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { initials } from "./lib";
import { cache, getCached } from "./api";

/* ---------------- icons ---------------- */
const P = {
  search: "M11 19a8 8 0 100-16 8 8 0 000 16zM21 21l-4.3-4.3",
  plus: "M12 5v14M5 12h14",
  x: "M6 6l12 12M18 6L6 18",
  chev: "M6 9l6 6 6-6",
  right: "M5 12h14M13 6l6 6-6 6",
  phone: "M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2",
  mail: "M3 6h18v12H3zM3 7l9 6 9-6",
  pin: "M12 21s-7-6.2-7-11.5A7 7 0 0112 2.5a7 7 0 017 7C19 14.8 12 21 12 21zM12 12.5a3 3 0 100-6 3 3 0 000 6z",
  wa: "M4 20l1.3-3.9A8 8 0 1112 20a8 8 0 01-4-1.1L4 20z",
  trash: "M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3",
  edit: "M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4",
  download: "M12 4v12M6 10l6 6 6-6M4 20h16",
  eye: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 15a3 3 0 100-6 3 3 0 000 6z",
  eyeOff: "M3 3l18 18M10.6 5.1A10 10 0 0112 5c6.5 0 10 7 10 7a17 17 0 01-3.2 4M6.6 6.6C3.8 8.4 2 12 2 12s3.5 7 10 7a9.700 9.700 0 005.4-1.6",
  up: "M12 19V5M6 11l6-6 6 6",
  down: "M12 5v14M6 13l6 6 6-6",
  ext: "M14 4h6v6M20 4l-9 9M18 14v6H4V6h6",
  logout: "M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10",
  clock: "M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 2",
  user: "M12 12a4 4 0 100-8 4 4 0 000 8zM4 21a8 8 0 0116 0",
  check: "M5 12l5 5 9-10",
  play: "M8 5v14l11-7z",
  doc: "M6 3h9l4 4v14H6zM14 3v5h5",
  box: "M3 7l9-4 9 4-9 4-9-4zM3 7v10l9 4 9-4V7M12 11v10",
  menu: "M4 7h16M4 12h16M4 17h16",
  note: "M4 4h16v12H8l-4 4z",
  calendar: "M4 6h16v14H4zM4 10h16M9 3v4M15 3v4",
};
export function Icon({ name, size = 18, stroke = 1.6, ...p }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={name === "play" ? "currentColor" : "none"} stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...p}>
      <path d={P[name]} />
    </svg>
  );
}

/* ---------------- small bits ---------------- */
export const Avatar = ({ name, size = 30, dark }) => (
  <span className={`av${dark ? " av--dark" : ""}`} style={{ width: size, height: size, fontSize: size * 0.38 }} title={name}>{initials(name)}</span>
);

export const Pill = ({ tone = "", children }) => <span className={`pill pill--${tone}`}>{children}</span>;

export function Toggle({ on, onChange, label }) {
  return (
    <button type="button" role="switch" aria-checked={!!on} aria-label={label} className={`tg${on ? " on" : ""}`} onClick={(e) => { e.stopPropagation(); onChange(!on); }}>
      <i />
    </button>
  );
}

export function Spark({ data, w = 220, h = 56, color = "#fff" }) {
  if (!data?.length) return null;
  const max = Math.max(1, ...data), step = w / (data.length - 1 || 1);
  const pts = data.map((v, i) => [i * step, h - 4 - (v / max) * (h - 10)]);
  const line = pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" ");
  const last = pts[pts.length - 1];
  return (
    <svg className="spark" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" width="100%" height={h} aria-hidden="true">
      <defs><linearGradient id="spg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={color} stopOpacity=".22" /><stop offset="1" stopColor={color} stopOpacity="0" /></linearGradient></defs>
      <path d={`${line} L${w} ${h} L0 ${h}Z`} fill="url(#spg)" />
      <path d={line} fill="none" stroke={color} strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
      <circle cx={last[0]} cy={last[1]} r="3.2" fill={color} />
    </svg>
  );
}

export const Empty = ({ children = "Nothing here yet." }) => <div className="empty">{children}</div>;
export const Spinner = () => <div className="spin" aria-label="Loading" />;

/* ---------------- custom select (no native dropdowns) ---------------- */
export function Select({ value, onChange, options, placeholder = "Select", className = "", small, ariaLabel }) {
  const [open, setOpen] = useState(false);
  const [act, setAct] = useState(-1);
  const [pos, setPos] = useState(null);
  const btn = useRef(null), list = useRef(null);
  const opts = options.map((o) => (typeof o === "object" ? o : { value: o, label: String(o) }));
  const cur = opts.find((o) => String(o.value) === String(value ?? ""));

  const place = useCallback(() => {
    const r = btn.current.getBoundingClientRect();
    const up = r.bottom + 280 > innerHeight && r.top > 300;
    setPos({ left: r.left, width: Math.max(r.width, 180), ...(up ? { bottom: innerHeight - r.top + 6 } : { top: r.bottom + 6 }) });
  }, []);

  useLayoutEffect(() => { if (open) { place(); setAct(Math.max(0, opts.findIndex((o) => o === cur))); } }, [open]); // eslint-disable-line
  useEffect(() => {
    if (!open) return;
    const close = (e) => { if (!btn.current?.contains(e.target) && !list.current?.contains(e.target)) setOpen(false); };
    const re = () => place();
    document.addEventListener("pointerdown", close);
    addEventListener("resize", re); addEventListener("scroll", re, true);
    return () => { document.removeEventListener("pointerdown", close); removeEventListener("resize", re); removeEventListener("scroll", re, true); };
  }, [open, place]);
  useEffect(() => { if (open && act >= 0) list.current?.children[act]?.scrollIntoView({ block: "nearest" }); }, [act, open]);

  const choose = (o) => { setOpen(false); if (String(o.value) !== String(value ?? "")) onChange(o.value); btn.current.focus(); };
  const key = (e) => {
    if (["ArrowDown", "ArrowUp"].includes(e.key)) {
      e.preventDefault();
      if (!open) return setOpen(true);
      setAct((a) => (a + (e.key === "ArrowDown" ? 1 : -1) + opts.length) % opts.length);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      open && opts[act] ? choose(opts[act]) : setOpen(true);
    } else if (e.key === "Escape" && open) { e.stopPropagation(); setOpen(false); }
    else if (e.key === "Tab") setOpen(false);
  };

  return (
    <>
      <button ref={btn} type="button" className={`sel${small ? " sel--s" : ""}${open ? " open" : ""}${cur ? "" : " ph"} ${className}`} onClick={() => setOpen((o) => !o)} onKeyDown={key} aria-haspopup="listbox" aria-expanded={open} aria-label={ariaLabel}>
        <span>{cur ? cur.label : placeholder}</span><Icon name="chev" size={14} />
      </button>
      {open && pos && createPortal(
        <ul ref={list} className="sel__list" role="listbox" style={pos}>
          {opts.map((o, i) => (
            <li key={String(o.value)} role="option" aria-selected={o === cur} className={i === act ? "act" : ""} onPointerEnter={() => setAct(i)} onClick={() => choose(o)}>
              {o.label}{o === cur && <Icon name="check" size={14} />}
            </li>
          ))}
        </ul>, document.body)}
    </>
  );
}

/* ---------------- drawer ---------------- */
export function Drawer({ open, onClose, title, children, footer, wide }) {
  const [shown, setShown] = useState(open);
  useEffect(() => {
    if (open) setShown(true);
    else { const t = setTimeout(() => setShown(false), 380); return () => clearTimeout(t); }
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const k = (e) => e.key === "Escape" && onClose();
    addEventListener("keydown", k);
    return () => removeEventListener("keydown", k);
  }, [open, onClose]);
  if (!shown) return null;
  return createPortal(
    <div className={`dw${open ? " in" : ""}`}>
      <div className="dw__bg" onClick={onClose} />
      <aside className={`dw__p${wide ? " dw__p--wide" : ""}`} role="dialog" aria-modal="true" aria-label={typeof title === "string" ? title : undefined}>
        <header className="dw__h"><div className="dw__t">{title}</div><button className="ib" onClick={onClose} aria-label="Close"><Icon name="x" /></button></header>
        <div className="dw__b">{children}</div>
        {footer && <footer className="dw__f">{footer}</footer>}
      </aside>
    </div>, document.body);
}

/* ---------------- toasts + confirm ---------------- */
const ToastCtx = createContext(null);
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const [ask, setAsk] = useState(null);
  const toast = useCallback((msg, tone = "") => {
    const id = Math.random();
    setItems((l) => [...l, { id, msg, tone }]);
    setTimeout(() => setItems((l) => l.filter((t) => t.id !== id)), 3200);
  }, []);
  toast.error = (e) => toast(e?.message || String(e), "err");
  toast.confirm = (q) => new Promise((resolve) => setAsk({ ...q, resolve }));
  const done = (v) => { ask.resolve(v); setAsk(null); };
  return (
    <ToastCtx.Provider value={toast}>
      {children}
      {createPortal(<div className="toasts">{items.map((t) => <div key={t.id} className={`toast ${t.tone}`}>{t.msg}</div>)}</div>, document.body)}
      {ask && createPortal(
        <div className="cf" onKeyDown={(e) => e.key === "Escape" && done(false)}>
          <div className="cf__bg" onClick={() => done(false)} />
          <div className="cf__box" role="alertdialog" aria-modal="true">
            <h3>{ask.title}</h3>
            {ask.body && <p>{ask.body}</p>}
            <div className="row gap8 end">
              <button className="btn btn--ghost" onClick={() => done(false)}>Cancel</button>
              <button className={`btn ${ask.danger ? "btn--danger" : ""}`} autoFocus onClick={() => done(true)}>{ask.ok || "Confirm"}</button>
            </div>
          </div>
        </div>, document.body)}
    </ToastCtx.Provider>
  );
}

/* ---------------- data hook ----------------
   useApi("/path"): cached data shows at once; a fresh copy is fetched in the background. */
export function useApi(path) {
  const [state, set] = useState(() => ({ data: cache.get(path) ?? null, loading: true, error: null }));
  const cur = useRef(path);
  cur.current = path;
  const load = useCallback(() => {
    set((s) => ({ data: cache.has(path) ? cache.get(path) : s.data, loading: true, error: null }));
    return getCached(path)
      .then((data) => cur.current === path && set({ data, loading: false, error: null }))
      .catch((error) => cur.current === path && set((s) => ({ ...s, loading: false, error })));
  }, [path]);
  useEffect(() => { load(); }, [load]);
  // live updates: quietly refetch when something this page shows changed elsewhere
  useEffect(() => {
    const on = (e) => {
      if (!e.detail.prefixes.some((p) => path.startsWith(p))) return;
      getCached(path).then((data) => cur.current === path && set((s) => ({ ...s, data, error: null }))).catch(() => {});
    };
    addEventListener("ariuss:live", on);
    return () => removeEventListener("ariuss:live", on);
  }, [path]);
  const setData = useCallback((d) => set((s) => {
    const data = typeof d === "function" ? d(s.data) : d;
    cache.set(cur.current, data);
    return { ...s, data };
  }), []);
  return { ...state, reload: load, setData };
}

/* Labelled form field */
export const Field = ({ label, children, full, hint }) => (
  <label className={`fld${full ? " fld--full" : ""}`}><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>
);
