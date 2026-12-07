import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { api, qs } from "../api";
import { Drawer, Empty, Field, Icon, Select, Spinner, Toggle, useApi, useToast } from "../ui";
import { ImageUpload, imgSrc, useUploads } from "../media";
import { Head } from "./Dashboard";
import Categories from "./Categories";

const BLANK = { cat: "", series: "", name: "", code: "", type: "", material: "", size: "", img: "", image: null, badge: "", finishes: "", features: "", desc: "", published: true };

export default function Products() {
  const [sp, setSp] = useSearchParams();
  const [cat, setCat] = useState("");
  const [q, setQ] = useState("");
  const [edit, setEdit] = useState(null); // product or BLANK
  const [view, setView] = useState(() => (sp.get("view") === "categories" ? "cats" : "list"));
  const { data: cats } = useApi("/categories");
  const { data, reload, setData } = useApi(`/products${qs({ cat })}`);
  const toast = useToast();

  useEffect(() => {
    if (sp.get("new")) { setView("list"); setEdit({ ...BLANK, cat: cats?.[0]?.key || "" }); setSp({}, { replace: true }); }
    const id = sp.get("open");
    if (id) api(`/products/${id}`).then((p) => setEdit(p)).catch(toast.error).finally(() => setSp({}, { replace: true }));
  }, [sp]); // eslint-disable-line

  const list = (data || []).filter((p) => !q || `${p.name} ${p.code} ${p.series}`.toLowerCase().includes(q.toLowerCase()));
  const live = (data || []).filter((p) => p.published).length;

  const publish = async (p, published) => {
    setData((l) => l.map((x) => (x.id === p.id ? { ...x, published } : x)));
    try { await api(`/products/${p.id}`, { method: "PATCH", body: { published } }); toast(`${p.name} ${published ? "is live" : "hidden from site"}`); }
    catch (e) { toast.error(e); reload(); }
  };

  return (
    <div className="page">
      <Head title="Products" sub={view === "cats" ? `${cats ? `${cats.length} categories · ` : ""}each one is a page on the website` : data ? `${data.length} products · ${live} live on the site` : "Catalogue"}>
        <div className="tabs">
          {[["list", "Products"], ["cats", "Categories"]].map(([k, v]) => <button key={k} className={view === k ? "on" : ""} onClick={() => setView(k)}>{v}</button>)}
        </div>
        {view === "list" && <button className="btn" onClick={() => setEdit({ ...BLANK, cat: cat || cats?.[0]?.key || "" })}><Icon name="plus" size={16} />New product</button>}
      </Head>

      {view === "cats" ? <Categories /> : <>

      <div className="bar">
        <div className="tabs">
          <button className={!cat ? "on" : ""} onClick={() => setCat("")}>All</button>
          {(cats || []).map((c) => <button key={c.key} className={cat === c.key ? "on" : ""} onClick={() => setCat(c.key)}>{c.short || c.name}<em>{c.products}</em></button>)}
        </div>
        <label className="search"><Icon name="search" size={16} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, code or series" /></label>
      </div>

      {!data ? <Spinner /> : !list.length ? <Empty>No products found.</Empty> : (
        <div className="pgrid">
          {list.map((p) => (
            <article key={p.id} className={`pc${p.published ? "" : " off"}`} onClick={() => setEdit(p)}>
              <div className="pc__im" style={p.image?.blur ? { backgroundImage: `url(${p.image.blur})` } : undefined}>{p.img ? <img src={imgSrc(p.image, p.img, 480)} alt="" loading="lazy" decoding="async" /> : <Icon name="box" size={28} />}{p.badge && <span className="pc__b">{p.badge}</span>}</div>
              <div className="pc__t">
                <div><span>{p.series} · {p.code}</span><b>{p.name}</b><small>{p.type || p.material} · {p.finishes.length} finish{p.finishes.length === 1 ? "" : "es"}</small></div>
                <Toggle on={p.published} onChange={(v) => publish(p, v)} label={`Show ${p.name} on site`} />
              </div>
            </article>
          ))}
        </div>
      )}
      </>}

      <ProductForm p={edit} cats={cats || []} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); reload(); }} />
    </div>
  );
}

