import { useEffect, useRef, useState } from "react";
import { api, cache, getCached } from "../api";
import { useAuth } from "../auth";
import { Drawer, Icon, Pill, Select, Avatar, Spinner, useToast } from "../ui";
import { SOURCES, STATUSES, STAGES, ago, fmtDateTime, relDay, toLocalInput, fromLocalInput, telHref, waHref, toSql } from "../lib";

export const loadTeam = () => (cache.has("/users") ? Promise.resolve(cache.get("/users")) : getCached("/users"));

export const statusTone = { new: "dark", contacted: "blue", quoted: "amber", won: "green", lost: "grey" };

/* Lead details. `seed` is the row the user clicked, shown instantly while the full lead loads.
   Every change shows on screen at once and is saved in the background (rolled back if the save fails). */
export default function LeadDrawer({ id, seed, onClose, onChange }) {
  const { user } = useAuth();
  const [lead, setLead] = useState(null);
  const [team, setTeam] = useState(() => cache.get("/users") || []);
  const [note, setNote] = useState("");
  const queue = useRef(Promise.resolve()); // saves run one after another, in click order
  const pending = useRef(0);
  const toast = useToast();
  const path = `/leads/${id}`;

  useEffect(() => {
    if (!id) return;
    setLead(cache.get(path) || (seed && String(seed.id) === String(id) ? seed : null));
    getCached(path).then((l) => { if (!pending.current) setLead(l); }).catch((e) => { toast.error(e); onClose(); });
    loadTeam().then(setTeam).catch(() => {});
  }, [id]); // eslint-disable-line

  const commit = (next) => { setLead(next); onChange?.(next); };

  const patch = (body) => {
    const before = lead;
    const optimistic = { ...lead, ...body };
    if ("assigned_to" in body) optimistic.assigned_name = team.find((u) => u.id === body.assigned_to)?.name ?? null;
    commit(optimistic);
    pending.current++;
    queue.current = queue.current
      .then(() => api(path, { method: "PATCH", body }))
      .then((fresh) => { cache.set(path, fresh); if (pending.current === 1) commit(fresh); })
      .catch((e) => { commit(before); toast.error(e); })
      .finally(() => { pending.current--; });
  };

  const addNote = (e) => {
    e.preventDefault();
    const body = note.trim();
    if (!body) return;
    const tmp = { id: `tmp-${Date.now()}`, body, user_name: user?.name, created_at: toSql(new Date()) };
    const add = (n) => (l) => ({ ...l, notes: [n, ...(l.notes || []).filter((x) => x.id !== tmp.id)], notes_count: (l.notes || []).filter((x) => x.id !== tmp.id).length + 1 });
    setLead(add(tmp));
    setNote("");
    onChange?.({ ...lead, notes_count: (lead.notes_count || 0) + 1 });
    pending.current++;
    queue.current = queue.current
      .then(() => api(`${path}/notes`, { method: "POST", body: { body } }))
      .then((n) => setLead((l) => { const next = add(n)(l); cache.set(path, next); return next; }))
      .catch((x) => { setLead((l) => ({ ...l, notes: l.notes.filter((n) => n.id !== tmp.id) })); setNote(body); toast.error(x); })
      .finally(() => { pending.current--; });
  };

  const remove = async () => {
    if (!(await toast.confirm({ title: `Delete ${lead.name}?`, body: "This lead and its notes will be removed for good.", ok: "Delete", danger: true }))) return;
    try {
      await api(path, { method: "DELETE" });
      cache.delete(path);
      toast("Lead deleted");
      onChange?.({ ...lead, deleted: true });
      onClose();
    } catch (e) { toast.error(e); }
  };

  const quick = (h, m = 0, addDays = 0) => {
    const d = new Date();
    if (h === null) d.setHours(d.getHours() + 1, 0, 0, 0);
    else { d.setDate(d.getDate() + addDays); d.setHours(h, m, 0, 0); }
    patch({ follow_up_at: toSql(d) });
  };

  const L = lead;
  return (
    <Drawer open={!!id} onClose={onClose} title={L ? <>{L.name}<Pill tone={L.source}>{SOURCES[L.source]}</Pill></> : "Lead"}
      footer={L && <><span className="muted sm">Received {fmtDateTime(L.created_at)}{L.page ? ` · ${L.page}` : ""}</span><button className="btn btn--ghost btn--danger-t" onClick={remove}><Icon name="trash" size={16} />Delete</button></>}>
      {!L ? <Spinner /> : (
        <>
          <div className="acts">
            {L.phone && <a className="btn" href={telHref(L.phone)}><Icon name="phone" size={16} />Call</a>}
            {L.phone && <a className="btn btn--line" href={waHref(L.phone, `Hi ${L.name.split(" ")[0]}, this is Ariuss. Thanks for your enquiry.`)} target="_blank" rel="noopener"><Icon name="wa" size={16} />WhatsApp</a>}
            {L.email && <a className="btn btn--line" href={`mailto:${L.email}`}><Icon name="mail" size={16} />Email</a>}
          </div>

          <dl className="kv">
            {[["Phone", L.phone], ["Email", L.email], ["City", [L.city, L.state].filter(Boolean).join(", ")], ["Pincode", L.pincode], ["Topic", L.topic], ["Product", L.product], ["Shop size", L.shop_size]]
              .filter(([, v]) => v).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
          </dl>
          {L.message && <blockquote className="msg">{L.message}</blockquote>}

          <h4 className="dh">Status</h4>
          <div className="seg">
            {Object.entries(STATUSES).map(([k, v]) => (
              <button key={k} className={L.status === k ? `on t-${statusTone[k]}` : ""} onClick={() => patch({ status: k })}>{v}</button>
            ))}
          </div>

          <div className="grid2">
            {L.source === "franchise" && (
              <div className="fld"><span>Stage</span>
                <Select value={L.stage || ""} onChange={(v) => patch({ stage: v })} options={Object.entries(STAGES).map(([value, label]) => ({ value, label }))} placeholder="Stage" />
              </div>
            )}
            <div className="fld"><span>Assigned to</span>
              <Select value={L.assigned_to ?? ""} onChange={(v) => patch({ assigned_to: v === "" ? null : Number(v) })}
                options={[{ value: "", label: "Unassigned" }, ...team.filter((u) => u.active).map((u) => ({ value: u.id, label: u.name }))]} />
            </div>
          </div>

          <div className="fld"><span>Follow-up {L.follow_up_at && <em className="muted">· {relDay(L.follow_up_at)}</em>}</span>
            <input type="datetime-local" value={toLocalInput(L.follow_up_at)} onChange={(e) => patch({ follow_up_at: fromLocalInput(e.target.value) })} />
          </div>
          <div className="chips">
            <button onClick={() => quick(null)}>In 1 hour</button>
            <button onClick={() => quick(16, 0)}>Today 4 pm</button>
            <button onClick={() => quick(11, 0, 1)}>Tomorrow 11 am</button>
            <button onClick={() => quick(11, 0, 7)}>Next week</button>
            {L.follow_up_at && <button onClick={() => patch({ follow_up_at: null })}>Clear</button>}
          </div>

          <h4 className="dh">Notes</h4>
          <form className="note-f" onSubmit={addNote}>
            <textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Called, sent quote, visiting Saturday…" rows={2}
              onKeyDown={(e) => (e.metaKey || e.ctrlKey) && e.key === "Enter" && addNote(e)} />
            <button className="btn" disabled={!note.trim()}>Add</button>
          </form>
          <ul className="notes">
            {!L.notes && <li className="muted sm">Loading notes…</li>}
            {L.notes?.map((n) => (
              <li key={n.id} className={`${/^(Status|Stage):/.test(n.body) ? "sys" : ""}${String(n.id).startsWith("tmp") ? " tmp" : ""}`}>
                <Avatar name={n.user_name || "?"} size={26} />
                <div><p>{n.body}</p><span>{n.user_name || "Someone"} · {ago(n.created_at)}</span></div>
              </li>
            ))}
            {L.notes && !L.notes.length && <li className="muted sm">No notes yet.</li>}
          </ul>
        </>
      )}
    </Drawer>
  );
}
