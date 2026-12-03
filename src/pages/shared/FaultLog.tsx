import { useMemo, useState } from 'react';
import { Plus, Search, Filter, Camera } from 'lucide-react';
import { useStore } from '../../store/useStore';
import { FaultStatusBadge, PriorityBadge } from '../../components/shared/Badges';
import LogFaultDialog from '../../components/shared/LogFaultDialog';
import Lightbox from '../../components/shared/Lightbox';
import { formatDate } from '../../utils/helpers';
import type { FaultReport, FaultStatus } from '../../types';

const STATUS_OPTS: { value: FaultStatus | 'all'; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'open', label: 'Open' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'on_hold', label: 'On hold' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'closed', label: 'Closed' },
];

const ACTIONS: Record<FaultStatus, { label: string; to: FaultStatus; note?: boolean }[]> = {
  open: [{ label: 'Start work', to: 'in_progress' }, { label: 'Close', to: 'closed' }],
  in_progress: [{ label: 'Resolve', to: 'resolved', note: true }, { label: 'Put on hold', to: 'on_hold' }],
  on_hold: [{ label: 'Resume work', to: 'in_progress' }, { label: 'Resolve', to: 'resolved', note: true }],
  resolved: [{ label: 'Reopen', to: 'open' }, { label: 'Close', to: 'closed' }],
  closed: [{ label: 'Reopen', to: 'open' }],
};

