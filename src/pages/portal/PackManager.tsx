import { useMemo, useState } from 'react';
import { CheckCircle, FileBarChart, Plus, Settings2 } from 'lucide-react';
import { useStore } from '../../store/useStore';
import { useAuth } from '../../lib/AuthContext';
import { PageHead, Kpi, Empty } from './portalShared';
import { siteName, useScopeSiteId, periodLabel, prevPeriod, useSiteLeasing } from './portalUtils';
import { formatDate, ROLE_LABELS } from '../../utils/helpers';
import type { UserRole } from '../../types';
import AppOverlay from '../../components/shared/AppOverlay';
import { downloadFinanceWorkbook } from '../../lib/financeWorkbook';


const OWNER_ROLES: UserRole[] = ['facility_manager', 'finance', 'legal', 'procurement', 'supervisor'];
const keyFromLabel = (label: string) => label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');

export default function PackManager() {
  const siteId = useScopeSiteId();
  const { appUser } = useAuth();
  const { sites, packSections, landlordPacks, packItems, insurancePolicies, faultReports,
    savePackSectionCfg, savePackEntry, savePack } = useStore();
  const lease = useSiteLeasing(siteId);
  const sitePolicies = insurancePolicies.filter(p => p.siteId === siteId);

  const [period, setPeriod] = useState(prevPeriod());
  const [showConfig, setShowConfig] = useState(false);
  const [newSection, setNewSection] = useState({ label: '', ownerRole: 'facility_manager' as UserRole, dueDay: '10' });
  const [note, setNote] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState('');

  const sections = packSections.filter(s => s.siteId === siteId).sort((a, b) => a.sort - b.sort);
  const enabled = sections.filter(s => s.enabled);
  const items = packItems.filter(i => i.siteId === siteId && i.period === period);
  const pack = landlordPacks.find(p => p.siteId === siteId && p.period === period);
  const approved = items.filter(i => i.status === 'approved').length;
  const ready = enabled.length > 0 && approved === enabled.length;
  const myRole = appUser?.role;
  const isOwner = (role: string) => role === myRole || myRole === 'legal' || myRole === 'md' || myRole === 'admin';

  const periods = useMemo(() => {
    const set = new Set([prevPeriod(), ...landlordPacks.filter(p => p.siteId === siteId).map(p => p.period)]);
    return [...set].sort().reverse();
  }, [landlordPacks, siteId]);

  const autoPull = async (sectionKey: string) => {
    const item = items.find(i => i.sectionId === sectionKey) ?? { siteId: siteId!, period, sectionId: sections.find(s => s.key === sectionKey)?.id ?? '' };
    let autoData: Record<string, unknown> = {};
    if (sectionKey === 'financials') autoData = { income: lease.income, spend: lease.spend, noi: lease.income - lease.spend, rentRoll: lease.monthlyRent, arrears: lease.arrears };
    else if (sectionKey === 'occupancy') autoData = { occupancyPct: lease.occupancyPct, occupied: lease.occupied, totalUnits: lease.total, vacant: lease.vacant.map(u => u.label), expiring: lease.expiring.map(t => `${t.name} (${t.leaseExpiry})`) };
    else if (sectionKey === 'maintenance') autoData = { openFaults: faultReports.filter(f => f.siteId === siteId && f.status !== 'resolved').length, resolved: faultReports.filter(f => f.siteId === siteId && f.status === 'resolved').length };
    else if (sectionKey === 'insurance') autoData = { policies: sitePolicies.map(p => ({ insurer: p.insurer, type: p.policyType, expiry: p.expiryDate, sumInsured: p.sumInsured })) };
    setBusy(sectionKey);
    try {
      await savePackEntry({ ...item, siteId: siteId!, period, sectionId: item.sectionId, status: 'submitted', note: note[sectionKey] ?? (item as { note?: string }).note ?? '', autoData, submittedBy: appUser?.id, submittedAt: new Date().toISOString() });
    } finally { setBusy(''); }
  };

  const compile = async () => {
    setBusy('compile');
    try {
      const rows: (string | number | undefined)[][] = [['Pack', periodLabel(period)], ['Facility', siteName(sites, siteId ?? '')], ['Compiled', formatDate(new Date().toISOString())], []];
      enabled.forEach(s => {
        const item = items.find(i => i.sectionId === s.id);
        rows.push([s.label, item?.status ?? 'pending', item?.note ?? '', item?.submittedAt ? formatDate(item.submittedAt) : '', JSON.stringify(item?.autoData ?? '')]);
      });
      await downloadFinanceWorkbook(`landlord-pack-${siteId}-${period}`, ['Section', 'Status', 'Note', 'Submitted', 'Data'], rows,
        { Period: periodLabel(period), Facility: siteName(sites, siteId ?? ''), Sections: `${approved}/${enabled.length} approved` });
      await savePack({ siteId: siteId!, period, status: 'issued', issuedBy: appUser?.id, issuedAt: new Date().toISOString() });
    } finally { setBusy(''); }
  };

  return (
    <div className="space-y-5">
      <PageHead title="Landlord pack" sub={`${siteName(sites, siteId ?? '')} · monthly compiled reporting for the landlord`}>
        <select className="select !w-auto" value={period} onChange={e => setPeriod(e.target.value)}>{periods.map(p => <option key={p} value={p}>{periodLabel(p)}</option>)}</select>
        <button className="btn-secondary" onClick={() => setShowConfig(true)}><Settings2 size={14} /> Sections</button>
        <button className="btn-primary" disabled={!ready || busy === 'compile'} onClick={() => void compile()}>
          <FileBarChart size={14} /> {pack?.status === 'issued' ? 'Re-issue pack' : 'Compile & issue'}</button>
      </PageHead>

      <div className="kpi-grid">
        <Kpi color={ready ? 'green' : 'amber'} icon={<CheckCircle size={14} />} label="Sections approved" value={`${approved}/${enabled.length}`} sub={ready ? 'ready to compile' : 'awaiting departments'} />
        <Kpi color="blue" icon={<FileBarChart size={14} />} label="Pack status" value={pack?.status ?? 'open'} sub={pack?.issuedAt ? `issued ${formatDate(pack.issuedAt)}` : undefined} />
      </div>

      {enabled.length === 0 ? <Empty text="No sections enabled — open Sections to configure this facility's pack." /> : (
        <div className="tbl-wrap card"><table className="w-full">
          <thead><tr>
            <th className="table-header rounded-tl-2xl">Section</th><th className="table-header">Owner</th><th className="table-header">Due</th>
            <th className="table-header">Status</th><th className="table-header">Note</th><th className="table-header rounded-tr-2xl">Actions</th>
          </tr></thead>
          <tbody>{enabled.map(s => {
            const item = items.find(i => i.sectionId === s.id);
            const st = item?.status ?? 'pending';
            const mine = isOwner(s.ownerRole);
            return (
              <tr key={s.id} className="table-row">
                <td className="table-cell font-medium text-sm">{s.label}</td>
                <td className="table-cell text-xs">{ROLE_LABELS[s.ownerRole as UserRole] ?? s.ownerRole}</td>
                <td className="table-cell text-xs whitespace-nowrap">day {s.dueDay}</td>
                <td className="table-cell"><span className={`kpi-chip ${st === 'approved' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : st === 'submitted' ? 'bg-blue-50 text-blue-700 border-blue-200' : 'bg-slate-50 text-slate-500 border-slate-200'}`}>{st}</span></td>
                <td className="table-cell max-w-[200px]">
                  {mine ? <input className="input !min-h-0 !py-1 text-xs" placeholder="Note…" value={note[s.key] ?? item?.note ?? ''} onChange={e => setNote(n => ({ ...n, [s.key]: e.target.value }))} />
                    : <span className="text-xs" style={{ color: 'var(--gh-muted)' }}>{item?.note || '—'}</span>}
                </td>
                <td className="table-cell whitespace-nowrap">
                  {mine && st !== 'approved' && <button className="btn-secondary !min-h-0 !py-1 !px-2.5 text-xs" disabled={busy === s.key} onClick={() => void autoPull(s.key)}>{busy === s.key ? '…' : 'Pull data & submit'}</button>}
                  {mine && st === 'submitted' && <button className="btn-primary !min-h-0 !py-1 !px-2.5 text-xs ml-1" onClick={() => void savePackEntry({ ...item!, siteId: siteId!, period, sectionId: s.id, status: 'approved', approvedBy: appUser?.id, approvedAt: new Date().toISOString() })}>Approve</button>}
                </td>
              </tr>
            );
          })}</tbody>
        </table></div>
      )}

      {showConfig && (
        <AppOverlay aria-labelledby="packcfg">
          <div className="card p-6 w-full max-w-lg space-y-4">
            <div><p className="card-title" id="packcfg">Pack sections — {siteName(sites, siteId ?? '')}</p>
              <p className="card-sub">Toggle sections per facility, set owners and monthly due days</p></div>
            <ul className="space-y-2 max-h-64 overflow-y-auto">
              {sections.map(s => (
                <li key={s.id} className="flex items-center gap-3 text-sm">
                  <label className="flex items-center gap-2 flex-1 cursor-pointer">
                    <input type="checkbox" checked={s.enabled} onChange={e => void savePackSectionCfg({ ...s, enabled: e.target.checked })} />
                    <span className="font-medium" style={{ color: 'var(--gh-text)' }}>{s.label}</span>
                  </label>
                  <select className="select !w-auto !min-h-0 !py-1 text-xs" value={s.ownerRole} onChange={e => void savePackSectionCfg({ ...s, ownerRole: e.target.value })}>
                    {OWNER_ROLES.map(r => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}</select>
                  <input type="number" min={1} max={28} className="input !w-16 !min-h-0 !py-1 text-xs" value={s.dueDay}
                    onChange={e => void savePackSectionCfg({ ...s, dueDay: Number(e.target.value) || 5 })} aria-label="Due day" />
                </li>
              ))}
            </ul>
            <div className="border-t pt-3 flex gap-2" style={{ borderColor: 'var(--gh-border)' }}>
              <input className="input flex-1" placeholder="New section label…" value={newSection.label} onChange={e => setNewSection(n => ({ ...n, label: e.target.value }))} />
              <select className="select !w-auto" value={newSection.ownerRole} onChange={e => setNewSection(n => ({ ...n, ownerRole: e.target.value as UserRole }))}>
                {OWNER_ROLES.map(r => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}</select>
              <button className="btn-primary" disabled={!newSection.label.trim() || !siteId}
                onClick={() => void savePackSectionCfg({ siteId: siteId!, key: keyFromLabel(newSection.label), label: newSection.label.trim(), ownerRole: newSection.ownerRole, dueDay: Number(newSection.dueDay) || 10, sort: sections.length + 1 }).then(() => setNewSection(n => ({ ...n, label: '' })))}>
                <Plus size={14} /> Add</button>
            </div>
            <div className="flex justify-end"><button className="btn-secondary" onClick={() => setShowConfig(false)}>Done</button></div>
          </div>
        </AppOverlay>
      )}
    </div>
  );
}
