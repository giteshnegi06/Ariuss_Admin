import { useEffect, useState } from "react";
import { api } from "../api";
import { Drawer, Field, Icon, Spinner, Toggle, useApi, useToast } from "../ui";
import { Chips, ImageUpload, imgSrc, useUploads } from "../media";
import { Head } from "./Dashboard";

/* Website content: home hero & inspiration gallery, search bar, contact details & social links.
   (Categories live on the Products page.) */
export default function Site() {
  const [tab, setTab] = useState("hero");
  return (
    <div className="page">
      <Head title="Site" sub="What visitors see on the website">
        <div className="tabs">
          {[["hero", "Home"], ["search", "Search bar"], ["contact", "Contact & social"]].map(([k, v]) => <button key={k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{v}</button>)}
        </div>
      </Head>
      {tab === "hero" && <Hero />}
      {tab === "search" && <SearchBar />}
      {tab === "contact" && <Contact />}
    </div>
  );
}

function Hero() {
  const { data: slides, reload, setData } = useApi("/hero-slides");
  const { data: settings } = useApi("/settings");
  const [title, setTitle] = useState("");
  const [edit, setEdit] = useState(null);
  const toast = useToast();
  useEffect(() => { if (settings) setTitle(settings.heroTitle || ""); }, [settings]);

  const saveTitle = async () => {
    try { await api("/settings", { method: "PUT", body: { heroTitle: title } }); toast("Headline saved"); } catch (e) { toast.error(e); }
  };
  const order = async (i, dir) => {
    const ids = slides.map((s) => s.id);
    [ids[i], ids[i + dir]] = [ids[i + dir], ids[i]];
    try { setData(await api("/hero-slides/order", { method: "PUT", body: { ids } })); } catch (e) { toast.error(e); }
  };
  const toggle = async (s, active) => {
    try { await api(`/hero-slides/${s.id}`, { method: "PUT", body: { ...s, active } }); reload(); } catch (e) { toast.error(e); }
  };

  if (!slides) return <Spinner />;
  return (
    <>
      <div className="card">
        <div className="card__h"><h3>Headline</h3><span className="muted sm">Shown over the hero videos. A line break goes after the first word.</span></div>
        <div className="row gap8 wrap">
          <input className="inp inp--xl" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Crafted to last." />
          <button className="btn" onClick={saveTitle} disabled={!settings || title === settings.heroTitle}>Save</button>
        </div>
      </div>

      <div className="card__h mt2"><h3>Slides</h3><button className="btn btn--line" onClick={() => setEdit({ video: "", poster: "", alt: "", active: true })}><Icon name="plus" size={16} />Add slide</button></div>
      <div className="slides">
        {slides.map((s, i) => (
          <article key={s.id} className={`sl${s.active ? "" : " off"}`}>
            <div className="sl__m">
              {s.video ? <video src={s.video} poster={s.poster} muted loop playsInline preload="none" onMouseEnter={(e) => e.target.play().catch(() => {})} onMouseLeave={(e) => e.target.pause()} /> : <img src={s.poster} alt="" />}
              <span className="sl__n">{i + 1}</span>
              {s.video && <span className="sl__v"><Icon name="play" size={12} />Video</span>}
            </div>
            <div className="sl__b">
              <p>{s.alt || <span className="muted">No description</span>}</p>
              <div className="row between">
                <div className="row gap4">
                  <button className="ib" disabled={!i} onClick={() => order(i, -1)} aria-label="Move up"><Icon name="up" size={16} /></button>
                  <button className="ib" disabled={i === slides.length - 1} onClick={() => order(i, 1)} aria-label="Move down"><Icon name="down" size={16} /></button>
                  <button className="ib" onClick={() => setEdit(s)} aria-label="Edit"><Icon name="edit" size={16} /></button>
                </div>
                <Toggle on={s.active} onChange={(v) => toggle(s, v)} label="Show slide" />
              </div>
            </div>
          </article>
        ))}
      </div>
      <SlideForm s={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); reload(); }} />

      <Inspiration />
    </>
  );
}

