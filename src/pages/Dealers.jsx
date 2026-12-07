import { useEffect, useState } from "react";
import { api, SITE_URL } from "../api";
import { Drawer, Empty, Field, Icon, Select, Spinner, Toggle, useApi, useToast } from "../ui";
import { ImageUpload, imgSrc, useUploads } from "../media";

/* "Our Dealers": franchise outlets that are open. Active ones are listed on the website. */
export const BLANK_DEALER = { name: "", owner: "", phone: "", email: "", address: "", city: "", state: "", pincode: "", map_url: "", photo: "", photoImage: null, opened_on: "", lead_id: null, active: true };

/* A launched franchise application turned into a dealer form. */
export const dealerFromLead = (l) => ({
  ...BLANK_DEALER, name: `Ariuss ${l.city || ""}`.trim(), owner: l.name || "", phone: l.phone || "", email: l.email || "",
  city: l.city || "", state: l.state || "", pincode: l.pincode || "", lead_id: l.id, opened_on: new Date().toISOString().slice(0, 10),
});

const fmtDate = (d) => (d ? new Date(`${d}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "");

export default function Dealers({ data, setData, edit, setEdit, applications }) {
  const [q, setQ] = useState("");
  const toast = useToast();

  const list = (data || []).filter((d) => !q || `${d.name} ${d.owner} ${d.city} ${d.state}`.toLowerCase().includes(q.toLowerCase()));
  const states = new Set((data || []).filter((d) => d.active).map((d) => d.state).filter(Boolean)).size;

  const toggle = async (d, active) => {
    setData((l) => l.map((x) => (x.id === d.id ? { ...x, active } : x)));
    try { await api(`/dealers/${d.id}`, { method: "PATCH", body: { active } }); toast(`${d.name} ${active ? "is shown on the website" : "hidden from the website"}`); }
    catch (e) { toast.error(e); setData((l) => l.map((x) => (x.id === d.id ? { ...x, active: !active } : x))); }
  };

  // the whole "Our Dealers" page on the website, on or off
  const { data: settings, setData: setSettings } = useApi("/settings");
  const pageOn = settings ? settings.dealersPage !== "off" : null;
  const setPage = async (on) => {
    setSettings((s) => ({ ...s, dealersPage: on ? "on" : "off" }));
    try { await api("/settings", { method: "PUT", body: { dealersPage: on ? "on" : "off" } }); toast(on ? "Our Dealers page is live on the website" : "Our Dealers page is hidden from the website"); }
    catch (e) { toast.error(e); setSettings((s) => ({ ...s, dealersPage: on ? "off" : "on" })); }
  };

  const saved = (d, removed) => setData((l) => (removed ? l.filter((x) => x.id !== d.id) : l.some((x) => x.id === d.id) ? l.map((x) => (x.id === d.id ? d : x)) : [d, ...l]));

  return (
    <>
      {settings && (
        <div className={`dpage${pageOn ? " on" : ""}`}>
          <i><Icon name={pageOn ? "eye" : "x"} size={18} /></i>
          <div>
            <b>Our Dealers page on the website {pageOn ? "is on" : "is off"}</b>
            <span>{pageOn ? "Visitors can open it from the menu and see the outlets switched on below." : "The page and its menu link are hidden. Turn it on when you're ready."}</span>
          </div>
          {pageOn && <a className="btn btn--line" href={`${SITE_URL}/dealers`} target="_blank" rel="noopener">View page<Icon name="ext" size={14} /></a>}
          <Toggle on={pageOn} onChange={setPage} label="Show the Our Dealers page on the website" />
        </div>
      )}
      {!data ? <Spinner /> : (
        <>
          <div className="bar">
            <p className="muted sm dl__sum">{(() => { const n = data.filter((d) => d.active).length; return `${n} outlet${n === 1 ? "" : "s"} ${pageOn === false ? "ready to show once the page is on" : "shown on the website"}`; })()}{states ? ` · ${states} state${states === 1 ? "" : "s"}` : ""}</p>
            <label className="search"><Icon name="search" size={16} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Outlet, owner, city or state" /></label>
          </div>
          {!data.length ? <Empty>No dealers yet. Add your first outlet, or move a franchise application to “Launch” and add it from there.</Empty>
            : !list.length ? <Empty>No dealers match “{q}”.</Empty> : (
            <div className="dgrid">
              {list.map((d) => (
                <article key={d.id} className={`dl${d.active ? "" : " off"}`} onClick={() => setEdit(d)}>
                  <div className="dl__im" style={d.photoImage?.blur ? { backgroundImage: `url(${d.photoImage.blur})` } : undefined}>
                    {d.photo ? <img src={imgSrc(d.photoImage, d.photo, 480)} alt="" loading="lazy" decoding="async" /> : <Icon name="pin" size={26} />}
                    {d.opened_on && <span className="dl__d">Since {fmtDate(d.opened_on)}</span>}
                  </div>
                  <div className="dl__b">
                    <div className="row between"><b>{d.name}</b><Toggle on={d.active} onChange={(v) => toggle(d, v)} label={`Show ${d.name} on the website`} /></div>
                    <span><Icon name="pin" size={13} />{[d.city, d.state].filter(Boolean).join(", ")}</span>
                    {d.owner && <span><Icon name="user" size={13} />{d.owner}</span>}
                    {d.phone && <span><Icon name="phone" size={13} />{d.phone}</span>}
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}
      <DealerForm d={edit} applications={applications} onClose={() => setEdit(null)} onSaved={(d, removed) => { saved(d, removed); setEdit(null); }} />
    </>
  );
}

function DealerForm({ d, applications = [], onClose, onSaved }) {
  const [f, setF] = useState(BLANK_DEALER);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const uploads = useUploads(!!d);
  const isNew = d && !d.id;
  useEffect(() => { if (d) setF({ ...BLANK_DEALER, ...d }); }, [d]);
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e?.target ? e.target.value : e }));

  const pick = (id) => {
    const l = applications.find((x) => String(x.id) === id);
    setF((s) => (l ? { ...dealerFromLead(l), photo: s.photo, photoImage: s.photoImage } : { ...s, lead_id: null }));
  };

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    const { photoImage, id, created_at, updated_at, ...body } = f;
    try {
      const out = await api(isNew ? "/dealers" : `/dealers/${d.id}`, { method: isNew ? "POST" : "PUT", body });
      toast(isNew ? `${out.name} added to Our Dealers` : "Saved");
      uploads.cleanup();
      onSaved(out);
    } catch (x) { toast.error(x); } finally { setBusy(false); }
  };
  const remove = async () => {
    if (!(await toast.confirm({ title: `Remove ${d.name}?`, body: "It will disappear from Our Dealers on the website. To hide it for now, switch it off instead.", ok: "Remove", danger: true }))) return;
    try { await api(`/dealers/${d.id}`, { method: "DELETE" }); toast("Dealer removed"); onSaved(d, true); } catch (e) { toast.error(e); }
  };

  return (
    <Drawer open={!!d} onClose={onClose} wide title={isNew ? "New dealer" : f.name || "Dealer"}
      footer={<>
        {!isNew ? <button type="button" className="btn btn--ghost btn--danger-t" onClick={remove}><Icon name="trash" size={16} />Remove</button> : <span />}
        <div className="row gap8"><button type="button" className="btn btn--ghost" onClick={onClose}>Cancel</button><button className="btn" form="dlf" disabled={busy}>{busy ? "Saving…" : isNew ? "Add dealer" : "Save"}</button></div>
      </>}>
      <form id="dlf" className="form" onSubmit={save}>
        {isNew && applications.length > 0 && (
          <Field label="From a franchise application" hint="Optional. Fills in the owner and contact details.">
            <Select value={f.lead_id ? String(f.lead_id) : ""} onChange={pick} placeholder="Choose an application"
              options={[{ value: "", label: "None, enter details by hand" }, ...applications.map((l) => ({ value: String(l.id), label: `${l.name} · ${[l.city, l.state].filter(Boolean).join(", ") || "—"}` }))]} />
          </Field>
        )}
        <ImageUpload label="Outlet photo" ratio="16 / 10" value={f.photo || ""} image={f.photoImage} onUploaded={uploads.track} onChange={(url, m) => setF((s) => ({ ...s, photo: url, photoImage: m }))}
          hint="A photo of the showroom front works best." />
        <div className="grid2 mt">
          <Field label="Outlet name" full><input value={f.name} onChange={set("name")} required placeholder="Ariuss Studio, Bathinda" /></Field>
          <Field label="Owner"><input value={f.owner || ""} onChange={set("owner")} /></Field>
          <Field label="Opened on"><input type="date" value={f.opened_on || ""} onChange={set("opened_on")} /></Field>
          <Field label="Phone"><input value={f.phone || ""} onChange={set("phone")} placeholder="+91 98765 43210" /></Field>
          <Field label="Email" hint="Not shown on the website"><input type="email" value={f.email || ""} onChange={set("email")} /></Field>
          <Field label="Address" full><textarea rows={2} value={f.address || ""} onChange={set("address")} placeholder="Shop no., street, area" /></Field>
          <Field label="City"><input value={f.city || ""} onChange={set("city")} required /></Field>
          <Field label="State"><input value={f.state || ""} onChange={set("state")} /></Field>
          <Field label="Pincode"><input value={f.pincode || ""} onChange={set("pincode")} inputMode="numeric" maxLength={6} /></Field>
          <Field label="Google Maps link" hint="Share → Copy link in Google Maps"><input value={f.map_url || ""} onChange={set("map_url")} placeholder="https://maps.app.goo.gl/…" /></Field>
          <div className="fld fld--full row between"><span>Show on the website</span><Toggle on={f.active} onChange={set("active")} label="Show on the website" /></div>
        </div>
      </form>
    </Drawer>
  );
}
