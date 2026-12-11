import { useMemo, useState } from 'react';
import { ArrowUpRight, CalendarDays } from 'lucide-react';
import { useStore } from '../../store/useStore';
import { useAuth } from '../../lib/AuthContext';
import { PageHead, Empty } from './portalShared';
import { siteName, useScopeSiteId, leaseDaysLeft, useSiteLeasing } from './portalUtils';

import { formatCurrency, formatDate } from '../../utils/helpers';
import AppOverlay from '../../components/shared/AppOverlay';
import type { Tenant } from '../../types';

const CAN_EDIT = new Set(['legal', 'finance', 'admin']);

export function LeaseRegistry({ allSites = false }: { allSites?: boolean }) {
  const scopeSite = useScopeSiteId();
  const { appUser } = useAuth();
  const { sites, updateTenant, serviceChargeInvoices } = useStore();
  const [building, setBuilding] = useState('');
  const siteId = allSites ? building || undefined : scopeSite;
  const lease = useSiteLeasing(siteId);
  const canEdit = CAN_EDIT.has(appUser?.role ?? '');
  const [tab, setTab] = useState<'overview' | 'accounts' | 'billing' | 'timeline' | 'registry' | 'vacancy' | 'expiring'>('overview');
  const [editing, setEditing] = useState<Tenant | null>(null);
  const [form, setForm] = useState({ leaseStart: '', leaseExpiry: '', breakDate: '', rentReviewDate: '', leaseTermMonths: '', leaseStatus: 'active', leaseNotes: '', monthlyRent: '' });
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [query, setQuery] = useState('');

  const openEdit = (t: Tenant) => {
    setSaveError('');
    setEditing(t);
    setForm({ leaseStart: t.leaseStart ?? '', leaseExpiry: t.leaseExpiry ?? '', breakDate: t.breakDate ?? '', rentReviewDate: t.rentReviewDate ?? '',
      leaseTermMonths: t.leaseTermMonths ? String(t.leaseTermMonths) : '', leaseStatus: t.leaseStatus ?? 'active', leaseNotes: t.leaseNotes ?? '', monthlyRent: String(t.monthlyRent ?? '') });
  };
  const save = async () => {
    if (!editing) return;
    setSaving(true);
    try {
      await updateTenant(editing.id, {
        leaseStart: form.leaseStart || undefined, leaseExpiry: form.leaseExpiry || undefined, breakDate: form.breakDate || undefined,
        rentReviewDate: form.rentReviewDate || undefined, leaseTermMonths: form.leaseTermMonths ? Number(form.leaseTermMonths) : undefined,
        leaseStatus: form.leaseStatus as Tenant['leaseStatus'], leaseNotes: form.leaseNotes || undefined,
        monthlyRent: form.monthlyRent ? Number(form.monthlyRent) : editing.monthlyRent,
      });
      setEditing(null);
    } catch (error) { setSaveError(error instanceof Error ? error.message : 'Could not save lease.'); } finally { setSaving(false); }
  };

  const vacant = lease.units.filter(u => !u.current_tenant_id);
  const expiring = lease.expiring;

  const selected = lease.tenants.find(t => t.id === selectedId);
  const invoices = serviceChargeInvoices.filter(i => (!siteId || i.siteId === siteId) && lease.tenants.some(t => t.id === i.tenantId));
  const outstanding = (tenantId: string) => invoices.filter(i => i.tenantId === tenantId && !['paid', 'cancelled'].includes(i.status)).reduce((sum, i) => sum + i.amount, 0);
  const occupied = lease.units.filter(u => u.current_tenant_id).length;
  const occupancy = lease.units.length ? Math.round(occupied / lease.units.length * 100) : null;
  const tabs = [['overview', 'Overview'], ['accounts', 'Tenant accounts'], ['billing', 'Billing'], ['timeline', 'Timeline'], ['vacancy', 'Vacancy'], ['registry', 'Lease register'], ['expiring', 'Expiring']] as const;

  return (
    <div className="space-y-5 min-w-0">
      <PageHead title="Lease management" sub="Facilities · Leasing & receivables" />
      {allSites && <div className="flex gap-2 overflow-x-auto pb-2" role="group" aria-label="Buildings">
        <button className={`chip shrink-0 ${!building ? 'active' : ''}`} onClick={() => { setBuilding(''); setSelectedId(null); }}>Portfolio</button>
        {sites.map(site => <button key={site.id} className={`chip shrink-0 ${building === site.id ? 'active' : ''}`} onClick={() => { setBuilding(site.id); setSelectedId(null); }}>{site.name}</button>)}
      </div>}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="text-2xl font-bold">{siteId ? siteName(sites, siteId) : 'Portfolio overview'}</h2><p className="card-sub">{lease.units.length} registered spaces · {lease.tenants.length} tenant accounts</p></div>
        <div className="flex gap-1 overflow-x-auto max-w-full pb-1" role="group" aria-label="Lease sections">
          {tabs.map(([key, label]) => <button key={key} className={`chip shrink-0 ${tab === key ? 'active' : ''}`} onClick={() => setTab(key)}>{label}</button>)}
        </div>
      </div>
      <div className="grid grid-cols-1 min-[480px]:grid-cols-2 xl:grid-cols-4 gap-3">
        {[
          { label: 'Occupancy', value: occupancy === null ? '—' : `${occupancy}%`, sub: `${occupied} of ${lease.units.length} registered spaces`, target: 'overview' as const },
          { label: 'Contracted rent / year', value: formatCurrency(lease.tenants.filter(t => t.leaseStatus !== 'terminated').reduce((sum, t) => sum + t.monthlyRent * 12, 0)), sub: 'Current monthly terms × 12', target: 'registry' as const },
          { label: 'Open service charges', value: formatCurrency(invoices.filter(i => !['paid', 'cancelled'].includes(i.status)).reduce((sum, i) => sum + i.amount, 0)), sub: 'Issued / sent invoices · not rent arrears', target: 'billing' as const },
          { label: 'Vacant spaces', value: vacant.length, sub: `${expiring.length} leases expire within 120 days or are expired`, target: 'vacancy' as const },
        ].map(k => <button key={k.label} className="card p-4 text-left min-w-0" onClick={() => setTab(k.target)}><p className="card-sub">{k.label}</p><p className="text-2xl font-bold my-2 break-words">{k.value}</p><p className="text-xs text-slate-500">{k.sub}</p></button>)}
      </div>
      {tab === 'overview' && <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-4 items-start">
        <StackingPlan allSites={allSites} selectedSiteId={siteId} embedded onSelect={setSelectedId} />
        <aside className="space-y-4 min-w-0">
          <div className="card p-5 space-y-3">
            <p className="card-sub">Tenant account</p>
            {selected ? <><h3 className="text-lg font-bold break-words">{selected.name}</h3><p className="text-sm">{selected.unit}</p><p className="text-xs text-slate-500 break-all">{selected.email || 'No billing email recorded'}</p><div className="border-t pt-3"><p className="card-sub">Rent / month</p><p className="text-xl font-bold">{formatCurrency(selected.monthlyRent)}</p></div><p className="text-sm">Open service charges: {formatCurrency(outstanding(selected.id))}</p><button className="btn-secondary" onClick={() => setTab('accounts')}>Open account <ArrowUpRight size={14} /></button></> : <p className="text-sm text-slate-500">Select an occupied space in the stacking plan to view its tenant account.</p>}
          </div>
          <div className="card p-5 space-y-3"><h3 className="font-bold">Today’s queue</h3>{expiring.length ? expiring.slice(0, 5).map(t => <button key={t.id} className="flex w-full justify-between gap-3 text-left text-sm border-t pt-3" onClick={() => { setSelectedId(t.id); setTab('accounts'); }}><span className="min-w-0 break-words">{t.name}<span className="block text-xs text-slate-500">{t.unit}</span></span><span className="text-amber-700 shrink-0">{(leaseDaysLeft(t) ?? 0) < 0 ? 'Expired' : `${leaseDaysLeft(t)}d left`}</span></button>) : <p className="text-sm text-slate-500">No upcoming lease expiries.</p>}</div>
        </aside>
      </div>}
      {tab === 'accounts' && <div className="space-y-3">
        <input className="input" aria-label="Search tenant accounts" placeholder="Search tenant or premises…" value={query} onChange={e => setQuery(e.target.value)} />
        {lease.tenants.filter(t => `${t.name} ${t.unit}`.toLowerCase().includes(query.toLowerCase())).map(t => <div key={t.id} className="card p-5 space-y-4">
          <button className="flex flex-wrap w-full justify-between gap-3 text-left" onClick={() => setSelectedId(selectedId === t.id ? null : t.id)}><span className="min-w-0"><strong className="block break-words">{t.name}</strong><span className="card-sub">{t.unit} · {siteName(sites, t.siteId)}</span></span><span className="font-bold">{formatCurrency(t.monthlyRent)} / mo</span></button>
          {selectedId === t.id && <><div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm"><div><p className="card-sub">Billing contact</p><p className="break-all">{t.email || 'Not recorded'}</p><p>{t.phone}</p></div><div><p className="card-sub">Lease term</p><p>{t.leaseStart ? formatDate(t.leaseStart) : 'Not recorded'} → {t.leaseExpiry ? formatDate(t.leaseExpiry) : 'Not recorded'}</p></div><div><p className="card-sub">Open service charges</p><p>{formatCurrency(outstanding(t.id))}</p></div></div><p className="text-sm whitespace-pre-wrap break-words">{t.leaseNotes}</p>{canEdit && <button className="btn-secondary" onClick={() => openEdit(t)}>Edit lease</button>}<p className="text-xs text-slate-500">Account shows saved lease terms and service charges. A consolidated rent statement, deposits and WHT credits are not yet available.</p></>}
        </div>)}
        {!lease.tenants.length && <Empty text="No tenant accounts for this scope." />}
      </div>}
      {tab === 'billing' && <div className="card p-4 space-y-4"><div><h3 className="font-bold">Billing & receivables</h3><p className="card-sub">Existing service-charge invoices. Rent demand runs and tax calculations are not enabled.</p></div>{invoices.length ? <div className="tbl-wrap"><table className="w-full"><thead><tr>{['Tenant', 'Period', 'Due', 'Amount', 'Status'].map(h => <th key={h} className="table-header">{h}</th>)}</tr></thead><tbody>{invoices.map(i => <tr key={i.id}><td className="table-cell">{lease.tenants.find(t => t.id === i.tenantId)?.name}</td><td className="table-cell">{i.periodLabel}</td><td className="table-cell whitespace-nowrap">{i.dueDate ? formatDate(i.dueDate) : '—'}</td><td className="table-cell whitespace-nowrap">{formatCurrency(i.amount)}</td><td className="table-cell">{i.status}</td></tr>)}</tbody></table></div> : <Empty text="No service-charge invoices for this scope." />}</div>}
      {tab === 'timeline' && <div className="card p-5 space-y-4"><h3 className="font-bold flex items-center gap-2"><CalendarDays size={18} />Lease timeline</h3><p className="card-sub">Saved commencement, review and expiry dates</p>{lease.tenants.map(t => <div key={t.id} className="border-t pt-3 grid grid-cols-1 sm:grid-cols-2 gap-3"><button className="text-left font-semibold" onClick={() => { setSelectedId(t.id); setTab('accounts'); }}>{t.name}<span className="block card-sub">{t.unit}</span></button><div className="text-xs space-y-1"><p>Starts: {t.leaseStart ? formatDate(t.leaseStart) : 'Not recorded'}</p><p>Review: {t.rentReviewDate ? formatDate(t.rentReviewDate) : 'Not recorded'}</p><p>Expires: {t.leaseExpiry ? formatDate(t.leaseExpiry) : 'Not recorded'}</p></div></div>)}{!lease.tenants.length && <Empty text="No lease dates to display." />}</div>}

      {tab === 'registry' && (lease.tenants.length === 0 ? <Empty text="No tenant records for this scope." /> : (
        <div className="tbl-wrap card"><table className="w-full">
          <thead><tr>
            <th className="table-header rounded-tl-2xl">Tenant</th><th className="table-header">Unit</th>
            {allSites && <th className="table-header">Facility</th>}<th className="table-header">Rent / mo</th>
            <th className="table-header">Lease start</th><th className="table-header">Expiry</th><th className="table-header">Break</th>
            <th className="table-header">Review</th><th className="table-header">Status</th>
            {canEdit && <th className="table-header rounded-tr-2xl" />}
          </tr></thead>
          <tbody>{lease.tenants.map(t => {
            const d = leaseDaysLeft(t);
            return (
              <tr key={t.id} className="table-row">
                <td className="table-cell"><p className="font-medium text-sm" style={{ color: 'var(--gh-text)' }}>{t.name}</p>
                  <p className="text-[11px]" style={{ color: 'var(--gh-muted)' }}>{t.email}</p></td>
                <td className="table-cell text-sm whitespace-nowrap">{t.unit}</td>
                {allSites && <td className="table-cell text-xs" style={{ color: 'var(--gh-muted)' }}>{siteName(sites, t.siteId)}</td>}
                <td className="table-cell text-sm whitespace-nowrap">{formatCurrency(t.monthlyRent)}</td>
                <td className="table-cell text-xs whitespace-nowrap">{t.leaseStart ? formatDate(t.leaseStart) : '—'}</td>
                <td className="table-cell text-xs whitespace-nowrap">{t.leaseExpiry ? formatDate(t.leaseExpiry) : '—'}
                  {d !== null && d <= 120 && <span className={`ml-1.5 kpi-chip !py-0 !px-1.5 text-[10px] ${d < 45 ? 'bg-red-50 text-red-700 border-red-200' : 'bg-amber-50 text-amber-700 border-amber-200'}`}>{d < 0 ? 'expired' : `${d}d`}</span>}</td>
                <td className="table-cell text-xs whitespace-nowrap">{t.breakDate ? formatDate(t.breakDate) : '—'}</td>
                <td className="table-cell text-xs whitespace-nowrap">{t.rentReviewDate ? formatDate(t.rentReviewDate) : '—'}</td>
                <td className="table-cell"><span className={`kpi-chip ${t.leaseStatus === 'active' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : t.leaseStatus === 'terminated' ? 'bg-slate-50 text-slate-500 border-slate-200' : 'bg-amber-50 text-amber-700 border-amber-200'}`}>{(t.leaseStatus ?? 'active').replace('_', ' ')}</span></td>
                {canEdit && <td className="table-cell"><button className="btn-secondary !min-h-0 !py-1 !px-2.5 text-xs" onClick={() => openEdit(t)}>Edit</button></td>}
              </tr>
            );
          })}</tbody>
        </table></div>
      ))}

      {tab === 'vacancy' && (vacant.length === 0 ? <Empty text="Fully let — no vacant units." /> : (
        <div className="tbl-wrap card"><table className="w-full">
          <thead><tr><th className="table-header rounded-tl-2xl">Unit</th><th className="table-header">Type</th><th className="table-header">Floor</th><th className="table-header">Area (m²)</th><th className="table-header rounded-tr-2xl">Market rent / mo</th></tr></thead>
          <tbody>{vacant.map(u => (
            <tr key={u.id} className="table-row"><td className="table-cell font-medium text-sm">{u.label}</td>
              <td className="table-cell text-sm">{u.unit_type}</td><td className="table-cell text-sm">{u.floor || '—'}</td>
              <td className="table-cell text-sm">{u.area_sqm || '—'}</td><td className="table-cell text-sm">{formatCurrency(u.market_rent)}</td></tr>
          ))}</tbody>
        </table></div>
      ))}

      {tab === 'expiring' && (expiring.length === 0 ? <Empty text="No leases expiring within 120 days." /> : (
        <div className="tbl-wrap card"><table className="w-full">
          <thead><tr><th className="table-header rounded-tl-2xl">Tenant</th><th className="table-header">Unit</th><th className="table-header">Expiry</th><th className="table-header">Days left</th><th className="table-header rounded-tr-2xl">Rent / mo</th></tr></thead>
          <tbody>{expiring.map(t => {
            const d = leaseDaysLeft(t) ?? 0;
            return (
              <tr key={t.id} className="table-row"><td className="table-cell font-medium text-sm">{t.name}</td>
                <td className="table-cell text-sm">{t.unit}</td><td className="table-cell text-sm">{t.leaseExpiry ? formatDate(t.leaseExpiry) : '—'}</td>
                <td className="table-cell"><span className={`kpi-chip ${d < 45 ? 'bg-red-50 text-red-700 border-red-200' : 'bg-amber-50 text-amber-700 border-amber-200'}`}>{d < 0 ? 'expired' : `${d} days`}</span></td>
                <td className="table-cell text-sm">{formatCurrency(t.monthlyRent)}</td></tr>
            );
          })}</tbody>
        </table></div>
      ))}

      {editing && (
        <AppOverlay aria-labelledby="lease-edit-title">
          <div className="card p-6 w-full max-w-lg space-y-4">
            <div><p className="card-title" id="lease-edit-title">Edit lease — {editing.name}</p><p className="card-sub">Lease terms feed the landlord pack and expiry reports</p></div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="label">Lease start<input type="date" className="input" value={form.leaseStart} onChange={e => setForm(f => ({ ...f, leaseStart: e.target.value }))} /></label>
              <label className="label">Expiry<input type="date" className="input" value={form.leaseExpiry} onChange={e => setForm(f => ({ ...f, leaseExpiry: e.target.value }))} /></label>
              <label className="label">Break date<input type="date" className="input" value={form.breakDate} onChange={e => setForm(f => ({ ...f, breakDate: e.target.value }))} /></label>
              <label className="label">Rent review<input type="date" className="input" value={form.rentReviewDate} onChange={e => setForm(f => ({ ...f, rentReviewDate: e.target.value }))} /></label>
              <label className="label">Term (months)<input type="number" min={0} className="input" value={form.leaseTermMonths} onChange={e => setForm(f => ({ ...f, leaseTermMonths: e.target.value }))} /></label>
              <label className="label">Monthly rent (₦)<input type="number" min={0} className="input" value={form.monthlyRent} onChange={e => setForm(f => ({ ...f, monthlyRent: e.target.value }))} /></label>
              <label className="label sm:col-span-2">Lease status
                <select className="select" value={form.leaseStatus} onChange={e => setForm(f => ({ ...f, leaseStatus: e.target.value }))}>
                  {['active', 'holding_over', 'renewed', 'terminated'].map(s => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
                </select></label>
              <label className="label sm:col-span-2">Notes<textarea className="input" rows={2} value={form.leaseNotes} onChange={e => setForm(f => ({ ...f, leaseNotes: e.target.value }))} /></label>
            </div>
            {saveError && <p role="alert" className="text-sm text-red-600">{saveError}</p>}
            <div className="flex justify-end gap-2">
              <button className="btn-secondary" onClick={() => setEditing(null)}>Cancel</button>
              <button className="btn-primary" disabled={saving} onClick={() => void save()}>{saving ? 'Saving…' : 'Save lease'}</button>
            </div>
          </div>
        </AppOverlay>
      )}
    </div>
  );
}

export function StackingPlan({ allSites = false, selectedSiteId, embedded = false, onSelect }: { allSites?: boolean; selectedSiteId?: string; embedded?: boolean; onSelect?: (id: string) => void }) {
  const scopeSite = useScopeSiteId();
  const { sites, propertyUnits, tenants } = useStore();
  const siteId = selectedSiteId ?? (allSites ? undefined : scopeSite);
  const [mode, setMode] = useState<'occupancy' | 'expiry'>('occupancy');
  const [hovered, setHovered] = useState<string | null>(null);
  const grouped = useMemo(() => {
    const units = propertyUnits.filter(u => !siteId || u.site_id === siteId);
    const floors = new Map<string, typeof units>();
    units.forEach(u => { const f = `${allSites && !siteId ? siteName(sites, u.site_id) + ' · ' : ''}${u.floor || 'Unassigned'}`; floors.set(f, [...(floors.get(f) ?? []), u]); });
    return [...floors.entries()].sort((a, b) => b[0].localeCompare(a[0], undefined, { numeric: true }));
  }, [propertyUnits, siteId, allSites, sites]);

  return (
    <div className="space-y-5">
      {!embedded && <PageHead title="Stacking plan" sub={allSites ? 'Floor-by-floor occupancy across the portfolio' : `${siteName(sites, siteId ?? '')} · floor-by-floor occupancy`} />}
      <div className="flex flex-wrap justify-between items-center gap-2"><div><h3 className="font-bold">Stacking plan</h3><p className="card-sub">Select a space to view its tenant · areas reflect registered units</p></div><div className="flex gap-1">{(['occupancy', 'expiry'] as const).map(m => <button key={m} className={`chip ${mode === m ? 'active' : ''}`} onClick={() => setMode(m)}>{m === 'occupancy' ? 'Occupancy' : 'Lease expiry'}</button>)}</div></div>
      {grouped.length === 0 ? <Empty text="No units registered yet — add them in the tenancy registry." /> : (
        <div className="space-y-3">
          {grouped.map(([floor, units]) => (
            <div key={floor} className="card p-4">
              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <span className="text-xs font-bold w-24 flex-shrink-0" style={{ color: 'var(--gh-text-2)' }}>{floor}</span>
                <div className="flex flex-wrap gap-2 flex-1">
                  {units.map(u => {
                    const tenant = u.current_tenant_id ? tenants.find(t => t.id === u.current_tenant_id) : undefined;
                    const d = tenant ? leaseDaysLeft(tenant) : null;
                    const tone = !u.current_tenant_id ? 'border-dashed border-slate-300 bg-slate-50 text-slate-400'
                      : mode === 'expiry' && d !== null && d < 120 ? 'border-red-300 bg-red-50 text-red-800'
                      : 'border-emerald-300 bg-emerald-50 text-emerald-900';
                    return (
                      <button type="button" key={u.id} onClick={() => { if (tenant) onSelect?.(tenant.id); }} onMouseEnter={() => setHovered(tenant?.id ?? null)} onMouseLeave={() => setHovered(null)} onFocus={() => setHovered(tenant?.id ?? null)} onBlur={() => setHovered(null)} style={{ flexGrow: u.area_sqm || 1, flexBasis: 100, opacity: hovered && tenant?.id !== hovered ? 0.5 : 1 }} className={`text-left min-w-0 rounded-xl border px-3 py-2 ${tone}`} title={tenant ? `${tenant.name} · expires ${tenant.leaseExpiry ?? '—'}` : 'Vacant'}>
                        <p className="text-[11px] font-bold leading-tight">{u.label}</p>
                        <p className="text-[10px] leading-tight mt-0.5 truncate max-w-[140px]">{u.current_tenant_id ? (u.occupant_label || tenant?.name || 'Occupied') : 'Vacant'}{u.area_sqm ? ` · ${u.area_sqm}m²` : ''}</p>
                        {d !== null && d < 120 && <p className="text-[10px] font-semibold mt-0.5">{d < 0 ? 'expired' : `${d}d left`}</p>}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ))}
          <div className="flex flex-wrap gap-4 text-[11px]" style={{ color: 'var(--gh-muted)' }}>
            <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded border border-emerald-300 bg-emerald-50" /> Occupied</span>
            <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded border border-dashed border-slate-300 bg-slate-50" /> Vacant</span>
            <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded border border-red-300 bg-red-50" /> Expiring &lt;90d</span>
          </div>
        </div>
      )}
    </div>
  );
}