/* The "Inspiration" photo gallery further down the home page. Photos repeat in a pattern of five
   (one wide, one square, three tall), so any number works; five or ten look best. */
function Inspiration() {
  const { data: list, reload, setData } = useApi("/inspiration");
  const [edit, setEdit] = useState(null);
  const toast = useToast();
  const order = async (i, dir) => {
    const ids = list.map((s) => s.id);
    [ids[i], ids[i + dir]] = [ids[i + dir], ids[i]];
    try { setData(await api("/inspiration/order", { method: "PUT", body: { ids } })); } catch (e) { toast.error(e); }
  };
  const toggle = async (s, active) => {
    setData((l) => l.map((x) => (x.id === s.id ? { ...x, active } : x)));
    try { await api(`/inspiration/${s.id}`, { method: "PUT", body: { img: s.img, alt: s.alt, active } }); } catch (e) { toast.error(e); reload(); }
  };
  const shown = (list || []).filter((s) => s.active).length;

  return (
    <>
      <div className="card__h mt2">
        <div><h3>Inspiration gallery</h3><span className="muted sm">{list ? `${shown} photo${shown === 1 ? "" : "s"} on the home page` : "Photos further down the home page"}</span></div>
        <button className="btn btn--line" onClick={() => setEdit({ img: "", alt: "", active: true })}><Icon name="plus" size={16} />Add photo</button>
      </div>
      {!list ? <Spinner /> : (
        <div className="slides">
          {list.map((s, i) => (
            <article key={s.id} className={`sl${s.active ? "" : " off"}`}>
              <div className="sl__m sl__m--photo" style={s.image?.blur ? { backgroundImage: `url(${s.image.blur})`, backgroundSize: "cover" } : undefined}>
                <img src={imgSrc(s.image, s.img, 640)} alt="" loading="lazy" decoding="async" />
                <span className="sl__n">{i + 1}</span>
              </div>
              <div className="sl__b">
                <p>{s.alt || <span className="muted">No description</span>}</p>
                <div className="row between">
                  <div className="row gap4">
                    <button className="ib" disabled={!i} onClick={() => order(i, -1)} aria-label="Move up"><Icon name="up" size={16} /></button>
                    <button className="ib" disabled={i === list.length - 1} onClick={() => order(i, 1)} aria-label="Move down"><Icon name="down" size={16} /></button>
                    <button className="ib" onClick={() => setEdit(s)} aria-label="Edit"><Icon name="edit" size={16} /></button>
                  </div>
                  <Toggle on={s.active} onChange={(v) => toggle(s, v)} label="Show photo" />
                </div>
              </div>
            </article>
          ))}
          {!list.length && <p className="muted">No photos yet. The gallery is hidden on the website until you add one.</p>}
        </div>
      )}
      <InspoForm s={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); reload(); }} />
    </>
  );
}

function InspoForm({ s, onClose, onSaved }) {
  const [f, setF] = useState({});
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const uploads = useUploads(!!s);
  useEffect(() => { if (s) setF(s); }, [s]);
  const close = () => { uploads.cleanup(); onClose(); };
  const save = async (e) => {
    e.preventDefault();
    if (!f.img) return toast.error("Add a photo first.");
    setBusy(true);
    try {
      await api(s.id ? `/inspiration/${s.id}` : "/inspiration", { method: s.id ? "PUT" : "POST", body: { img: f.img, alt: f.alt || "", active: f.active !== false } });
      toast(s.id ? "Photo saved" : "Photo added to the gallery"); uploads.cleanup(); onSaved();
    } catch (x) { toast.error(x); } finally { setBusy(false); }
  };
  const remove = async () => {
    if (!(await toast.confirm({ title: "Remove this photo?", body: "It will be taken off the home page.", ok: "Remove", danger: true }))) return;
    try { await api(`/inspiration/${s.id}`, { method: "DELETE" }); toast("Photo removed"); onSaved(); } catch (e) { toast.error(e); }
  };
  return (
    <Drawer open={!!s} onClose={close} title={s?.id ? "Edit photo" : "New photo"}
      footer={<>{s?.id ? <button className="btn btn--ghost btn--danger-t" onClick={remove}><Icon name="trash" size={16} />Delete</button> : <span />}<button className="btn" form="inf" disabled={busy}>{busy ? "Saving…" : "Save"}</button></>}>
      <form id="inf" className="form" onSubmit={save}>
        <ImageUpload label="Photo" ratio="4 / 3" width={1400} value={f.img || ""} image={f.image} onUploaded={uploads.track}
          onChange={(url, m) => setF((x) => ({ ...x, img: url, image: m ? { url, srcset: m.srcset } : null }))}
          hint="A wide, bright bathroom shot works best. It is cropped to fit its spot in the gallery." />
        <Field label="Description" hint="For screen readers and search engines, e.g. “Oak vanity with a stone basin”."><input value={f.alt || ""} onChange={(e) => setF((x) => ({ ...x, alt: e.target.value }))} maxLength={200} /></Field>
      </form>
    </Drawer>
  );
}