export default function FaultLog() {
  const { currentUser, faultReports, sites, users, activeSiteId, updateFault } = useStore();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<FaultStatus | 'all'>('all');
  const [showLog, setShowLog] = useState(false);
  const [lightbox, setLightbox] = useState<string | null>(null);
  const [busyId, setBusyId] = useState('');

  const siteScoped = currentUser?.role === 'facility_manager' || currentUser?.role === 'technician';
  const siteId = siteScoped ? (activeSiteId ?? currentUser?.siteId) : undefined;
  const siteName = (id: string) => sites.find(s => s.id === id)?.name ?? id;
  const userName = (id?: string) => (id ? users.find(u => u.id === id)?.name ?? id : '—');

  const visible = useMemo(() => faultReports.filter(f => !siteScoped || f.siteId === siteId), [faultReports, siteScoped, siteId]);
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return visible.filter(f =>
      (statusFilter === 'all' || f.status === statusFilter) &&
      (!q || [f.faultNumber, f.title, f.description, f.category, f.location, f.assetName, f.reportedByName]
        .some(v => v?.toLowerCase().includes(q))));
  }, [visible, statusFilter, search]);

  const openCount = visible.filter(f => f.status === 'open' || f.status === 'in_progress').length;

  const act = async (fault: FaultReport, action: { label: string; to: FaultStatus; note?: boolean }) => {
    let resolutionNote: string | undefined;
    if (action.note) {
      const note = window.prompt('Resolution note (optional):', fault.resolutionNote ?? '');
      if (note === null) return;
      resolutionNote = note.trim() || undefined;
    }
    setBusyId(fault.id);
    try {
      await updateFault(fault.id, { status: action.to, ...(resolutionNote !== undefined && { resolutionNote }) });
    } finally {
      setBusyId('');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="page-title">Fault log</h1>
          <p className="page-subtitle">
            <span className="font-bold text-slate-700">{visible.length}</span> logged
            {openCount > 0 && <> · <span className="font-bold" style={{ color: 'var(--red)' }}>{openCount} active</span></>}
            {siteScoped && sites.find(s => s.id === siteId) ? ` · ${siteName(siteId!)}` : ''}
          </p>
        </div>
        <button onClick={() => setShowLog(true)} className="btn-primary"><Plus size={15} /> Log a fault</button>
      </div>

      <div className="flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-52">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search faults by number, title, location…"
            className="w-full pl-9 pr-4 py-2.5 text-sm rounded-2xl border-0 focus:outline-none focus:ring-2 focus:ring-brand-400/30 transition-all placeholder:text-slate-400"
            style={{ background: 'color-mix(in srgb, #0E9F6E 6%, #eef4f0)' }}
          />
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          <Filter size={13} className="text-slate-400 flex-shrink-0" />
          {STATUS_OPTS.map(opt => (
            <button key={opt.value} onClick={() => setStatusFilter(opt.value)}
              className={`chip ${statusFilter === opt.value ? 'active' : ''}`}>
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="tbl-wrap" tabIndex={0} role="region" aria-label="Fault log table"><table className="w-full">
          <thead>
            <tr>
              <th className="table-header rounded-tl-2xl">Fault #</th>
              <th className="table-header">Fault</th>
              <th className="table-header">Category</th>
              <th className="table-header">Priority</th>
              <th className="table-header">Status</th>
              <th className="table-header">Reported</th>
              <th className="table-header rounded-tr-2xl">Action</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map(fault => (
              <tr key={fault.id} className="table-row" style={{ borderLeft: `3px solid ${fault.priority === 'critical' ? '#ef4444' : fault.priority === 'high' ? '#f97316' : fault.priority === 'medium' ? '#f59e0b' : '#94a3b8'}` }}>
                <td className="table-cell id-col whitespace-nowrap">{fault.faultNumber}</td>
                <td className="table-cell max-w-xs">
                  <div className="flex items-center gap-2">
                    {fault.photoUrl && (
                      <button onClick={() => setLightbox(fault.photoUrl!)} className="relative w-9 h-9 rounded-lg overflow-hidden border border-slate-200 flex-shrink-0" aria-label="View fault photo">
                        <img src={fault.photoUrl} alt="" className="w-full h-full object-cover" loading="lazy" />
                        <Camera size={10} className="absolute bottom-0.5 right-0.5 text-white drop-shadow" />
                      </button>
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-800">{fault.title}</p>
                      <p className="text-xs text-slate-400 mt-0.5 truncate">
                        {[fault.location, fault.assetName, siteScoped ? '' : siteName(fault.siteId)].filter(Boolean).join(' · ')}
                      </p>
                      {fault.resolutionNote && <p className="text-xs mt-1 font-medium" style={{ color: 'var(--green-txt)' }}>Note: {fault.resolutionNote}</p>}
                    </div>
                  </div>
                </td>
                <td className="table-cell text-xs whitespace-nowrap">{fault.category}</td>
                <td className="table-cell"><PriorityBadge priority={fault.priority} /></td>
                <td className="table-cell"><FaultStatusBadge status={fault.status} /></td>
                <td className="table-cell text-xs text-slate-500">
                  <div>{fault.reportedByName}</div>
                  <div className="text-slate-400">{formatDate(fault.createdAt)}{fault.assignedTo ? ` · ${userName(fault.assignedTo)}` : ''}</div>
                </td>
                <td className="table-cell table-action">
                  <div className="flex items-center justify-end gap-1.5 flex-wrap">
                    {ACTIONS[fault.status].map(action => (
                      <button key={action.to} className="btn-ghost" disabled={busyId === fault.id}
                        onClick={() => void act(fault, action)}>
                        {busyId === fault.id ? 'Saving…' : action.label}
                      </button>
                    ))}
                  </div>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr><td colSpan={7}>
                <div className="flex flex-col items-center justify-center py-14">
                  <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center mb-3">
                    <Search size={18} className="text-slate-400" />
                  </div>
                  <p className="text-sm font-semibold text-slate-600">No faults found</p>
                  <p className="text-xs text-slate-400 mt-1">{statusFilter === 'all' ? 'Log a fault to start tracking issues at this facility.' : 'Try a different status filter or search.'}</p>
                </div>
              </td></tr>
            )}
          </tbody>
        </table></div>
      </div>

      {showLog && <LogFaultDialog siteId={siteId} onClose={() => setShowLog(false)} />}
      {lightbox && <Lightbox src={lightbox} onClose={() => setLightbox(null)} />}
    </div>
  );
}
