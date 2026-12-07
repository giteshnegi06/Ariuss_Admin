import { useState } from "react";
import { api } from "../api";
import { setToken } from "../api";
import { useAuth } from "../auth";
import { Avatar, Drawer, Field, Icon, Pill, Select, Spinner, Toggle, useApi, useToast } from "../ui";
import { fmtDate } from "../lib";
import { Head } from "./Dashboard";

export default function Team() {
  const { user } = useAuth();
  const isAdmin = user.role === "admin";
  const { data, reload } = useApi("/users");
  const [edit, setEdit] = useState(null);
  const [pw, setPw] = useState(false);
  const toast = useToast();

  const update = async (u, body) => {
    try { await api(`/users/${u.id}`, { method: "PUT", body }); reload(); } catch (e) { toast.error(e); }
  };

  return (
    <div className="page">
      <Head title="Team" sub="People who can sign in to this panel and take leads">
        <button className="btn btn--line" onClick={() => setPw(true)}>Change my password</button>
        {isAdmin && <button className="btn" onClick={() => setEdit({ name: "", email: "", password: "", role: "staff" })}><Icon name="plus" size={16} />Add member</button>}
      </Head>
      {!data ? <Spinner /> : (
        <div className="team">
          {data.map((u) => (
            <article key={u.id} className={`tm${u.active ? "" : " off"}`}>
              <Avatar name={u.name} size={52} dark={u.role === "admin"} />
              <div className="tm__b">
                <b>{u.name}{u.id === user.id && <em> (you)</em>}</b>
                <span>{u.email}</span>
                <div className="row gap8"><Pill tone={u.role === "admin" ? "dark" : ""}>{u.role}</Pill><span className="muted sm">{u.open_leads} open lead{u.open_leads === 1 ? "" : "s"}</span></div>
              </div>
              {isAdmin && (
                <div className="tm__a">
                  {u.id !== user.id && <Toggle on={u.active} onChange={(v) => update(u, { active: v })} label="Active" />}
                  <button className="ib" onClick={() => setEdit(u)} aria-label="Edit"><Icon name="edit" size={16} /></button>
                </div>
              )}
              <small className="tm__d">Since {fmtDate(u.created_at, { year: "numeric" })}</small>
            </article>
          ))}
        </div>
      )}
      <MemberForm u={edit} me={user} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); reload(); }} />
      <PasswordForm open={pw} onClose={() => setPw(false)} />
    </div>
  );
}

function MemberForm({ u, me, onClose, onSaved }) {
  const [f, setF] = useState(null);
  const toast = useToast();
  if (u && (!f || f._for !== u)) setF({ ...u, password: "", _for: u });
  const isNew = u && !u.id;
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e?.target ? e.target.value : e }));
  const save = async (e) => {
    e.preventDefault();
    const { _for, ...body } = f;
    if (!body.password) delete body.password;
    try { await api(isNew ? "/users" : `/users/${u.id}`, { method: isNew ? "POST" : "PUT", body }); toast(isNew ? "Member added" : "Saved"); onSaved(); } catch (x) { toast.error(x); }
  };
  const remove = async () => {
    if (!(await toast.confirm({ title: `Remove ${u.name}?`, body: "Their leads become unassigned. To keep history, switch them off instead.", ok: "Remove", danger: true }))) return;
    try { await api(`/users/${u.id}`, { method: "DELETE" }); toast("Removed"); onSaved(); } catch (e) { toast.error(e); }
  };
  return (
    <Drawer open={!!u} onClose={onClose} title={isNew ? "Add team member" : u?.name}
      footer={<>{!isNew && u?.id !== me.id ? <button className="btn btn--ghost btn--danger-t" onClick={remove}><Icon name="trash" size={16} />Remove</button> : <span />}<button className="btn" form="mf">{isNew ? "Add" : "Save"}</button></>}>
      {f && (
        <form id="mf" className="form" onSubmit={save}>
          <Field label="Name"><input value={f.name} onChange={set("name")} required /></Field>
          <Field label="Email"><input type="email" value={f.email} onChange={set("email")} required /></Field>
          <Field label="Role"><Select value={f.role} onChange={set("role")} options={[{ value: "staff", label: "Staff: leads, products, site" }, { value: "admin", label: "Admin: everything + team" }]} /></Field>
          <Field label={isNew ? "Password" : "New password"} hint={isNew ? "At least 8 characters. Share it with them privately." : "Leave empty to keep the current one."}>
            <input type="password" value={f.password} onChange={set("password")} minLength={8} required={isNew} autoComplete="new-password" />
          </Field>
        </form>
      )}
    </Drawer>
  );
}

function PasswordForm({ open, onClose }) {
  const [f, setF] = useState({ current: "", next: "" });
  const toast = useToast();
  const save = async (e) => {
    e.preventDefault();
    try { const r = await api("/auth/password", { method: "PUT", body: f }); if (r?.token) setToken(r.token); toast("Password changed. You've been signed out on other devices."); setF({ current: "", next: "" }); onClose(); } catch (x) { toast.error(x); }
  };
  return (
    <Drawer open={open} onClose={onClose} title="Change password" footer={<><span /><button className="btn" form="pw">Update</button></>}>
      <form id="pw" className="form" onSubmit={save}>
        <Field label="Current password"><input type="password" value={f.current} onChange={(e) => setF({ ...f, current: e.target.value })} required autoComplete="current-password" /></Field>
        <Field label="New password" hint="At least 8 characters."><input type="password" value={f.next} onChange={(e) => setF({ ...f, next: e.target.value })} minLength={8} required autoComplete="new-password" /></Field>
      </form>
    </Drawer>
  );
}
