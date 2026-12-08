import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Building2, Download, FileBarChart, KeyRound, PieChart, TrendingUp } from 'lucide-react';
import { useStore } from '../../store/useStore';
import { PageHead, Kpi } from './portalShared';
import { siteName, periodLabel, useSiteLeasing, leaseDaysLeft } from './portalUtils';
import { LandlordPackView } from './LandlordPortal';
import { formatCurrency } from '../../utils/helpers';
import { downloadFinanceWorkbook } from '../../lib/financeWorkbook';

export default function MDDashboard() {
  const { sites, tenants, propertyUnits, serviceChargeInvoices, treasury, faultReports } = useStore();
  const portfolio = useSiteLeasing(undefined);

  const byType = useMemo(() => {
    const map = new Map<string, { units: number; occupied: number; rent: number }>();
    propertyUnits.forEach(u => {
      const t = u.unit_type || 'other';
      const cur = map.get(t) ?? { units: 0, occupied: 0, rent: 0 };
      cur.units += 1;
      if (u.current_tenant_id) { cur.occupied += 1; cur.rent += u.market_rent; }
      map.set(t, cur);
    });
    tenants.forEach(t => { if (!propertyUnits.some(u => u.current_tenant_id === t.id)) { const cur = map.get('other') ?? { units: 0, occupied: 0, rent: 0 }; cur.occupied += 1; cur.rent += t.monthlyRent; map.set('other', cur); } });
    return [...map.entries()];
  }, [propertyUnits, tenants]);

  const income = treasury.filter(t => t.type === 'inflow').reduce((s, t) => s + t.amount, 0);
  const spend = treasury.filter(t => t.type === 'outflow').reduce((s, t) => s + t.amount, 0);
  const arrears = serviceChargeInvoices.filter(i => i.status !== 'paid' && i.status !== 'cancelled').reduce((s, i) => s + i.amount, 0);
  const openFaults = faultReports.filter(f => f.status !== 'resolved').length;
  const expiring = useMemo(() => tenants.filter(t => { const d = leaseDaysLeft(t); return d !== null && d <= 120; }), [tenants]);

  return (
    <div className="space-y-5">
      <PageHead title="Portfolio view" sub="Group performance — income, occupancy, arrears and lease exposure" />

      <div className="kpi-grid">
        <Kpi color="green" icon={<TrendingUp size={14} />} label="Net operating income" value={formatCurrency(income - spend)}
          sub={<><ArrowUp size={10} /> {formatCurrency(income)} in · <ArrowDown size={10} /> {formatCurrency(spend)} out</>} />
        <Kpi color="acc" icon={<KeyRound size={14} />} label="Portfolio occupancy" value={`${portfolio.occupancyPct}%`}
          sub={<>{portfolio.tenants.length} tenancies · {portfolio.vacant.length} vacant</>} />
        <Kpi color={arrears > 0 ? 'red' : 'green'} icon={<FileBarChart size={14} />} label="Receivables" value={formatCurrency(arrears)} sub="service charge outstanding" />
        <Kpi color="amber" icon={<Building2 size={14} />} label="Open faults" value={openFaults} />
        <Kpi color="purple" icon={<PieChart size={14} />} label="Leases expiring" value={expiring.length} sub="next 120 days" />
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <div className="card p-5">
          <div className="card-hd"><div><p className="card-title">P&amp;L by property type</p><p className="card-sub">Occupied rent roll per asset class</p></div></div>
          <div className="tbl-wrap mt-3"><table className="w-full" style={{ minWidth: 0 }}>
            <thead><tr><th className="table-header rounded-tl-2xl">Type</th><th className="table-header">Units</th><th className="table-header">Occupied</th><th className="table-header rounded-tr-2xl">Rent roll / mo</th></tr></thead>
            <tbody>{byType.map(([type, v]) => (
              <tr key={type} className="table-row"><td className="table-cell font-medium text-sm capitalize">{type}</td>
                <td className="table-cell text-sm">{v.units || '—'}</td><td className="table-cell text-sm">{v.occupied}</td>
                <td className="table-cell text-sm">{formatCurrency(v.rent)}</td></tr>))}
            </tbody>
          </table></div>
        </div>
        <div className="card p-5">
          <div className="card-hd"><div><p className="card-title">Facilities</p><p className="card-sub">Per-site snapshot</p></div></div>
          <ul className="mt-3 space-y-2.5">
            {sites.map(s => {
              const siteTenants = tenants.filter(t => t.siteId === s.id);
              const units = propertyUnits.filter(u => u.site_id === s.id);
              const occ = units.length ? Math.round(units.filter(u => u.current_tenant_id).length / units.length * 100) : (siteTenants.length ? 100 : 0);
              return (
                <li key={s.id} className="flex items-center justify-between gap-3 text-sm">
                  <div className="min-w-0"><p className="truncate font-medium" style={{ color: 'var(--gh-text)' }}>{s.name}</p>
                    <p className="text-[11px]" style={{ color: 'var(--gh-muted)' }}>{s.siteType ?? ''} · {siteTenants.length} tenants</p></div>
                  <span className={`kpi-chip ${occ >= 80 ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : occ >= 50 ? 'bg-amber-50 text-amber-700 border-amber-200' : 'bg-slate-50 text-slate-500 border-slate-200'}`}>{occ}% let</span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </div>
  );
}

export function MDExports() {
  const { sites, tenants, propertyUnits, insurancePolicies, serviceChargeInvoices, landlordPacks, packItems, packSections, faultReports } = useStore();
  const [busy, setBusy] = useState('');

  const reports: { key: string; label: string; desc: string; run: () => Promise<void> }[] = [
    { key: 'leases', label: 'Lease registry', desc: 'All tenancies with terms, rent, expiry and status', run: async () => {
      await downloadFinanceWorkbook('lease-registry', ['Tenant', 'Facility', 'Unit', 'Rent/mo (NGN)', 'Start', 'Expiry', 'Break', 'Review', 'Status'],
        tenants.map(t => [t.name, siteName(sites, t.siteId), t.unit, t.monthlyRent, t.leaseStart ?? '', t.leaseExpiry ?? '', t.breakDate ?? '', t.rentReviewDate ?? '', t.leaseStatus ?? 'active']),
        { Report: 'Lease registry', Facilities: `${sites.length}`, Generated: new Date().toLocaleString('en-GB') });
    }},
    { key: 'occupancy', label: 'Occupancy & vacancy', desc: 'Unit-level lettable status by floor and type', run: async () => {
      await downloadFinanceWorkbook('occupancy-vacancy', ['Facility', 'Unit', 'Type', 'Floor', 'Area (m²)', 'Status', 'Occupant', 'Market rent'],
        propertyUnits.map(u => [siteName(sites, u.site_id), u.label, u.unit_type, u.floor, u.area_sqm, u.current_tenant_id ? 'Occupied' : 'Vacant', u.occupant_label, u.market_rent]),
        { Report: 'Occupancy & vacancy schedule', Generated: new Date().toLocaleString('en-GB') });
    }},
    { key: 'insurance', label: 'Insurance register', desc: 'Policies with insurer, broker, premium, expiry and claims', run: async () => {
      await downloadFinanceWorkbook('insurance-register', ['Facility', 'Insured party', 'Unit', 'Insurer', 'Broker', 'Type', 'Policy #', 'Premium (NGN)', 'Sum insured (NGN)', 'Start', 'Expiry', 'Claims'],
        insurancePolicies.map(p => [siteName(sites, p.siteId), p.insuredParty, p.unitLabel, p.insurer, p.broker, p.policyType, p.policyNumber, p.premium, p.sumInsured, p.startDate ?? '', p.expiryDate ?? '', p.claimsStatus]),
        { Report: 'Insurance register', Policies: `${insurancePolicies.length}` });
    }},
    { key: 'arrears', label: 'Service charge receivables', desc: 'Outstanding service-charge invoices by tenant', run: async () => {
      const rows = serviceChargeInvoices.filter(i => i.status !== 'paid' && i.status !== 'cancelled')
        .map(i => [siteName(sites, i.siteId), tenants.find(t => t.id === i.tenantId)?.name ?? i.tenantId, i.periodLabel, i.amount, i.dueDate ?? '', i.status]);
      await downloadFinanceWorkbook('service-charge-receivables', ['Facility', 'Tenant', 'Period', 'Amount (NGN)', 'Due', 'Status'], rows,
        { Report: 'Service charge receivables', Outstanding: formatCurrency(rows.reduce((s, r) => s + Number(r[3]), 0)) });
    }},
    { key: 'pack', label: 'Landlord pack status', desc: 'Per-facility pack progress for the latest period', run: async () => {
      const rows: (string | number | undefined)[][] = [];
      landlordPacks.forEach(pack => packSections.filter(s => s.siteId === pack.siteId && s.enabled).forEach(s => {
        const item = packItems.find(i => i.siteId === pack.siteId && i.period === pack.period && i.sectionId === s.id);
        rows.push([siteName(sites, pack.siteId), periodLabel(pack.period), s.label, item?.status ?? 'pending', item?.note ?? '', pack.status]);
      }));
      await downloadFinanceWorkbook('landlord-pack-status', ['Facility', 'Period', 'Section', 'Status', 'Note', 'Pack status'], rows,
        { Report: 'Landlord pack tracker', Packs: `${landlordPacks.length}` });
    }},
  ];

  return (
    <div className="space-y-5">
      <PageHead title="Report exports" sub="Board-ready Excel exports — five templates, generated on demand" />
      <div className="grid md:grid-cols-2 gap-4">
        {reports.map(r => (
          <div key={r.key} className="card p-5">
            <div className="card-hd"><div><p className="card-title">{r.label}</p><p className="card-sub">{r.desc}</p></div>
              <button className="btn-primary !min-h-0 !py-2" disabled={busy === r.key} onClick={() => { setBusy(r.key); void r.run().finally(() => setBusy('')); }}>
                <Download size={14} /> {busy === r.key ? 'Exporting…' : 'Export .xlsx'}</button></div>
          </div>
        ))}
      </div>
      <div className="card p-5">
        <div className="card-hd"><div><p className="card-title">Live faults summary</p><p className="card-sub">{faultReports.filter(f => f.status !== 'resolved').length} open across the portfolio</p></div></div>
      </div>
    </div>
  );
}

export { LandlordPackView as MDPacks };
