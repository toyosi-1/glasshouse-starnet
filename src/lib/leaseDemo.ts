import { accountSummary, areaForLease, chargeBalance, currentRate, defaultLeaseSettings, daysBetween, leaseToday, roundLease, shiftDays, shiftMonths } from './leaseAccounts';
import type { LeaseAction, LeaseAgreement, LeaseCharge, LeaseSnapshot, LeaseSpace, LeaseSettings, LeaseContact, NoticeKind } from './leaseAccounts';
import type { Tenant } from '../types';
import type { PropertyUnit } from './tenancyRegistry';

const sessions = new Map<string, LeaseSnapshot>();
const operations = new Set<string>();
export function demoLeaseSnapshot(site: string, tenants: Tenant[], units: PropertyUnit[]): LeaseSnapshot {
  const existing = sessions.get(site);
  if (existing) return structuredClone(existing);
  const today = leaseToday();
  const data: LeaseSnapshot = { site_id: site, today, tenants: tenants.filter(t => t.siteId === site).map(t => ({ id: t.id, site_id: site, name: t.name, email: t.email, unit: t.unit, phone: t.phone })), units: units.filter(u => u.site_id === site).map(u => ({ ...u, lease_agreement_id: null, vacant_since: shiftMonths(today, -3) })), lease_settings: [defaultLeaseSettings(site)], lease_agreements: [], lease_contacts: [], lease_charges: [], lease_receipts: [], lease_allocations: [], lease_wht_notes: [], lease_security: [], lease_notices: [], lease_prospects: [], lease_events: [] };
  for (const tenant of data.tenants) {
    const held = data.units.filter(u => u.current_tenant_id === tenant.id && u.area_sqm > 0);
    if (!held.length) continue;
    const area = held.reduce((s, u) => s + Number(u.area_sqm), 0);
    const source = tenants.find(t => t.id === tenant.id)!;
    const agreement: LeaseAgreement = { id: crypto.randomUUID(), site_id: site, tenant_id: tenant.id, name: source.unit, starts: shiftMonths(today, -24), expires: shiftMonths(today, 18), bill_from: shiftMonths(today, -6), rent_rate: roundLease(Number(source.monthlyRent) * 12 / area), sc_rate: 24000, frequency: 3, review_pct: 10, review_years: 2, deposit_months: 3, original_area: area, ended_on: null, created_at: today, created_by: 'demo' };
    data.lease_agreements.push(agreement);
    held.forEach(u => { u.lease_agreement_id = agreement.id; u.vacant_since = null; });
  }
  generateDemo(data, shiftMonths(today, 3));
  sessions.set(site, structuredClone(data));
  return data;
}
function allocateDemo(data: LeaseSnapshot, tenant: string) {
  const receipts = data.lease_receipts.filter(r => r.tenant_id === tenant).sort((a, b) => a.received_on.localeCompare(b.received_on));
  for (const r of receipts) {
    let cash = roundLease(Number(r.amount) - data.lease_allocations.filter(a => a.receipt_id === r.id).reduce((s, a) => s + Number(a.amount), 0));
    for (const c of accountSummary(data, tenant).charges) {
      const amount = Math.min(cash, chargeBalance(data, c).cash);
      if (amount > 0) { data.lease_allocations.push({ receipt_id: r.id, charge_id: c.id, site_id: data.site_id, amount }); cash = roundLease(cash - amount); }
      if (cash <= 0) break;
    }
  }
}
function generateDemo(data: LeaseSnapshot, cutoff: string) {
  const cfg = data.lease_settings[0];
  for (const lease of data.lease_agreements.filter(l => !l.ended_on)) {
    const area = areaForLease(data, lease.id).chargeable;
    if (!area) continue;
    for (const kind of ['rent', 'service_charge'] as const) {
      const step = kind === 'rent' ? lease.frequency : 3;
      const anchor = kind === 'rent' ? lease.starts : `${lease.starts.slice(0, 4)}-${String(Math.floor((Number(lease.starts.slice(5, 7)) - 1) / 3) * 3 + 1).padStart(2, '0')}-01`;
      for (let i = 0; i < 1200; i++) {
        const start = shiftMonths(anchor, i * step);
        if (start > cutoff || start > lease.expires) break;
        const natural = shiftDays(shiftMonths(anchor, (i + 1) * step), -1);
        const end = natural < lease.expires ? natural : lease.expires;
        const from = [start, lease.starts, lease.bill_from].sort().at(-1)!;
        if (from > end || from > cutoff || data.lease_charges.some(c => c.lease_id === lease.id && c.kind === kind && c.period_start === start)) continue;
        const rate = kind === 'rent' ? currentRate(lease, from) : Number(lease.sc_rate);
        const net = roundLease(area * rate * step / 12 * (daysBetween(from, end) + 1) / (daysBetween(start, natural) + 1));
        const c: LeaseCharge = { id: crypto.randomUUID(), site_id: data.site_id, tenant_id: lease.tenant_id, lease_id: lease.id, kind, due: from, period_start: start, period_end: end, area, rate, net, vat: roundLease(net * (kind === 'rent' ? cfg.vat_rent : cfg.vat_sc) / 100), wht: roundLease(net * (kind === 'rent' ? cfg.wht_rent : cfg.wht_sc) / 100) };
        data.lease_charges.push(c);
      }
    }
    allocateDemo(data, lease.tenant_id);
  }
}
export function demoLeaseCommand(source: LeaseSnapshot, action: LeaseAction, p: Record<string, unknown>, operation: string, actor: string): LeaseSnapshot {
  if (operations.has(operation)) return structuredClone(sessions.get(source.site_id) ?? source);
  const d = structuredClone(sessions.get(source.site_id) ?? source), id = crypto.randomUUID(), today = d.today, tenant = String(p.tenant_id ?? '');
  if (action === 'generate') generateDemo(d, String(p.due_by));
  if (action === 'settings') d.lease_settings = [{ ...p, site_id: d.site_id, revision: d.lease_settings[0].revision + 1 } as unknown as LeaseSettings];
  if (action === 'contact') {
    const t = d.tenants.find(t => t.id === tenant)!; t.email = String(p.email);
    d.lease_contacts = [...d.lease_contacts.filter(t => t.tenant_id !== tenant), { tenant_id: tenant, cc: String(p.cc), attention: String(p.attention), revision: 1 } satisfies LeaseContact];
  }
  if (action === 'receipt' || action === 'deposit') {
    const amount = Number(p.amount);
    if (action === 'deposit') {
      const summary = accountSummary(d, tenant);
      if (amount > summary.deposit || amount > summary.overdue) throw new Error('Deposit exceeds cash held or overdue balance.');
      d.lease_security.push({ id, site_id: d.site_id, tenant_id: tenant, amount, kind: 'application', received_on: String(p.received_on), expires: null, reference: String(p.reference) });
    }
    if (amount > 0) d.lease_receipts.push({ id: operation, site_id: d.site_id, tenant_id: tenant, amount, received_on: String(p.received_on), reference: String(p.reference), method: String(p.method ?? 'Cash deposit'), kind: action === 'deposit' ? 'deposit_application' : 'payment' });
    for (const w of (p.wht_notes ?? []) as { charge_id: string; amount: number; reference: string }[]) d.lease_wht_notes.push({ ...w, id: crypto.randomUUID(), site_id: d.site_id, tenant_id: tenant, received_on: String(p.received_on) });
    allocateDemo(d, tenant);
  }
  if (action === 'security') d.lease_security.push({ id, site_id: d.site_id, tenant_id: tenant, kind: p.kind as 'cash' | 'guarantee', amount: Number(p.amount), received_on: String(p.received_on), expires: p.expires ? String(p.expires) : null, reference: String(p.reference) });
  if (action === 'prospect') d.lease_prospects.push({ id, unit_id: String(p.unit_id), name: String(p.name), stage: String(p.stage), note: String(p.note), created_at: new Date().toISOString() });
  if (action === 'notice') d.lease_notices.push({ id: operation, site_id: d.site_id, tenant_id: tenant, kind: p.kind as NoticeKind, recipient: String(p.recipient), cc: String(p.cc ?? ''), note: String(p.note ?? ''), created_at: new Date().toISOString(), snapshot: { lines: d.lease_charges.filter(c => (p.charge_ids as string[]).includes(c.id)).map(c => ({ ...c, cash_paid: chargeBalance(d, c).cashPaid, wht_received: chargeBalance(d, c).whtReceived })), settings: d.lease_settings[0], tenant: d.tenants.find(t => t.id === tenant)!, contact: d.lease_contacts.find(t => t.tenant_id === tenant) ?? null, site: d.site_id } });
  if (action === 'create') {
    const unit = d.units.find(u => u.id === p.unit_id)!;
    const area = Number(p.area); let tid = tenant;
    if (!(area > 0) || area > unit.area_sqm) throw new Error('Invalid space area.');
    if (unit.current_tenant_id && !unit.lease_agreement_id && (tid !== unit.current_tenant_id || area !== unit.area_sqm)) throw new Error('Register the full existing lease before splitting.');
    if (unit.lease_agreement_id && d.lease_charges.some(c => c.lease_id === unit.lease_agreement_id && c.period_end >= String(p.starts))) throw new Error('Issued charges cover this split date.');
    if (!tid) { tid = crypto.randomUUID(); d.tenants.push({ id: tid, site_id: d.site_id, name: String(p.tenant_name), unit: unit.label, email: String(p.email ?? '') }); }
    const total = d.units.reduce((s, u) => s + Number(u.area_sqm), 0);
    d.lease_agreements.push({ ...p, id, site_id: d.site_id, tenant_id: tid, name: String(p.name || unit.label), original_area: area * (1 + (total ? d.lease_settings[0].common_area / total : 0)), ended_on: null, created_at: new Date().toISOString(), created_by: actor } as unknown as LeaseAgreement);
    const space: LeaseSpace = { ...unit, current_tenant_id: tid, lease_agreement_id: id, area_sqm: area, vacant_since: null, revision: unit.revision + 1 };
    if (area < unit.area_sqm) { unit.area_sqm -= area; space.id = crypto.randomUUID(); space.label += ' · ' + id.slice(0, 8); d.units.push(space); } else d.units = d.units.map(u => u.id === unit.id ? space : u);
  }
  if (action === 'end') {
    const agreement = d.lease_agreements.find(l => l.id === p.lease_id)!;
    if (d.lease_charges.some(c => c.lease_id === agreement.id && c.period_end > String(p.ended_on))) throw new Error('Issued charges extend beyond this end date.');
    agreement.ended_on = String(p.ended_on);
    d.units.filter(u => u.lease_agreement_id === agreement.id).forEach(u => { u.current_tenant_id = null; u.lease_agreement_id = null; u.vacant_since = today; u.revision++; });
  }
  d.lease_events.push({ id, tenant_id: tenant || null, kind: action, detail: p, actor_id: actor, created_at: new Date().toISOString() });
  sessions.set(d.site_id, structuredClone(d)); operations.add(operation);
  return d;
}
