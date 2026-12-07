import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { api, qs, download } from "../api";
import { Avatar, Empty, Icon, Pill, Select, Spinner, useApi, useToast } from "../ui";
import { TZ, SOURCES, STATUSES, STAGES, ago, relDay, fromSql } from "../lib";
import { Head } from "./Dashboard";
import LeadDrawer, { loadTeam, statusTone } from "./LeadDrawer";

const LIMIT = 25;
export const leadsPath = (f = {}) =>
  `/leads${qs({ source: f.source, status: f.status, assigned: f.assigned, due: f.due, q: f.q, sort: f.sort, page: f.page, limit: LIMIT, tz: TZ })}`;

export default function Leads() {
  const [sp, setSp] = useSearchParams();
  const f = Object.fromEntries(["source", "status", "assigned", "due", "q", "sort", "page", "open"].map((k) => [k, sp.get(k) || ""]));
  const [q, setQ] = useState(f.q);
  const [team, setTeam] = useState([]);
  const toast = useToast();

  const set = (patch) => {
    const next = new URLSearchParams(sp);
    Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    if (!("page" in patch) && !("open" in patch)) next.delete("page");
    setSp(next, { replace: "open" in patch === false });
  };

  useEffect(() => { loadTeam().then(setTeam).catch(() => {}); }, []);
  // briefly highlight leads that arrive live
  const [fresh, setFresh] = useState([]);
  useEffect(() => {
    const on = (e) => {
      const l = e.detail.lead;
      if (l?.action !== "created") return;
      setFresh((f) => [...f, l.id]);
      setTimeout(() => setFresh((f) => f.filter((x) => x !== l.id)), 6000);
    };
    addEventListener("ariuss:live", on);
    return () => removeEventListener("ariuss:live", on);
  }, []);
  useEffect(() => { const t = setTimeout(() => q !== f.q && set({ q }), 250); return () => clearTimeout(t); }, [q]); // eslint-disable-line

  const path = leadsPath(f);
  const { data, loading, reload, setData } = useApi(path);

  // A change in the drawer updates just that row, with no reload of the list.
  const updateRow = (l) => setData((d) => d && (l.deleted
    ? { ...d, items: d.items.filter((x) => x.id !== l.id), total: d.total - 1 }
    : { ...d, items: d.items.map((x) => (x.id === l.id ? { ...x, ...l, notes: undefined, notes_count: l.notes?.length ?? l.notes_count ?? x.notes_count } : x)) }));

  const pages = data ? Math.max(1, Math.ceil(data.total / LIMIT)) : 1;
  const page = Number(f.page) || 1;
  const now = new Date();

  return (
    <div className="page">
      <Head title="Leads" sub={data ? `${data.total} ${f.source ? SOURCES[f.source].toLowerCase() + " " : ""}lead${data.total === 1 ? "" : "s"}${f.status ? ` · ${f.status.split(",").map((s) => STATUSES[s]).join(", ")}` : ""}` : "Enquiries, contact messages and franchise applications"}>
        <button className="btn btn--line" onClick={() => download("/leads/export.csv", "ariuss-leads.csv").catch(toast.error)}><Icon name="download" size={16} />Export CSV</button>
      </Head>

      <div className="bar">
        <div className="tabs">
          {[["", "All"], ...Object.entries(SOURCES)].map(([k, v]) => <button key={k} className={f.source === k ? "on" : ""} onClick={() => set({ source: k })}>{v}</button>)}
        </div>
        <label className="search"><Icon name="search" size={16} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, phone, city, product…" />{q && <button onClick={() => setQ("")} aria-label="Clear"><Icon name="x" size={14} /></button>}</label>
        <Select small value={f.status} onChange={(v) => set({ status: v })} ariaLabel="Status"
          options={[{ value: "", label: "Any status" }, { value: "new,contacted,quoted", label: "Open" }, ...Object.entries(STATUSES).map(([value, label]) => ({ value, label }))]} />
        <Select small value={f.assigned} onChange={(v) => set({ assigned: v })} ariaLabel="Assigned to"
          options={[{ value: "", label: "Assigned to anyone" }, { value: "none", label: "Unassigned" }, ...team.map((u) => ({ value: String(u.id), label: u.name }))]} />
        <Select small value={f.due} onChange={(v) => set({ due: v })} ariaLabel="Follow-up"
          options={[{ value: "", label: "Any follow-up" }, { value: "today", label: "Due today" }, { value: "overdue", label: "Overdue" }]} />
        <Select small value={f.sort} onChange={(v) => set({ sort: v })} ariaLabel="Sort"
          options={[{ value: "", label: "Newest first" }, { value: "oldest", label: "Oldest first" }, { value: "follow_up", label: "Follow-up time" }, { value: "name", label: "Name A–Z" }]} />
      </div>

      <div className="card tbl-card">
        {!data ? <Spinner /> : !data.items.length ? <Empty>No leads match these filters.</Empty> : (
          <div className={`tbl-wrap${loading ? " dim" : ""}`}>
            <table className="tbl">
              <thead><tr><th>Name</th><th>Source</th><th>Interested in</th><th>City</th><th>Status</th><th>Assigned to</th><th>Follow-up</th><th>Received</th></tr></thead>
              <tbody>
                {data.items.map((l) => {
                  const overdue = l.follow_up_at && fromSql(l.follow_up_at) < now && !["won", "lost"].includes(l.status);
                  return (
                    <tr key={l.id} onClick={() => set({ open: String(l.id) })} className={`${String(l.id) === f.open ? "sel" : ""}${fresh.includes(l.id) ? " fresh" : ""}`}>
                      <td><div className="who"><Avatar name={l.name} size={32} /><div><b>{l.name}</b><span>{l.phone || l.email}</span></div></div></td>
                      <td><Pill tone={l.source}>{SOURCES[l.source]}</Pill></td>
                      <td className="clip">{l.source === "franchise" ? <>{STAGES[l.stage] || "Applied"}{l.shop_size ? ` · ${l.shop_size}` : ""}</> : l.product || l.topic || <span className="muted">{(l.message || "").slice(0, 48)}</span>}</td>
                      <td>{l.city || <span className="muted">—</span>}</td>
                      <td><Pill tone={statusTone[l.status]}>{STATUSES[l.status]}</Pill></td>
                      <td>{l.assigned_name ? <span className="who sm"><Avatar name={l.assigned_name} size={24} />{l.assigned_name}</span> : <span className="muted">—</span>}</td>
                      <td className={overdue ? "red" : ""}>{l.follow_up_at ? relDay(l.follow_up_at) : <span className="muted">—</span>}</td>
                      <td className="muted">{ago(l.created_at)}{l.notes_count ? <span className="nc"><Icon name="note" size={12} />{l.notes_count}</span> : null}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {data && pages > 1 && (
          <div className="pager">
            <span className="muted sm">{(page - 1) * LIMIT + 1}–{Math.min(page * LIMIT, data.total)} of {data.total}</span>
            <button className="ib" disabled={page <= 1} onClick={() => set({ page: String(page - 1) })} aria-label="Previous page"><Icon name="right" size={16} style={{ transform: "scaleX(-1)" }} /></button>
            <button className="ib" disabled={page >= pages} onClick={() => set({ page: String(page + 1) })} aria-label="Next page"><Icon name="right" size={16} /></button>
          </div>
        )}
      </div>

      <LeadDrawer id={f.open || null} seed={data?.items.find((x) => String(x.id) === f.open)} onClose={() => set({ open: "" })} onChange={updateRow} />
    </div>
  );
}
