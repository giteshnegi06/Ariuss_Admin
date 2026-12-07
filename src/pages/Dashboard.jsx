import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, download } from "../api";
import { useAuth } from "../auth";
import { Avatar, Icon, Pill, Spark, Spinner, useApi, useToast } from "../ui";
import { TZ, SOURCES, STATUSES, STAGES, fromSql, fmtTime, clock, ago, telHref, waHref } from "../lib";
import LeadDrawer, { statusTone } from "./LeadDrawer";

const H0 = 9, H1 = 20; // timeline hours (9 am – 8 pm)

export default function Dashboard() {
  const { user } = useAuth();
  const { data: d, reload } = useApi(`/dashboard?tz=${TZ}`);
  const [open, setOpen] = useState(null);
  const dirty = useRef(false); // refresh the stats once, when the drawer closes after a change
  const [now, setNow] = useState(() => new Date());
  const go = useNavigate();
  const toast = useToast();

  useEffect(() => { const t = setInterval(() => setNow(new Date()), 60e3); return () => clearInterval(t); }, []);

  const hour = now.getHours();
  const hello = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const dateLine = now.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" });

  if (!d) return <div className="page"><Head title={hello} sub={dateLine} /><Spinner /></div>;

  const delta = d.leads.week - d.leads.prevWeek;
  const people = new Set(d.followUps.map((f) => f.assigned_to ?? 0)).size;
  const sub = `${dateLine} · ${d.followUps.length} follow-up${d.followUps.length === 1 ? "" : "s"} across ${people} ${people === 1 ? "person" : "people"}`;

  return (
    <div className="page">
      <Head title={`${hello}, ${user.name.split(" ")[0]}`} sub={sub}>
        <button className="btn btn--line" onClick={() => download("/leads/export.csv", "ariuss-leads.csv").catch(toast.error)}><Icon name="download" size={16} />Export leads</button>
        <button className="btn" onClick={() => go("/products?new=1")}><Icon name="plus" size={16} />Add product</button>
      </Head>

      <section className="stats">
        <div className="stat stat--dark">
          <div className="stat__top"><span>Leads this week</span><Pill tone={delta >= 0 ? "up" : "down"}>{delta >= 0 ? "+" : ""}{delta} vs last</Pill></div>
          <b className="stat__n">{d.leads.week}</b>
          <Spark data={d.leads.series.map((s) => s.count)} />
          <small>{d.leads.today} today · last 14 days</small>
        </div>
        <Link to="/leads?status=new,contacted,quoted" className="stat">
          <div className="stat__top"><span>Open leads</span><Icon name="right" size={16} /></div>
          <b className="stat__n">{d.open.total}</b>
          <div className="stat__rows">
            <span><i className="dot dot--dark" />{d.open.new} new</span>
            <span><i className="dot dot--line" />{d.open.unassigned} unassigned</span>
            {d.open.overdue > 0 && <span className="red"><i className="dot dot--red" />{d.open.overdue} overdue</span>}
          </div>
        </Link>
        <Link to="/franchise" className="stat">
          <div className="stat__top"><span>Franchise pipeline</span><Icon name="right" size={16} /></div>
          <b className="stat__n">{d.franchise.total}</b>
          <div className="stagebar" aria-label="Applications by stage">
            {d.franchise.byStage.map((s) => <i key={s.stage} style={{ flex: Math.max(s.count, 0.0001) }} title={`${STAGES[s.stage]}: ${s.count}`} />)}
          </div>
          <small>{d.franchise.byStage.filter((s) => s.count).map((s) => `${s.count} ${STAGES[s.stage].toLowerCase()}`).slice(0, 3).join(" · ")}</small>
        </Link>
        <Link to="/products" className="stat">
          <div className="stat__top"><span>Products live</span><Icon name="right" size={16} /></div>
          <b className="stat__n">{d.products.live}<em>/{d.products.total}</em></b>
          <div className="ring">
            <svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="15" /><circle cx="18" cy="18" r="15" style={{ strokeDasharray: `${(d.conversion.rate * 94.2).toFixed(1)} 94.2` }} /></svg>
            <span><b>{Math.round(d.conversion.rate * 100)}%</b> win rate · {d.conversion.won} won</span>
          </div>
        </Link>
      </section>

      <section className="floor">
        <Timeline d={d} now={now} onOpen={setOpen} />
        <NextUp items={d.nextUp} now={now} onOpen={setOpen} />
      </section>

      <section className="trio">
        <div className="card">
          <div className="card__h"><h3>Recent leads</h3><Link to="/leads" className="lnk">View all<Icon name="right" size={14} /></Link></div>
          <ul className="recent">
            {d.recent.map((l) => (
              <li key={l.id} onClick={() => setOpen(l.id)}>
                <Avatar name={l.name} size={36} />
                <div><b>{l.name}</b><span>{l.product || l.topic || SOURCES[l.source]}{l.city ? ` · ${l.city}` : ""}</span></div>
                <div className="recent__r"><Pill tone={statusTone[l.status]}>{STATUSES[l.status]}</Pill><span>{ago(l.created_at)}</span></div>
              </li>
            ))}
          </ul>
        </div>
        <div className="card">
          <div className="card__h"><h3>Where leads come from</h3><span className="muted sm">Last 30 days</span></div>
          <Bars rows={Object.keys(SOURCES).map((k) => ({ label: SOURCES[k], n: d.bySource.find((s) => s.source === k)?.count || 0 }))} />
          <div className="card__h mt"><h3>Top cities</h3></div>
          <Bars rows={d.topCities.map((c) => ({ label: c.city, n: c.count }))} light />
        </div>
        <div className="card">
          <div className="card__h"><h3>Lead status</h3></div>
          <ul className="statlist">
            {Object.keys(STATUSES).map((k) => {
              const n = d.byStatus.find((s) => s.status === k)?.count || 0;
              return <li key={k}><Link to={`/leads?status=${k}`}><Pill tone={statusTone[k]}>{STATUSES[k]}</Pill><b>{n}</b></Link></li>;
            })}
          </ul>
          <div className="card__h mt"><h3>Franchise stages</h3></div>
          <ol className="stages">
            {d.franchise.byStage.map((s, i) => <li key={s.stage}><i>{i + 1}</i>{STAGES[s.stage]}<b>{s.count}</b></li>)}
          </ol>
        </div>
      </section>

      <LeadDrawer id={open} onClose={() => { setOpen(null); if (dirty.current) { dirty.current = false; reload(); } }} onChange={() => { dirty.current = true; }} />
    </div>
  );
}