function SlideForm({ s, onClose: closeDrawer, onSaved }) {
  const [f, setF] = useState({});
  const toast = useToast();
  const uploads = useUploads(!!s);
  const onClose = closeDrawer;
  useEffect(() => { if (s) setF(s); }, [s]);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const save = async (e) => {
    e.preventDefault();
    if (!f.poster) return toast.error("Add a poster photo first.");
    try { await api(s.id ? `/hero-slides/${s.id}` : "/hero-slides", { method: s.id ? "PUT" : "POST", body: f }); toast("Slide saved"); uploads.cleanup(); onSaved(); } catch (x) { toast.error(x); }
  };
  const remove = async () => {
    if (!(await toast.confirm({ title: "Delete this slide?", ok: "Delete", danger: true }))) return;
    try { await api(`/hero-slides/${s.id}`, { method: "DELETE" }); toast("Slide deleted"); onSaved(); } catch (e) { toast.error(e); }
  };
  return (
    <Drawer open={!!s} onClose={onClose} title={s?.id ? "Edit slide" : "New slide"}
      footer={<>{s?.id ? <button className="btn btn--ghost btn--danger-t" onClick={remove}><Icon name="trash" size={16} />Delete</button> : <span />}<button className="btn" form="sf">Save</button></>}>
      <form id="sf" className="form" onSubmit={save}>
        {f.video && <div className="pf__prev wide"><video src={f.video} poster={f.poster} muted autoPlay loop playsInline /></div>}
        <ImageUpload label="Poster photo" ratio="16 / 9" width={1600} value={f.poster || ""} onUploaded={uploads.track} onChange={(url) => setF((x) => ({ ...x, poster: url }))}
          hint="Shown while the video loads, on slow connections, and as the slide itself when there's no video." />
        <Field label="Video URL (MP4)" hint="Optional. Short, muted, 720p loops work best."><input value={f.video || ""} onChange={set("video")} placeholder="https://…/clip.mp4" /></Field>
        <Field label="Description" hint="For screen readers."><input value={f.alt || ""} onChange={set("alt")} /></Field>
      </form>
    </Drawer>
  );
}

const CONTACT = [
  ["brand", "Brand name"], ["phone", "Phone (shown)"], ["whatsapp", "WhatsApp number", "Digits only with country code, e.g. 919876543210"],
  ["email", "Email"], ["dealerEmail", "Franchise email"], ["hours", "Opening hours"], ["address", "Address", null, true],
  ["instagram", "Instagram URL"], ["facebook", "Facebook URL"], ["youtube", "YouTube URL"], ["linkedin", "LinkedIn URL"],
];

