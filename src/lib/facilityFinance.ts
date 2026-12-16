import { useCallback, useEffect, useState } from 'react';
import { supabase } from './supabase';
import {
  MOCK_FACILITY_CATEGORIES, MOCK_FACILITY_LINE_ITEMS, MOCK_FACILITY_ALLOCATIONS,
  MOCK_FACILITY_ITEM_ALLOCATIONS, MOCK_FACILITY_PAYMENTS,
} from '../data/mockData';

import type { FacilityCategory, FacilityAllocation, FacilityLineItem, FacilityLineItemAllocation, FacilityPayment } from './facilityBudget';
export { categoryBalance, lineItemBalance } from './facilityBudget';
export type { FacilityCategory, FacilityAllocation, FacilityLineItem, FacilityLineItemAllocation, FacilityPayment } from './facilityBudget';
interface FacilityFinanceData { categories: FacilityCategory[]; lineItems: FacilityLineItem[]; allocations: FacilityAllocation[]; itemAllocations: FacilityLineItemAllocation[]; payments: FacilityPayment[] }
const empty: FacilityFinanceData = { categories: [], lineItems: [], allocations: [], itemAllocations: [], payments: [] };

const DEMO = import.meta.env.DEV && import.meta.env.VITE_ENABLE_DEMO_MODE === 'true';
let demoState: FacilityFinanceData | null = null;
const demoData = (): FacilityFinanceData => {
  if (!demoState) demoState = {
    categories: MOCK_FACILITY_CATEGORIES.map(c => ({ ...c })),
    lineItems: MOCK_FACILITY_LINE_ITEMS.map(i => ({ ...i })),
    allocations: MOCK_FACILITY_ALLOCATIONS.map(a => ({ ...a })),
    itemAllocations: MOCK_FACILITY_ITEM_ALLOCATIONS.map(a => ({ ...a })),
    payments: MOCK_FACILITY_PAYMENTS.map(pay => ({ ...pay })),
  };
  return demoState;
};
export function useFacilityFinance() {
  const [data, setData] = useState<FacilityFinanceData>(empty);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const refresh = useCallback(async () => {
    if (DEMO) { setData(demoData()); setLoading(false); return; }
    const [categories, lineItems, allocations, itemAllocations, payments] = await Promise.all([
      supabase.from('facility_budget_categories').select('*').order('sort_order').order('name'),
      supabase.from('facility_budget_line_items').select('*').order('code'),
      supabase.from('facility_budget_allocations').select('*'),
      supabase.from('facility_budget_line_item_allocations').select('*'),
      supabase.from('facility_budget_payments').select('*').order('paid_on', { ascending: false }),
    ]);
    const err = categories.error ?? lineItems.error ?? allocations.error ?? itemAllocations.error ?? payments.error;
    if (err) { setError(err.message); setLoading(false); return; }
    setData({ categories: categories.data ?? [], lineItems: lineItems.data ?? [], allocations: (allocations.data ?? []).map(a => ({ ...a, amount: Number(a.amount) })), itemAllocations: (itemAllocations.data ?? []).map(a => ({ ...a, amount: Number(a.amount) })), payments: (payments.data ?? []).map(p => ({ ...p, gross_amount: Number(p.gross_amount), tax_amount: Number(p.tax_amount), net_amount: Number(p.net_amount) })) });
    setError(''); setLoading(false);
  }, []);
  useEffect(() => {
    let active = true;
    const load = () => { if (active) void refresh(); };
    load();
    if (DEMO) return () => { active = false; };
    const channel = supabase.channel(`facility-finance-${crypto.randomUUID()}`);
    for (const table of ['facility_budget_categories', 'facility_budget_line_items', 'facility_budget_allocations', 'facility_budget_line_item_allocations', 'facility_budget_payments']) channel.on('postgres_changes', { event: '*', schema: 'public', table }, load);
    channel.subscribe();
    const timer = window.setInterval(load, 30000);
    return () => { active = false; window.clearInterval(timer); void supabase.removeChannel(channel); };
  }, [refresh]);
  return { ...data, error, loading, refresh };
}

