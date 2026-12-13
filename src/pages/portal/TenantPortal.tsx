import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, CheckCircle, Clock, FilePlus, Home, Wrench } from 'lucide-react';
import { useStore } from '../../store/useStore';
import { PageHead, Kpi } from './portalShared';
import { siteName, useScopeSiteId } from './portalUtils';
import { FaultStatusBadge, StatusBadge } from '../../components/shared/Badges';
import LogFaultDialog from '../../components/shared/LogFaultDialog';
import { timeAgo, formatDate } from '../../utils/helpers';

export default function TenantPortal() {
  const { currentUser, sites, tenants, faultReports, requests } = useStore();
  const siteId = useScopeSiteId();
  const navigate = useNavigate();
  const [showFault, setShowFault] = useState(false);

  const myTenant = tenants.find(t => t.id === currentUser?.tenantId) ?? tenants.find(t => t.email === currentUser?.email);
  const myFaults = useMemo(() => faultReports.filter(f => f.reportedBy === currentUser?.id), [faultReports, currentUser]);
  const myRequests = useMemo(() => requests.filter(r => r.submittedBy === currentUser?.id), [requests, currentUser]);
  const openFaults = myFaults.filter(f => f.status !== 'resolved');
  const openRequests = myRequests.filter(r => r.status !== 'CLOSED' && r.status !== 'REJECTED');

  return (
    <div className="space-y-5">
      <PageHead title={myTenant ? `Welcome, ${currentUser?.name?.split(' ')[0] ?? 'there'}` : 'Tenant portal'}
        sub={[myTenant?.name, myTenant?.unit, siteName(sites, siteId ?? '')].filter(Boolean).join(' · ') || siteName(sites, siteId ?? '')}>
        <button className="btn-primary" onClick={() => setShowFault(true)}><AlertTriangle size={14} /> Report a fault</button>
      </PageHead>

      <div className="kpi-grid">
        <Kpi color="acc" icon={<FilePlus size={14} />} label="My requests" value={myRequests.length} sub={<>{openRequests.length} open</>} />
        <Kpi color="amber" icon={<Wrench size={14} />} label="Faults reported" value={myFaults.length} sub={<>{openFaults.length} open</>} />
        <Kpi color="green" icon={<CheckCircle size={14} />} label="Resolved" value={myFaults.filter(f => f.status === 'resolved').length + myRequests.filter(r => r.status === 'CLOSED' || r.status === 'PAID').length} />
        <Kpi color="blue" icon={<Clock size={14} />} label="Lease expiry" value={myTenant?.leaseExpiry ? formatDate(myTenant.leaseExpiry) : '—'} />
      </div>

      {myTenant && (
        <div className="card p-5">
          <div className="card-hd"><div><p className="card-title">My tenancy</p><p className="card-sub">Unit, rent and lease details</p></div><Home size={16} style={{ color: 'var(--gh-muted)' }} /></div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-3 mt-3 text-sm">
            {[['Unit', myTenant.unit], ['Monthly rent', `₦${myTenant.monthlyRent.toLocaleString()}`],
              ['Service charge', myTenant.serviceChargeBilling === 'included' ? 'Included' : `₦${(myTenant.serviceCharge ?? 0).toLocaleString()}`],
              ['Lease', `${myTenant.leaseStart ? formatDate(myTenant.leaseStart) : '—'} → ${myTenant.leaseExpiry ? formatDate(myTenant.leaseExpiry) : '—'}`],
              ['Lease status', myTenant.leaseStatus?.replace('_', ' ') ?? 'active'], ['Next rent due', myTenant.nextRentDate ? formatDate(myTenant.nextRentDate) : '—'],
              ['Last payment', myTenant.lastPaymentDate ? formatDate(myTenant.lastPaymentDate) : '—'], ['Account status', myTenant.status.replace('_', ' ')],
            ].map(([k, v]) => (
              <div key={k}><p className="text-[11px]" style={{ color: 'var(--gh-muted)' }}>{k}</p><p className="font-semibold text-[13px] first-letter:uppercase" style={{ color: 'var(--gh-text)' }}>{v}</p></div>
            ))}
          </div>
        </div>
      )}

      <div className="grid md:grid-cols-2 gap-4">
        <div className="card p-5">
          <div className="card-hd"><div><p className="card-title">Open faults</p><p className="card-sub">Track progress on issues you reported</p></div>
            <button className="btn-secondary !min-h-0 !py-1 text-xs" onClick={() => navigate('/tenant/requests')}>View all</button></div>
          {openFaults.length === 0 && openRequests.length === 0 ? <p className="text-sm mt-4" style={{ color: 'var(--gh-muted)' }}>Nothing outstanding — you're all clear.</p> : (
            <ul className="mt-3 space-y-2.5">
              {[...openFaults.map(f => ({ id: f.id, title: f.title, when: f.createdAt, node: <FaultStatusBadge status={f.status} /> })),
                ...openRequests.map(r => ({ id: r.id, title: r.description, when: r.createdAt, node: <StatusBadge status={r.status} /> }))]
                .sort((a, b) => b.when.localeCompare(a.when)).slice(0, 6).map(row => (
                  <li key={row.id} className="flex items-center justify-between gap-3 text-sm">
                    <div className="min-w-0"><p className="truncate font-medium" style={{ color: 'var(--gh-text)' }}>{row.title}</p>
                      <p className="text-[11px]" style={{ color: 'var(--gh-muted)' }}>{timeAgo(row.when)}</p></div>
                    {row.node}
                  </li>
                ))}
            </ul>
          )}
        </div>
        <div className="card p-5">
          <div className="card-hd"><div><p className="card-title">How it works</p><p className="card-sub">Getting help from your facilities team</p></div></div>
          <ol className="mt-3 space-y-2.5 text-sm" style={{ color: 'var(--gh-text-2)' }}>
            {['Report a fault with photos and a short description.', 'The facilities team is notified instantly and schedules a technician.', 'Track status updates here — you\'ll be notified on every change.', 'Resolved issues stay in your history for reference.'].map((s, i) => (
              <li key={i} className="flex gap-2.5"><span className="w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center flex-shrink-0" style={{ background: 'rgba(16,185,129,.12)', color: '#0B8A60' }}>{i + 1}</span>{s}</li>
            ))}
          </ol>
        </div>
      </div>

      {showFault && <LogFaultDialog siteId={siteId} onClose={() => setShowFault(false)} onLogged={() => navigate('/tenant/requests')} />}
    </div>
  );
}
