import { useEffect, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { Building2, CalendarDays, Download, Plus, Settings2, X } from 'lucide-react';
import { useAuth } from '../../lib/AuthContext';
import { useStore } from '../../store/useStore';
import { useScopeSiteId } from './portalUtils';
import AppOverlay from '../../components/shared/AppOverlay';
import { SearchableSelect } from '../../components/shared/SearchableSelect';
import { accountSummary, areaForLease, chargeBalance, currentRate, defaultLeaseSettings, daysBetween, leaseDate, leaseMoney, leaseToday, loadLeaseSnapshot, nextLeaseReview, NOTICE_LABELS, postLeaseCommand, roundLease, shiftDays, shiftMonths } from '../../lib/leaseAccounts';
import type { LeaseAccount, LeaseAction, LeaseCharge, LeaseNotice, LeaseSettings, LeaseSnapshot, LeaseSpace, NoticeKind } from '../../lib/leaseAccounts';
import { demoLeaseCommand, demoLeaseSnapshot } from '../../lib/leaseDemo';
import './LeaseWorkspace.css';

type View = 'overview' | 'tenants' | 'billing' | 'collections' | 'leases';
type Dialog = { kind: 'settings' | 'new' | 'payment' | 'security' | 'deposit' | 'contact' | 'prospect' | 'end' | 'notice' | 'saved'; tenant?: string; unit?: string; lease?: string; notice?: LeaseNotice; noticeKind?: NoticeKind };
type Execute = (action: LeaseAction, payload: Record<string, unknown>) => Promise<LeaseSnapshot | null>;
const colors = ['#c9ddf7', '#cdebd8', '#f7e2b5', '#e3d4f5', '#bfe8e6', '#f9d2e8', '#ffd9b3', '#d6e4c4'];
const colorFor = (id: string) => colors[[...id].reduce((n, c) => n + c.charCodeAt(0), 0) % colors.length];
const reference = (id: string) => id.slice(0, 8).toUpperCase();
const sum = <T,>(rows: T[], value: (row: T) => number) => rows.reduce((n, row) => n + value(row), 0);
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : word.endsWith('s') ? 'es' : 's'}`;
const place = (u: { floor: string; wing: string; label?: string }) => [u.floor, u.wing, u.label].filter(Boolean).join(' · ');
const titleFor = (c: LeaseCharge) => `${c.kind === 'rent' ? 'Rent' : 'Service charge'} · ${reference(c.lease_id)}`;
const toneFor = (days: number) => days >= 90 ? '#7c2d12' : days >= 45 ? '#c2410c' : days > 0 ? '#fad9b0' : '#cfe0fa';

function Button({ children, onClick, secondary = false, disabled = false, type = 'button', danger = false }: { children: ReactNode; onClick?: () => void; secondary?: boolean; disabled?: boolean; type?: 'button' | 'submit'; danger?: boolean }) {
  return <button type={type} className={`lease-button ${secondary ? 'secondary' : ''} ${danger ? 'danger' : ''}`} onClick={onClick} disabled={disabled}>{children}</button>;
}
function Badge({ children, days = 0 }: { children: ReactNode; days?: number }) {
  return <span className="lease-badge" style={{ background: toneFor(days), color: days >= 45 ? '#fff' : days > 0 ? '#7a3d00' : '#173f8a' }}>{children}</span>;
}
function Table({ headings, children }: { headings: string[]; children: ReactNode }) {
  return <div className="lease-table-wrap" tabIndex={0} role="region" aria-label={headings.join(', ')}><table className="lease-table"><thead><tr>{headings.map(h => <th key={h}>{h}</th>)}</tr></thead><tbody>{children}</tbody></table></div>;
}
function Empty({ children }: { children: ReactNode }) { return <p className="lease-empty">{children}</p>; }

export default function LeaseWorkspace({ allSites = false, initialView = 'overview' }: { allSites?: boolean; initialView?: View }) {
  const scope = useScopeSiteId();
  const { appUser } = useAuth();
  const sites = useStore(s => s.sites);
  const [chosen, setChosen] = useState('');
  const site = allSites ? sites.find(s => s.id === chosen)?.id ?? scope : scope;
  if (!site) return <Empty>No facility is available in your authorised scope.</Empty>;
  return <LeaseBuilding key={`${site}:${appUser?.id ?? 'anonymous'}`} site={site} siteName={sites.find(s => s.id === site)?.name ?? site} initialView={initialView}
    buildingTabs={allSites ? <div className="lease-tabs" aria-label="Buildings">{sites.map(s => <button key={s.id} aria-pressed={s.id === site} onClick={() => setChosen(s.id)}>{s.name}</button>)}</div> : null} />;
}

function LeaseBuilding({ site, siteName, buildingTabs, initialView }: { site: string; siteName: string; buildingTabs: ReactNode; initialView: View }) {
  const { appUser, supabaseUser } = useAuth();
  const [data, setData] = useState<LeaseSnapshot | null>(null);
  const [loadError, setLoadError] = useState('');
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<View>(initialView);
  const [selected, setSelected] = useState<string | null>(null);
  const [account, setAccount] = useState('');
  const [mode, setMode] = useState<'tenant' | 'collections' | 'expiry'>('tenant');
  const [hover, setHover] = useState<string | null>(null);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [dueBy, setDueBy] = useState(shiftMonths(leaseToday(), 3));
  const [excluded, setExcluded] = useState<string[]>([]);
  const lock = useRef(false);
  const pending = useRef<{ signature: string; id: string } | null>(null);
  const demo = import.meta.env.DEV && !supabaseUser;
  const role = appUser?.role ?? '';
  const occupancyEdit = role === 'admin';
  const financeEdit = role === 'admin' || role === 'finance';
  const communicationEdit = financeEdit || role === 'legal';
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const store = useStore.getState();
        const snapshot = demo ? demoLeaseSnapshot(site, store.tenants, store.propertyUnits) : await loadLeaseSnapshot(site);
        if (!cancelled) { setData(snapshot); setLoadError(''); }
      } catch (e) { if (!cancelled) setLoadError(e instanceof Error ? e.message : String((e as { message?: string }).message ?? e)); }
      finally { if (!cancelled) setLoading(false); }
    };
    void load();
    return () => { cancelled = true; };
  }, [site, demo]);
  const execute: Execute = async (action, payload) => {
    if (!data || lock.current) return null;
    lock.current = true; setBusy(true); setError(''); setMessage('');
    const signature = JSON.stringify({ site, action, payload });
    if (pending.current?.signature !== signature) pending.current = { signature, id: crypto.randomUUID() };
    try {
      const next = demo ? demoLeaseCommand(data, action, payload, pending.current.id, appUser?.id ?? 'demo') : await postLeaseCommand(site, action, payload, pending.current.id);
      setData(next); pending.current = null;
      if (!demo && ['create', 'end', 'contact'].includes(action)) {
        useStore.setState(s => ({ propertyUnits: [...s.propertyUnits.filter(u => u.site_id !== site), ...next.units], tenants: s.tenants.map(t => { const updated = next.tenants.find(a => a.id === t.id); return updated ? { ...t, name: updated.name, email: updated.email, unit: updated.unit } : t; }) }));
      }
      setMessage(action === 'notice' ? 'Notice saved with its financial snapshot. Use Print / PDF or open your email app to deliver it.' : 'Saved successfully.');
      return next;
    } catch (e) { setError(e instanceof Error ? e.message : String((e as { message?: string }).message ?? e)); return null; }
    finally { lock.current = false; setBusy(false); }
  };
  const open = (d: Dialog) => { if (!busy) { setError(''); setMessage(''); setDialog(d); } };
  const close = () => { if (!busy) { setDialog(null); setError(''); } };
  if (loading) return <div className="lease-card" role="status">Loading lease accounts…</div>;
  if (loadError || !data) return <div className="lease-card"><h2>Lease workspace unavailable</h2><p role="alert">{loadError}</p><p className="lease-muted">The lease-account migration must be applied to this company’s Supabase project before this workspace can load. No financial data has been changed.</p><Button onClick={() => location.reload()} secondary>Reload</Button></div>;
  const cfg = data.lease_settings[0] ?? defaultLeaseSettings(site);
  const summaries = new Map(data.tenants.map(t => [t.id, accountSummary(data, t.id)]));
  const summary = (id: string) => summaries.get(id)!;
  const tenantName = (id: string | null) => data.tenants.find(t => t.id === id)?.name ?? 'Vacant';
  const active = data.lease_agreements.filter(l => !l.ended_on && l.expires >= data.today);
  const lettable = sum(data.units, u => Number(u.area_sqm));
  const occupied = sum(data.units.filter(u => u.current_tenant_id), u => Number(u.area_sqm));
  const billed = sum(data.tenants, t => summary(t.id).billed), collected = sum(data.tenants, t => summary(t.id).collected);
  const overdue = sum(data.tenants, t => summary(t.id).overdue), wht = sum(data.tenants, t => summary(t.id).wht);
  const upcoming = data.lease_charges.filter(c => c.due > data.today && c.due <= shiftDays(data.today, 31));
  const accountOpen = (id: string) => { setAccount(id); setView('tenants'); };
  const nextNotice = (id: string) => open({ kind: 'notice', tenant: id, noticeKind: summary(id).oldest >= 45 ? 'lod' : summary(id).oldest >= 15 ? 'final' : summary(id).oldest ? 'reminder' : 'demand' });
  const selectedUnit = data.units.find(u => u.id === selected);
  const whole = (value: number) => leaseMoney(Math.round(value)).replace(/\.00$/, '');
  const kpis: { label: string; value: string; sub: string; bar: number | null; to: View; tone?: string }[] = [
    { label: 'Occupancy', value: `${lettable ? (occupied / lettable * 100).toFixed(1) : 0}%`, sub: `${occupied.toLocaleString()} m² let of ${lettable.toLocaleString()} m²`, bar: lettable ? occupied / lettable * 100 : 0, to: 'leases' as View },
    { label: 'Rent roll at current rates', value: whole(sum(active, l => areaForLease(data, l.id).chargeable * currentRate(l, data.today))), sub: `${plural(active.length, 'active lease')} · ${plural(data.tenants.length, 'tenant')}`, bar: null, to: 'leases' as View },
    { label: 'Collected · issued billing', value: `${billed ? (collected / billed * 100).toFixed(1) : 0}%`, sub: `${whole(collected)} of ${whole(billed)}`, bar: billed ? collected / billed * 100 : 0, to: 'collections' as View },
    { label: 'Overdue', tone: overdue > 0 ? 'bad' : '', value: whole(overdue), sub: `${data.tenants.filter(t => summary(t.id).overdue > 0).length} tenants late · oldest ${Math.max(0, ...data.tenants.map(t => summary(t.id).oldest))} days`, bar: billed ? Math.min(100, overdue / billed * 100) : 0, to: 'collections' as View },
    { label: 'WHT credit notes due', tone: wht > 0 ? 'warn' : '', value: whole(wht), sub: 'Tax credits tracked separately from cash', bar: null, to: 'collections' as View },
    { label: 'Due in next 31 days', value: whole(sum(upcoming, c => chargeBalance(data, c).cash)), sub: `${new Set(upcoming.map(c => c.tenant_id)).size} tenant accounts · issued charges`, bar: null, to: 'billing' as View },
  ];
  const billRows = data.tenants.map(t => ({ tenant: t, charges: summary(t.id).charges.filter(c => c.due <= dueBy && chargeBalance(data, c).total > 0) })).filter(r => r.charges.length);
  const saveBatch = async () => {
    const rows = billRows.filter(r => !excluded.includes(r.tenant.id));
    if (!rows.length || !confirm(`Save ${rows.length} consolidated demand notices? This prepares documents; it does not send email.`)) return;
    for (const row of rows) {
      if (!row.tenant.email) { setError(`Add a billing email for ${row.tenant.name} before preparing the run.`); return; }
    }
    for (const row of rows) {
      const result = await execute('notice', { tenant_id: row.tenant.id, kind: 'demand', recipient: row.tenant.email, cc: data.lease_contacts.find(c => c.tenant_id === row.tenant.id)?.cc ?? '', note: '', charge_ids: row.charges.map(c => c.id) });
      if (!result) return;
    }
  };
  return <div className="lease-workspace">
    <header className="lease-row"><div className="lease-actions"><span className="lease-mark"><Building2 size={22} /></span><div><p className="lease-muted">Facilities · Leasing & receivables</p><h1>Lease management</h1></div></div><div className="lease-actions"><Button onClick={() => setView('billing')}>Billing run <span>{billRows.length}</span></Button>{financeEdit && <Button secondary onClick={() => open({ kind: 'payment', tenant: account || data.tenants[0]?.id })}>Record payment</Button>}{occupancyEdit && <Button secondary onClick={() => open({ kind: 'new', unit: data.units.find(u => !u.current_tenant_id)?.id ?? data.units[0]?.id })}><Plus size={16} />New lease</Button>}{financeEdit && <Button secondary onClick={() => open({ kind: 'settings' })}><Settings2 size={16} /><span className="sr-only">Billing and tax settings</span></Button>}</div></header>
    {buildingTabs}
    {demo && <p className="lease-muted">Demo workspace · changes stay in this browser session and never reach Supabase.</p>}
    <div className="lease-row"><div><h2>{siteName}</h2><p className="lease-muted">{plural(data.units.length, 'registered space')} · {plural(new Set(data.units.map(u => u.floor)).size, 'floor')} · as at {leaseDate(data.today)}</p></div><nav className="lease-tabs" aria-label="Sections">{([['overview', 'Overview'], ['tenants', 'Tenants'], ['billing', 'Billing'], ['collections', 'Collections'], ['leases', 'Leases']] as const).map(([key, label]) => <button key={key} aria-pressed={view === key} onClick={() => setView(key)}>{label}</button>)}</nav></div>
    {message && <p role="status" className="lease-alert">{message}</p>}{error && !dialog && <p role="alert" className="lease-alert lease-error">{error}</p>}
    <div className="lease-kpis">{kpis.map(k => <button key={k.label} className="lease-kpi" data-tone={k.tone || undefined} onClick={() => setView(k.to)}><span className="lease-muted">{k.label}</span><strong>{k.value}</strong>{k.bar !== null && <span className="lease-progress"><span style={{ width: `${Math.min(100, Math.max(0, k.bar))}%` }} /></span>}<span className="lease-muted">{k.sub}</span></button>)}</div>
    {data.units.some(u => u.current_tenant_id && !u.lease_agreement_id) && <p className="lease-alert">Some occupied spaces have legacy tenancy records but no registered agreement. Their occupancy is retained; rent is not invented. An Admin must register their reviewed terms and first unbilled date before issuing new charges.</p>}
    {view === 'overview' && <div className="lease-overview"><section className="lease-card lease-detail"><div className="lease-row"><div><h3>Stacking plan</h3><p className="lease-muted">Select a space for its tenant account · hover a tenant to trace their floors</p></div><div className="lease-tabs" aria-label="Colour spaces by">{(['tenant', 'collections', 'expiry'] as const).map(m => <button key={m} aria-pressed={mode === m} onClick={() => setMode(m)}>{m === 'tenant' ? 'Tenant' : m === 'collections' ? 'Collections' : 'Lease expiry'}</button>)}</div></div><Stacking data={data} mode={mode} selected={selected} hover={hover} onSelect={setSelected} onHover={setHover} /><div className="lease-legend">{data.tenants.map(t => <span key={t.id} onMouseEnter={() => setHover(t.id)} onMouseLeave={() => setHover(null)}><i style={{ background: colorFor(t.id) }} />{t.name}</span>)}<span><i data-vacant /> Vacant</span></div></section>
      <aside className="lease-detail">{selectedUnit ? <SpaceAccount data={data} unit={selectedUnit} canEdit={occupancyEdit} onLet={() => open({ kind: 'new', unit: selectedUnit.id })} onAccount={accountOpen} onPayment={financeEdit ? id => open({ kind: 'payment', tenant: id }) : undefined} onNotice={communicationEdit ? id => open({ kind: 'notice', tenant: id }) : undefined} /> : <div className="lease-card"><h3>Tenant account</h3><p className="lease-muted">Select an occupied or vacant space to inspect its account, area and letting options.</p></div>}<Queue data={data} onAccount={accountOpen} onCollections={() => setView('collections')} onBilling={() => setView('billing')} onLet={occupancyEdit ? unit => open({ kind: 'new', unit }) : undefined} onNotice={communicationEdit ? nextNotice : undefined} /></aside>
    </div>}
    {view === 'tenants' && <TenantAccounts data={data} selected={account || data.tenants[0]?.id || ''} onSelect={setAccount} canFinance={financeEdit} canContact={communicationEdit} canOccupancy={occupancyEdit} open={open} onSpace={id => { setSelected(id); setView('overview'); }} />}
    {view === 'billing' && <section className="lease-card lease-detail"><div className="lease-row"><div><h3>Billing run</h3><p className="lease-muted">One consolidated notice per tenant, covering every registered lease in this building.</p></div><label className="lease-field">Include charges due by<input className="input" type="date" aria-label="Include charges due by" value={dueBy} max={shiftMonths(data.today, 24)} onChange={e => setDueBy(e.target.value)} /></label></div><p className="lease-muted">Issue charges first to create an immutable billing snapshot. Tax settings affect new charges only. Repeated issuance skips existing periods.</p>{financeEdit && <div className="lease-actions"><Button disabled={busy || !dueBy} onClick={() => { if (confirm(`Issue rent and service charges through ${leaseDate(dueBy)}? Review the registered terms and first unbilled dates before proceeding.`)) void execute('generate', { due_by: dueBy }); }}>Issue charges through {leaseDate(dueBy)}</Button></div>}
      {billRows.length ? <Table headings={['Include', 'Tenant', 'Spaces', 'Arrears b/f', 'Rent', 'Service charge', 'VAT', 'WHT to deduct', 'To remit', 'Notice']}>
        {billRows.map(({ tenant, charges }) => <tr key={tenant.id}><td><input type="checkbox" aria-label={`Include ${tenant.name}`} checked={!excluded.includes(tenant.id)} onChange={e => setExcluded(v => e.target.checked ? v.filter(id => id !== tenant.id) : [...v, tenant.id])} /></td><td>{tenant.name}</td><td>{data.units.filter(u => u.current_tenant_id === tenant.id).length}</td><td>{leaseMoney(sum(charges.filter(c => c.due < data.today), c => chargeBalance(data, c).cash))}</td><td>{leaseMoney(sum(charges.filter(c => c.kind === 'rent' && c.due >= data.today), c => Number(c.net)))}</td><td>{leaseMoney(sum(charges.filter(c => c.kind === 'service_charge' && c.due >= data.today), c => Number(c.net)))}</td><td>{leaseMoney(sum(charges.filter(c => c.due >= data.today), c => Number(c.vat)))}</td><td>{leaseMoney(sum(charges, c => chargeBalance(data, c).wht))}</td><td>{leaseMoney(sum(charges, c => chargeBalance(data, c).cash))}</td><td>{communicationEdit && <button onClick={() => open({ kind: 'notice', tenant: tenant.id })}>Preview</button>}</td></tr>)}
      </Table> : <Empty>Nothing outstanding in this window. Issue reviewed charges or choose a later date.</Empty>}
      {communicationEdit && <Button disabled={busy || billRows.filter(r => !excluded.includes(r.tenant.id)).length === 0} onClick={() => void saveBatch()}>Prepare selected demand notices</Button>}<NoticeHistory data={data} open={open} />
    </section>}
    {view === 'collections' && <section className="lease-card lease-detail"><div className="lease-row"><div><h3>Receivables & follow-up</h3><p className="lease-muted">Aged by days past due · cash arrears and WHT notes are separate</p></div>{financeEdit && <Button onClick={() => open({ kind: 'payment', tenant: data.tenants[0]?.id })}>Record payment</Button>}</div><div className="lease-actions">{['Current', 'Reminder', 'Final reminder', 'Letter of demand', 'Escalation'].map((s, i) => <Badge key={s} days={[0, 1, 15, 45, 90][i]}>{s}</Badge>)}</div>
      <Table headings={['Tenant', '1–30 days', '31–60', '61–90', '90+', 'Overdue', 'WHT notes due', 'Cash deposit held', 'Stage', 'Next step']}>
        {[...data.tenants].sort((a, b) => summary(b.id).overdue - summary(a.id).overdue).map(t => { const s = summary(t.id); return <tr key={t.id}><td><button onClick={() => accountOpen(t.id)}>{t.name}</button></td>{s.buckets.map((b, i) => <td key={i}>{b ? leaseMoney(b) : '—'}</td>)}<td>{leaseMoney(s.overdue)}</td><td>{leaseMoney(s.wht)}</td><td>{leaseMoney(s.deposit)}</td><td><Badge days={s.oldest}>{s.stage}</Badge></td><td>{communicationEdit && <button onClick={() => nextNotice(t.id)}>{s.oldest >= 45 ? 'Letter of demand' : s.oldest ? 'Send reminder' : 'Request rent'}</button>}{financeEdit && s.deposit > 0 && s.overdue > 0 && <button onClick={() => open({ kind: 'deposit', tenant: t.id })}>Apply deposit</button>}</td></tr>; })}
        <tr><td><strong>Total</strong></td>{[0, 1, 2, 3].map(i => <td key={i}><strong>{leaseMoney(sum(data.tenants, t => summary(t.id).buckets[i]))}</strong></td>)}<td><strong>{leaseMoney(overdue)}</strong></td><td>{leaseMoney(wht)}</td><td>{leaseMoney(sum(data.tenants, t => summary(t.id).deposit))}</td><td /><td /></tr>
      </Table><h3>Latest receipts</h3><Table headings={['Receipt', 'Tenant', 'Date', 'Method', 'Reference', 'Amount']}>{[...data.lease_receipts].sort((a, b) => b.received_on.localeCompare(a.received_on)).slice(0, 20).map(r => <tr key={r.id}><td>{reference(r.id)}</td><td>{tenantName(r.tenant_id)}</td><td>{leaseDate(r.received_on)}</td><td>{r.kind === 'deposit_application' ? 'Deposit applied' : r.method}</td><td>{r.reference}</td><td>{leaseMoney(Number(r.amount))}</td></tr>)}</Table>
    </section>}
    {view === 'leases' && <LeaseSchedule data={data} onAccount={accountOpen} canOccupancy={occupancyEdit} open={open} />}
    <p className="lease-muted">Areas and occupants come from the registered unit inventory. Terms, receipts and tax credits must be supported by reviewed records. Tax defaults require your tax adviser’s confirmation. Posted financial history is retained.</p>
    {dialog && <LeaseDialog key={`${dialog.kind}:${dialog.tenant ?? ''}:${dialog.unit ?? ''}:${dialog.lease ?? ''}:${dialog.notice?.id ?? ''}`} data={data} cfg={cfg} dialog={dialog} dueBy={dueBy} siteName={siteName} busy={busy} error={error} execute={execute} close={close} onSavedNotice={notice => setDialog({ kind: 'saved', notice })} />}
  </div>;
}

function Stacking({ data, mode, selected, hover, onSelect, onHover }: { data: LeaseSnapshot; mode: 'tenant' | 'collections' | 'expiry'; selected: string | null; hover: string | null; onSelect: (id: string) => void; onHover: (id: string | null) => void }) {
  const floors = [...new Set(data.units.map(u => u.floor || 'Unassigned'))].sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
  const zones = [...new Set(data.units.map(u => u.wing || 'Floor plate'))];
  const widths = new Map(zones.map(z => [z, Math.max(1, ...floors.map(f => sum(data.units.filter(u => (u.floor || 'Unassigned') === f && (u.wing || 'Floor plate') === z), u => Number(u.area_sqm))))]));
  if (!data.units.length) return <Empty>No registered spaces. Add the physical units in Facilities before letting them.</Empty>;
  return <div className="lease-stack"><div className="lease-zone-head">{zones.map(z => <span key={z} style={{ flex: `${widths.get(z)} 1 0`, minWidth: 0 }}>{z}</span>)}</div>{floors.map(f => <div className="lease-floor" key={f}><div className="lease-floor-label">{f}<span className="lease-muted">{new Set(data.units.filter(u => (u.floor || 'Unassigned') === f).map(u => u.current_tenant_id).filter(Boolean)).size || ''}</span></div><div className="lease-zones">{zones.map(z => <div className="lease-zone" key={z} style={{ flex: `${widths.get(z)} 1 0` }}>{data.units.filter(u => (u.floor || 'Unassigned') === f && (u.wing || 'Floor plate') === z).map(u => {
    const tenant = data.tenants.find(t => t.id === u.current_tenant_id), l = data.lease_agreements.find(l => l.id === u.lease_agreement_id);
    const s = tenant ? accountSummary(data, tenant.id) : null;
    const days = l ? daysBetween(data.today, l.expires) : 9999;
    const bg = !tenant ? undefined : mode === 'tenant' ? colorFor(tenant.id) : mode === 'collections' ? toneFor(s?.oldest ?? 0) : days <= 365 ? '#c2410c' : days <= 730 ? '#fad9b0' : '#cfe0fa';
    const light = tenant && ((mode === 'collections' && (s?.oldest ?? 0) >= 45) || (mode === 'expiry' && days <= 365));
    return <button key={u.id} className="lease-segment" data-vacant={tenant ? undefined : true} title={`${tenant?.name ?? 'Vacant'} · ${u.label} · ${u.area_sqm} m²`} onClick={() => onSelect(u.id)} onMouseEnter={() => onHover(tenant?.id ?? null)} onMouseLeave={() => onHover(null)} onFocus={() => onHover(tenant?.id ?? null)} onBlur={() => onHover(null)} style={{ flex: `${Math.max(1, Number(u.area_sqm))} 1 0`, background: bg, color: !tenant ? undefined : light ? '#fff' : '#141414', opacity: hover && hover !== tenant?.id ? 0.3 : 1, boxShadow: selected === u.id ? 'inset 0 0 0 3px #141414' : hover && hover === tenant?.id ? 'inset 0 0 0 2px #1f4fd1' : undefined }}><strong>{tenant?.name ?? 'Vacant'}</strong><span>{u.area_sqm} m²</span></button>;
  })}</div>)}</div></div>)}</div>;
}

function SpaceAccount({ data, unit, canEdit, onLet, onAccount, onPayment, onNotice }: { data: LeaseSnapshot; unit: LeaseSpace; canEdit: boolean; onLet: () => void; onAccount: (id: string) => void; onPayment?: (id: string) => void; onNotice?: (id: string) => void }) {
  const tenant = data.tenants.find(t => t.id === unit.current_tenant_id);
  const lease = data.lease_agreements.find(l => l.id === unit.lease_agreement_id);
  const total = sum(data.units, u => Number(u.area_sqm));
  const shared = total ? Number(unit.area_sqm) / total * Number(data.lease_settings[0]?.common_area ?? 0) : 0;
  const s = tenant ? accountSummary(data, tenant.id) : null;
  const loss = !tenant && unit.vacant_since ? Number(unit.market_rent) * Math.max(0, daysBetween(unit.vacant_since, data.today)) / 30.44 : 0;
  return <div className="lease-card lease-detail"><p className="lease-muted">{unit.floor || 'Unassigned floor'} · {unit.wing || 'Floor plate'} · {unit.label}</p><h3>{tenant?.name ?? 'Vacant space'}</h3><div className="lease-stat-grid"><div className="lease-stat"><span className="lease-muted">Net lettable</span><strong>{unit.area_sqm} m²</strong></div><div className="lease-stat"><span className="lease-muted">Common share</span><strong>{shared.toFixed(1)} m²</strong></div><div className="lease-stat"><span className="lease-muted">Chargeable</span><strong>{(Number(unit.area_sqm) + shared).toFixed(1)} m²</strong></div></div>
    {tenant && s ? <><p className="lease-muted">{lease ? `${reference(lease.id)} · ${leaseDate(lease.starts)} to ${leaseDate(lease.expires)}` : 'Legacy occupant · reviewed agreement terms still required'}</p><Badge days={s.oldest}>{s.stage}</Badge><div className="lease-stat"><span className="lease-muted">Overdue now</span><strong>{leaseMoney(s.overdue)}</strong></div><div className="lease-stat"><span className="lease-muted">Next due</span><strong>{s.next ? `${leaseMoney(chargeBalance(data, s.next).cash)} · ${leaseDate(s.next.due)}` : 'No issued future charge'}</strong></div><div className="lease-actions">{onNotice && <Button onClick={() => onNotice(tenant.id)}>Request rent</Button>}{onPayment && <Button secondary onClick={() => onPayment(tenant.id)}>Record payment</Button>}<Button secondary onClick={() => onAccount(tenant.id)}>Open account</Button>{canEdit && !lease && <Button secondary onClick={onLet}>Register existing lease</Button>}</div></> : <><div className="lease-stat"><span className="lease-muted">Vacant for</span><strong>{unit.vacant_since ? `${Math.max(0, daysBetween(unit.vacant_since, data.today))} days` : 'Start date not recorded'}</strong></div><div className="lease-stat"><span className="lease-muted">Estimated income lost</span><strong>{unit.vacant_since && unit.market_rent ? leaseMoney(loss) : 'Market rent / vacancy date needed'}</strong></div><p className="lease-muted">Based on the registered monthly market rent. This is an estimate, not a receivable.</p>{data.lease_prospects.filter(p => p.unit_id === unit.id).map(p => <div key={p.id} className="lease-event"><strong>{p.name}</strong><span className="lease-muted">{p.stage} · {p.note}</span></div>)}{canEdit && <Button onClick={onLet}>Let this space</Button>}</>}
  </div>;
}

function Queue({ data, onAccount, onCollections, onBilling, onLet, onNotice }: { data: LeaseSnapshot; onAccount: (id: string) => void; onCollections: () => void; onBilling: () => void; onLet?: (id: string) => void; onNotice?: (id: string) => void }) {
  const queue: { key: string; title: string; sub: string; action: string; run: () => void; priority: number }[] = [];
  for (const tenant of data.tenants) {
    const s = accountSummary(data, tenant.id);
    if (s.overdue > 0) queue.push({ key: tenant.id, title: `${tenant.name} owes ${leaseMoney(s.overdue)}`, sub: `${s.stage} · oldest ${s.oldest} days · cash security ${leaseMoney(s.deposit)}`, action: onNotice ? s.oldest >= 45 ? 'Letter of demand' : 'Send reminder' : 'Open account', run: () => onNotice ? onNotice(tenant.id) : onAccount(tenant.id), priority: 50 + Math.min(45, s.oldest / 4) });
    if (s.wht > 0) queue.push({ key: `wht-${tenant.id}`, title: `${tenant.name} · WHT notes due`, sub: leaseMoney(s.wht), action: 'See account', run: () => onAccount(tenant.id), priority: 40 });
    s.security.filter(s => s.kind === 'guarantee' && s.expires && daysBetween(data.today, s.expires) <= 120).forEach(g => queue.push({ key: g.id, title: `${tenant.name} · guarantee expiry`, sub: `${leaseMoney(Number(g.amount))} · ${leaseDate(g.expires)}`, action: 'Open account', run: () => onAccount(tenant.id), priority: 65 }));
  }
  for (const l of data.lease_agreements.filter(l => !l.ended_on)) {
    const tenant = data.tenants.find(t => t.id === l.tenant_id)?.name;
    if (daysBetween(data.today, l.expires) <= 180) queue.push({ key: l.id, title: `${tenant} · lease expiry`, sub: `${leaseDate(l.expires)} · agree renewal terms or start marketing`, action: 'Open account', run: () => onAccount(l.tenant_id), priority: 70 });
    const review = nextLeaseReview(l, data.today);
    if (review && daysBetween(data.today, review) <= 45) queue.push({ key: `review-${l.id}`, title: `${tenant} · rent review +${l.review_pct}%`, sub: leaseDate(review), action: 'Open account', run: () => onAccount(l.tenant_id), priority: 60 });
  }
  for (const u of data.units.filter(u => !u.current_tenant_id)) queue.push({ key: u.id, title: `${u.label} · ${u.area_sqm} m² vacant`, sub: u.vacant_since ? `Vacant since ${leaseDate(u.vacant_since)}` : 'Vacancy date not recorded', action: onLet ? 'Let this space' : 'Review vacancy', run: () => onLet ? onLet(u.id) : onCollections(), priority: 35 });
  if (!data.lease_charges.length && data.lease_agreements.length) queue.push({ key: 'billing', title: 'Registered leases have no issued charges', sub: 'Review the first unbilled dates before preparing a billing run', action: 'Review billing', run: onBilling, priority: 90 });
  return <div className="lease-card lease-detail"><div className="lease-row"><h3>Today’s queue</h3><span className="lease-muted">{queue.length} items</span></div>{queue.sort((a, b) => b.priority - a.priority).slice(0, 12).map(q => <div className="lease-event" key={q.key}><strong className="text-sm">{q.title}</strong><p className="lease-muted">{q.sub}</p><button className="lease-button secondary small" onClick={q.run}>{q.action}</button></div>)}{!queue.length && <Empty>No outstanding actions for this building.</Empty>}</div>;
}

function TenantAccounts({ data, selected, onSelect, canFinance, canContact, canOccupancy, open, onSpace }: { data: LeaseSnapshot; selected: string; onSelect: (id: string) => void; canFinance: boolean; canContact: boolean; canOccupancy: boolean; open: (d: Dialog) => void; onSpace: (id: string) => void }) {
  const [search, setSearch] = useState('');
  const tenant = data.tenants.find(t => t.id === selected), s = tenant ? accountSummary(data, tenant.id) : null;
  if (!data.tenants.length) return <Empty>No tenant accounts in this building.</Empty>;
  const statement = tenant ? [
    ...data.lease_charges.filter(c => c.tenant_id === tenant.id && c.due <= data.today).map(c => ({ id: c.id, date: c.due, ref: reference(c.lease_id), detail: `${titleFor(c)} · ${leaseDate(c.period_start)} – ${leaseDate(c.period_end)}`, debit: Number(c.net) + Number(c.vat), credit: 0, order: 0 })),
    ...data.lease_receipts.filter(r => r.tenant_id === tenant.id).map(r => ({ id: r.id, date: r.received_on, ref: reference(r.id), detail: `${r.kind === 'deposit_application' ? 'Deposit applied to arrears' : `Payment · ${r.method}`} · ${r.reference}`, debit: 0, credit: Number(r.amount), order: 1 })),
    ...data.lease_wht_notes.filter(r => r.tenant_id === tenant.id).map(r => ({ id: r.id, date: r.received_on, ref: reference(r.id), detail: `WHT credit note · ${r.reference}`, debit: 0, credit: Number(r.amount), order: 2 })),
  ].sort((a, b) => a.date.localeCompare(b.date) || a.order - b.order || a.id.localeCompare(b.id)) : [];
  let running = 0;
  const statementRows: { id: string; date: string; ref: string; detail: string; debit: number; credit: number; balance: number }[] = [];
  for (const row of statement) { running = roundLease(running + row.debit - row.credit); statementRows.push({ ...row, balance: running }); }
  const events = data.lease_events.filter(e => e.tenant_id === tenant?.id).sort((a, b) => b.created_at.localeCompare(a.created_at));
  return <div className="lease-detail"><div><h3>Tenant accounts</h3><p className="lease-muted">One account per tenant in this building, however many floors they hold</p></div><input className="input" aria-label="Search tenant accounts" placeholder="Search tenant accounts…" value={search} onChange={e => setSearch(e.target.value)} /><div className="lease-account-layout"><div className="lease-account-list">{data.tenants.filter(t => t.name.toLowerCase().includes(search.toLowerCase())).map(t => { const s = accountSummary(data, t.id); return <button key={t.id} aria-pressed={t.id === selected} onClick={() => onSelect(t.id)}><strong><i className="lease-swatch" style={{ background: colorFor(t.id) }} />{t.name}</strong><span className="lease-muted block">{plural(data.units.filter(u => u.current_tenant_id === t.id).length, 'space')} · {s.overdue ? leaseMoney(s.overdue) : 'Current'}</span></button>; })}</div>
    {tenant && s && <div className="lease-detail"><section className="lease-card lease-account-header lease-detail" style={{ borderTopColor: colorFor(tenant.id) }}><div className="lease-row"><div><h3>{tenant.name}</h3><p className="lease-muted">{plural(data.units.filter(u => u.current_tenant_id === tenant.id).length, 'space')} · {plural(data.lease_agreements.filter(l => l.tenant_id === tenant.id).length, 'lease')}</p></div><Badge days={s.oldest}>{s.stage}</Badge></div><div className="lease-actions">{canContact && <Button onClick={() => open({ kind: 'notice', tenant: tenant.id })}>Request rent</Button>}{canFinance && <><Button secondary onClick={() => open({ kind: 'payment', tenant: tenant.id })}>Record payment</Button><Button secondary onClick={() => open({ kind: 'security', tenant: tenant.id })}>Record security</Button>{s.deposit > 0 && s.overdue > 0 && <Button secondary onClick={() => open({ kind: 'deposit', tenant: tenant.id })}>Apply deposit to arrears</Button>}</>}{canContact && <Button secondary onClick={() => open({ kind: 'contact', tenant: tenant.id })}>Edit billing contact</Button>}</div><div className="lease-stat-grid">{[['Overdue', leaseMoney(s.overdue)], ['Next due', s.next ? `${leaseMoney(chargeBalance(data, s.next).cash)} · ${leaseDate(s.next.due)}` : 'No future issued charge'], ['WHT notes due', leaseMoney(s.wht)], ['Collected', `${s.billed ? (s.collected / s.billed * 100).toFixed(0) : 0}%`], ['Cash security held', leaseMoney(s.deposit)], ['Unallocated credit', leaseMoney(s.credit)]].map(([label, value]) => <div className="lease-stat" key={label}><span className="lease-muted">{label}</span><strong>{value}</strong></div>)}</div><p className="lease-muted">Billing email: {tenant.email || 'Not recorded'} · Copy to: {data.lease_contacts.find(c => c.tenant_id === tenant.id)?.cc || '—'} · Attention: {data.lease_contacts.find(c => c.tenant_id === tenant.id)?.attention || 'Accounts'}</p>
      {s.security.filter(g => g.kind === 'guarantee').map(g => <p className="lease-alert" key={g.id}>Bank guarantee · {leaseMoney(Number(g.amount))} · expires {leaseDate(g.expires)} · {g.reference}. Guarantees are not cash and cannot be automatically applied.</p>)}
    </section><section className="lease-card lease-detail"><h3>Premises & leases</h3>{data.lease_agreements.filter(l => l.tenant_id === tenant.id).map(l => { const area = areaForLease(data, l.id), review = nextLeaseReview(l, data.today); return <div key={l.id} className="lease-event"><div className="lease-row"><div><strong>{reference(l.id)} · {l.name}</strong><p className="lease-muted">{leaseDate(l.starts)} – {leaseDate(l.ended_on ?? l.expires)}</p></div><Badge days={l.ended_on ? 0 : daysBetween(data.today, l.expires) <= 365 ? 1 : 0}>{l.ended_on ? 'Ended' : l.expires < data.today ? 'Expired' : l.starts > data.today ? 'Upcoming' : 'Active'}</Badge></div><div className="lease-actions">{data.units.filter(u => u.lease_agreement_id === l.id).map(u => <button className="lease-button secondary small" key={u.id} onClick={() => onSpace(u.id)}>{place({ floor: u.floor, wing: u.wing })} · {u.area_sqm} m²</button>)}</div><div className="lease-stat-grid">{[['Chargeable area', `${(area.chargeable || Number(l.original_area)).toFixed(1)} m²`], ['Rent now', `${leaseMoney(currentRate(l, data.today))} / m² p.a.`], ['Billed', `${l.frequency === 12 ? 'Annually' : l.frequency === 6 ? 'Half-yearly' : 'Quarterly'} in advance`], ['Next review', review ? `+${l.review_pct}% · ${leaseDate(review)}` : 'Fixed to expiry'], ['Rent p.a. now', leaseMoney(area.chargeable * currentRate(l, data.today))], ['Deposit requirement', `${l.deposit_months} months · receipt must be recorded separately`]].map(([label, value]) => <div className="lease-stat" key={label}><span className="lease-muted">{label}</span><strong className="text-xs">{value}</strong></div>)}</div>{canOccupancy && !l.ended_on && <div><Button secondary onClick={() => open({ kind: 'end', tenant: tenant.id, lease: l.id })}>End lease</Button></div>}</div>; })}{!data.lease_agreements.some(l => l.tenant_id === tenant.id) && <Empty>No reviewed agreement is registered. Legacy occupancy remains visible in the stacking plan.</Empty>}</section>
      <section className="lease-card lease-detail"><div className="lease-row"><div><h3>Statement of account</h3><p className="lease-muted">Issued amounts include VAT · WHT notes are separate credits · unallocated payments remain on account</p></div><Button secondary onClick={() => downloadStatement(tenant, statementRows)}><Download size={15} />Export CSV</Button></div><Table headings={['Date', 'Reference', 'Description', 'Debit', 'Credit', 'Balance']}>{statementRows.map(r => <tr key={r.id}><td>{leaseDate(r.date)}</td><td>{r.ref}</td><td>{r.detail}</td><td>{r.debit ? leaseMoney(r.debit) : '—'}</td><td>{r.credit ? leaseMoney(r.credit) : '—'}</td><td>{leaseMoney(r.balance)}</td></tr>)}<tr><td colSpan={5}><strong>Balance owed today (cash + WHT notes)</strong></td><td><strong>{leaseMoney(running)}</strong></td></tr></Table></section>
      <section className="lease-card lease-detail"><h3>Timeline</h3>{events.slice(0, 30).map(e => <div className="lease-event" key={e.id}><strong className="text-sm">{e.kind === 'notice' ? NOTICE_LABELS[e.detail.kind as NoticeKind] : e.kind.replaceAll('_', ' ')} · {leaseDate(e.created_at.slice(0, 10))}</strong><span className="lease-muted">Actor: {e.actor_id} {e.detail.reference ? `· ${String(e.detail.reference)}` : ''}</span></div>)}{!events.length && <Empty>No account events recorded yet.</Empty>}</section><section className="lease-card lease-detail"><NoticeHistory data={data} tenant={tenant.id} open={open} /></section>
    </div>}
  </div></div>;
}

function downloadStatement(tenant: LeaseAccount, rows: { date: string; ref: string; detail: string; debit: number; credit: number; balance: number }[]) {
  const cell = (value: string | number) => `"${String(value).replace(/^[-=+@]/, "'$&").replaceAll('"', '""')}"`;
  const text = [['Date', 'Reference', 'Description', 'Debit', 'Credit', 'Balance'], ...rows.map(r => [r.date, r.ref, r.detail, r.debit, r.credit, r.balance])].map(r => r.map(cell).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob(['\uFEFF' + text], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a'); a.href = url; a.download = `lease-statement-${reference(tenant.id)}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function NoticeHistory({ data, tenant, open }: { data: LeaseSnapshot; tenant?: string; open: (d: Dialog) => void }) {
  const notices = data.lease_notices.filter(n => !tenant || n.tenant_id === tenant).sort((a, b) => b.created_at.localeCompare(a.created_at));
  return <><h3>Prepared notices</h3><p className="lease-muted">Saved documents are not proof of email delivery. Open a saved notice to print, download as PDF or deliver using your email app.</p>{notices.length ? <Table headings={['Reference', 'Tenant', 'Kind', 'Prepared', 'To', 'Document']}>{notices.slice(0, 50).map(n => <tr key={n.id}><td>{reference(n.id)}</td><td>{n.snapshot.tenant.name}</td><td>{NOTICE_LABELS[n.kind]}</td><td>{leaseDate(n.created_at.slice(0, 10))}</td><td>{n.recipient}</td><td><button onClick={() => open({ kind: 'saved', notice: n })}>View saved notice</button></td></tr>)}</Table> : <Empty>No notices have been prepared.</Empty>}</>;
}

