import { useMemo, useState } from 'react';
import { Building2, KeyRound } from 'lucide-react';
import { useStore } from '../../store/useStore';
import { useAuth } from '../../lib/AuthContext';
import { PageHead, Kpi, Empty } from './portalShared';
import { siteName, useScopeSiteId, leaseDaysLeft, useSiteLeasing } from './portalUtils';

import { formatCurrency, formatDate } from '../../utils/helpers';
import AppOverlay from '../../components/shared/AppOverlay';
import type { Tenant } from '../../types';

const CAN_EDIT = new Set(['legal', 'finance', 'admin', 'md']);

export function LeaseRegistry({ allSites = false }: { allSites?: boolean }) {
  const scopeSite = useScopeSiteId();
  const { appUser } = useAuth();
  const { sites, updateTenant } = useStore();
  const siteId = allSites ? undefined : scopeSite;
  const lease = useSiteLeasing(siteId);
  const canEdit = CAN_EDIT.has(appUser?.role ?? '');
  const [tab, setTab] = useState<'registry' | 'vacancy' | 'expiring'>('registry');
  const [editing, setEditing] = useState<Tenant | null>(null);
  const [form, setForm] = useState({ leaseStart: '', leaseExpiry: '', breakDate: '', rentReviewDate: '', leaseTermMonths: '', leaseStatus: 'active', leaseNotes: '', monthlyRent: '' });
  const [saving, setSaving] = useState(false);

  const openEdit = (t: Tenant) => {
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
    } finally { setSaving(false); }
  };

  const vacant = lease.units.filter(u => !u.current_tenant_id);
  const expiring = lease.expiring;

  return (
    <div className="space-y-5">
      <PageHead title="Occupancy &amp; leases" sub={allSites ? 'Portfolio lease registry, vacancy and renewals' : `${siteName(sites, siteId ?? '')} · lease registry, vacancy and renewals`}>
        {(['registry', 'vacancy', 'expiring'] as const).map(t => (
          <button key={t} className={`chip ${tab === t ? 'active' : ''}`} onClick={() => setTab(t)}>{t === 'registry' ? 'Lease registry' : t === 'vacancy' ? 'Vacancy schedule' : 'Expiring leases'}</button>
        ))}
      </PageHead>

      <div className="kpi-grid">
        <Kpi color="acc" icon={<Building2 size={14} />} label="Units" value={lease.total || lease.tenants.length} sub={<>{lease.occupied || lease.tenants.length} occupied</>} />
        <Kpi color="green" icon={<KeyRound size={14} />} label="Occupancy" value={`${lease.occupancyPct}%`} />
        <Kpi color="amber" icon={<KeyRound size={14} />} label="Vacant" value={vacant.length} sub={vacant.length ? <span style={{ color: 'var(--amber)' }}>{vacant.map(u => u.label).join(', ')}</span> : 'none'} />
        <Kpi color="red" icon={<KeyRound size={14} />} label="Expiring ≤120d" value={expiring.length} />
      </div>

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
            <div className="grid grid-cols-2 gap-3">
              <label className="label">Lease start<input type="date" className="input" value={form.leaseStart} onChange={e => setForm(f => ({ ...f, leaseStart: e.target.value }))} /></label>
              <label className="label">Expiry<input type="date" className="input" value={form.leaseExpiry} onChange={e => setForm(f => ({ ...f, leaseExpiry: e.target.value }))} /></label>
              <label className="label">Break date<input type="date" className="input" value={form.breakDate} onChange={e => setForm(f => ({ ...f, breakDate: e.target.value }))} /></label>
              <label className="label">Rent review<input type="date" className="input" value={form.rentReviewDate} onChange={e => setForm(f => ({ ...f, rentReviewDate: e.target.value }))} /></label>
              <label className="label">Term (months)<input type="number" min={0} className="input" value={form.leaseTermMonths} onChange={e => setForm(f => ({ ...f, leaseTermMonths: e.target.value }))} /></label>
              <label className="label">Monthly rent (₦)<input type="number" min={0} className="input" value={form.monthlyRent} onChange={e => setForm(f => ({ ...f, monthlyRent: e.target.value }))} /></label>
              <label className="label col-span-2">Lease status
                <select className="select" value={form.leaseStatus} onChange={e => setForm(f => ({ ...f, leaseStatus: e.target.value }))}>
                  {['active', 'holding_over', 'renewed', 'terminated'].map(s => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
                </select></label>
              <label className="label col-span-2">Notes<textarea className="input" rows={2} value={form.leaseNotes} onChange={e => setForm(f => ({ ...f, leaseNotes: e.target.value }))} /></label>
            </div>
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

export function StackingPlan({ allSites = false }: { allSites?: boolean }) {
  const scopeSite = useScopeSiteId();
  const { sites, propertyUnits, tenants } = useStore();
  const siteId = allSites ? undefined : scopeSite;
  const grouped = useMemo(() => {
    const units = propertyUnits.filter(u => !siteId || u.site_id === siteId);
    const floors = new Map<string, typeof units>();
    units.forEach(u => { const f = u.floor || 'Unassigned'; floors.set(f, [...(floors.get(f) ?? []), u]); });
    return [...floors.entries()].sort((a, b) => b[0].localeCompare(a[0], undefined, { numeric: true }));
  }, [propertyUnits, siteId]);

  return (
    <div className="space-y-5">
      <PageHead title="Stacking plan" sub={allSites ? 'Floor-by-floor occupancy across the portfolio' : `${siteName(sites, siteId ?? '')} · floor-by-floor occupancy`} />
      {grouped.length === 0 ? <Empty text="No units registered yet — add them in the tenancy registry." /> : (
        <div className="space-y-3">
          {grouped.map(([floor, units]) => (
            <div key={floor} className="card p-4">
              <div className="flex items-center gap-3">
                <span className="text-xs font-bold w-24 flex-shrink-0" style={{ color: 'var(--gh-text-2)' }}>{floor}</span>
                <div className="flex flex-wrap gap-2 flex-1">
                  {units.map(u => {
                    const tenant = u.current_tenant_id ? tenants.find(t => t.id === u.current_tenant_id) : undefined;
                    const d = tenant ? leaseDaysLeft(tenant) : null;
                    const tone = !u.current_tenant_id ? 'border-dashed border-slate-300 bg-slate-50 text-slate-400'
                      : d !== null && d < 90 ? 'border-red-300 bg-red-50 text-red-800'
                      : 'border-emerald-300 bg-emerald-50 text-emerald-900';
                    return (
                      <div key={u.id} className={`rounded-xl border px-3 py-2 min-w-[120px] ${tone}`} title={tenant ? `${tenant.name} · expires ${tenant.leaseExpiry ?? '—'}` : 'Vacant'}>
                        <p className="text-[11px] font-bold leading-tight">{u.label}</p>
                        <p className="text-[10px] leading-tight mt-0.5 truncate max-w-[140px]">{u.current_tenant_id ? (u.occupant_label || tenant?.name || 'Occupied') : 'Vacant'}{u.area_sqm ? ` · ${u.area_sqm}m²` : ''}</p>
                        {d !== null && d < 120 && <p className="text-[10px] font-semibold mt-0.5">{d < 0 ? 'expired' : `${d}d left`}</p>}
                      </div>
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
