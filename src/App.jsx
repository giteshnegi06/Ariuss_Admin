import { useEffect, useRef, useState } from "react";
import { NavLink, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { useAuth } from "./auth";
import { prefetch, cache, liveUrl, SITE_URL } from "./api";
import { Avatar, Icon, Spinner, useToast } from "./ui";
import { TZ } from "./lib";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Leads, { leadsPath } from "./pages/Leads";
import Franchise, { FRANCHISE_PATH } from "./pages/Franchise";
import Products from "./pages/Products";
import Site from "./pages/Site";
import Team from "./pages/Team";

const NAV = [
  ["/", "Overview"],
  ["/leads", "Leads"],
  ["/franchise", "Franchise"],
  ["/products", "Products"],
  ["/site", "Site"],
  ["/team", "Team"],
];

export default function App() {
  const { user, ready } = useAuth();
  if (!ready) return <div className="boot"><Spinner /></div>;
  if (!user) return <Login />;
  return <Shell />;
}

function Shell() {
  const { user, logout } = useAuth();
  const [menu, setMenu] = useState(false);
  const [nav, setNav] = useState(false);
  const loc = useLocation();
  const live = useLive(user);

  // Load every section's data in the background right after sign-in, so switching is instant.
  useEffect(() => {
    prefetch(`/dashboard?tz=${TZ}`, leadsPath(), FRANCHISE_PATH, "/products", "/categories", "/users", "/hero-slides", "/settings", "/dealers");
  }, []);

  useEffect(() => { setNav(false); setMenu(false); window.scrollTo(0, 0); }, [loc.pathname]);

  return (
    <div className="app">
      <header className="top">
        <a href="/" className="brand" aria-label="Ariuss admin home">ARIUSS<small>admin</small></a>
        <button className="ib top__burger" onClick={() => setNav((n) => !n)} aria-label="Menu"><Icon name="menu" /></button>
        <nav className={`nav${nav ? " open" : ""}`}>
          {NAV.map(([to, label]) => <NavLink key={to} to={to} end={to === "/"} className="nav__a">{label}</NavLink>)}
        </nav>
        <div className="top__r">
          <a className="chip" href={SITE_URL} target="_blank" rel="noopener"><i className="dot" />Live site<Icon name="ext" size={13} /></a>
          <div className="me">
            <button className="me__b" onClick={() => setMenu((m) => !m)} aria-label="Account"><Avatar name={user.name} size={38} dark /></button>
            {menu && (
              <div className="me__m" onMouseLeave={() => setMenu(false)}>
                <div className="me__who"><b>{user.name}</b><span>{user.email}</span><span className="cap">{user.role}</span></div>
                <button onClick={logout}><Icon name="logout" size={16} />Sign out</button>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="main">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/leads" element={<Leads />} />
          <Route path="/franchise" element={<Franchise />} />
          <Route path="/products" element={<Products />} />
          <Route path="/site" element={<Site />} />
          <Route path="/team" element={<Team />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>

    </div>
  );
}

/* Keeps a live connection to the API. When a lead is added or changed (from the website or by
   a teammate), every page showing leads refreshes on its own and new leads pop up as a toast. */
/* which cached admin data each kind of change affects */
const AFFECTS = {
  products: ["/products", "/categories", "/dashboard"],
  categories: ["/categories", "/products"],
  slides: ["/hero-slides"],
  inspiration: ["/inspiration"],
  settings: ["/settings"],
  dealers: ["/dealers"],
  users: ["/users", "/dashboard"],
};
const SRC = { enquiry: "enquiry", contact: "contact message", franchise: "franchise application" };
function useLive(user) {
  const [on, setOn] = useState(false);
  const toast = useToast();
  const unseen = useRef(0);
  const title = useRef(document.title);

  useEffect(() => {
    let es, retry, closed = false, first = true; // first: no catch-up needed on the very first connect
    const refresh = (lead) => {
      for (const k of cache.keys()) if (k.startsWith("/dashboard") || k === `/leads/${lead?.id}`) cache.delete(k);
      dispatchEvent(new CustomEvent("ariuss:live", { detail: { prefixes: ["/leads", "/dashboard"], lead } }));
    };
    const connect = async () => {
      try { es = new EventSource(await liveUrl()); }
      catch { if (!closed) retry = setTimeout(connect, 5000); return; } // API unreachable: try again shortly
      if (closed) return es.close();
      es.addEventListener("hello", () => {
        setOn(true);
        if (!first) { // catch up on anything missed while disconnected
          refresh();
          dispatchEvent(new CustomEvent("ariuss:live", { detail: { prefixes: Object.values(AFFECTS).flat() } }));
        }
        first = false;
      });
      es.addEventListener("lead", (e) => {
        const d = JSON.parse(e.data);
        if (d.by === user.id) return; // our own edits already show
        refresh(d);
        if (d.action === "created") {
          toast(`New ${SRC[d.source] || "lead"}: ${d.name}${d.city ? `, ${d.city}` : ""}`);
          if (document.hidden) { unseen.current++; document.title = `(${unseen.current}) ${title.current}`; }
        }
      });
      // anyone edited products, categories, slides, settings, dealers or the team
      es.addEventListener("change", (e) => {
        const d = JSON.parse(e.data);
        if (d.by === user.id) return; // our own edits already show
        const prefixes = [...new Set(d.topics.flatMap((t) => AFFECTS[t] || []))];
        for (const k of cache.keys()) if (prefixes.some((p) => k.startsWith(p))) cache.delete(k);
        dispatchEvent(new CustomEvent("ariuss:live", { detail: { prefixes } }));
      });
      es.onerror = () => {
        setOn(false);
        // the browser's own retry reuses the old (now spent) ticket, so reconnect with a fresh one
        es.close();
        if (!closed) { clearTimeout(retry); retry = setTimeout(connect, 2000); }
      };
    };
    connect();
    const seen = () => { if (!document.hidden) { unseen.current = 0; document.title = title.current; } };
    document.addEventListener("visibilitychange", seen);
    return () => { closed = true; clearTimeout(retry); es?.close(); document.removeEventListener("visibilitychange", seen); };
  }, [user.id]); // eslint-disable-line
  return on;
}