function LeaseSchedule({ data, onAccount, canOccupancy, open }: { data: LeaseSnapshot; onAccount: (id: string) => void; canOccupancy: boolean; open: (d: Dialog) => void }) {
  const years = [Number(data.today.slice(0, 4)) - 1, Number(data.today.slice(0, 4)) + 4];
  const start = `${years[0]}-01-01`, end = `${years[1]}-01-01`, span = daysBetween(start, end);
  const position = (date: string) => Math.max(0, Math.min(100, daysBetween(start, date) / span * 100));
  const events = data.lease_agreements.flatMap(l => {
    if (l.ended_on) return [];
    const review = nextLeaseReview(l, data.today);
    return [{ date: l.expires, title: 'Lease expiry', lease: l }, ...(review ? [{ date: review, title: `Rent review +${l.review_pct}%`, lease: l }] : [])];
  }).filter(e => e.date >= data.today && e.date <= shiftMonths(data.today, 15)).sort((a, b) => a.date.localeCompare(b.date));
  return <div className="lease-detail"><section className="lease-card lease-detail"><h3 className="lease-actions"><CalendarDays size={18} />Lease timeline</h3><p className="lease-muted">Bars run from commencement to expiry · dots are rent reviews · the line is today · window {years[0]}–{years[1]}</p>{data.lease_agreements.map(l => { const dots: string[] = []; if (l.review_years && l.review_pct) for (let i = 1; i <= 100; i++) { const d = shiftMonths(l.starts, i * l.review_years * 12); if (d > l.expires) break; if (d >= start && d <= end) dots.push(d); } return <div className="lease-timeline-row" key={l.id}><button className="text-left" onClick={() => onAccount(l.tenant_id)}>{reference(l.id)}<span className="block lease-muted">{data.tenants.find(t => t.id === l.tenant_id)?.name}</span></button><div className="lease-timeline-track"><button className="lease-timeline-bar" title={`${leaseDate(l.starts)} – ${leaseDate(l.ended_on ?? l.expires)}`} style={{ left: `${position(l.starts)}%`, width: `${Math.max(0, position(l.ended_on ?? l.expires) - position(l.starts))}%`, background: l.ended_on ? undefined : colorFor(l.tenant_id) }} data-ended={l.ended_on ? true : undefined} onClick={() => onAccount(l.tenant_id)}>{l.name}</button>{dots.map(d => <span className="lease-review-dot" key={d} title={`Review +${l.review_pct}% · ${leaseDate(d)}`} style={{ left: `${position(d)}%` }} />)}<span className="lease-today-line" style={{ left: `${position(data.today)}%` }} /></div></div>; })}{!data.lease_agreements.length && <Empty>No registered agreements.</Empty>}</section><div className="lease-grid"><section className="lease-card lease-detail"><h3>Coming up · next 15 months</h3>{events.map(e => <button className="lease-event text-left" key={`${e.lease.id}-${e.title}`} onClick={() => onAccount(e.lease.tenant_id)}><strong>{data.tenants.find(t => t.id === e.lease.tenant_id)?.name} · {e.title}</strong><span className="lease-muted">{leaseDate(e.date)} · {daysBetween(data.today, e.date)} days · {reference(e.lease.id)}</span></button>)}{data.lease_security.filter(g => g.kind === 'guarantee' && g.expires && g.expires >= data.today && g.expires <= shiftMonths(data.today, 15)).map(g => <button key={g.id} className="lease-event text-left" onClick={() => onAccount(g.tenant_id)}><strong>Bank guarantee expiry</strong><span className="lease-muted">{data.tenants.find(t => t.id === g.tenant_id)?.name} · {leaseDate(g.expires)}</span></button>)}{!events.length && <p className="lease-muted">No lease expiries or reviews in this window.</p>}</section><section className="lease-card lease-detail"><h3>Vacancy & letting pipeline</h3>{data.units.filter(u => !u.current_tenant_id).map(u => <div className="lease-event" key={u.id}><strong>{u.label} · {u.area_sqm} m²</strong><p className="lease-muted">{u.vacant_since ? `Vacant since ${leaseDate(u.vacant_since)}` : 'Vacancy start not recorded'} · asking {leaseMoney(Number(u.market_rent))} / month</p>{u.vacant_since && u.market_rent > 0 && <p className="lease-muted">Estimated income lost: {leaseMoney(Number(u.market_rent) * Math.max(0, daysBetween(u.vacant_since, data.today)) / 30.44)}</p>}{data.lease_prospects.filter(p => p.unit_id === u.id).map(p => <p className="lease-muted" key={p.id}><strong>{p.name}</strong> · {p.stage} · {p.note}</p>)}{canOccupancy && <div className="lease-actions"><Button secondary onClick={() => open({ kind: 'new', unit: u.id })}>Let this space</Button><Button secondary onClick={() => open({ kind: 'prospect', unit: u.id })}>Log prospect</Button></div>}</div>)}{!data.units.some(u => !u.current_tenant_id) && <Empty>Fully let. Spaces returned on ending leases appear here.</Empty>}</section></div><section className="lease-card lease-detail"><h3>Lease register</h3><Table headings={['Lease', 'Tenant', 'Premises', 'Chargeable', 'Starts', 'Expires', 'Rent / m² now', 'Review', 'Billing']}>{data.lease_agreements.map(l => <tr key={l.id}><td><button onClick={() => onAccount(l.tenant_id)}>{reference(l.id)}</button></td><td>{data.tenants.find(t => t.id === l.tenant_id)?.name}</td><td>{data.units.filter(u => u.lease_agreement_id === l.id).map(u => u.label).join(', ') || 'Returned to vacancy'}</td><td>{(areaForLease(data, l.id).chargeable || Number(l.original_area)).toFixed(1)} m²</td><td>{leaseDate(l.starts)}</td><td>{leaseDate(l.ended_on ?? l.expires)}</td><td>{leaseMoney(currentRate(l, data.today))}</td><td>{nextLeaseReview(l, data.today) ? leaseDate(nextLeaseReview(l, data.today)) : 'Fixed'}</td><td>{l.frequency} months</td></tr>)}</Table></section></div>;
}

