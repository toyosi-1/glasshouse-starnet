import { useMemo, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { useStore } from '../../store/useStore';
import { PageHead, Empty } from './portalShared';
import { FaultStatusBadge, PriorityBadge, StatusBadge } from '../../components/shared/Badges';
import LogFaultDialog from '../../components/shared/LogFaultDialog';
import { timeAgo } from '../../utils/helpers';

export function PortalReportFault() {
  const { currentUser, activeSiteId } = useStore();
  const [open, setOpen] = useState(true);
  return (
    <div className="space-y-5">
      <PageHead title="Report a fault" sub="Log a maintenance issue with photos — the facilities team is notified instantly" />
      <div className="card p-8 text-center">
        <AlertTriangle size={28} className="mx-auto" style={{ color: 'var(--amber)' }} />
        <p className="card-title mt-3">Something not working?</p>
        <p className="text-sm mt-1" style={{ color: 'var(--gh-muted)' }}>Describe the issue, add a photo, and we'll take it from there.</p>
        <button className="btn-primary mt-4" onClick={() => setOpen(true)}><AlertTriangle size={14} /> Log a fault</button>
      </div>
      {open && <LogFaultDialog siteId={activeSiteId ?? currentUser?.siteId} onClose={() => setOpen(false)} />}
    </div>
  );
}

export function PortalRequests() {
  const { currentUser, faultReports, requests } = useStore();
  const mine = useMemo(() => {
    const faults = faultReports.filter(f => f.reportedBy === currentUser?.id).map(f => ({ id: f.id, ref: f.faultNumber, title: f.title, when: f.createdAt, kind: 'Fault' as const, node: <FaultStatusBadge status={f.status} />, prio: <PriorityBadge priority={f.priority} /> }));
    const reqs = requests.filter(r => r.submittedBy === currentUser?.id).map(r => ({ id: r.id, ref: r.requestNumber ?? r.id.slice(0, 8), title: r.description, when: r.createdAt, kind: 'Request' as const, node: <StatusBadge status={r.status} />, prio: <PriorityBadge priority={r.priority} /> }));
    return [...faults, ...reqs].sort((a, b) => b.when.localeCompare(a.when));
  }, [currentUser, faultReports, requests]);

  return (
    <div className="space-y-5">
      <PageHead title="My requests" sub="Everything you've reported — track status and turnaround" />
      {mine.length === 0 ? <Empty text="You haven't reported anything yet." /> : (
        <div className="tbl-wrap card" tabIndex={0} role="region" aria-label="My requests table"><table className="w-full">
          <thead><tr>
            <th className="table-header rounded-tl-2xl">Reference</th><th className="table-header">Item</th>
            <th className="table-header">Type</th><th className="table-header">Priority</th><th className="table-header">Status</th>
            <th className="table-header rounded-tr-2xl">Logged</th>
          </tr></thead>
          <tbody>
            {mine.map(row => (
              <tr key={row.id} className="table-row">
                <td className="table-cell id-col whitespace-nowrap">{row.ref}</td>
                <td className="table-cell max-w-xs"><p className="truncate text-sm font-medium" style={{ color: 'var(--gh-text)' }}>{row.title}</p></td>
                <td className="table-cell text-xs">{row.kind}</td>
                <td className="table-cell">{row.prio}</td>
                <td className="table-cell">{row.node}</td>
                <td className="table-cell text-xs whitespace-nowrap" style={{ color: 'var(--gh-muted)' }}>{timeAgo(row.when)}</td>
              </tr>
            ))}
          </tbody>
        </table></div>
      )}
    </div>
  );
}
