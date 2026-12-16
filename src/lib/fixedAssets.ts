import { supabase } from './supabase';
import { MOCK_FIXED_ASSETS } from '../data/mockData';
import { useStore } from '../store/useStore';
import type { FinJournalEntry, FinJournalLine } from '../types';

export interface FixedAsset {
  id: string;
  name: string;
  assetType: string;
  purchaseDate: string;
  purchaseCost: number;
  salvageValue: number;
  siteId?: string;
  method: 'straight_line' | 'reducing_balance';
  usefulLifeMonths?: number;
  reducingRate?: number;
  assetAccountId: string;
  accumDepAccountId: string;
  depExpenseAccountId: string;
  bankAccountId: string;
  postedThrough?: string;          // first-of-month of last posted charge
  status: 'active' | 'disposed';
  disposedOn?: string;
  disposalProceeds?: number;
  disposalJournalId?: string;
  createdBy: string;
  createdAt: string;
}

export interface NewFixedAsset {
  name: string;
  assetType: string;
  purchaseDate: string;
  purchaseCost: number;
  salvageValue: number;
  siteId?: string;
  method: 'straight_line' | 'reducing_balance';
  usefulLifeMonths?: number;
  reducingRate?: number;
  assetAccountId: string;
  accumDepAccountId: string;
  depExpenseAccountId: string;
  bankAccountId?: string;
}

const fail = (e: { message?: string } | null | undefined) => { if (e) throw new Error(e.message || 'Request failed'); };

const DEMO = import.meta.env.DEV && import.meta.env.VITE_ENABLE_DEMO_MODE === 'true';
const demoAssets: FixedAsset[] = MOCK_FIXED_ASSETS.map(a => ({ ...a }));
let demoSeq = 0;