function Field({ label, value, onChange, type = 'text', required = false, min, max, wide = false, step }: { label: string; value: string | number; onChange: (value: string) => void; type?: string; required?: boolean; min?: number | string; max?: number | string; wide?: boolean; step?: string | number }) {
  return <label className={`lease-field ${wide ? 'wide' : ''}`}>{label}<input type={type} value={value} onChange={e => onChange(e.target.value)} required={required} min={min} max={max} step={step} /></label>;
}
function SelectField({ label, value, onChange, children }: { label: string; value: string; onChange: (value: string) => void; children: ReactNode }) {
  return <label className="lease-field">{label}<SearchableSelect className="select" value={value} onChange={e => onChange(e.target.value)}>{children}</SearchableSelect></label>;
}

function LeaseDialog({ data, cfg, dialog, dueBy, siteName, busy, error, execute, close, onSavedNotice }: { data: LeaseSnapshot; cfg: LeaseSettings; dialog: Dialog; dueBy: string; siteName: string; busy: boolean; error: string; execute: Execute; close: () => void; onSavedNotice: (notice: LeaseNotice) => void }) {
  const account = data.tenants.find(t => t.id === dialog.tenant);
  const contact = data.lease_contacts.find(c => c.tenant_id === dialog.tenant);
  const original = data.units.find(u => u.id === dialog.unit);
  const [f, setF] = useState<Record<string, string>>({ tenant_id: dialog.tenant ?? original?.current_tenant_id ?? '', unit_id: dialog.unit ?? data.units[0]?.id ?? '', tenant_name: '', name: '', email: account?.email ?? '', cc: contact?.cc ?? '', attention: contact?.attention ?? '',
    amount: '0', received_on: data.today, method: 'Bank transfer', reference: '', kind: 'cash', expires: shiftMonths(data.today, 60), starts: data.today, bill_from: data.today, area: String(original?.area_sqm ?? ''), rent_rate: '', sc_rate: '', frequency: '12', review_pct: '0', review_years: '0', deposit_months: '0', term: '5', stage: 'Enquiry', note: '',
    ...Object.fromEntries(Object.entries(cfg).map(([key, value]) => [key, String(value)])),
  });
  const [localError, setLocalError] = useState('');
  const [wht, setWht] = useState<Record<string, boolean>>({});
  const [whtRef, setWhtRef] = useState('');
  const [accepted, setAccepted] = useState(false);
  const update = (key: string) => (value: string) => { setF(v => ({ ...v, [key]: value })); setLocalError(''); };
  const unit = data.units.find(u => u.id === f.unit_id);
  const selectedAccount = data.tenants.find(t => t.id === f.tenant_id);
  const summary = f.tenant_id ? accountSummary(data, f.tenant_id) : null;
  const closeButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    closeButton.current?.focus();
    const keyboard = (e: KeyboardEvent) => {
      const root = closeButton.current?.closest('[role=dialog]');
      if (e.key === 'Escape' && !busy) close();
      if (e.key === 'Tab' && root) {
        const controls = [...root.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),a[href],[tabindex="0"]')].filter(el => el.getClientRects().length);
        const first = controls[0], last = controls.at(-1);
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last?.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
      }
    };
    document.addEventListener('keydown', keyboard);
    return () => { document.removeEventListener('keydown', keyboard); previous?.focus(); };
  }, [busy, close]);
  const save = async (event: FormEvent) => {
    event.preventDefault(); setLocalError('');
    let action: LeaseAction; let payload: Record<string, unknown>;
    if (dialog.kind === 'settings') {
      action = 'settings'; payload = { ...f, revision: cfg.revision };
      for (const key of ['common_area', 'vat_rent', 'vat_sc', 'wht_rent', 'wht_sc']) payload[key] = Number(f[key]);
    } else if (dialog.kind === 'contact') { action = 'contact'; payload = { tenant_id: dialog.tenant, email: f.email, cc: f.cc, attention: f.attention, revision: contact?.revision ?? 0 }; }
    else if (dialog.kind === 'new') {
      if (!unit || !accepted) { setLocalError('Select a registered space and confirm the reviewed terms and first unbilled date.'); return; }
      action = 'create'; payload = { tenant_id: f.tenant_id || null, tenant_name: f.tenant_name, email: f.email, unit_id: unit.id, revision: unit.revision, name: f.name || unit.label, starts: f.starts, expires: f.expires, bill_from: f.bill_from };
      for (const key of ['area', 'rent_rate', 'sc_rate', 'frequency', 'review_pct', 'review_years', 'deposit_months']) payload[key] = Number(f[key]);
    } else if (dialog.kind === 'payment') {
      action = 'receipt'; payload = { tenant_id: f.tenant_id, amount: Number(f.amount), received_on: f.received_on, method: f.method, reference: f.reference, wht_notes: data.lease_charges.filter(c => wht[c.id] && c.tenant_id === f.tenant_id).map(c => ({ charge_id: c.id, amount: chargeBalance(data, c).wht, reference: whtRef })) };
    } else if (dialog.kind === 'security') { action = 'security'; payload = { tenant_id: f.tenant_id, amount: Number(f.amount), received_on: f.received_on, kind: f.kind, reference: f.reference, expires: f.kind === 'guarantee' ? f.expires : null }; }
    else if (dialog.kind === 'deposit') {
      if (!accepted) { setLocalError('Confirm authorisation before applying cash security.'); return; }
      action = 'deposit'; payload = { tenant_id: f.tenant_id, amount: Number(f.amount), received_on: data.today, reference: f.reference };
    } else if (dialog.kind === 'end') {
      if (!accepted) { setLocalError('Confirm the termination and return to vacancy.'); return; }
      action = 'end'; payload = { lease_id: dialog.lease, ended_on: data.today };
    } else if (dialog.kind === 'prospect') { action = 'prospect'; payload = { unit_id: dialog.unit, name: f.tenant_name, stage: f.stage, note: f.note }; }
    else return;
    const result = await execute(action, payload);
    if (result) close();
  };
  const titles: Record<Dialog['kind'], string> = { settings: 'Billing & tax settings', new: 'New lease', payment: 'Record payment', security: 'Record security received', deposit: 'Apply deposit to arrears', contact: 'Billing contact', prospect: 'Log letting prospect', end: 'End lease', notice: 'Prepare notice', saved: 'Saved notice' };
  return <AppOverlay aria-labelledby="lease-dialog-title"><div className={`lease-dialog ${!['notice', 'saved', 'new'].includes(dialog.kind) ? 'narrow' : ''}`}><div className="lease-row"><h2 id="lease-dialog-title">{titles[dialog.kind]}</h2><button ref={closeButton} className="lease-button secondary" type="button" onClick={close} disabled={busy} aria-label="Close lease dialog"><X size={18} /></button></div>
    {(error || localError) && <p className="lease-alert lease-error" role="alert">{error || localError}</p>}
    {dialog.kind === 'notice' ? <NoticeComposer data={data} siteName={siteName} tenant={dialog.tenant ?? ''} initialKind={dialog.noticeKind ?? 'demand'} dueBy={dueBy} execute={execute} busy={busy} onSaved={onSavedNotice} /> : dialog.kind === 'saved' && dialog.notice ? <SavedNotice notice={dialog.notice} /> : <form onSubmit={e => void save(e)} className="lease-detail"><fieldset disabled={busy} className="lease-detail min-w-0">
      {dialog.kind === 'settings' && <><p className="lease-muted">Defaults require tax-adviser confirmation. Saving does not recalculate issued charges or saved notices. Common area is shared pro rata by net lettable area.</p><div className="lease-form-grid">{[['common_area', 'Building common area (m²)'], ['vat_rent', 'VAT on rent (%)'], ['vat_sc', 'VAT on service charge (%)'], ['wht_rent', 'WHT tenants deduct on rent (%)'], ['wht_sc', 'WHT on service charge (%)']].map(([key, label]) => <Field key={key} label={label} value={f[key]} onChange={update(key)} type="number" min={0} max={key === 'common_area' ? undefined : 100} step="0.01" required />)}{[['issuer', 'Issued by (letterhead)'], ['signer', 'Signed by'], ['remit', 'Remittance details on notices'], ['reply_to', 'Reply-to email for WHT credit notes']].map(([key, label]) => <Field key={key} label={label} value={f[key]} onChange={update(key)} type={key === 'reply_to' ? 'email' : 'text'} wide />)}</div></>}
      {dialog.kind === 'contact' && <div className="lease-form-grid"><Field label="Billing email" type="email" value={f.email} onChange={update('email')} required wide /><Field label="Copy to (comma-separated emails)" value={f.cc} onChange={update('cc')} wide /><Field label="Attention of" value={f.attention} onChange={update('attention')} wide /></div>}
      {dialog.kind === 'new' && <div className="lease-notice-layout form-first"><div className="lease-detail"><p className="lease-muted">Let a vacant space or carve part of an occupied unit. Existing tenant accounts are reused. Register legacy occupied space in full before splitting it.</p><div className="lease-form-grid"><SelectField label="Tenant" value={f.tenant_id} onChange={update('tenant_id')}><option value="">+ New tenant</option>{data.tenants.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</SelectField>{!f.tenant_id && <Field label="New tenant name" value={f.tenant_name} onChange={update('tenant_name')} required />}<SelectField label="Floor / wing / source space" value={f.unit_id} onChange={value => { const u = data.units.find(u => u.id === value); setF(v => ({ ...v, unit_id: value, area: String(u?.area_sqm ?? ''), tenant_id: u?.current_tenant_id && !u.lease_agreement_id ? u.current_tenant_id : v.tenant_id })); }}><option value="">Choose a registered space…</option>{data.units.map(u => <option key={u.id} value={u.id}>{`${place(u)} · ${u.area_sqm} m²`}</option>)}</SelectField><Field label="Lease / premises description" value={f.name} onChange={update('name')} /><Field label="Net lettable area (m²)" type="number" min="0.01" max={unit?.area_sqm} step="0.01" value={f.area} onChange={update('area')} required /><label className="lease-field">Adjust area within source space<input type="range" min="0.01" max={unit?.area_sqm || 1} step="0.01" value={f.area || 0} onChange={e => update('area')(e.target.value)} /></label><Field label="Rent / m² p.a. (₦)" type="number" min={0} step="0.01" value={f.rent_rate} onChange={update('rent_rate')} required /><Field label="Service charge / m² p.a. (₦)" type="number" min={0} step="0.01" value={f.sc_rate} onChange={update('sc_rate')} required /><SelectField label="Rent billed" value={f.frequency} onChange={update('frequency')}><option value="12">Annually in advance</option><option value="6">Half-yearly in advance</option><option value="3">Quarterly in advance</option></SelectField><Field label="Commencement" type="date" value={f.starts} onChange={update('starts')} required /><Field label="Term (years)" type="number" min={1} max={100} step={1} value={f.term} onChange={value => { setF(v => ({ ...v, term: value, expires: shiftDays(shiftMonths(v.starts, Math.max(1, Number(value) || 1) * 12), -1) })); }} /><Field label="Expiry" type="date" min={f.starts} value={f.expires} onChange={update('expires')} required /><Field label="First unbilled date" type="date" min={f.starts} max={f.expires} value={f.bill_from} onChange={update('bill_from')} required /><Field label="Deposit requirement (months’ rent)" type="number" min={0} max={120} step="0.01" value={f.deposit_months} onChange={update('deposit_months')} /><Field label="Rent review (%)" type="number" min={0} max={100} step="0.01" value={f.review_pct} onChange={update('review_pct')} /><Field label="Review every (years; 0 = fixed)" type="number" min={0} max={50} step={1} value={f.review_years} onChange={update('review_years')} /></div><label className="lease-check"><input type="checkbox" checked={accepted} onChange={e => setAccepted(e.target.checked)} />I have reviewed the signed terms, source space, billing cut-over date and existing invoices. This will not duplicate previously billed periods.</label></div><div className="lease-card lease-detail lease-summary"><h3>Lease summary</h3>{(() => { const total = sum(data.units, u => Number(u.area_sqm)), nla = Number(f.area) || 0, common = total ? nla / total * Number(cfg.common_area) : 0, area = nla + common, rent = Number(f.rent_rate) || 0; return [['Account', selectedAccount?.name ?? (f.tenant_name || 'New tenant')], ['Source', unit?.label ?? 'Select a space'], ['Net lettable', `${nla.toFixed(1)} m²`], ['Common area share', `${common.toFixed(1)} m²`], ['Chargeable area', `${area.toFixed(1)} m²`], ['Rent p.a.', leaseMoney(area * rent)], ['First full rent instalment', leaseMoney(area * rent * Number(f.frequency) / 12)], ['Service charge / quarter', `${leaseMoney(area * (Number(f.sc_rate) || 0) / 4)} + VAT`], ['Deposit requirement', leaseMoney(area * rent / 12 * Number(f.deposit_months))]].map(([label, value]) => <div className="lease-stat" key={label}><span className="lease-muted">{label}</span><strong>{value}</strong></div>); })()}<p className="lease-muted">Partial first and final periods are prorated by calendar days when charges are issued. Security requirements do not imply money has been received. Existing issued charges cannot be repriced by splitting a space.</p></div></div>}
      {['payment', 'security', 'deposit'].includes(dialog.kind) && <><div className="lease-form-grid"><SelectField label="Tenant" value={f.tenant_id} onChange={value => { update('tenant_id')(value); setWht({}); }}><option value="">Select tenant…</option>{data.tenants.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</SelectField><Field label={dialog.kind === 'deposit' ? 'Cash deposit to apply (₦)' : 'Amount received (₦)'} type="number" min={dialog.kind === 'payment' ? 0 : '0.01'} max={dialog.kind === 'deposit' && summary ? Math.min(summary.deposit, summary.overdue) : undefined} step="0.01" value={f.amount} onChange={update('amount')} required />{dialog.kind !== 'deposit' && <Field label="Date received" type="date" max={data.today} value={f.received_on} onChange={update('received_on')} required />}{dialog.kind === 'payment' && <SelectField label="Method" value={f.method} onChange={update('method')}>{['Bank transfer', 'Cheque', 'Cash', 'POS'].map(m => <option key={m}>{m}</option>)}</SelectField>}{dialog.kind === 'security' && <><SelectField label="Security type" value={f.kind} onChange={update('kind')}><option value="cash">Cash deposit received</option><option value="guarantee">Bank guarantee received</option></SelectField>{f.kind === 'guarantee' && <Field label="Guarantee expiry" type="date" min={f.received_on} value={f.expires} onChange={update('expires')} required />}</>}<Field label="Bank / authorisation reference" value={f.reference} onChange={update('reference')} required wide /></div>
        {dialog.kind === 'deposit' && <><p className="lease-alert">Cash security available: {leaseMoney(summary?.deposit ?? 0)} · overdue cash balance: {leaseMoney(summary?.overdue ?? 0)}. Bank guarantees cannot be drawn as cash. This creates an attributed deposit application and receipt.</p><label className="lease-check"><input type="checkbox" checked={accepted} onChange={e => setAccepted(e.target.checked)} />The landlord’s authorisation and supporting lease terms have been reviewed.</label></>}
        {dialog.kind === 'payment' && <><h3>WHT credit notes received with this payment</h3><p className="lease-muted">Tick only notes actually received. A cash payment alone does not clear WHT.</p>{(summary?.charges ?? []).filter(c => c.due <= data.today && chargeBalance(data, c).wht > 0).map(c => <label key={c.id} className="lease-check"><input type="checkbox" checked={Boolean(wht[c.id])} onChange={e => setWht(v => ({ ...v, [c.id]: e.target.checked }))} />{titleFor(c)} · {leaseDate(c.due)} · {leaseMoney(chargeBalance(data, c).wht)}</label>)}{Object.values(wht).some(Boolean) && <Field label="WHT credit-note reference" value={whtRef} onChange={setWhtRef} required />}<h3>Where this money goes</h3><AllocationPreview data={data} tenant={f.tenant_id} amount={Number(f.amount) || 0} /></>}
      </>}
      {dialog.kind === 'prospect' && <div className="lease-form-grid"><Field label="Prospect name" value={f.tenant_name} onChange={update('tenant_name')} required wide /><SelectField label="Stage" value={f.stage} onChange={update('stage')}>{['Enquiry', 'Viewing booked', 'Viewed', 'Offer sent', 'Negotiation', 'Withdrawn'].map(s => <option key={s}>{s}</option>)}</SelectField><Field label="Notes" value={f.note} onChange={update('note')} wide /></div>}
      {dialog.kind === 'end' && <><p className="lease-alert">End agreement {reference(dialog.lease ?? '')} today ({leaseDate(data.today)}) and return its registered spaces to vacancy. Receipts, charges, notices and history remain intact. The server will refuse termination if issued billing extends past this date.</p><label className="lease-check"><input type="checkbox" checked={accepted} onChange={e => setAccepted(e.target.checked)} />I confirm the authorised end of this lease and return of the premises.</label></>}
      <div className="lease-actions"><Button type="submit" disabled={busy} danger={dialog.kind === 'end'}>{busy ? 'Saving…' : dialog.kind === 'new' ? 'Create lease' : dialog.kind === 'payment' ? 'Post receipt' : dialog.kind === 'end' ? 'Yes, end lease' : dialog.kind === 'deposit' ? 'Apply deposit' : 'Save'}</Button><Button secondary onClick={close} disabled={busy}>Cancel</Button></div>
    </fieldset></form>}
  </div></AppOverlay>;
}

function AllocationPreview({ data, tenant, amount }: { data: LeaseSnapshot; tenant: string; amount: number }) {
  let left = Math.max(0, amount);
  const lines = [];
  for (const c of accountSummary(data, tenant).charges) { const b = chargeBalance(data, c); const applied = Math.min(left, b.cash); left = roundLease(left - applied); if (applied > 0) lines.push({ c, applied, remaining: b.cash - applied }); }
  return <div className="lease-card lease-detail">{lines.map(l => <div key={l.c.id} className="lease-row"><span className="text-xs">{titleFor(l.c)} · {leaseDate(l.c.due)}<span className="block lease-muted">{l.remaining ? `${leaseMoney(l.remaining)} still open` : 'Cash settled · WHT tracked separately'}</span></span><strong>{leaseMoney(l.applied)}</strong></div>)}{left > 0 && <p className="lease-alert">{leaseMoney(left)} remains as account credit for the next issued charge.</p>}{!lines.length && !left && <p className="lease-muted">Enter an amount to preview oldest-charge-first allocation.</p>}</div>;
}

function NoticeComposer({ data, siteName, tenant, initialKind, dueBy, execute, busy, onSaved }: { data: LeaseSnapshot; siteName: string; tenant: string; initialKind: NoticeKind; dueBy: string; execute: Execute; busy: boolean; onSaved: (notice: LeaseNotice) => void }) {
  const account = data.tenants.find(t => t.id === tenant);
  const contact = data.lease_contacts.find(c => c.tenant_id === tenant);
  const [kind, setKind] = useState<NoticeKind>(initialKind), [cutoff, setCutoff] = useState(dueBy), [off, setOff] = useState<string[]>([]);
  const [recipient, setRecipient] = useState(account?.email ?? ''), [cc, setCc] = useState(contact?.cc ?? ''), [note, setNote] = useState('');
  const charges = data.lease_charges.filter(c => c.tenant_id === tenant && c.due <= (kind === 'demand' ? cutoff : data.today) && chargeBalance(data, c).total > 0).sort((a, b) => a.due.localeCompare(b.due));
  const chosen = charges.filter(c => !off.includes(c.id));
  if (!account) return <Empty>Select a tenant account before preparing a notice.</Empty>;
  const draft: LeaseNotice = { id: 'DRAFT', site_id: data.site_id, tenant_id: tenant, kind, recipient, cc, note, created_at: data.today, snapshot: { lines: chosen.map(c => ({ ...c, cash_paid: chargeBalance(data, c).cashPaid, wht_received: chargeBalance(data, c).whtReceived })), settings: data.lease_settings[0] ?? defaultLeaseSettings(data.site_id), tenant: account, contact: contact ?? null, site: siteName } };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const next = await execute('notice', { tenant_id: tenant, kind, recipient, cc, note, charge_ids: chosen.map(c => c.id) });
    if (next) { const saved = [...next.lease_notices].sort((a, b) => b.created_at.localeCompare(a.created_at))[0]; if (saved) onSaved(saved); }
  };
  return <><div className="lease-tabs">{(Object.keys(NOTICE_LABELS) as NoticeKind[]).map(k => <button key={k} aria-pressed={kind === k} onClick={() => { setKind(k); setOff([]); }}>{NOTICE_LABELS[k]}</button>)}</div><div className="lease-notice-layout"><form className="lease-detail" onSubmit={e => void submit(e)}><Field label="To" type="email" value={recipient} onChange={setRecipient} required /><Field label="Cc (comma-separated emails)" value={cc} onChange={setCc} />{kind === 'demand' && <Field label="Include charges due by" type="date" value={cutoff} onChange={setCutoff} required />}<h3>Lines on this notice</h3><p className="lease-muted">Untick a line to leave it out. Amounts come from posted charges, payments and WHT credits.</p>{charges.map(c => <div className="lease-notice-line" key={c.id}><input id={`notice-${c.id}`} type="checkbox" checked={!off.includes(c.id)} onChange={e => setOff(v => e.target.checked ? v.filter(id => id !== c.id) : [...v, c.id])} /><label htmlFor={`notice-${c.id}`}><strong>{titleFor(c)}</strong><span>{leaseDate(c.due)} · {leaseMoney(chargeBalance(data, c).total)}</span></label></div>)}{!charges.length && <Empty>No outstanding issued charges in this window. Issue charges from Billing first.</Empty>}<label className="lease-field">Personal note (optional)<textarea value={note} onChange={e => setNote(e.target.value)} maxLength={4000} /></label><Button type="submit" disabled={busy || !chosen.length}>{busy ? 'Saving…' : 'Save notice for delivery'}</Button><p className="lease-muted">This saves a permanent snapshot. It does not claim an email was delivered.</p></form><NoticePaper notice={draft} /></div></>;
}

