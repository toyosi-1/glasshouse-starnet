import { supabase } from './supabase';
import { MOCK_FIXED_ASSETS } from '../data/mockData';
import { useStore } from '../store/useStore';
import { exactImportAccount, importMoney, validImportDate } from './financeImportValidation';
import type { FinAccount, FinJournalEntry, FinJournalLine, Site } from '../types';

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
const demoEntry = (a: FixedAsset, kind: 'DEP' | 'DSP' | 'FAO', month: string, date: string, ref: string, notes: string): FinJournalEntry => ({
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

export async function postAssetOpening(assetId: string, amount: number, throughMonth: string | undefined, offsetAccountId: string): Promise<void> {
  if (DEMO) {
    const a = demoAssets.find(x => x.id === assetId);
    if (!a) throw new Error('Asset not found');
    if (a.postedThrough) throw new Error('Opening position can only be set before any depreciation has posted');
    if (amount > 0) {
      const e = demoEntry(a, 'FAO', new Date().toISOString().slice(0, 10), new Date().toISOString().slice(0, 10), `Opening accumulated depreciation — ${a.name}`, 'Register import: brought-forward position, not a period charge');
      pushDemoJournals([e], [
        demoLine(e.id, offsetAccountId, amount, 0, `Opening accumulated depreciation — ${a.name}`, a.siteId),
        demoLine(e.id, a.accumDepAccountId, 0, amount, `Accumulated depreciation brought forward — ${a.name}`, a.siteId)]);
    }
    if (throughMonth) a.postedThrough = throughMonth;
    return;
  }
  const { error } = await supabase.rpc('fin_import_asset_opening', { p_asset_id: assetId, p_amount: amount, p_through: throughMonth ?? null, p_offset_account_id: offsetAccountId });
  fail(error);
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
    if (l.credit > 0) { if (!e.no.startsWith('DEP-') || e.date < start) t.bf += l.credit; else if (e.date <= end) t.yr += l.credit; }   // FAO- openings and prior-year charges are B/F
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

/* ---------- Register import ---------- */
export const ASSET_IMPORT_TEMPLATE_HEADERS = ['Name', 'Asset type', 'Purchase date', 'Purchase cost', 'Salvage value', 'Facility', 'Method', 'Useful life (months)', 'Annual rate %', 'Asset account', 'Accumulated depreciation account', 'Depreciation expense account', 'Bank account', 'Accumulated depreciation b/f', 'Depreciation through'];
export const ASSET_IMPORT_TEMPLATE_ROWS = [['Toyota Hilux — operations fleet', 'Vehicle', '2025-03-10', '32000000', '6200000', 'Head Office', 'Straight line', '60', '', '1500', '1520', '5080', '1010', '3440000', '2025-12']];

const HEADER_ALIASES: [keyof ParsedImportRow, string[]][] = [
  ['name', ['name', 'asset', 'assetname', 'assetdescription', 'description']],
  ['assetType', ['assettype', 'type', 'category', 'assetcategory']],
  ['purchaseDate', ['purchasedate', 'acquisitiondate', 'dateacquired', 'purchased', 'acquisition']],
  ['purchaseCost', ['purchasecost', 'cost', 'costprice', 'acquisitioncost', 'grosscost']],
  ['salvageValue', ['salvagevalue', 'salvage', 'residualvalue', 'residual']],
  ['site', ['facility', 'site', 'location', 'branch']],
  ['method', ['method', 'depreciationmethod', 'depmethod']],
  ['usefulLifeMonths', ['usefullifemonths', 'usefullife', 'lifemonths', 'life', 'usefullifemonths']],
  ['reducingRate', ['reducingrate', 'annualrate', 'annualrate%', 'rate', 'depreciationrate', 'rate%']],
  ['assetAccount', ['assetaccount', 'assetglaccount', 'assetgl', 'costaccount', 'glaccount']],
  ['accumDepAccount', ['accumulateddepreciationaccount', 'accumdepaccount', 'accumulateddepaccount', 'accumulateddepreciation']],
  ['depExpenseAccount', ['depreciationexpenseaccount', 'depexpenseaccount', 'depexpense', 'depreciationaccount', 'expenseaccount']],
  ['bankAccount', ['bankaccount', 'bank', 'proceedsaccount']],
  ['openingAccum', ['accumulateddepreciationbf', 'accumdepbf', 'depreciationbf', 'openingaccumdep', 'depreciationbf', 'accumdepbf', 'accdepbf', 'depreciationb/f', 'accumulateddepreciationb/f']],
  ['depThrough', ['depreciationthrough', 'depreciatedthrough', 'depto', 'asof', 'depreciationasof', 'depthrough']],
];
interface ParsedImportRow { name: string; assetType: string; purchaseDate: string; purchaseCost: string; salvageValue: string; site: string; method: string; usefulLifeMonths: string; reducingRate: string; assetAccount: string; accumDepAccount: string; depExpenseAccount: string; bankAccount: string; openingAccum: string; depThrough: string }
export interface AssetImportRow { line: number; asset: NewFixedAsset; openingAccum: number; depThrough?: string; errors: string[] }

const REQUIRED_COLS: (keyof ParsedImportRow)[] = ['name', 'purchaseDate', 'purchaseCost', 'method', 'assetAccount', 'accumDepAccount', 'depExpenseAccount'];
const REQUIRED_LABEL: Record<keyof ParsedImportRow, string> = { name: 'Name', assetType: 'Asset type', purchaseDate: 'Purchase date', purchaseCost: 'Purchase cost', salvageValue: 'Salvage value', site: 'Facility', method: 'Method', usefulLifeMonths: 'Useful life (months)', reducingRate: 'Annual rate %', assetAccount: 'Asset account', accumDepAccount: 'Accumulated depreciation account', depExpenseAccount: 'Depreciation expense account', bankAccount: 'Bank account', openingAccum: 'Accumulated depreciation b/f', depThrough: 'Depreciation through' };

export function parseAssetImport(headers: string[], rows: string[][], accounts: Pick<FinAccount, 'id' | 'code' | 'name' | 'type'>[], sites: Pick<Site, 'id' | 'name'>[]) {
  const norm = (h: string) => h.toLowerCase().replace(/[^a-z%]/g, '');
  const col = new Map<keyof ParsedImportRow, number>();
  headers.forEach((h, i) => {
    const n = norm(h);
    const hit = HEADER_ALIASES.find(([key, aliases]) => aliases.includes(n) && !col.has(key));
    if (hit) col.set(hit[0], i);
  });
  const missing = REQUIRED_COLS.filter(c => !col.has(c)).map(c => REQUIRED_LABEL[c]);
  const fixedAccounts = accounts.filter(a => a.type === 'Fixed Asset');
  const expenseAccounts = accounts.filter(a => ['Expense', 'Other Expense', 'Cost of Goods Sold'].includes(a.type));
  const bankAccounts = accounts.filter(a => ['Cash', 'Bank'].includes(a.type));
  const equityAccounts = accounts.filter(a => a.type === 'Equity');
  const cell = (r: string[], key: keyof ParsedImportRow) => (col.has(key) ? (r[col.get(key)!] ?? '').trim() : '');
  const result: AssetImportRow[] = rows.map((r, i) => {
    const errors: string[] = [];
    const name = cell(r, 'name');
    if (!name) errors.push('Name is blank');
    const purchaseDate = cell(r, 'purchaseDate');
    if (!validImportDate(purchaseDate)) errors.push(`Purchase date "${purchaseDate}" must be YYYY-MM-DD`);
    const purchaseCost = importMoney(cell(r, 'purchaseCost'));
    if (!Number.isFinite(purchaseCost) || purchaseCost <= 0) errors.push(`Purchase cost "${cell(r, 'purchaseCost')}" is not a positive amount`);
    const salvageValue = cell(r, 'salvageValue') ? importMoney(cell(r, 'salvageValue')) : 0;
    if (!Number.isFinite(salvageValue) || salvageValue < 0) errors.push(`Salvage value "${cell(r, 'salvageValue')}" is not an amount`);
    else if (Number.isFinite(purchaseCost) && purchaseCost > 0 && salvageValue >= purchaseCost) errors.push('Salvage value must be below the purchase cost');
    const methodRaw = cell(r, 'method').toLowerCase().replace(/[_ ]/g, '');
    const method: NewFixedAsset['method'] | undefined = ['straightline', 'sl'].includes(methodRaw) ? 'straight_line' : ['reducingbalance', 'rb', 'reducing'].includes(methodRaw) ? 'reducing_balance' : undefined;
    if (!method) errors.push(`Method "${cell(r, 'method')}" — use "Straight line" or "Reducing balance"`);
    const usefulLifeMonths = cell(r, 'usefulLifeMonths') ? Number(cell(r, 'usefulLifeMonths')) : undefined;
    const reducingRate = cell(r, 'reducingRate') ? Number(cell(r, 'reducingRate')) : undefined;
    if (method === 'straight_line' && (!usefulLifeMonths || !Number.isInteger(usefulLifeMonths) || usefulLifeMonths <= 0)) errors.push('Straight line needs a positive whole useful life in months');
    if (method === 'reducing_balance' && (!reducingRate || reducingRate <= 0 || reducingRate > 100)) errors.push('Reducing balance needs an annual rate between 0 and 100');
    const assetAccountId = exactImportAccount(cell(r, 'assetAccount'), fixedAccounts);
    const accumDepAccountId = exactImportAccount(cell(r, 'accumDepAccount'), fixedAccounts);
    const depExpenseAccountId = exactImportAccount(cell(r, 'depExpenseAccount'), expenseAccounts);
    const bankAccountId = cell(r, 'bankAccount') ? exactImportAccount(cell(r, 'bankAccount'), bankAccounts) : undefined;
    if (!assetAccountId) errors.push(`Asset account "${cell(r, 'assetAccount')}" does not match a Fixed Asset account (use code or exact name)`);
    if (!accumDepAccountId) errors.push(`Accumulated depreciation account "${cell(r, 'accumDepAccount')}" does not match a Fixed Asset account`);
    if (!depExpenseAccountId) errors.push(`Depreciation expense account "${cell(r, 'depExpenseAccount')}" does not match an Expense account`);
    if (cell(r, 'bankAccount') && !bankAccountId) errors.push(`Bank account "${cell(r, 'bankAccount')}" does not match a Cash/Bank account`);
    const siteName = cell(r, 'site');
    const siteHit = siteName ? sites.filter(s => s.name.toLowerCase() === siteName.toLowerCase()) : [];
    if (siteName && siteHit.length !== 1) errors.push(`Facility "${siteName}" does not match exactly one site name`);
    const openingAccum = cell(r, 'openingAccum') ? importMoney(cell(r, 'openingAccum')) : 0;
    if (!Number.isFinite(openingAccum) || openingAccum < 0) errors.push(`Accumulated depreciation b/f "${cell(r, 'openingAccum')}" is not an amount`);
    else if (Number.isFinite(purchaseCost) && openingAccum > purchaseCost - (Number.isFinite(salvageValue) ? salvageValue : 0)) errors.push('Accumulated depreciation b/f exceeds cost less salvage');
    let depThrough: string | undefined;
    const throughRaw = cell(r, 'depThrough');
    if (throughRaw) {
      const iso = /^\d{4}-\d{2}$/.test(throughRaw) ? `${throughRaw}-01` : throughRaw;
      if (!validImportDate(iso)) errors.push(`Depreciation through "${throughRaw}" must be YYYY-MM or YYYY-MM-DD`);
      else {
        depThrough = iso.slice(0, 7) + '-01';
        if (depThrough >= new Date().toISOString().slice(0, 7) + '-01') errors.push('Depreciation through must be a month before the current month');
      }
    }
    if (openingAccum > 0 && !depThrough) errors.push('Accumulated depreciation b/f needs a "Depreciation through" month');
    if (!equityAccounts.length) errors.push('No Equity account exists for the opening-balance offset');
    return {
      line: i + 2,
      asset: { name, assetType: cell(r, 'assetType') || 'General', purchaseDate, purchaseCost, salvageValue, siteId: siteHit[0]?.id, method: method ?? 'straight_line', usefulLifeMonths, reducingRate, assetAccountId: assetAccountId ?? '', accumDepAccountId: accumDepAccountId ?? '', depExpenseAccountId: depExpenseAccountId ?? '', bankAccountId },
      openingAccum: Number.isFinite(openingAccum) ? openingAccum : 0, depThrough, errors,
    };
  });
  return { missing, rows: result };
}

/** Per-charge detail for the depreciation export: every published charge line in a period. */
export function depreciationChargeRows(assets: FixedAsset[], entries: FinJournalEntry[], lines: FinJournalLine[], from: string, to: string): DepChargeRow[] {
  const assetIds = new Set(assets.map(a => a.id));
  const depEntries = new Map(entries.filter(e => e.source === 'depreciation' && e.status === 'published' && e.sourceId && assetIds.has(e.sourceId) && e.no.startsWith('DEP-') && e.date >= from && e.date <= to).map(e => [e.id, e]));
  return lines
    .filter(l => depEntries.has(l.entryId) && l.credit > 0)
    .map(l => { const e = depEntries.get(l.entryId)!; return { date: e.date, no: e.no, assetId: e.sourceId!, amount: l.credit }; })
    .sort((a, b) => a.date.localeCompare(b.date) || a.no.localeCompare(b.no));
}