export interface SiteBudget { annual: number; yearSpend: number; monthSpend: number }
// Finance-entered budgets are the source of truth once a site has allocations;
// other dashboards read these so every view agrees on the same figures.
export function useSiteBudgets(): Map<string, SiteBudget> {
  const { categories, allocations, payments } = useFacilityFinance();
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  const siteByCategory = new Map(categories.map(c => [c.id, c.site_id]));
  const map = new Map<string, SiteBudget>();
  for (const a of allocations) {
    if (a.year !== year) continue;
    const siteId = siteByCategory.get(a.category_id);
    if (!siteId) continue;
    const b = map.get(siteId) ?? { annual: 0, yearSpend: 0, monthSpend: 0 };
    b.annual += a.amount;
    map.set(siteId, b);
  }
  for (const p of payments) {
    if (Number(p.paid_on.slice(0, 4)) !== year) continue;
    const siteId = p.site_id || siteByCategory.get(p.category_id);
    if (!siteId || !map.has(siteId)) continue;
    const b = map.get(siteId)!;
    b.yearSpend += p.gross_amount;
    if (Number(p.paid_on.slice(5, 7)) === month) b.monthSpend += p.gross_amount;
  }
  return map;
}
export async function saveFacilityCategory(siteId: string, name: string, id?: string, active = true, accountId?: string) {
  if (DEMO) {
    const cats = demoData().categories;
    const row = { id: id ?? `fbc-demo-${Date.now()}`, site_id: siteId, name: name.trim(), active, account_id: accountId || undefined };
    const idx = cats.findIndex(c => c.id === row.id);
    if (idx >= 0) cats[idx] = { ...cats[idx], ...row }; else cats.push(row);
    return;
  }
  const { error } = await supabase.from('facility_budget_categories').upsert({ ...(id ? { id } : {}), site_id: siteId, name: name.trim(), active, account_id: accountId || null });
  if (error) throw new Error(error.message);
}
export async function saveFacilityLineItem(item: { id?: string; categoryId: string; siteId: string; code: string; name: string; itemType: string; sourceBudgetLine?: string; active?: boolean; accountId?: string }) {
  if (DEMO) {
    const items = demoData().lineItems;
    const row: FacilityLineItem = { id: item.id ?? `fli-demo-${Date.now()}`, category_id: item.categoryId, site_id: item.siteId, code: item.code.trim().toUpperCase(), name: item.name.trim(), item_type: item.itemType.trim(), source_budget_line: item.sourceBudgetLine?.trim() || undefined, account_id: item.accountId || undefined, active: item.active ?? true };
    const idx = items.findIndex(i => i.id === row.id);
    if (idx >= 0) items[idx] = { ...items[idx], ...row }; else items.push(row);
    return;
  }
  const { error } = await supabase.from('facility_budget_line_items').upsert({
    ...(item.id ? { id: item.id } : {}),
    category_id: item.categoryId,
    site_id: item.siteId,
    code: item.code.trim().toUpperCase(),
    name: item.name.trim(),
    item_type: item.itemType.trim(),
    source_budget_line: item.sourceBudgetLine?.trim() || null,
    account_id: item.accountId || null,
    ...(item.active !== undefined ? { active: item.active } : {}),
  });
  if (error) throw new Error(error.message);
}
export async function saveFacilityBudget(categoryId: string, startYear: number, startMonth: number, months: number[]) {
  if (DEMO) {
    const allocs = demoData().allocations;
    months.forEach((amount, i) => {
      let y = startYear, m = startMonth + i;
      while (m > 12) { m -= 12; y += 1; }
      const row = { category_id: categoryId, year: y, month: m, amount };
      const idx = allocs.findIndex(a => a.category_id === categoryId && a.year === y && a.month === m);
      if (idx >= 0) allocs[idx] = row; else allocs.push(row);
    });
    return;
  }
  const { error } = await supabase.rpc('save_facility_budget', { p_category_id: categoryId, p_start_year: startYear, p_start_month: startMonth, p_months: months });
  if (error) throw new Error(error.message);
}
export async function saveFacilityLineItemBudget(lineItemId: string, startYear: number, startMonth: number, months: number[]) {
  if (DEMO) {
    const allocs = demoData().itemAllocations;
    months.forEach((amount, i) => {
      let y = startYear, m = startMonth + i;
      while (m > 12) { m -= 12; y += 1; }
      const row = { line_item_id: lineItemId, year: y, month: m, amount };
      const idx = allocs.findIndex(a => a.line_item_id === lineItemId && a.year === y && a.month === m);
      if (idx >= 0) allocs[idx] = row; else allocs.push(row);
    });
    return;
  }
  const { error } = await supabase.rpc('save_facility_line_item_budget', { p_line_item_id: lineItemId, p_start_year: startYear, p_start_month: startMonth, p_months: months });
  if (error) throw new Error(error.message);
}
export async function deleteFacilityLineItem(id: string) {
  if (DEMO) { const d = demoData(); d.lineItems = d.lineItems.filter(i => i.id !== id); return; }
  const { error } = await supabase.from('facility_budget_line_items').delete().eq('id', id);
  if (error) throw new Error(error.message);
}
export async function deleteFacilityCategory(id: string) {
  if (DEMO) { const d = demoData(); d.categories = d.categories.filter(c => c.id !== id); return; }
  const { error } = await supabase.from('facility_budget_categories').delete().eq('id', id);
  if (error) throw new Error(error.message);
}
export async function recordFacilityPayment(requestId: string, categoryId: string, paidOn: string, reference: string, receiptUrl?: string, amount?: number) {
  if (DEMO) {
    const gross = amount ?? 0;
    demoData().payments.push({ id: `fp-demo-${Date.now()}`, request_id: requestId, category_id: categoryId, site_id: '', paid_on: paidOn, gross_amount: gross, tax_amount: 0, net_amount: gross, reference, receipt_url: receiptUrl, recorded_by: 'demo' });
    return;
  }
  const { error } = await supabase.rpc('record_facility_payment', { p_request_id: requestId, p_category_id: categoryId, p_paid_on: paidOn, p_reference: reference, p_receipt_url: receiptUrl ?? null, p_amount: amount ?? null });
  if (error) throw new Error(error.message);
}
// Attaches a receipt to a request's payment record when one exists (which also
// stamps the request + audit trail server-side), else writes the request column
// directly for historical payments recorded before the register.
export async function attachReceiptToRequest(requestId: string, receiptUrl: string) {
  if (DEMO) {
    const payment = demoData().payments.find(p => p.request_id === requestId);
    if (payment) payment.receipt_url = receiptUrl;
    return;
  }
  const { data: payment, error } = await supabase.from('facility_budget_payments').select('id').eq('request_id', requestId).maybeSingle();
  if (error) throw new Error(error.message);
  if (payment) return attachFacilityReceipt(payment.id, receiptUrl);
  const { error: updateError } = await supabase.from('requests').update({ payment_receipt_url: receiptUrl }).eq('id', requestId);
  if (updateError) throw new Error(updateError.message);
}
export async function attachFacilityReceipt(paymentId: string, receiptUrl: string) {
  if (DEMO) {
    const payment = demoData().payments.find(p => p.id === paymentId);
    if (payment) payment.receipt_url = receiptUrl;
    return;
  }
  const { error } = await supabase.rpc('attach_facility_payment_receipt', { p_payment_id: paymentId, p_receipt_url: receiptUrl });
  if (error) throw new Error(error.message);
}