const monthEnd = (m: string) => { const [y, mo] = m.split('-').map(Number); return new Date(y, mo, 0).toISOString().slice(0, 10); };
const monthLabel = (m: string) => new Date(`${m}T12:00:00`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
const pushDemoJournals = (entries: FinJournalEntry[], lines: FinJournalLine[]) => {
  const s = useStore.getState();
  useStore.setState({ finJournalEntries: [...s.finJournalEntries, ...entries], finJournalLines: [...s.finJournalLines, ...lines] });
};
const demoEntry = (a: FixedAsset, kind: 'DEP' | 'DSP', month: string, date: string, ref: string, notes: string): FinJournalEntry => ({
  id: `je_demo_${++demoSeq}`, no: `${kind}-${a.id}-${month.replaceAll('-', '')}`, source: 'depreciation', sourceId: a.id,
  date, ref, notes, status: 'published', createdBy: 'Demo', createdAt: new Date().toISOString(), systemLocked: true,
});
const demoLine = (entryId: string, accountId: string, debit: number, credit: number, memo: string, siteId?: string): FinJournalLine =>
  ({ id: `jl_demo_${++demoSeq}`, entryId, accountId, debit, credit, memo, siteId });

const monthFirst = (d: string) => d.slice(0, 7) + '-01';
const nextMonth = (m: string) => { const [y, mo] = m.split('-').map(Number); return mo === 12 ? `${y + 1}-01-01` : `${y}-${String(mo + 1).padStart(2, '0')}-01`; };

export async function fetchFixedAssets(): Promise<FixedAsset[]> {
  if (DEMO) return [...demoAssets];
  const { data, error } = await supabase.from('fin_fixed_assets').select('*').order('purchase_date');
  fail(error);
  return (data ?? []).map(r => ({
    id: r.id, name: r.name, assetType: r.asset_type, purchaseDate: r.purchase_date,
    purchaseCost: Number(r.purchase_cost), salvageValue: Number(r.salvage_value), siteId: r.site_id ?? undefined,
    method: r.method, usefulLifeMonths: r.useful_life_months ?? undefined, reducingRate: r.reducing_rate ?? undefined,
    assetAccountId: r.asset_account_id, accumDepAccountId: r.accum_dep_account_id, depExpenseAccountId: r.dep_expense_account_id,
    bankAccountId: r.bank_account_id, postedThrough: r.posted_through ?? undefined, status: r.status,
    disposedOn: r.disposed_on ?? undefined, disposalProceeds: r.disposal_proceeds ?? undefined,
    disposalJournalId: r.disposal_journal_id ?? undefined, createdBy: r.created_by, createdAt: r.created_at,
  }));
}

export async function createFixedAsset(asset: NewFixedAsset): Promise<string> {
  if (DEMO) {
    const id = `fas_demo_${Date.now()}`;
    demoAssets.push({ ...asset, id, bankAccountId: asset.bankAccountId ?? 'fa-1010', status: 'active', createdBy: 'demo', createdAt: new Date().toISOString() });
    return id;
  }
  const { data, error } = await supabase.rpc('fin_create_fixed_asset', { p_asset: asset });
  fail(error);
  return String(data);
}

export async function runDepreciation(month?: string): Promise<{ posted: number; skipped: number; through: string }> {
  if (DEMO) {
    const now = new Date();
    const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const target = (month ?? `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, '0')}`).slice(0, 7);
    const entries: FinJournalEntry[] = []; const lines: FinJournalLine[] = []; let posted = 0;
    demoAssets.forEach(a => {
      if (a.status !== 'active') return;
      let m = a.postedThrough ?? monthFirst(a.purchaseDate);
      const limit = `${target.slice(0, 7)}-01`;
      while (m <= limit) {
        const c = charge(a, assetNbvAt(a, m));
        if (c <= 0) break;
        const e = demoEntry(a, 'DEP', m, monthEnd(m), `Depreciation — ${a.name} — ${monthLabel(m)}`,
          a.method === 'straight_line' ? `Straight line over ${a.usefulLifeMonths} months` : `Reducing balance at ${a.reducingRate}% per annum`);
        entries.push(e);
        lines.push(
          demoLine(e.id, a.depExpenseAccountId, c, 0, `Depreciation — ${a.name}`, a.siteId),
          demoLine(e.id, a.accumDepAccountId, 0, c, `Accumulated depreciation — ${a.name}`, a.siteId));
        a.postedThrough = m; posted++; m = nextMonth(m);
      }
    });
    if (entries.length) pushDemoJournals(entries, lines);
    return { posted, skipped: 0, through: `${target.slice(0, 7)}-28` };
  }
  const { data, error } = await supabase.rpc('fin_run_asset_depreciation', { p_month: month ?? null });
  fail(error);
  return data as { posted: number; skipped: number; through: string };
}

export async function disposeFixedAsset(assetId: string, date: string, proceeds: number, bankAccountId?: string): Promise<string> {
  if (DEMO) {
    const a = demoAssets.find(x => x.id === assetId);
    if (!a) throw new Error('Asset not found');
    if (a.status === 'disposed') throw new Error('Asset already disposed');
    await runDepreciation(date);
    const accum = a.purchaseCost - assetNbvAt(a, '9999-12-01');
    const nbv = a.purchaseCost - accum;
    const e = demoEntry(a, 'DSP', date, date, `Disposal — ${a.name}`, 'Asset derecognised; accumulated depreciation released, proceeds banked');
    const lines = [
      demoLine(e.id, a.accumDepAccountId, accum, 0, 'Accumulated depreciation released', a.siteId),
      demoLine(e.id, a.assetAccountId, 0, a.purchaseCost, 'Asset cost derecognised', a.siteId),
    ];
    if (proceeds > 0) lines.push(demoLine(e.id, bankAccountId ?? a.bankAccountId, proceeds, 0, 'Disposal proceeds', a.siteId));
    if (nbv - proceeds > 0) lines.push(demoLine(e.id, 'fa-6930', nbv - proceeds, 0, `Loss on disposal of ${a.name}`, a.siteId));
    if (proceeds - nbv > 0) lines.push(demoLine(e.id, 'fa-6930', 0, proceeds - nbv, `Gain on disposal of ${a.name}`, a.siteId));
    pushDemoJournals([e], lines);
    Object.assign(a, { status: 'disposed', disposedOn: date, disposalProceeds: proceeds, bankAccountId: bankAccountId ?? a.bankAccountId, disposalJournalId: e.id });
    return e.id;
  }
  const { data, error } = await supabase.rpc('fin_dispose_fixed_asset', { p_asset_id: assetId, p_date: date, p_proceeds: proceeds, p_bank_account_id: bankAccountId ?? null });
  fail(error);
  return String(data);
}

const charge = (a: Pick<FixedAsset, 'purchaseCost' | 'salvageValue' | 'method' | 'usefulLifeMonths' | 'reducingRate'>, nbv: number) => {
  const room = nbv - a.salvageValue;
  if (room <= 0) return 0;
  const monthly = a.method === 'straight_line'
    ? Math.round(((a.purchaseCost - a.salvageValue) / (a.usefulLifeMonths ?? 1)) * 100) / 100
    : Math.round(nbv * (a.reducingRate ?? 0) / 100 / 12 * 100) / 100;
  return Math.min(monthly, room);
};

/** Net book value at the start of a month ('YYYY-MM-01'), compounding posted months. */
export function assetNbvAt(asset: FixedAsset, month: string): number {
  let nbv = asset.purchaseCost;
  const start = monthFirst(asset.purchaseDate);
  const stop = asset.postedThrough ?? '';
  let m = start;
  while (stop && m <= stop && m < month) { nbv -= charge(asset, nbv); m = nextMonth(m); }
  return nbv;
}

export interface AssetScheduleRow {
  asset: FixedAsset;
  costBf: number; additions: number; disposals: number; costCf: number;
  accumBf: number; chargeYear: number; reliefYear: number; accumCf: number; nbv: number;
}

/** Auditor's fixed-asset schedule for a calendar year, derived from the locked depreciation journals. */
export function assetScheduleRows(assets: FixedAsset[], entries: FinJournalEntry[], lines: FinJournalLine[], year: number): AssetScheduleRow[] {
  const start = `${year}-01-01`, end = `${year}-12-31`;
  const assetById = new Map(assets.map(a => [a.id, a]));
  const depEntryIds = new Map(entries.filter(e => e.source === 'depreciation' && e.status === 'published' && e.sourceId).map(e => [e.id, e]));
  const chargeByAsset = new Map<string, { bf: number; yr: number; reliefYr: number }>();
  lines.forEach(l => {
    const e = depEntryIds.get(l.entryId);
    const asset = e?.sourceId ? assetById.get(e.sourceId) : undefined;
    if (!e || !asset || l.accountId !== asset.accumDepAccountId) return;
    const t = chargeByAsset.get(e.sourceId!) ?? { bf: 0, yr: 0, reliefYr: 0 };
    if (l.credit > 0) { if (e.date < start) t.bf += l.credit; else if (e.date <= end) t.yr += l.credit; }
    if (l.debit > 0 && e.date >= start && e.date <= end) t.reliefYr += l.debit;   // accumulated depreciation released on disposal
    chargeByAsset.set(e.sourceId!, t);
  });
  const rows: AssetScheduleRow[] = [];
  assets.forEach(a => {
    if (a.purchaseDate > end) return;
    const disposedBefore = a.disposedOn && a.disposedOn < start;
    if (disposedBefore) return;
    const ch = chargeByAsset.get(a.id) ?? { bf: 0, yr: 0, reliefYr: 0 };
    const costBf = a.purchaseDate < start ? a.purchaseCost : 0;
    const additions = a.purchaseDate >= start && a.purchaseDate <= end ? a.purchaseCost : 0;
    const disposals = a.disposedOn && a.disposedOn >= start && a.disposedOn <= end ? a.purchaseCost : 0;
    const costCf = costBf + additions - disposals;
    const accumCf = ch.bf + ch.yr - ch.reliefYr;
    rows.push({ asset: a, costBf, additions, disposals, costCf, accumBf: ch.bf, chargeYear: ch.yr, reliefYear: ch.reliefYr, accumCf, nbv: costCf - accumCf });
  });
  return rows;
}

export interface DepChargeRow { date: string; no: string; assetId: string; amount: number }

/** Per-charge detail for the depreciation export: every published charge line in a period. */
export function depreciationChargeRows(assets: FixedAsset[], entries: FinJournalEntry[], lines: FinJournalLine[], from: string, to: string): DepChargeRow[] {
  const assetIds = new Set(assets.map(a => a.id));
  const depEntries = new Map(entries.filter(e => e.source === 'depreciation' && e.status === 'published' && e.sourceId && assetIds.has(e.sourceId) && e.no.startsWith('DEP-') && e.date >= from && e.date <= to).map(e => [e.id, e]));
  return lines
    .filter(l => depEntries.has(l.entryId) && l.credit > 0)
    .map(l => { const e = depEntries.get(l.entryId)!; return { date: e.date, no: e.no, assetId: e.sourceId!, amount: l.credit }; })
    .sort((a, b) => a.date.localeCompare(b.date) || a.no.localeCompare(b.no));
}