function ProductForm({ p, cats, onClose, onSaved }) {
  const [f, setF] = useState(BLANK);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const uploads = useUploads(!!p);
  const isNew = p && !p.id;
  const close = () => { uploads.cleanup(); onClose(); };

  useEffect(() => {
    if (p) setF({ ...BLANK, ...p, finishes: (p.finishes || []).join?.(", ") ?? p.finishes, features: (p.features || []).join?.("\n") ?? p.features });
  }, [p]);

  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e?.target ? e.target.value : e }));
  const category = cats.find((c) => c.key === f.cat);
  const filterKey = category?.filterKey || "type";
  const choices = [...new Set([...(category?.options || []), f[filterKey]].filter(Boolean))];

  const save = async (e) => {
    e.preventDefault();
    if (!f.cat) return toast.error("Choose a category first.");
    setBusy(true);
    const { image, ...rest } = f;
    const body = { ...rest, finishes: f.finishes.split(",").map((s) => s.trim()).filter(Boolean), features: f.features.split("\n").map((s) => s.trim()).filter(Boolean) };
    body[filterKey === "type" ? "material" : "type"] = null; // a product has one filter attribute, matching its category
    try {
      await api(isNew ? "/products" : `/products/${p.id}`, { method: isNew ? "POST" : "PUT", body });
      toast(isNew ? "Product added" : "Saved");
      uploads.cleanup();
      onSaved();
    } catch (x) { toast.error(x); } finally { setBusy(false); }
  };

  const remove = async () => {
    if (!(await toast.confirm({ title: `Delete ${p.name}?`, body: "It will disappear from the website. To hide it for now, switch it off instead.", ok: "Delete", danger: true }))) return;
    try { await api(`/products/${p.id}`, { method: "DELETE" }); toast("Product deleted"); onSaved(); } catch (e) { toast.error(e); }
  };

  return (
    <Drawer open={!!p} onClose={close} wide title={isNew ? "New product" : f.name || "Product"}
      footer={<>
        {!isNew ? <button type="button" className="btn btn--ghost btn--danger-t" onClick={remove}><Icon name="trash" size={16} />Delete</button> : <span />}
        <div className="row gap8"><button type="button" className="btn btn--ghost" onClick={close}>Cancel</button><button className="btn" form="pf" disabled={busy}>{busy ? "Saving…" : isNew ? "Add product" : "Save"}</button></div>
      </>}>
      <form id="pf" className="form" onSubmit={save}>
        <ImageUpload value={f.img} image={f.image} onUploaded={uploads.track} onChange={(url, m) => setF((s) => ({ ...s, img: url, image: m }))}
          hint="Use a clear photo on a plain background. It's resized and compressed automatically so the site stays fast." />
        <div className="grid2 mt">
          <Field label="Category"><Select value={f.cat} onChange={set("cat")} placeholder="Choose" options={cats.map((c) => ({ value: c.key, label: c.name }))} /></Field>
          <Field label={category?.filterLabel || (filterKey === "type" ? "Type" : "Material")} hint={!choices.length && category ? "Add choices to this category under Site → Categories." : null}>
            <Select value={f[filterKey] || ""} onChange={set(filterKey)} placeholder="Choose" options={[{ value: "", label: "None" }, ...choices.map((t) => ({ value: t, label: t }))]} />
          </Field>
          <Field label="Name" full><input value={f.name} onChange={set("name")} required placeholder="Single-Lever Basin Mixer" /></Field>
          <Field label="Series"><input value={f.series || ""} onChange={set("series")} placeholder="Aria" /></Field>
          <Field label="Code"><input value={f.code || ""} onChange={set("code")} placeholder="ARC-101" /></Field>
          <Field label="Size"><input value={f.size || ""} onChange={set("size")} placeholder='24" x 18"' /></Field>
          <Field label="Badge"><Select value={f.badge || ""} onChange={set("badge")} options={[{ value: "", label: "None" }, "New", "Bestseller", "Premium", "Smart"].map((o) => (typeof o === "string" ? { value: o, label: o } : o))} /></Field>
          <Field label="Finishes" full hint="Comma separated, e.g. Chrome, Matte Black"><input value={f.finishes} onChange={set("finishes")} /></Field>
          <Field label="Features" full hint="One per line"><textarea rows={3} value={f.features} onChange={set("features")} /></Field>
          <Field label="Description" full><textarea rows={3} value={f.desc || ""} onChange={set("desc")} /></Field>
          <div className="fld fld--full row between"><span>Show on website</span><Toggle on={f.published} onChange={set("published")} label="Show on website" /></div>
        </div>
      </form>
    </Drawer>
  );
}
