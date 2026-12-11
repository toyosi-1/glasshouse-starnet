import { useMemo } from 'react';
import { useStore } from '../../store/useStore';
import type { Site } from '../../types';

export const leaseDaysLeft = (t: { leaseExpiry?: string }) => t.leaseExpiry ? Math.ceil((new Date(t.leaseExpiry).getTime() - Date.now()) / 86400000) : null;

export const siteName = (sites: Site[], id: string) => sites.find(s => s.id === id)?.name ?? id;

export const periodLabel = (period: string) => {
  const [y, m] = period.split('-').map(Number);
  return new Date(y, (m ?? 1) - 1, 1).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
};

const toPeriod = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
export const currentPeriod = () => toPeriod(new Date());
export const prevPeriod = () => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 1); return toPeriod(d); };

export function useScopeSiteId() {
  const { currentUser, activeSiteId, sites } = useStore();
  return activeSiteId ?? currentUser?.siteId ?? sites[0]?.id;
}

export function useSiteLeasing(siteId?: string) {
  const { tenants, propertyUnits, serviceChargeInvoices, treasury } = useStore();
  return useMemo(() => {
    const units = propertyUnits.filter(u => !siteId || u.site_id === siteId);
    const siteTenants = tenants.filter(t => !siteId || t.siteId === siteId);
    const occupied = units.filter(u => u.current_tenant_id).length;
    const total = units.length || siteTenants.length;
    const occupancyPct = total ? Math.round((occupied || siteTenants.length) / total * 100) : 0;
    const vacant = units.filter(u => !u.current_tenant_id);
    const monthlyRent = siteTenants.reduce((s, t) => s + t.monthlyRent, 0);
    const arrears = serviceChargeInvoices.filter(i => (!siteId || i.siteId === siteId) && i.status !== 'paid' && i.status !== 'cancelled').reduce((s, i) => s + i.amount, 0);
    const income = treasury.filter(t => t.type === 'inflow').reduce((s, t) => s + t.amount, 0);
    const spend = treasury.filter(t => t.type === 'outflow').reduce((s, t) => s + t.amount, 0);
    const expiring = siteTenants.filter(t => { const d = leaseDaysLeft(t); return d !== null && d <= 120; }).sort((a, b) => (leaseDaysLeft(a) ?? 0) - (leaseDaysLeft(b) ?? 0));
    return { units, tenants: siteTenants, occupied, total, occupancyPct, vacant, monthlyRent, arrears, income, spend, expiring };
  }, [tenants, propertyUnits, serviceChargeInvoices, treasury, siteId]);
}
