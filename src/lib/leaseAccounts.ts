import { supabase } from './supabase';
import type { PropertyUnit } from './tenancyRegistry';

export interface LeaseSettings {
  site_id: string; common_area: number; vat_rent: number; vat_sc: number; wht_rent: number; wht_sc: number;
  issuer: string; signer: string; remit: string; reply_to: string; revision: number;
}
export interface LeaseAccount { id: string; site_id: string; name: string; unit: string; email: string; phone?: string }
export interface LeaseAgreement {
  id: string; site_id: string; tenant_id: string; name: string; starts: string; expires: string; bill_from: string;
  rent_rate: number; sc_rate: number; frequency: number; review_pct: number; review_years: number; deposit_months: number;
  original_area: number; ended_on: string | null; created_at: string; created_by: string;
}
export interface LeaseSpace extends PropertyUnit { lease_agreement_id: string | null; vacant_since: string | null }
export interface LeaseCharge {
  id: string; site_id: string; tenant_id: string; lease_id: string; kind: 'rent' | 'service_charge'; due: string;
  period_start: string; period_end: string; area: number; rate: number; net: number; vat: number; wht: number;
}
export interface LeaseReceipt { id: string; site_id: string; tenant_id: string; received_on: string; amount: number; method: string; reference: string; kind: string }
export interface LeaseWht { id: string; site_id: string; charge_id: string; tenant_id: string; received_on: string; amount: number; reference: string }
export interface LeaseSecurity { id: string; site_id: string; tenant_id: string; kind: 'cash' | 'guarantee' | 'application'; amount: number; received_on: string; expires: string | null; reference: string }
export interface LeaseNotice {
  id: string; site_id: string; tenant_id: string; kind: NoticeKind; recipient: string; cc: string; note: string; created_at: string;
  snapshot: { lines: (LeaseCharge & { cash_paid: number; wht_received: number })[]; settings: LeaseSettings; tenant: LeaseAccount; contact: LeaseContact | null; site: string };
}
export interface LeaseContact { tenant_id: string; cc: string; attention: string; revision: number }
export interface LeaseProspect { id: string; unit_id: string; name: string; stage: string; note: string; created_at: string }
export interface LeaseEvent { id: string; tenant_id: string | null; kind: string; detail: Record<string, unknown>; actor_id: string; created_at: string }
export interface LeaseSnapshot {
  site_id: string; today: string; tenants: LeaseAccount[]; units: LeaseSpace[]; lease_settings: LeaseSettings[];
  lease_agreements: LeaseAgreement[]; lease_contacts: LeaseContact[]; lease_charges: LeaseCharge[]; lease_receipts: LeaseReceipt[];
  lease_allocations: { receipt_id: string; charge_id: string; site_id: string; amount: number }[];
  lease_wht_notes: LeaseWht[]; lease_security: LeaseSecurity[]; lease_notices: LeaseNotice[]; lease_prospects: LeaseProspect[]; lease_events: LeaseEvent[];
}
export type NoticeKind = 'demand' | 'reminder' | 'final' | 'lod';
export type LeaseAction = 'settings' | 'contact' | 'create' | 'end' | 'generate' | 'receipt' | 'security' | 'deposit' | 'notice' | 'prospect';
export const NOTICE_LABELS: Record<NoticeKind, string> = { demand: 'Demand notice', reminder: 'Reminder', final: 'Final reminder', lod: 'Letter of demand' };
export const roundLease = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;
export const leaseMoney = (value: number) => new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 2 }).format(value);
export const leaseToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
export const leaseDay = (date: string) => Date.parse(`${date}T00:00:00Z`);
export const daysBetween = (from: string, to: string) => Math.round((leaseDay(to) - leaseDay(from)) / 86400000);
export function leaseDate(date: string | null | undefined) {
  return date ? new Date(leaseDay(date)).toLocaleDateString('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' }) : '—';
}
export function shiftMonths(date: string, months: number) {
  const [y, m, d] = date.split('-').map(Number);
  const last = new Date(Date.UTC(y, m - 1 + months + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + months, Math.min(d, last))).toISOString().slice(0, 10);
}
export const shiftDays = (date: string, days: number) => new Date(leaseDay(date) + days * 86400000).toISOString().slice(0, 10);
export const stageForDays = (days: number) => days <= 0 ? 'Current' : days <= 14 ? 'Reminder' : days <= 44 ? 'Final reminder' : days <= 89 ? 'Letter of demand' : 'Escalation';
export function currentRate(lease: LeaseAgreement, date: string) {
  let years = Number(date.slice(0, 4)) - Number(lease.starts.slice(0, 4));
  if (date.slice(5) < lease.starts.slice(5)) years--;
  return Number(lease.rent_rate) * Math.pow(1 + Number(lease.review_pct) / 100, lease.review_years ? Math.floor(Math.max(0, years) / lease.review_years) : 0);
}
export function nextLeaseReview(lease: LeaseAgreement, today: string) {
  if (!lease.review_pct || !lease.review_years || lease.ended_on) return null;
  for (let i = 1; i <= 100; i++) {
    const date = shiftMonths(lease.starts, i * lease.review_years * 12);
    if (date > lease.expires) return null;
    if (date > today) return date;
  }
  return null;
}
export function defaultLeaseSettings(site: string): LeaseSettings {
  return { site_id: site, common_area: 0, vat_rent: 0, vat_sc: 7.5, wht_rent: 10, wht_sc: 0, issuer: 'Glasshouse Works Management', signer: '', remit: '', reply_to: '', revision: 1 };
}
export function chargeBalance(data: LeaseSnapshot, charge: LeaseCharge) {
  const cashPaid = roundLease(data.lease_allocations.filter(a => a.charge_id === charge.id).reduce((s, a) => s + Number(a.amount), 0));
  const whtReceived = roundLease(data.lease_wht_notes.filter(a => a.charge_id === charge.id).reduce((s, a) => s + Number(a.amount), 0));
  const cash = roundLease(Math.max(0, Number(charge.net) + Number(charge.vat) - Number(charge.wht) - cashPaid));
  const wht = roundLease(Math.max(0, Number(charge.wht) - whtReceived));
  const days = Math.max(0, daysBetween(charge.due, data.today));
  const status = charge.due > data.today ? (cash ? 'Upcoming' : 'Paid ahead') : !cash ? (wht ? 'WHT note due' : 'Settled') : !days ? 'Due today' : cashPaid ? 'Part-paid' : 'Overdue';
  return { cashPaid, whtReceived, cash, wht, days, status, total: roundLease(cash + wht) };
}
export function accountSummary(data: LeaseSnapshot, tenantId: string) {
  const charges = data.lease_charges.filter(c => c.tenant_id === tenantId).sort((a, b) => a.due.localeCompare(b.due) || a.kind.localeCompare(b.kind) || a.id.localeCompare(b.id));
  const buckets = [0, 0, 0, 0]; let billed = 0, collected = 0, overdue = 0, oldest = 0, wht = 0;
  for (const c of charges) {
    const balance = chargeBalance(data, c);
    if (c.due <= data.today) {
      billed += Number(c.net) + Number(c.vat); collected += balance.cashPaid + balance.whtReceived; if (balance.cashPaid > 0) wht += balance.wht;
      if (c.due < data.today && balance.cash > 0) {
        overdue += balance.cash; oldest = Math.max(oldest, balance.days);
        buckets[balance.days <= 30 ? 0 : balance.days <= 60 ? 1 : balance.days <= 90 ? 2 : 3] += balance.cash;
      }
    }
  }
  const security = data.lease_security.filter(s => s.tenant_id === tenantId);
  const deposit = security.reduce((s, r) => s + (r.kind === 'cash' ? Number(r.amount) : r.kind === 'application' ? -Number(r.amount) : 0), 0);
  const receipts = data.lease_receipts.filter(r => r.tenant_id === tenantId);
  const credit = receipts.reduce((s, r) => s + Number(r.amount) - data.lease_allocations.filter(a => a.receipt_id === r.id).reduce((n, a) => n + Number(a.amount), 0), 0);
  const next = charges.find(c => c.due > data.today && chargeBalance(data, c).total > 0);
  return { charges, buckets, billed, collected, overdue, oldest, wht, deposit, credit: roundLease(credit), next, stage: stageForDays(oldest), security };
}
export function areaForLease(data: LeaseSnapshot, leaseId: string) {
  const net = data.units.filter(u => u.lease_agreement_id === leaseId).reduce((s, u) => s + Number(u.area_sqm), 0);
  const total = data.units.reduce((s, u) => s + Number(u.area_sqm), 0);
  const shared = total ? net / total * Number(data.lease_settings[0]?.common_area ?? 0) : 0;
  return { net, shared, chargeable: net + shared };
}
export async function loadLeaseSnapshot(site: string): Promise<LeaseSnapshot> {
  const { data, error } = await supabase.rpc('lease_snapshot', { p_site: site });
  if (error) throw error;
  if (!data) throw new Error('The lease workspace was not returned.');
  return data as LeaseSnapshot;
}
export async function postLeaseCommand(site: string, action: LeaseAction, payload: Record<string, unknown>, operation: string): Promise<LeaseSnapshot> {
  const { data, error } = await supabase.rpc('lease_command', { p_site: site, p_action: action, p_payload: payload, p_operation: operation });
  if (error) throw error;
  if (!data) throw new Error('The lease operation was not confirmed. Retry with the same input.');
  return data as LeaseSnapshot;
}