function SavedNotice({ notice }: { notice: LeaseNotice }) {
  const total = sum(notice.snapshot.lines, l => Math.max(0, Number(l.net) + Number(l.vat) - Number(l.wht) - Number(l.cash_paid)));
  const subject = `${NOTICE_LABELS[notice.kind]} ${reference(notice.id)} · ${notice.snapshot.site}`;
  const body = `${subject}\n\nDear ${notice.snapshot.contact?.attention || 'Accounts'},\n\n${notice.snapshot.lines.map(c => `${titleFor(c)} · ${leaseDate(c.due)} · ${leaseMoney(Number(c.net) + Number(c.vat) - Number(c.wht) - Number(c.cash_paid))} to remit`).join('\n')}\n\nAmount to remit: ${leaseMoney(total)}\n${notice.note}\n\nRemit to: ${notice.snapshot.settings.remit}\nPlease quote ${reference(notice.id)}.\n\n${notice.snapshot.settings.signer}\n${notice.snapshot.settings.issuer}`;
  const mailto = `mailto:${encodeURIComponent(notice.recipient)}?cc=${encodeURIComponent(notice.cc)}&subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  return <><div className="lease-actions"><Button secondary onClick={() => window.print()}><Download size={16} />Print / save PDF</Button><a className="lease-button" href={mailto}>Open in my email app</a></div><p className="lease-muted">Prepared {leaseDate(notice.created_at.slice(0, 10))}. Attach the printed PDF in your email app if required. Opening the app is not a delivery confirmation.</p><NoticePaper notice={notice} /></>;
}

function NoticePaper({ notice }: { notice: LeaseNotice }) {
  const s = notice.snapshot;
  const rent = sum(s.lines.filter(c => c.kind === 'rent'), c => Number(c.net));
  const service = sum(s.lines.filter(c => c.kind === 'service_charge'), c => Number(c.net));
  const vat = sum(s.lines, c => Number(c.vat));
  const paid = sum(s.lines, c => Number(c.cash_paid) + Number(c.wht_received));
  const gross = rent + service + vat, outstanding = gross - paid;
  const wht = sum(s.lines, c => Math.max(0, Number(c.wht) - Number(c.wht_received)));
  const follow = notice.kind !== 'demand';
  return <article className="lease-paper" aria-label="Notice document"><header className="lease-row"><div><strong>{s.settings.issuer}</strong><p>{s.site}</p></div><div><strong>{reference(notice.id)}</strong><p>{leaseDate(notice.created_at.slice(0, 10))}</p></div></header><hr /><h3>{NOTICE_LABELS[notice.kind].toUpperCase()}</h3><p><strong>{s.tenant.name}</strong><br />Attention: {s.contact?.attention || 'Accounts'}<br />{notice.recipient}</p><p><strong>Rent and service charge · {s.site}</strong></p><p>{notice.kind === 'lod' ? 'The amounts below remain outstanding under the registered lease records. Please arrange payment within seven days or contact the managing agent to reconcile any disputed item. Further action is subject to the lease and applicable legal advice.' : notice.kind === 'final' ? 'Despite earlier follow-up, the amounts below remain outstanding. Please arrange payment within seven days or provide evidence of payment for reconciliation.' : follow ? 'Our records show that the amounts below are now due. If already paid, please send the transfer details so the receipt can be reconciled.' : 'Please find the rent and service charges for your premises below, consolidated across your registered leases. Any unpaid earlier charges are included. Please quote this notice reference with your remittance.'}</p><Table headings={['Description', 'Due', 'Charged', 'Outstanding']}>{s.lines.map(c => <tr key={c.id}><td>{titleFor(c)}<br /><span className="lease-muted">{leaseDate(c.period_start)} – {leaseDate(c.period_end)}<br />{Number(c.area).toFixed(1)} m² × {leaseMoney(Number(c.rate))} p.a.</span></td><td>{leaseDate(c.due)}</td><td>{leaseMoney(Number(c.net) + Number(c.vat))}</td><td>{leaseMoney(Number(c.net) + Number(c.vat) - Number(c.cash_paid) - Number(c.wht_received))}</td></tr>)}</Table><div className="lease-document-totals">{[['Rent', rent], ['Service charge', service], ['VAT', vat], ['Less payments and WHT received', -paid], ['Total outstanding', outstanding], ['Less WHT still to deduct / remit as credit notes', -wht], ['Amount to remit', outstanding - wht]].map(([label, value]) => <div key={String(label)}><span>{label}</span><strong>{leaseMoney(Number(value))}</strong></div>)}</div><p>{notice.note}</p><p>Remit to: <strong>{s.settings.remit || 'Contact the managing agent for verified bank details.'}</strong><br />Quote {reference(notice.id)}. Send WHT credit notes to {s.settings.reply_to || 'your managing agent'}.</p><p>Yours faithfully,<br /><strong>{s.settings.signer || 'Managing agent'}</strong><br />{s.settings.issuer}</p></article>;
}
