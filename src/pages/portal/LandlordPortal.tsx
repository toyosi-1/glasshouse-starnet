import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowDown, ArrowUp, Building2, FileBarChart, KeyRound, ShieldCheck, TrendingUp } from 'lucide-react';
import { useStore } from '../../store/useStore';
import { PageHead, Kpi, Empty } from './portalShared';
import { siteName, useScopeSiteId, useSiteLeasing, leaseDaysLeft, periodLabel, prevPeriod } from './portalUtils';
import { formatCurrency, formatDate } from '../../utils/helpers';
import LogFaultDialog from '../../components/shared/LogFaultDialog';

export default function LandlordPortal() {
  const siteId = useScopeSiteId();
  const { sites, landlordPacks, packItems, packSections, faultReports } = useStore();
  const lease = useSiteLeasing(siteId);
  const navigate = useNavigate();
  const [showFault, setShowFault] = useState(false);

  const openFaults = faultReports.filter(f => f.siteId === siteId && f.status !== 'resolved');
  const lastPeriod = prevPeriod();
  const pack = landlordPacks.find(p => p.siteId === siteId && p.period === lastPeriod) ?? landlordPacks.find(p => p.siteId === siteId);
  const packDone = pack ? packItems.filter(i => i.period === pack.period && i.siteId === siteId && i.status === 'approved').length : 0;
  const packTotal = packSections.filter(s => s.siteId === siteId && s.enabled).length;
  const noi = lease.income - lease.spend;

  return (
    <div className="space-y-5">
      <PageHead title="Landlord dashboard" sub={`${siteName(sites, siteId ?? '')} · income, occupancy and building performance`}>
        <button className="btn-secondary" onClick={() => navigate('/landlord/pack')}><FileBarChart size={14} /> Monthly pack</button>
        <button className="btn-primary" onClick={() => setShowFault(true)}><AlertTriangle size={14} /> Report a fault</button>
      </PageHead>

      <div className="kpi-grid">
        <Kpi color="green" icon={<TrendingUp size={14} />} label="Net operating income" value={formatCurrency(noi)} sub={noi >= 0 ? <><ArrowUp size={10} /> income {formatCurrency(lease.income)}</> : <><ArrowDown size={10} /> spend {formatCurrency(lease.spend)}</>} />
        <Kpi color="acc" icon={<KeyRound size={14} />} label="Occupancy" value={`${lease.occupancyPct}%`} sub={<>{lease.total - lease.occupied || lease.vacant.length} unit{lease.vacant.length === 1 ? '' : 's'} vacant</>} />
        <Kpi color="amber" icon={<Building2 size={14} />} label="Rent roll / mo" value={formatCurrency(lease.monthlyRent)} sub={<>{lease.tenants.length} active tenanc{lease.tenants.length === 1 ? 'y' : 'ies'}</>} />
        <Kpi color={lease.arrears > 0 ? 'red' : 'green'} icon={<ShieldCheck size={14} />} label="Arrears" value={formatCurrency(lease.arrears)} sub={lease.arrears > 0 ? 'service charge outstanding' : 'all clear'} />
        <Kpi color="blue" icon={<FileBarChart size={14} />} label={`Pack · ${pack ? periodLabel(pack.period) : '—'}`} value={pack ? `${packDone}/${packTotal}` : '—'} sub={pack?.status === 'issued' ? 'issued' : 'sections approved'} />
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <div className="card p-5">
          <div className="card-hd"><div><p className="card-title">Leases expiring soon</p><p className="card-sub">Next 120 days — renewal action required</p></div>
            <button className="btn-secondary !min-h-0 !py-1 text-xs" onClick={() => navigate('/landlord/leasing')}>Leasing</button></div>
          {lease.expiring.length === 0 ? <p className="text-sm mt-4" style={{ color: 'var(--gh-muted)' }}>No leases expiring within 120 days.</p> : (
            <ul className="mt-3 space-y-2.5">
              {lease.expiring.slice(0, 6).map(t => {
                const d = leaseDaysLeft(t) ?? 0;
                return (
                  <li key={t.id} className="flex items-center justify-between gap-3 text-sm">
                    <div className="min-w-0"><p className="truncate font-medium" style={{ color: 'var(--gh-text)' }}>{t.name}</p>
                      <p className="text-[11px]" style={{ color: 'var(--gh-muted)' }}>{t.unit} · expires {t.leaseExpiry ? formatDate(t.leaseExpiry) : '—'}</p></div>
                    <span className={`kpi-chip ${d < 45 ? 'bg-red-50 text-red-700 border-red-200' : 'bg-amber-50 text-amber-700 border-amber-200'}`}>{d < 0 ? 'expired' : `${d}d`}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        <div className="card p-5">
          <div className="card-hd"><div><p className="card-title">Building requests</p><p className="card-sub">Open faults &amp; works at your property</p></div>
            <button className="btn-secondary !min-h-0 !py-1 text-xs" onClick={() => navigate('/landlord/requests')}>My requests</button></div>
          {openFaults.length === 0 ? <p className="text-sm mt-4" style={{ color: 'var(--gh-muted)' }}>No open faults at this property.</p> : (
            <ul className="mt-3 space-y-2.5">
              {openFaults.slice(0, 6).map(f => (
                <li key={f.id} className="flex items-center justify-between gap-3 text-sm">
                  <div className="min-w-0"><p className="truncate font-medium" style={{ color: 'var(--gh-text)' }}>{f.title}</p>
                    <p className="text-[11px]" style={{ color: 'var(--gh-muted)' }}>{f.faultNumber} · {f.location ?? f.category}</p></div>
                  <span className={`kpi-chip ${f.priority === 'critical' || f.priority === 'high' ? 'bg-red-50 text-red-700 border-red-200' : 'bg-slate-50 text-slate-600 border-slate-200'}`}>{f.status.replace('_', ' ')}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      {showFault && <LogFaultDialog siteId={siteId} onClose={() => setShowFault(false)} />}
    </div>
  );
}

export function LandlordRisk() {
  const siteId = useScopeSiteId();
  const { sites, insurancePolicies, incidents, faultReports, tenants } = useStore();
  const lease = useSiteLeasing(siteId);
  const site = sites.find(s => s.id === siteId);

  const risks = useMemo(() => {
    const rows: { area: string; level: 'low' | 'medium' | 'high'; detail: string }[] = [];
    const expired = insurancePolicies.filter(p => p.siteId === siteId && p.expiryDate && new Date(p.expiryDate) < new Date());
    const expiringSoon = insurancePolicies.filter(p => p.siteId === siteId && p.expiryDate && leaseDaysLeft({ leaseExpiry: p.expiryDate } as never)! <= 30 && new Date(p.expiryDate) >= new Date());
    if (expired.length) rows.push({ area: 'Insurance', level: 'high', detail: `${expired.length} polic${expired.length === 1 ? 'y' : 'ies'} expired — ${expired.map(p => p.insurer).join(', ')}` });
    if (expiringSoon.length) rows.push({ area: 'Insurance', level: 'medium', detail: `${expiringSoon.length} policies expire within 30 days` });
    const openIncidents = incidents.filter(i => i.siteId === siteId && i.status !== 'closed' && i.status !== 'resolved');
    if (openIncidents.length) rows.push({ area: 'Incidents', level: openIncidents.length > 2 ? 'high' : 'medium', detail: `${openIncidents.length} open incident${openIncidents.length === 1 ? '' : 's'}` });
    const crit = faultReports.filter(f => f.siteId === siteId && f.status !== 'resolved' && (f.priority === 'critical' || f.priority === 'high'));
    if (crit.length) rows.push({ area: 'Maintenance', level: 'high', detail: `${crit.length} high-priority fault${crit.length === 1 ? '' : 's'} unresolved` });
    const overdue = tenants.filter(t => t.siteId === siteId && t.status === 'overdue');
    if (overdue.length) rows.push({ area: 'Arrears', level: 'medium', detail: `${overdue.map(t => t.name).join(', ')} — rent overdue` });
    if (lease.vacant.length) rows.push({ area: 'Vacancy', level: 'medium', detail: `${lease.vacant.length} unit${lease.vacant.length === 1 ? '' : 's'} vacant — ${lease.vacant.map(u => u.label).join(', ')}` });
    if (!rows.length) rows.push({ area: 'Overall', level: 'low', detail: 'No material risks flagged for this property.' });
    return rows;
  }, [siteId, insurancePolicies, incidents, faultReports, tenants, lease.vacant]);

  const lvl = { low: 'bg-emerald-50 text-emerald-700 border-emerald-200', medium: 'bg-amber-50 text-amber-700 border-amber-200', high: 'bg-red-50 text-red-700 border-red-200' };
  return (
    <div className="space-y-5">
      <PageHead title="Risk &amp; compliance" sub={`${site?.name ?? ''} · insurance, incidents, arrears and vacancy exposure`} />
      <div className="kpi-grid">
        <Kpi color="red" icon={<AlertTriangle size={14} />} label="High risks" value={risks.filter(r => r.level === 'high').length} />
        <Kpi color="amber" icon={<ShieldCheck size={14} />} label="Medium" value={risks.filter(r => r.level === 'medium').length} />
        <Kpi color="green" icon={<ShieldCheck size={14} />} label="Insured value" value={formatCurrency(insurancePolicies.filter(p => p.siteId === siteId).reduce((s, p) => s + p.sumInsured, 0))} />
      </div>
      <div className="tbl-wrap card"><table className="w-full">
        <thead><tr><th className="table-header rounded-tl-2xl">Area</th><th className="table-header">Risk level</th><th className="table-header rounded-tr-2xl">Detail</th></tr></thead>
        <tbody>{risks.map((r, i) => (
          <tr key={i} className="table-row"><td className="table-cell font-medium text-sm">{r.area}</td>
            <td className="table-cell"><span className={`kpi-chip ${lvl[r.level]}`}>{r.level}</span></td>
            <td className="table-cell text-sm" style={{ color: 'var(--gh-text-2)' }}>{r.detail}</td></tr>
        ))}</tbody>
      </table></div>
    </div>
  );
}

export function LandlordPackView({ allSites = false }: { allSites?: boolean }) {
  const scopeSite = useScopeSiteId();
  const { sites, landlordPacks, packItems, packSections } = useStore();
  const packs = landlordPacks.filter(p => allSites || p.siteId === scopeSite).sort((a, b) => b.period.localeCompare(a.period));
  return (
    <div className="space-y-5">
      <PageHead title="Monthly landlord pack" sub="Compiled monthly reporting — sections approved by each department" />
      {packs.length === 0 ? <Empty text="No packs compiled yet. Packs appear once the first monthly cycle is assembled." /> : (
        <div className="space-y-4">
          {packs.map(pack => {
            const items = packItems.filter(i => i.siteId === pack.siteId && i.period === pack.period);
            const sections = packSections.filter(s => s.siteId === pack.siteId && s.enabled).sort((a, b) => a.sort - b.sort);
            const approved = items.filter(i => i.status === 'approved').length;
            return (
              <div key={pack.id} className="card p-5">
                <div className="card-hd">
                  <div><p className="card-title">{periodLabel(pack.period)} pack{allSites ? ` — ${siteName(sites, pack.siteId)}` : ''}</p>
                    <p className="card-sub">{approved}/{sections.length} sections approved{pack.issuedAt ? ` · issued ${formatDate(pack.issuedAt)}` : ''}</p></div>
                  <span className={`kpi-chip ${pack.status === 'issued' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : pack.status === 'ready' ? 'bg-amber-50 text-amber-700 border-amber-200' : 'bg-slate-50 text-slate-600 border-slate-200'}`}>{pack.status}</span>
                </div>
                <ul className="mt-3 space-y-2">
                  {sections.map(s => {
                    const item = items.find(i => i.sectionId === s.id);
                    const st = item?.status ?? 'pending';
                    return (
                      <li key={s.id} className="flex items-center justify-between gap-3 text-sm">
                        <div className="min-w-0"><p className="font-medium" style={{ color: 'var(--gh-text)' }}>{s.label}</p>
                          {item?.note && <p className="text-[11px] truncate" style={{ color: 'var(--gh-muted)' }}>{item.note}</p>}</div>
                        <span className={`kpi-chip ${st === 'approved' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : st === 'submitted' ? 'bg-blue-50 text-blue-700 border-blue-200' : 'bg-slate-50 text-slate-500 border-slate-200'}`}>{st}</span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
