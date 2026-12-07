import { useState } from "react";
import { api } from "../api";
import { Drawer, Field, Icon, Select, Spinner, useApi, useToast } from "../ui";
import { Chips, ImageUpload, imgSrc, useUploads } from "../media";

/* Product categories: each one is a page on the website (Products → Categories). */
const NEW_CAT = { name: "", short: "", tagline: "", intro: "", hero: "", tile: "", specs: [["", ""]], filterKey: "type", filterLabel: "Type", options: [] };

export default function Categories() {
  const { data, setData, reload } = useApi("/categories");
  const [edit, setEdit] = useState(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const uploads = useUploads(!!edit);
  if (!data) return <Spinner />;
  const isNew = edit && !edit.key;
  const close = () => { uploads.cleanup(); setEdit(null); };

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    const { heroImage, tileImage, products, ...body } = edit;
    try {
      const c = await api(isNew ? "/categories" : `/categories/${edit.key}`, { method: isNew ? "POST" : "PUT", body });
      setData((l) => (isNew ? [...l, c] : l.map((x) => (x.key === c.key ? c : x))));
      toast(isNew ? `${c.name} added. Add products to it from the Products page.` : "Category saved");
      uploads.cleanup(); setEdit(null);
    } catch (x) { toast.error(x); } finally { setBusy(false); }
  };
  const remove = async () => {
    if (edit.products) return toast.error(`${edit.name} still has ${edit.products} product${edit.products === 1 ? "" : "s"}. Move or delete them first.`);
    if (!(await toast.confirm({ title: `Delete ${edit.name}?`, body: "The category and its page will be removed from the website.", ok: "Delete", danger: true }))) return;
    try { await api(`/categories/${edit.key}`, { method: "DELETE" }); setData((l) => l.filter((x) => x.key !== edit.key)); toast("Category deleted"); close(); }
    catch (x) { toast.error(x); reload(); }
  };

  const set = (k) => (e) => setEdit((c) => ({ ...c, [k]: e?.target ? e.target.value : e }));
  const setSpec = (i, j) => (e) => setEdit((c) => ({ ...c, specs: c.specs.map((s, n) => (n === i ? s.map((v, m) => (m === j ? e.target.value : v)) : s)) }));
  const img = (k) => (url, m) => setEdit((c) => c && ({ ...c, [k]: url, [`${k}Image`]: m ? { url, srcset: m.srcset } : null }));

  return (
    <>
      <div className="cats">
        {data.map((c) => (
          <article key={c.key} className="cat" onClick={() => setEdit({ ...c, specs: c.specs?.length ? c.specs : [["", ""]] })}>
            <div className="cat__im" style={c.tileImage?.blur ? { backgroundImage: `url(${c.tileImage.blur})` } : undefined}>
              {c.tile ? <img src={imgSrc(c.tileImage, c.tile, 960)} alt="" loading="lazy" decoding="async" /> : <Icon name="box" size={28} />}
            </div>
            <div><span>{c.products} product{c.products === 1 ? "" : "s"}{c.options?.length ? ` · ${c.options.length} ${(c.filterLabel || "type").toLowerCase()} option${c.options.length === 1 ? "" : "s"}` : ""}</span><h3>{c.name}</h3><p>{c.tagline || <span className="muted">No tagline</span>}</p><b className="lnk">Edit<Icon name="right" size={14} /></b></div>
          </article>
        ))}
        <button className="cat cat--new" onClick={() => setEdit({ ...NEW_CAT, specs: [["", ""]] })}>
          <i><Icon name="plus" size={22} /></i><b>New category</b><span>e.g. Bath tubs, Sinks, Tiles</span>
        </button>
      </div>
      <Drawer open={!!edit} onClose={close} wide title={isNew ? "New category" : edit?.name}
        footer={<>
          {!isNew ? <button type="button" className="btn btn--ghost btn--danger-t" onClick={remove}><Icon name="trash" size={16} />Delete</button> : <span />}
          <div className="row gap8"><button type="button" className="btn btn--ghost" onClick={close}>Cancel</button><button className="btn" form="cf" disabled={busy}>{busy ? "Saving…" : isNew ? "Create category" : "Save"}</button></div>
        </>}>
        {edit && (
          <form id="cf" className="form" onSubmit={save}>
            <div className="grid2">
              <Field label="Name"><input value={edit.name} onChange={set("name")} required placeholder="Bath Tubs" autoFocus={isNew} /></Field>
              <Field label="Short name" hint="Used in tabs and menus"><input value={edit.short || ""} onChange={set("short")} placeholder="Tubs" /></Field>
              <Field label="Tagline" full><input value={edit.tagline || ""} onChange={set("tagline")} placeholder="Soak in style" /></Field>
              <Field label="Intro" full><textarea rows={3} value={edit.intro || ""} onChange={set("intro")} /></Field>
            </div>

            <h4 className="dh">Product filter</h4>
            <div className="grid2">
              <Field label="Filter by"><Select value={edit.filterKey || "type"} onChange={(v) => setEdit((c) => ({ ...c, filterKey: v, filterLabel: !c.filterLabel || ["Type", "Material"].includes(c.filterLabel) ? (v === "type" ? "Type" : "Material") : c.filterLabel }))}
                options={[{ value: "type", label: "Type" }, { value: "material", label: "Material" }]} /></Field>
              <Field label="Label on the site"><input value={edit.filterLabel || ""} onChange={set("filterLabel")} placeholder="Type" /></Field>
              <div className="fld fld--full"><span>Choices</span><Chips value={edit.options || []} onChange={set("options")} placeholder="e.g. Freestanding, press Enter" /><small>Shown as filter buttons on the category page, and offered when adding a product.</small></div>
            </div>

            <h4 className="dh">Photos</h4>
            <div className="grid2">
              <ImageUpload label="Tile (category card)" ratio="16 / 10" value={edit.tile || ""} image={edit.tileImage} onUploaded={uploads.track} onChange={img("tile")} />
              <ImageUpload label="Hero (top of the category page)" ratio="16 / 10" width={1600} value={edit.hero || ""} image={edit.heroImage} onUploaded={uploads.track} onChange={img("hero")} />
            </div>

            <h4 className="dh">Key specs</h4>
            {edit.specs.map((s, i) => (
              <div className="grid2 tight spec" key={i}>
                <input value={s[0]} onChange={setSpec(i, 0)} placeholder="Solid brass" />
                <div className="row gap4"><input value={s[1]} onChange={setSpec(i, 1)} placeholder="Lead-free body" />
                  <button type="button" className="ib" onClick={() => setEdit((c) => ({ ...c, specs: c.specs.length > 1 ? c.specs.filter((_, n) => n !== i) : [["", ""]] }))} aria-label="Remove spec"><Icon name="x" size={15} /></button></div>
              </div>
            ))}
            <button type="button" className="btn btn--line mt" onClick={() => setEdit((c) => ({ ...c, specs: [...c.specs, ["", ""]] }))}><Icon name="plus" size={15} />Add spec</button>
          </form>
        )}
      </Drawer>
    </>
  );
}
