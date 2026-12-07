import { useEffect, useRef, useState } from "react";
import { api, upload } from "./api";
import { Icon, useToast } from "./ui";

/* Best size from an uploaded image's srcset for a box about `w` px wide (falls back to the plain URL). */
export function imgSrc(image, url, w = 480) {
  const set = image?.srcset;
  if (!set) return url || image?.url || "";
  const sizes = Object.keys(set).map(Number).sort((a, b) => a - b);
  return set[sizes.find((s) => s >= w) ?? sizes[sizes.length - 1]];
}

/* Phone photos are often 5–12 MB. Shrink them in the browser first (max 2400 px, WebP) so the
   upload takes seconds, not minutes. The server still makes the final sizes. */
const MAX_SIDE = 2400;
async function shrink(file) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size < 1.5e6) return file;
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
    const k = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
    const c = Object.assign(document.createElement("canvas"), { width: Math.round(bmp.width * k), height: Math.round(bmp.height * k) });
    c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
    bmp.close?.();
    const blob = await new Promise((r) => c.toBlob(r, "image/webp", 0.92));
    if (!blob || blob.type !== "image/webp" || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.\w+$/, "") + ".webp", { type: "image/webp" });
  } catch { return file; }
}

/* Remembers photos uploaded while a form is open. When the form closes, any of them that
   didn't end up saved is deleted from storage (the server refuses to delete ones in use).
   An upload that finishes after the form was closed is deleted straight away. */
export function useUploads(open) {
  const ids = useRef([]);
  const closed = useRef(!open);
  const drop = (id) => api(`/media/${id}`, { method: "DELETE" }).catch(() => {});
  const cleanup = () => { ids.current.forEach(drop); ids.current = []; };
  useEffect(() => { closed.current = !open; if (!open) cleanup(); }, [open]); // eslint-disable-line
  return { track: (m) => (closed.current ? drop(m.id) : ids.current.push(m.id)), cleanup };
}

/* Drop zone: pick or drag a photo from this device. Shows it instantly, uploads in the background. */
export function ImageUpload({ label, hint, value, image, onChange, onUploaded, ratio = "4 / 3", width = 960 }) {
  const [local, setLocal] = useState(null);
  const [prog, setProg] = useState(null);
  const [over, setOver] = useState(false);
  const input = useRef(null);
  const toast = useToast();
  useEffect(() => () => local && URL.revokeObjectURL(local), [local]);
  useEffect(() => { if (!value) setLocal(null); }, [value]);

  const take = async (file) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) return toast.error("Please choose a photo (JPG, PNG or WebP).");
    if (file.size > 30e6) return toast.error("That photo is over 30 MB. Please pick a smaller one.");
    setLocal(URL.createObjectURL(file));
    setProg(0);
    try {
      const m = await upload(await shrink(file), (p) => setProg(p));
      onUploaded?.(m);
      onChange(m.url, m);
    } catch (e) {
      setLocal(null);
      toast.error(e);
    } finally { setProg(null); }
  };

  const src = local || imgSrc(image?.url === value ? image : null, value, width);
  const busy = prog !== null;

  return (
    <div className="fld fld--full">
      {label && <span>{label}</span>}
      <div className={`up${over ? " over" : ""}${src ? " has" : ""}${busy ? " busy" : ""}`} style={{ aspectRatio: ratio }}
        onClick={() => !busy && input.current.click()} role="button" tabIndex={0}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), input.current.click())}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); if (!busy) take(e.dataTransfer.files[0]); }}>
        {src ? <img src={src} alt="" /> : (
          <div className="up__empty"><i><Icon name="up" size={20} /></i><b>Upload a photo</b><small>Click to choose, or drag it here · JPG, PNG, WebP</small></div>
        )}
        {busy && <div className="up__bar"><i style={{ width: `${Math.max(6, prog * 100)}%` }} /><span>{prog < 1 ? `Uploading ${Math.round(prog * 100)}%` : "Optimising…"}</span></div>}
        {src && !busy && (
          <div className="up__acts" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="btn btn--white" onClick={() => input.current.click()}><Icon name="up" size={15} />Replace</button>
            <button type="button" className="ib ib--white" onClick={() => { setLocal(null); onChange("", null); }} aria-label="Remove photo"><Icon name="trash" size={16} /></button>
          </div>
        )}
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,image/avif" hidden onChange={(e) => { take(e.target.files[0]); e.target.value = ""; }} />
      </div>
      {hint && <small>{hint}</small>}
    </div>
  );
}

/* Small tag editor: type and press Enter (or comma) to add, × to remove. */
export function Chips({ value = [], onChange, placeholder = "Add and press Enter" }) {
  const [t, setT] = useState("");
  const add = (text = t) => {
    const next = [...value];
    text.split(",").map((s) => s.trim()).filter(Boolean)
      .forEach((v) => !next.some((x) => x.toLowerCase() === v.toLowerCase()) && next.push(v));
    if (next.length !== value.length) onChange(next);
    setT("");
  };
  return (
    <div className="tags" onClick={(e) => e.currentTarget.querySelector("input").focus()}>
      {value.map((v) => (
        <span key={v} className="tags__c">{v}<button type="button" onClick={() => onChange(value.filter((x) => x !== v))} aria-label={`Remove ${v}`}><Icon name="x" size={12} /></button></span>
      ))}
      <input value={t} onChange={(e) => (e.target.value.includes(",") ? add(e.target.value) : setT(e.target.value))}
        onKeyDown={(e) => {
          if (e.key === "Enter") { e.preventDefault(); add(); }
          else if (e.key === "Backspace" && !t && value.length) onChange(value.slice(0, -1));
        }}
        onBlur={() => add()} placeholder={value.length ? "" : placeholder} />
    </div>
  );
}
