import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, FileBarChart, Plus, Scale, ShieldCheck, Trash2 } from 'lucide-react';
import { useStore } from '../../store/useStore';
import { useAuth } from '../../lib/AuthContext';
import { PageHead, Kpi, Empty } from './portalShared';
import { siteName, useScopeSiteId, leaseDaysLeft, currentPeriod } from './portalUtils';
import { formatCurrency, formatDate } from '../../utils/helpers';
import AppOverlay from '../../components/shared/AppOverlay';
import type { InsurancePolicy, Tenant } from '../../types';

const POLICY_TYPES: InsurancePolicy['policyType'][] = ['property', 'public_liability', 'contents', 'employers_liability', 'terrorism', 'engineering', 'other'];

export default function LegalDashboard() {
  const siteId = useScopeSiteId();
  const { sites, tenants, insurancePolicies, packItems, landlordPacks } = useStore();
  const navigate = useNavigate();
  const siteTenants = tenants.filter(t => !siteId || t.siteId === siteId);
  const policies = insurancePolicies.filter(p => !siteId || p.siteId === siteId);
  const expiringPolicies = policies.filter(p => p.expiryDate && leaseDaysLeft({ leaseExpiry: p.expiryDate } as Tenant)! <= 60);
  const expiringLeases = siteTenants.filter(t => { const d = leaseDaysLeft(t); return d !== null && d <= 90; });
  const openClaims = policies.filter(p => p.claimsStatus === 'open');
  const period = currentPeriod();
  const pendingPack = packItems.filter(i => i.period === period && i.status === 'pending').length;
  const latestPack = landlordPacks.filter(p => !siteId || p.siteId === siteId).sort((a, b) => b.period.localeCompare(a.period))[0];

  return (
    <div className="space-y-5">
      <PageHead title="Legal &amp; compliance" sub={`${siteName(sites, siteId ?? '')} · insurance register, leases and landlord pack`}>
        <button className="btn-secondary" onClick={() => navigate('/legal/insurance')}><ShieldCheck size={14} /> Insurance register</button>
        <button className="btn-primary" onClick={() => navigate('/legal/landlord-pack')}><FileBarChart size={14} /> Landlord pack</button>
      </PageHead>

      <div className="kpi-grid">
        <Kpi color="green" icon={<ShieldCheck size={14} />} label="Policies on register" value={policies.length} sub={<>{formatCurrency(policies.reduce((s, p) => s + p.sumInsured, 0))} insured</>} />
        <Kpi color={expiringPolicies.length ? 'amber' : 'green'} icon={<AlertTriangle size={14} />} label="Expiring ≤60d" value={expiringPolicies.length} sub={expiringPolicies[0]?.expiryDate ? `next: ${formatDate(expiringPolicies[0].expiryDate)}` : 'none'} />
        <Kpi color={openClaims.length ? 'red' : 'green'} icon={<Scale size={14} />} label="Open claims" value={openClaims.length} />
        <Kpi color={expiringLeases.length ? 'amber' : 'green'} icon={<FileBarChart size={14} />} label="Leases expiring ≤90d" value={expiringLeases.length} />
        <Kpi color="blue" icon={<FileBarChart size={14} />} label="Pack sections pending" value={pendingPack} sub={latestPack ? `latest: ${latestPack.status}` : 'no packs yet'} />
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <div className="card p-5">
          <div className="card-hd"><div><p className="card-title">Insurance renewals</p><p className="card-sub">Policies expiring within 60 days</p></div>
            <button className="btn-secondary !min-h-0 !py-1 text-xs" onClick={() => navigate('/legal/insurance')}>Register</button></div>
          {expiringPolicies.length === 0 ? <p className="text-sm mt-4" style={{ color: 'var(--gh-muted)' }}>No renewals due within 60 days.</p> : (
            <ul className="mt-3 space-y-2.5">{expiringPolicies.map(p => (
              <li key={p.id} className="flex items-center justify-between gap-3 text-sm">
                <div className="min-w-0"><p className="truncate font-medium" style={{ color: 'var(--gh-text)' }}>{p.insurer} · {p.policyType.replace(/_/g, ' ')}</p>
                  <p className="text-[11px]" style={{ color: 'var(--gh-muted)' }}>{p.policyNumber} · expires {p.expiryDate ? formatDate(p.expiryDate) : '—'}</p></div>
                <span className="kpi-chip bg-amber-50 text-amber-700 border-amber-200">{(() => { const d2 = p.expiryDate ? leaseDaysLeft({ leaseExpiry: p.expiryDate } as Tenant) : null; return d2 === null ? '—' : d2 < 0 ? 'expired' : `${d2}d`; })()}</span>
              </li>))}
            </ul>
          )}
        </div>
        <div className="card p-5">
          <div className="card-hd"><div><p className="card-title">Lease actions</p><p className="card-sub">Expiring tenancies needing renewal paperwork</p></div>
            <button className="btn-secondary !min-h-0 !py-1 text-xs" onClick={() => navigate('/legal/leases')}>Leases</button></div>
          {expiringLeases.length === 0 ? <p className="text-sm mt-4" style={{ color: 'var(--gh-muted)' }}>No leases expiring within 90 days.</p> : (
            <ul className="mt-3 space-y-2.5">{expiringLeases.map(t => (
              <li key={t.id} className="flex items-center justify-between gap-3 text-sm">
                <div className="min-w-0"><p className="truncate font-medium" style={{ color: 'var(--gh-text)' }}>{t.name}</p>
                  <p className="text-[11px]" style={{ color: 'var(--gh-muted)' }}>{t.unit} · expires {t.leaseExpiry ? formatDate(t.leaseExpiry) : '—'}</p></div>
                <span className="kpi-chip bg-amber-50 text-amber-700 border-amber-200">{(leaseDaysLeft(t) ?? 0) < 0 ? 'expired' : `${leaseDaysLeft(t)}d`}</span>
              </li>))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

export function InsuranceRegister() {
  const siteId = useScopeSiteId();
  const { appUser } = useAuth();
  const { sites, tenants, insurancePolicies, saveInsurance, deleteInsurance } = useStore();
  const canEdit = appUser?.role !== 'landlord' && appUser?.role !== 'tenant';
  const policies = insurancePolicies.filter(p => !siteId || p.siteId === siteId).sort((a, b) => (a.expiryDate ?? '9999').localeCompare(b.expiryDate ?? '9999'));
  const [editing, setEditing] = useState<InsurancePolicy | 'new' | null>(null);
  const blank = { siteId: siteId ?? '', unitLabel: '', insuredParty: '', insurer: '', broker: '', policyType: 'property' as InsurancePolicy['policyType'], policyNumber: '', premium: '', sumInsured: '', startDate: '', expiryDate: '', claimsStatus: 'none' as InsurancePolicy['claimsStatus'], notes: '', tenantId: '' };
  const [form, setForm] = useState(blank);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  const openEdit = (p: InsurancePolicy | 'new') => {
    setEditing(p); setErr('');
    setForm(p === 'new' ? { ...blank, siteId: siteId ?? '' } : {
      siteId: p.siteId, unitLabel: p.unitLabel, insuredParty: p.insuredParty, insurer: p.insurer, broker: p.broker,
      policyType: p.policyType, policyNumber: p.policyNumber, premium: String(p.premium), sumInsured: String(p.sumInsured),
      startDate: p.startDate ?? '', expiryDate: p.expiryDate ?? '', claimsStatus: p.claimsStatus, notes: p.notes, tenantId: p.tenantId ?? '',
    });
  };
  const save = async () => {
    if (!form.insurer.trim()) { setErr('Insurer is required.'); return; }
    setSaving(true); setErr('');
    try {
      await saveInsurance({
        ...(editing !== 'new' ? { id: (editing as InsurancePolicy).id } : {}),
        siteId: form.siteId, unitLabel: form.unitLabel.trim(), insuredParty: form.insuredParty.trim(), insurer: form.insurer.trim(),
        broker: form.broker.trim(), policyType: form.policyType, policyNumber: form.policyNumber.trim(),
        premium: Number(form.premium) || 0, sumInsured: Number(form.sumInsured) || 0,
        startDate: form.startDate || undefined, expiryDate: form.expiryDate || undefined,
        claimsStatus: form.claimsStatus, notes: form.notes.trim(), tenantId: form.tenantId || undefined,
      });
      setEditing(null);
    } catch (e) { setErr((e as Error).message); } finally { setSaving(false); }
  };

  return (
    <div className="space-y-5">
      <PageHead title="Insurance register" sub={`${siteName(sites, siteId ?? '')} · insurer, broker, premium, sum insured and expiry tracking`}>
        {canEdit && <button className="btn-primary" onClick={() => openEdit('new')}><Plus size={14} /> Add policy</button>}
      </PageHead>

      {policies.length === 0 ? <Empty text="No policies on the register yet." /> : (
        <div className="tbl-wrap card"><table className="w-full">
          <thead><tr>
            <th className="table-header rounded-tl-2xl">Insured party</th><th className="table-header">Insurer</th><th className="table-header">Broker</th>
            <th className="table-header">Type</th><th className="table-header">Policy #</th><th className="table-header">Premium</th>
            <th className="table-header">Sum insured</th><th className="table-header">Expiry</th><th className="table-header">Claims</th>
            {canEdit && <th className="table-header rounded-tr-2xl" />}
          </tr></thead>
          <tbody>{policies.map(p => {
            const d = p.expiryDate ? leaseDaysLeft({ leaseExpiry: p.expiryDate } as never) : null;
            return (
              <tr key={p.id} className="table-row">
                <td className="table-cell"><p className="font-medium text-sm" style={{ color: 'var(--gh-text)' }}>{p.insuredParty || '—'}</p>
                  <p className="text-[11px]" style={{ color: 'var(--gh-muted)' }}>{p.unitLabel}</p></td>
                <td className="table-cell text-sm">{p.insurer}</td>
                <td className="table-cell text-xs">{p.broker || '—'}</td>
                <td className="table-cell text-xs">{p.policyType.replace(/_/g, ' ')}</td>
                <td className="table-cell text-xs whitespace-nowrap">{p.policyNumber || '—'}</td>
                <td className="table-cell text-sm whitespace-nowrap">{formatCurrency(p.premium)}</td>
                <td className="table-cell text-sm whitespace-nowrap">{formatCurrency(p.sumInsured)}</td>
                <td className="table-cell text-xs whitespace-nowrap">{p.expiryDate ? formatDate(p.expiryDate) : '—'}
                  {d !== null && d <= 60 && <span className={`ml-1.5 kpi-chip !py-0 !px-1.5 text-[10px] ${d < 0 ? 'bg-red-50 text-red-700 border-red-200' : 'bg-amber-50 text-amber-700 border-amber-200'}`}>{d < 0 ? 'expired' : `${d}d`}</span>}</td>
                <td className="table-cell"><span className={`kpi-chip ${p.claimsStatus === 'open' ? 'bg-red-50 text-red-700 border-red-200' : 'bg-slate-50 text-slate-500 border-slate-200'}`}>{p.claimsStatus}</span></td>
                {canEdit && <td className="table-cell whitespace-nowrap">
                  <button className="btn-secondary !min-h-0 !py-1 !px-2.5 text-xs" onClick={() => openEdit(p)}>Edit</button>
                  <button className="btn-secondary !min-h-0 !py-1 !px-2 ml-1 text-xs" aria-label={`Delete ${p.insurer} policy`} onClick={() => { if (confirm(`Delete the ${p.insurer} policy?`)) void deleteInsurance(p.id); }}><Trash2 size={12} /></button>
                </td>}
              </tr>
            );
          })}</tbody>
        </table></div>
      )}

      {editing && (
        <AppOverlay aria-labelledby="ins-title">
          <div className="card p-6 w-full max-w-xl space-y-4">
            <div><p className="card-title" id="ins-title">{editing === 'new' ? 'Add policy' : `Edit policy — ${(editing as InsurancePolicy).insurer}`}</p>
              <p className="card-sub">Feeds expiry reminders, the risk view and the landlord pack</p></div>
            {err && <div className="warn-banner">{err}</div>}
            <div className="grid grid-cols-2 gap-3">
              <label className="label">Insured party<input className="input" value={form.insuredParty} onChange={e => setForm(f => ({ ...f, insuredParty: e.target.value }))} /></label>
              <label className="label">Unit / scope<input className="input" placeholder="Whole building, Suite 201…" value={form.unitLabel} onChange={e => setForm(f => ({ ...f, unitLabel: e.target.value }))} /></label>
              <label className="label">Insurer <span className="req">*</span><input className="input" value={form.insurer} onChange={e => setForm(f => ({ ...f, insurer: e.target.value }))} /></label>
              <label className="label">Broker<input className="input" value={form.broker} onChange={e => setForm(f => ({ ...f, broker: e.target.value }))} /></label>
              <label className="label">Type<select className="select" value={form.policyType} onChange={e => setForm(f => ({ ...f, policyType: e.target.value as InsurancePolicy['policyType'] }))}>
                {POLICY_TYPES.map(t => <option key={t} value={t}>{t.replace(/_/g, ' ')}</option>)}</select></label>
              <label className="label">Policy number<input className="input" value={form.policyNumber} onChange={e => setForm(f => ({ ...f, policyNumber: e.target.value }))} /></label>
              <label className="label">Premium (₦)<input type="number" min={0} className="input" value={form.premium} onChange={e => setForm(f => ({ ...f, premium: e.target.value }))} /></label>
              <label className="label">Sum insured (₦)<input type="number" min={0} className="input" value={form.sumInsured} onChange={e => setForm(f => ({ ...f, sumInsured: e.target.value }))} /></label>
              <label className="label">Start<input type="date" className="input" value={form.startDate} onChange={e => setForm(f => ({ ...f, startDate: e.target.value }))} /></label>
              <label className="label">Expiry<input type="date" className="input" value={form.expiryDate} onChange={e => setForm(f => ({ ...f, expiryDate: e.target.value }))} /></label>
              <label className="label">Linked tenant<select className="select" value={form.tenantId} onChange={e => setForm(f => ({ ...f, tenantId: e.target.value }))}>
                <option value="">Building / landlord</option>
                {tenants.filter(t => t.siteId === form.siteId).map(t => <option key={t.id} value={t.id}>{t.name} — {t.unit}</option>)}
              </select></label>
              <label className="label">Claims status<select className="select" value={form.claimsStatus} onChange={e => setForm(f => ({ ...f, claimsStatus: e.target.value as InsurancePolicy['claimsStatus'] }))}>
                {['none', 'open', 'settled'].map(s => <option key={s} value={s}>{s}</option>)}</select></label>
              <label className="label col-span-2">Notes<textarea className="input" rows={2} value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} /></label>
            </div>
            <div className="flex justify-end gap-2">
              <button className="btn-secondary" onClick={() => setEditing(null)}>Cancel</button>
              <button className="btn-primary" disabled={saving} onClick={() => void save()}>{saving ? 'Saving…' : 'Save policy'}</button>
            </div>
          </div>
        </AppOverlay>
      )}
    </div>
  );
}