function Contact() {
  const { data } = useApi("/settings");
  const [f, setF] = useState(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  useEffect(() => { if (data) setF(data); }, [data]);
  if (!f) return <Spinner />;
  const save = async (e) => {
    e.preventDefault(); setBusy(true);
    try { setF(await api("/settings", { method: "PUT", body: f })); toast("Contact details saved"); } catch (x) { toast.error(x); } finally { setBusy(false); }
  };
  return (
    <form className="card form" onSubmit={save}>
      <div className="grid3">
        {CONTACT.map(([k, label, hint, full]) => (
          <Field key={k} label={label} hint={hint} full={full}><input value={f[k] || ""} onChange={(e) => setF((s) => ({ ...s, [k]: e.target.value }))} /></Field>
        ))}
      </div>
      <div className="row end mt"><button className="btn" disabled={busy}>{busy ? "Saving…" : "Save changes"}</button></div>
    </form>
  );
}

/* The website's search bar: the words that rotate after "Search for …" and the Popular chips
   shown when the search opens. Saved as settings, one item per line; empty = the built-in lists. */
export const DEFAULT_WORDS = ["basin mixers", "rain showers", "wall-hung vanities", "LED mirror cabinets", "matte black taps", "PVC vanities", "smart mirrors"];
export const DEFAULT_POPULAR = ["Basin mixer", "Rain shower", "Wall-hung vanity", "LED mirror", "Matte black", "PVC", "HDHMR", "Smart"];
const lines = (v, dflt) => { const l = String(v || "").split("\n").map((x) => x.trim()).filter(Boolean); return l.length ? l : dflt; };
const clean = (list) => [...new Set(list.map((x) => x.trim().slice(0, 40)).filter(Boolean))].slice(0, 12);

function SearchBar() {
  const { data } = useApi("/settings");
  const [words, setWords] = useState(null);
  const [popular, setPopular] = useState(null);
  const [busy, setBusy] = useState(false);
  const [i, setI] = useState(0);
  const toast = useToast();
  useEffect(() => { if (data) { setWords(lines(data.searchWords, DEFAULT_WORDS)); setPopular(lines(data.searchPopular, DEFAULT_POPULAR)); } }, [data]);
  // live preview of the rotating word
  useEffect(() => { const t = setInterval(() => setI((n) => n + 1), 2000); return () => clearInterval(t); }, []);
  if (!words) return <Spinner />;

  const saved = [lines(data.searchWords, DEFAULT_WORDS).join("\n"), lines(data.searchPopular, DEFAULT_POPULAR).join("\n")];
  const dirty = words.join("\n") !== saved[0] || popular.join("\n") !== saved[1];
  const save = async (e) => {
    e.preventDefault();
    if (!words.length) return toast.error("Add at least one rotating word");
    setBusy(true);
    try {
      const s = await api("/settings", { method: "PUT", body: { searchWords: clean(words).join("\n"), searchPopular: clean(popular).join("\n") } });
      setWords(lines(s.searchWords, DEFAULT_WORDS)); setPopular(lines(s.searchPopular, DEFAULT_POPULAR));
      Object.assign(data, s);
      toast("Search bar saved. It updates on the website right away.");
    } catch (x) { toast.error(x); } finally { setBusy(false); }
  };
  const reset = () => { setWords(DEFAULT_WORDS); setPopular(DEFAULT_POPULAR); };

  return (
    <form className="card form" onSubmit={save}>
      <div className="sbx">
        <span className="sbx__ic"><Icon name="search" size={18} /></span>
        <span>Search for <b key={i}>{words[i % words.length] || "…"}</b></span>
      </div>
      <Field label="Rotating words" hint={`Shown one after another after “Search for”. Type and press Enter. Up to 12. (${words.length}/12)`} full>
        <Chips value={words} onChange={(v) => setWords(clean(v))} placeholder="e.g. rain showers" />
      </Field>
      <Field label="Popular searches" hint={`Chips shown when a visitor opens the search; clicking one searches for it. Up to 12. (${popular.length}/12)`} full>
        <Chips value={popular} onChange={(v) => setPopular(clean(v))} placeholder="e.g. Matte black" />
      </Field>
      <div className="row end gap8 mt">
        <button type="button" className="btn btn--line" onClick={reset}>Use the original lists</button>
        <button className="btn" disabled={busy || !dirty}>{busy ? "Saving…" : "Save changes"}</button>
      </div>
    </form>
  );
}
