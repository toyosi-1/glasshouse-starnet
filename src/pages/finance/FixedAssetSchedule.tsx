import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, FileBarChart, Printer } from 'lucide-react';
import { useStore, reportSaveError } from '../../store/useStore';
import { fetchFixedAssets, assetScheduleRows, type FixedAsset } from '../../lib/fixedAssets';
import { auditCsv } from '../../lib/accountingAudit';
import { downloadFinanceWorkbook } from '../../lib/financeWorkbook';
import { SearchableSelect } from '../../components/shared/SearchableSelect';
import { REPORT_LOGO } from '../fm/report/logo';
import { formatCurrency, formatDate } from '../../utils/helpers';

const HEADERS = ['Asset', 'Type', 'Facility', 'Purchased', 'Method', 'Cost B/F', 'Additions', 'Disposals', 'Cost C/F', 'Accum. Dep. B/F', 'Charge for Year', 'Disposal Relief', 'Accum. Dep. C/F', 'Net Book Value', 'Status'];
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const num = (v: number) => v.toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function scheduleDocument(rows: ReturnType<typeof assetScheduleRows>, year: number, siteName: (id?: string) => string): string {
  const body = rows.map(r => `<tr>
    <td>${esc(r.asset.name)}</td><td>${esc(r.asset.assetType)}</td><td>${esc(siteName(r.asset.siteId))}</td><td>${esc(r.asset.purchaseDate)}</td>
    <td>${r.asset.method === 'straight_line' ? `SL ${r.asset.usefulLifeMonths}m` : `RB ${r.asset.reducingRate}%`}</td>
    <td class="n">${num(r.costBf)}</td><td class="n">${num(r.additions)}</td><td class="n">${num(r.disposals)}</td><td class="n">${num(r.costCf)}</td>
    <td class="n">${num(r.accumBf)}</td><td class="n">${num(r.chargeYear)}</td><td class="n">${num(r.reliefYear)}</td><td class="n">${num(r.accumCf)}</td>
    <td class="n b">${num(r.nbv)}</td><td>${r.asset.status === 'disposed' ? `Disposed ${esc(r.asset.disposedOn ?? '')}` : 'Active'}</td></tr>`).join('');
  const totals = rows.reduce((t, r) => ({ costBf: t.costBf + r.costBf, additions: t.additions + r.additions, disposals: t.disposals + r.disposals, costCf: t.costCf + r.costCf, accumBf: t.accumBf + r.accumBf, charge: t.charge + r.chargeYear, relief: t.relief + r.reliefYear, accumCf: t.accumCf + r.accumCf, nbv: t.nbv + r.nbv }), { costBf: 0, additions: 0, disposals: 0, costCf: 0, accumBf: 0, charge: 0, relief: 0, accumCf: 0, nbv: 0 });
  return `<!doctype html><html><head><meta charset="utf-8"><title>Fixed asset schedule ${year}</title><style>
    @page{size:A4 landscape;margin:14mm}*{box-sizing:border-box}body{font:9pt/1.45 Arial,sans-serif;color:#17222d;margin:0}
    header{display:flex;align-items:center;justify-content:space-between;border-bottom:3px solid #0E9F6E;padding-bottom:10px;margin-bottom:14px}
    header img{width:150px;object-fit:contain}header div{text-align:right;font-size:9pt;color:#5a6a74}
    h1{font-size:16pt;margin:0 0 2px}h2{font-size:10pt;font-weight:400;margin:0;color:#5a6a74}
    table{border-collapse:collapse;width:100%;font-size:8.2pt}th,td{border:1px solid #b9c4bd;padding:4px 6px;text-align:left;vertical-align:top}
    th{background:#eef5f0;font-size:7.6pt;text-transform:uppercase;letter-spacing:.03em}td.n,th.n{text-align:right;font-variant-numeric:tabular-nums}
    tr.total td{font-weight:700;background:#f4f8f5}td.b{font-weight:700}
    footer{margin-top:12px;font-size:8pt;color:#5a6a74;border-top:1px solid #d6ddd1;padding-top:6px}
  </style></head><body>
    <header><img src="${REPORT_LOGO}" alt="Glasshouse"><div><h1>FIXED ASSET SCHEDULE</h1><h2>Year ended 31 December ${year} · Nigerian Naira (₦)</h2></div></header>
    <table><thead><tr><th>Asset</th><th>Type</th><th>Facility</th><th>Purchased</th><th>Method</th><th class="n">Cost B/F</th><th class="n">Additions</th><th class="n">Disposals</th><th class="n">Cost C/F</th><th class="n">Acc. Dep. B/F</th><th class="n">Charge for Year</th><th class="n">Disposal Relief</th><th class="n">Acc. Dep. C/F</th><th class="n">Net Book Value</th><th>Status</th></tr></thead>
    <tbody>${body}<tr class="total"><td colspan="5">TOTAL</td><td class="n">${num(totals.costBf)}</td><td class="n">${num(totals.additions)}</td><td class="n">${num(totals.disposals)}</td><td class="n">${num(totals.costCf)}</td><td class="n">${num(totals.accumBf)}</td><td class="n">${num(totals.charge)}</td><td class="n">${num(totals.relief)}</td><td class="n">${num(totals.accumCf)}</td><td class="n">${num(totals.nbv)}</td><td></td></tr></tbody></table>
    <footer>Generated ${esc(new Date().toLocaleString('en-GB', { timeZone: 'Africa/Lagos' }))} Africa/Lagos · Glasshouse Works Management · Amounts from published, locked depreciation journals.</footer>
  </body></html>`;
}

