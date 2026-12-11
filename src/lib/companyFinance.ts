import { useCallback, useEffect, useState } from 'react';
import { supabase } from './supabase';

export interface CompanyCategory { id: string; name: string; account_id: string | null; active: boolean }
export interface CompanyAllocation { category_id: string; year: number; month: number; amount: number }
interface CompanyFinanceData { categories: CompanyCategory[]; allocations: CompanyAllocation[] }
const empty: CompanyFinanceData = { categories: [], allocations: [] };

const DEMO = import.meta.env.DEV && import.meta.env.VITE_ENABLE_DEMO_MODE === 'true';
let demoState: CompanyFinanceData | null = null;
const demoData = (): CompanyFinanceData => {
  if (!demoState) {
    const year = new Date().getFullYear();
    const cats: CompanyCategory[] = [
      { id: 'cc1', name: 'Head office operations', account_id: null, active: true },
      { id: 'cc2', name: 'Insurance & compliance', account_id: 'fa-5050', active: true },
      { id: 'cc3', name: 'Professional fees', account_id: 'fa-5070', active: true },
      { id: 'cc4', name: 'Marketing & business development', account_id: null, active: true },
    ];
    const months = Array.from({ length: 12 }, (_, i) => i + 1);
    const alloc = (category_id: string, amount: number): CompanyAllocation[] => months.map(month => ({ category_id, year, month, amount }));
    demoState = { categories: cats, allocations: [...alloc('cc1', 850000), ...alloc('cc2', 520000), ...alloc('cc3', 200000), ...alloc('cc4', 150000)] };
  }
  return demoState;
};

export function useCompanyFinance() {
  const [data, setData] = useState<CompanyFinanceData>(empty);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const refresh = useCallback(async () => {
    if (DEMO) { setData(demoData()); setLoading(false); return; }
    const [categories, allocations] = await Promise.all([
      supabase.from('company_budget_categories').select('*').order('name'),
      supabase.from('company_budget_allocations').select('*'),
    ]);
    const err = categories.error ?? allocations.error;
    if (err) { setError(err.message); setLoading(false); return; }
    setData({ categories: categories.data ?? [], allocations: (allocations.data ?? []).map(a => ({ ...a, amount: Number(a.amount) })) });
    setError(''); setLoading(false);
  }, []);
  useEffect(() => {
    let active = true;
    const load = () => { if (active) void refresh(); };
    load();
    if (DEMO) return () => { active = false; };
    const channel = supabase.channel(`company-finance-${crypto.randomUUID()}`);
    for (const table of ['company_budget_categories', 'company_budget_allocations']) channel.on('postgres_changes', { event: '*', schema: 'public', table }, load);
    channel.subscribe();
    const timer = window.setInterval(load, 30000);
    return () => { active = false; window.clearInterval(timer); void supabase.removeChannel(channel); };
  }, [refresh]);
  return { ...data, error, loading, refresh };
}

export async function saveCompanyCategory(name: string, id?: string, active = true, accountId?: string) {
  if (DEMO) {
    const cats = demoData().categories;
    const row = { id: id ?? `cc-demo-${Date.now()}`, name: name.trim(), active, account_id: accountId ?? null };
    const idx = cats.findIndex(c => c.id === row.id);
    if (idx >= 0) cats[idx] = { ...cats[idx], ...row }; else cats.push(row);
    return;
  }
  const { error } = await supabase.from('company_budget_categories').upsert({ ...(id ? { id } : {}), name: name.trim(), active, account_id: accountId || null });
  if (error) throw new Error(error.message);
}

export async function deleteCompanyCategory(id: string) {
  if (DEMO) { const d = demoData(); d.categories = d.categories.filter(c => c.id !== id); return; }
  const { error } = await supabase.from('company_budget_categories').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

export async function saveCompanyBudget(categoryId: string, startYear: number, startMonth: number, months: number[]) {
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
  const { error } = await supabase.rpc('save_company_budget', { p_category_id: categoryId, p_start_year: startYear, p_start_month: startMonth, p_months: months });
  if (error) throw new Error(error.message);
}

