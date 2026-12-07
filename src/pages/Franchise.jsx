import { useState } from "react";
import { api, qs, cache } from "../api";
import { Avatar, Icon, Spinner, useApi, useToast } from "../ui";
import { STAGES, ago, relDay } from "../lib";
import { Head } from "./Dashboard";
import LeadDrawer from "./LeadDrawer";
import Dealers, { BLANK_DEALER, dealerFromLead } from "./Dealers";

/* Franchise applications as a board: one column per stage of the outlet journey
   (the same six steps the website's franchise page shows). Drag cards between columns. */
export const FRANCHISE_PATH = `/leads${qs({ source: "franchise", limit: 500, sort: "newest" })}`;

export default function Franchise() {
  const [tab, setTab] = useState("active"); // active | lost | dealers
  const lost = tab === "lost";
  const { data, reload, setData } = useApi(FRANCHISE_PATH);
  const { data: dealers, setData: setDealers } = useApi("/dealers");
  const [dealer, setDealer] = useState(null); // dealer being added/edited
  const dealerLeads = new Set((dealers || []).map((d) => d.lead_id).filter(Boolean));
  // launched or won applications that aren't a dealer yet
  const ready = (data?.items || []).filter((l) => (l.stage === "launch" || l.status === "won") && !dealerLeads.has(l.id));
  const [open, setOpen] = useState(null);
  const [drag, setDrag] = useState(null);
  const [over, setOver] = useState(null);
  const toast = useToast();

  const items = (data?.items || []).filter((l) => (lost ? l.status === "lost" : l.status !== "lost"));

  const move = async (id, stage) => {
    const l = data.items.find((x) => x.id === id);
    if (!l || l.stage === stage) return;
    setData((d) => ({ ...d, items: d.items.map((x) => (x.id === id ? { ...x, stage } : x)) }));
    try {
      const fresh = await api(`/leads/${id}`, { method: "PATCH", body: { stage, ...(stage === "launch" ? { status: "won" } : l.status === "new" && stage !== "apply" ? { status: "contacted" } : {}) } });
      cache.set(`/leads/${id}`, fresh);
      updateCard(fresh);
      toast(`${l.name} → ${STAGES[stage]}`);
    } catch (e) { toast.error(e); reload(); }
  };

  const updateCard = (l) => setData((d) => d && (l.deleted
    ? { ...d, items: d.items.filter((x) => x.id !== l.id) }
    : { ...d, items: d.items.map((x) => (x.id === l.id ? { ...x, ...l, notes: undefined } : x)) }));

  return (
    <div className="page">
      <Head title={tab === "dealers" ? "Our Dealers" : "Franchise"}
        sub={tab === "dealers" ? "Ariuss outlets that are open. Switched-on outlets are listed on the website."
          : data ? `${items.length} ${lost ? "closed" : "active"} application${items.length === 1 ? "" : "s"} · drag a card to move it along` : "Outlet applications"}>
        <div className="tabs">
          <button className={tab === "active" ? "on" : ""} onClick={() => setTab("active")}>Active</button>
          <button className={lost ? "on" : ""} onClick={() => setTab("lost")}>Lost</button>
          <button className={tab === "dealers" ? "on" : ""} onClick={() => setTab("dealers")}>Our Dealers{dealers ? <em>{dealers.length}</em> : null}</button>
        </div>
        {tab === "dealers" && <button className="btn" onClick={() => setDealer({ ...BLANK_DEALER })}><Icon name="plus" size={16} />Add dealer</button>}
      </Head>

      {tab === "dealers" ? <Dealers data={dealers} setData={setDealers} edit={dealer} setEdit={setDealer} applications={ready} /> : !data ? <Spinner /> : (
        <div className="board">
          {Object.entries(STAGES).map(([stage, label], i) => {
            const col = items.filter((l) => (l.stage || "apply") === stage);
            return (
              <div key={stage} className={`col${over === stage ? " over" : ""}${stage === "build" ? " col--hl" : ""}`}
                onDragOver={(e) => { e.preventDefault(); setOver(stage); }} onDragLeave={() => setOver((o) => (o === stage ? null : o))}
                onDrop={(e) => { e.preventDefault(); setOver(null); if (drag) move(drag, stage); setDrag(null); }}>
                <div className="col__h"><i>{i + 1}</i><b>{label}</b><span>{col.length}</span></div>
                {col.map((l) => (
                  <article key={l.id} className={`fc${drag === l.id ? " drag" : ""}`} draggable onDragStart={(e) => { setDrag(l.id); e.dataTransfer.effectAllowed = "move"; }} onDragEnd={() => setDrag(null)} onClick={() => setOpen(l.id)}>
                    <b>{l.name}</b>
                    <span><Icon name="pin" size={13} />{l.city || "—"}{l.state ? `, ${l.state}` : ""}</span>
                    {l.shop_size && <span><Icon name="box" size={13} />{l.shop_size}</span>}
                    {l.follow_up_at && <span className="fc__f"><Icon name="clock" size={13} />{relDay(l.follow_up_at)}</span>}
                    {stage === "launch" && !dealerLeads.has(l.id) && dealers && (
                      <button className="fc__add" onClick={(e) => { e.stopPropagation(); setDealer(dealerFromLead(l)); setTab("dealers"); }}><Icon name="plus" size={13} />Add to Our Dealers</button>
                    )}
                    {stage === "launch" && dealerLeads.has(l.id) && <span className="fc__ok"><Icon name="check" size={13} />In Our Dealers</span>}
                    <footer>{l.assigned_name ? <Avatar name={l.assigned_name} size={22} /> : <em>Unassigned</em>}<small>{ago(l.created_at)}</small></footer>
                  </article>
                ))}
                {!col.length && <div className="col__empty">Drop here</div>}
              </div>
            );
          })}
        </div>
      )}

      <LeadDrawer id={open} seed={data?.items.find((x) => x.id === open)} onClose={() => setOpen(null)} onChange={updateCard} />
    </div>
  );
}