export default function FixedAssetSchedule() {
  const { finJournalEntries, finJournalLines, sites } = useStore();
  const [assets, setAssets] = useState<FixedAsset[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const currentYear = new Date().getFullYear();
  const [year, setYear] = useState(currentYear);

  useEffect(() => {
    fetchFixedAssets().then(setAssets).catch(e => setError(e instanceof Error ? e.message : 'Fixed assets could not be loaded')).finally(() => setLoading(false));
  }, []);

  const years = useMemo(() => {
    const first = Math.min(currentYear, ...assets.map(a => Number(a.purchaseDate.slice(0, 4)) || currentYear));
    return Array.from({ length: currentYear - first + 1 }, (_, i) => currentYear - i);
  }, [assets, currentYear]);

  const siteName = (id?: string) => sites.find(s => s.id === id)?.name ?? 'Company-wide';
  const rows = useMemo(() => assetScheduleRows(assets, finJournalEntries, finJournalLines, year), [assets, finJournalEntries, finJournalLines, year]);
  const exportRows = rows.map(r => [
    r.asset.name, r.asset.assetType, siteName(r.asset.siteId), r.asset.purchaseDate,
    r.asset.method === 'straight_line' ? `Straight line · ${r.asset.usefulLifeMonths} months` : `Reducing balance · ${r.asset.reducingRate}%`,
    r.costBf, r.additions, r.disposals, r.costCf, r.accumBf, r.chargeYear, r.reliefYear, r.accumCf, r.nbv,
    r.asset.status === 'disposed' ? `Disposed ${r.asset.disposedOn ?? ''}` : 'Active']);

  const exportCsv = () => {
    const url = URL.createObjectURL(new Blob([auditCsv(HEADERS, exportRows)], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = `fixed-asset-schedule-${year}.csv`; a.click(); URL.revokeObjectURL(url);
  };
  const exportExcel = async () => {
    setBusy('xlsx');
    try { await downloadFinanceWorkbook(`fixed-asset-schedule-${year}`, HEADERS, exportRows, { Report: 'Fixed asset schedule', Year: String(year), Currency: 'NGN', Generated: new Date().toLocaleString('en-GB', { timeZone: 'Africa/Lagos' }) + ' Africa/Lagos', Rows: String(rows.length) }); }
    catch (e) { reportSaveError(e); }
    finally { setBusy(''); }
  };
  const print = () => {
    const w = window.open('', '_blank');
    if (!w) { alert('Allow pop-ups to export the PDF.'); return; }
    w.document.write(scheduleDocument(rows, year, siteName));
    w.document.close();
    setTimeout(() => { w.focus(); w.print(); }, 350);
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="page-title flex items-center gap-2"><FileBarChart size={20} />Fixed asset schedule</h1>
          <p className="page-subtitle">Auditor schedule — cost and accumulated-depreciation movements per asset. Derived from published, locked journals.</p>
        </div>
        <Link to="/finance/ledger/assets" className="btn-secondary text-xs">← Fixed asset register</Link>
      </div>
      {error && <div role="alert" className="card p-4 text-red-600">{error}</div>}
      <div className="card p-4 flex gap-3 items-end flex-wrap">
        <label className="label">Year<SearchableSelect className="select" value={String(year)} onChange={e => setYear(Number(e.target.value))}>{years.map(y => <option key={y} value={y}>{y}</option>)}</SearchableSelect></label>
        <div className="flex gap-2 flex-wrap">
          <button className="btn-secondary text-xs" disabled={!rows.length} onClick={exportCsv}><Download size={12} />Export CSV</button>
          <button className="btn-secondary text-xs" disabled={!rows.length || busy === 'xlsx'} onClick={() => void exportExcel()}><Download size={12} />{busy === 'xlsx' ? 'Preparing…' : 'Export Excel'}</button>
          <button className="btn-primary text-xs" disabled={!rows.length} onClick={print}><Printer size={12} />Print / Save PDF</button>
        </div>
      </div>
      {loading ? <div className="card p-10 text-center">Loading fixed assets…</div> : (
        <div className="card tbl-wrap" role="region" aria-label="Fixed asset schedule">
          <table className="w-full text-sm min-w-[1200px]">
            <thead><tr className="text-left text-xs uppercase tracking-wide text-slate-500">
              {HEADERS.map(h => <th key={h} className="p-3 whitespace-nowrap">{h}</th>)}
            </tr></thead>
            <tbody>
              {rows.length === 0 && <tr><td colSpan={HEADERS.length} className="p-10 text-center text-slate-500">No assets on the register for {year}.</td></tr>}
              {rows.map(r => (
                <tr key={r.asset.id} className="border-t border-slate-100 hover:bg-slate-50/60">
                  <td className="p-3 font-semibold text-slate-800">{r.asset.name}</td>
                  <td className="p-3">{r.asset.assetType}</td>
                  <td className="p-3">{siteName(r.asset.siteId)}</td>
                  <td className="p-3 whitespace-nowrap">{formatDate(r.asset.purchaseDate)}</td>
                  <td className="p-3 text-xs">{r.asset.method === 'straight_line' ? `SL ${r.asset.usefulLifeMonths}m` : `RB ${r.asset.reducingRate}%`}</td>
                  <td className="p-3 text-right tabular-nums">{formatCurrency(r.costBf)}</td>
                  <td className="p-3 text-right tabular-nums">{formatCurrency(r.additions)}</td>
                  <td className="p-3 text-right tabular-nums">{formatCurrency(r.disposals)}</td>
                  <td className="p-3 text-right tabular-nums font-semibold">{formatCurrency(r.costCf)}</td>
                  <td className="p-3 text-right tabular-nums">{formatCurrency(r.accumBf)}</td>
                  <td className="p-3 text-right tabular-nums">{formatCurrency(r.chargeYear)}</td>
                  <td className="p-3 text-right tabular-nums">{formatCurrency(r.reliefYear)}</td>
                  <td className="p-3 text-right tabular-nums font-semibold">{formatCurrency(r.accumCf)}</td>
                  <td className="p-3 text-right tabular-nums font-bold">{formatCurrency(r.nbv)}</td>
                  <td className="p-3 text-xs">{r.asset.status === 'disposed' ? `Disposed ${formatDate(r.asset.disposedOn ?? '')}` : 'Active'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