export function Head({ title, sub, children }) {
  return (
    <div className="head">
      <div><h1>{title}</h1>{sub && <p>{sub}</p>}</div>
      {children && <div className="head__r">{children}</div>}
    </div>
  );
}

function Bars({ rows, light }) {
  const max = Math.max(1, ...rows.map((r) => r.n));
  return (
    <ul className={`bars${light ? " bars--light" : ""}`}>
      {rows.map((r) => <li key={r.label}><span>{r.label}</span><i><em style={{ width: `${(r.n / max) * 100}%` }} /></i><b>{r.n}</b></li>)}
    </ul>
  );
}

/* "Today on the floor": team rows × hour columns, follow-ups as pills. */
function Timeline({ d, now, onOpen }) {
  const rows = useMemo(() => {
    const byUser = new Map(d.team.map((u) => [u.id, { ...u, items: [] }]));
    const none = { id: 0, name: "Unassigned", items: [] };
    for (const f of d.followUps) (byUser.get(f.assigned_to) || none).items.push(f);
    const list = [...byUser.values()];
    if (none.items.length) list.push(none);
    // lay pills out in lanes so ones at the same time don't overlap
    return list.map((r) => {
      const lanes = [];
      const items = r.items.map((f) => {
        const t = fromSql(f.follow_up_at);
        const start = Math.min(Math.max(t.getHours() + t.getMinutes() / 60, H0), H1 - 1.2);
        let lane = lanes.findIndex((end) => end <= start);
        if (lane < 0) { lane = lanes.length; lanes.push(0); }
        lanes[lane] = start + 1.2;
        return { ...f, start, lane, past: t < now };
      });
      return { ...r, items, lanes: Math.max(1, lanes.length) };
    });
  }, [d, now]);

  const hrs = Array.from({ length: H1 - H0 }, (_, i) => H0 + i);
  const nowX = ((now.getHours() + now.getMinutes() / 60 - H0) / (H1 - H0)) * 100;
  const label = (h) => `${((h + 11) % 12) + 1} ${h < 12 ? "AM" : "PM"}`;

  return (
    <div className="card tl">
      <div className="card__h"><h3>Follow-ups today</h3>
        <div className="legend"><span><i className="dot dot--dark" />Upcoming</span><span><i className="dot dot--line" />Past</span><Link to="/leads?due=today" className="lnk">List<Icon name="right" size={14} /></Link></div>
      </div>
      <div className="tl__grid">
        <div className="tl__hours"><span />{hrs.map((h) => <span key={h}>{label(h)}</span>)}</div>
        {rows.map((r) => (
          <div className="tl__row" key={r.id}>
            <div className="tl__who"><Avatar name={r.name} size={30} /><div><b>{r.name}</b><span>{r.items.length} today</span></div></div>
            <div className="tl__track" style={{ height: r.lanes * 44 + 12 }}>
              {hrs.map((h) => <i key={h} style={{ left: `${((h - H0) / (H1 - H0)) * 100}%` }} />)}
              {r.items.map((f) => (
                <button key={f.id} className={`tl__pill${f.past ? " past" : ""}`} onClick={() => onOpen(f.id)}
                  style={{ left: `${((f.start - H0) / (H1 - H0)) * 100}%`, width: `${(1.15 / (H1 - H0)) * 100}%`, top: 6 + f.lane * 44 }}
                  title={`${f.name} · ${fmtTime(f.follow_up_at)}`}>
                  <b>{f.name.split(" ")[0]}</b><span>{fmtTime(f.follow_up_at)}</span>
                </button>
              ))}
            </div>
          </div>
        ))}
        {nowX > 0 && nowX < 100 && <div className="tl__now" style={{ left: `calc(var(--who) + (100% - var(--who)) * ${nowX / 100})` }}><span>{clock(now)}</span></div>}
      </div>
    </div>
  );
}

function NextUp({ items, now, onOpen }) {
  const [first, ...rest] = items;
  const inMins = first ? Math.round((fromSql(first.follow_up_at) - now) / 6e4) : 0;
  const when = inMins < 60 ? `in ${Math.max(inMins, 0)} min` : inMins < 24 * 60 ? `in ${Math.round(inMins / 60)} h` : `in ${Math.round(inMins / 1440)} d`;
  return (
    <div className="card nx">
      <div className="card__h"><h3>Next up</h3>{first && <span className="nx__in">{when}</span>}</div>
      {!first ? <p className="nx__empty">No upcoming follow-ups. Set one from any lead.</p> : (
        <>
          <div className="nx__main" onClick={() => onOpen(first.id)}>
            <span className="nx__t">{fmtTime(first.follow_up_at)}</span>
            <h4>{first.name}</h4>
            <p>{first.product || first.message || SOURCES[first.source]}</p>
            <div className="nx__meta">
              {first.city && <span><Icon name="pin" size={14} />{first.city}</span>}
              {first.assigned_name && <span><Icon name="user" size={14} />{first.assigned_name}</span>}
            </div>
          </div>
          <div className="nx__acts">
            {first.phone && <a className="btn btn--white" href={telHref(first.phone)}><Icon name="phone" size={16} />Call</a>}
            {first.phone && <a className="btn btn--dim" href={waHref(first.phone)} target="_blank" rel="noopener"><Icon name="wa" size={16} />WhatsApp</a>}
          </div>
          <ul className="nx__list">
            {rest.map((f) => (
              <li key={f.id} onClick={() => onOpen(f.id)}>
                <span>{fromSql(f.follow_up_at).toDateString() === now.toDateString() ? fmtTime(f.follow_up_at) : `${fromSql(f.follow_up_at).toLocaleDateString("en-IN", { weekday: "short" })}, ${fmtTime(f.follow_up_at)}`}</span>
                <b>{f.name}</b><Icon name="right" size={14} />
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
