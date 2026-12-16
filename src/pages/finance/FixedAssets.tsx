import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Building2, FileBarChart, Plus, RefreshCw } from 'lucide-react';
import { useStore, reportSaveError } from '../../store/useStore';
import { fetchFixedAssets, createFixedAsset, runDepreciation, disposeFixedAsset, assetNbvAt, type FixedAsset, type NewFixedAsset } from '../../lib/fixedAssets';
import AppOverlay from '../../components/shared/AppOverlay';
import { SearchableSelect } from '../../components/shared/SearchableSelect';
import { formatCurrency, formatDate } from '../../utils/helpers';

const today = () => new Date().toLocaleDateString('en-CA');
const METHOD_LABEL: Record<FixedAsset['method'], string> = { straight_line: 'Straight line', reducing_balance: 'Reducing balance' };
const assetAccumulated = (a: FixedAsset) => a.purchaseCost - assetNbvAt(a, '9999-12-01');

const blankForm = (accounts: { id: string; code: string; type: string }[]): NewFixedAsset => {
  const fixed = accounts.filter(a => a.type === 'Fixed Asset');
  const exp = accounts.filter(a => ['Expense', 'Other Expense', 'Cost of Goods Sold'].includes(a.type));
  const bank = accounts.filter(a => ['Cash', 'Bank'].includes(a.type));
  const pick = (list: typeof accounts, codes: string[]) => (list.find(a => codes.includes(a.code)) ?? list[0])?.id ?? '';
  return {
    name: '', assetType: 'General', purchaseDate: today(), purchaseCost: 0, salvageValue: 0,
    siteId: '', method: 'straight_line', usefulLifeMonths: 60, reducingRate: 25,
    assetAccountId: pick(fixed, ['1500']), accumDepAccountId: pick(fixed, ['1520', '1510']),
    depExpenseAccountId: pick(exp, ['6070', '5080']), bankAccountId: pick(bank, ['1100', '1010']),
  };
};

export default function FixedAssets() {
  const { finAccounts, sites, currentUser } = useStore();
  const [assets, setAssets] = useState<FixedAsset[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [form, setForm] = useState<NewFixedAsset | null>(null);
  const [dispose, setDispose] = useState<{ asset: FixedAsset; date: string; proceeds: string; bankAccountId: string } | null>(null);
  const [busy, setBusy] = useState('');

  const canManage = currentUser?.role === 'finance' || currentUser?.role === 'admin';
  const accName = useMemo(() => {
    const map = new Map(finAccounts.map(a => [a.id, `${a.code} ${a.name}`]));
    return (id: string) => map.get(id) ?? id;
  }, [finAccounts]);
  const siteName = (id?: string) => sites.find(s => s.id === id)?.name ?? '—';

  const load = async () => {
    setLoading(true); setError('');
    try { setAssets(await fetchFixedAssets()); }
    catch (e) { setError(e instanceof Error ? e.message : 'Fixed assets could not be loaded'); }
    finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, []);

  const fixedAccounts = finAccounts.filter(a => a.type === 'Fixed Asset');
  const expenseAccounts = finAccounts.filter(a => ['Expense', 'Other Expense', 'Cost of Goods Sold'].includes(a.type));
  const bankAccounts = finAccounts.filter(a => ['Cash', 'Bank'].includes(a.type));

  const submit = async (e: FormEvent) => {
    e.preventDefault(); if (!form) return;
    setBusy('form'); setError(''); setSuccess('');
    try {
      await createFixedAsset({ ...form, siteId: form.siteId || undefined });
      setForm(null); setSuccess('Asset registered. Depreciation accrues monthly from the purchase month — no journal was posted.');
      await load();
    } catch (err) { reportSaveError(err); }
    finally { setBusy(''); }
  };

  const postNow = async () => {
    setBusy('run'); setError(''); setSuccess('');
    try {
      const r = await runDepreciation();
      setSuccess(`Depreciation run complete — ${r.posted} charge(s) posted${r.skipped ? `, ${r.skipped} month(s) skipped in locked periods` : ''} (through ${formatDate(r.through)}).`);
      await load();
    } catch (err) { reportSaveError(err); }
    finally { setBusy(''); }
  };

  const confirmDispose = async () => {
    if (!dispose) return;
    setBusy('dispose'); setError(''); setSuccess('');
    try {
      await disposeFixedAsset(dispose.asset.id, dispose.date, Number(dispose.proceeds) || 0, dispose.bankAccountId || undefined);
      setDispose(null); setSuccess(`${dispose.asset.name} disposed — outstanding depreciation and the derecognition journal were posted.`);
      await load();
    } catch (err) { reportSaveError(err); }
    finally { setBusy(''); }
  };

  const accountSelect = (label: string, value: string, onChange: (v: string) => void, options: typeof finAccounts, hint?: string) => (
    <label className="block text-sm">{label}
      <SearchableSelect required className="input mt-1" value={value} onChange={e => onChange(e.target.value)}>
        {options.map(a => <option key={a.id} value={a.id}>{a.code} · {a.name}</option>)}
      </SearchableSelect>
      {hint && <span className="text-xs text-slate-500">{hint}</span>}
    </label>
  );

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="page-title flex items-center gap-2"><Building2 size={20} />Fixed assets</h1>
          <p className="page-subtitle">Register, depreciate and dispose of fixed assets. Depreciation posts to the P&amp;L monthly — on the 1st and on demand.</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Link to="/finance/ledger/assets/schedule" className="btn-secondary text-xs"><FileBarChart size={12} />Asset schedule report</Link>
          {canManage && <button className="btn-secondary text-xs" disabled={busy === 'run'} onClick={() => void postNow()}><RefreshCw size={12} />{busy === 'run' ? 'Posting…' : 'Post depreciation now'}</button>}
          {canManage && <button className="btn-primary text-xs" onClick={() => setForm(blankForm(finAccounts))}><Plus size={12} />New asset</button>}
        </div>
      </div>

      {(error) && <div role="alert" className="card p-4 text-red-600">{error}</div>}
      {success && <div role="status" className="card p-4 text-emerald-700">{success}</div>}

      {loading ? <div className="card p-10 text-center">Loading fixed assets…</div> : assets.length === 0 ? (
        <div className="card p-16 text-center"><Building2 className="mx-auto text-emerald-600 mb-4" /><h2 className="font-bold">No fixed assets registered</h2><p className="text-sm text-slate-500 mt-1">Register the first asset to start monthly depreciation.</p></div>
      ) : (
        <div className="card tbl-wrap" role="region" aria-label="Fixed asset register">
          <table className="w-full text-sm min-w-[980px]">
            <thead><tr className="text-left text-xs uppercase tracking-wide text-slate-500">
              <th className="p-3">Asset</th><th className="p-3">Facility</th><th className="p-3">Method</th><th className="p-3">Purchased</th>
              <th className="p-3 text-right">Cost</th><th className="p-3 text-right">Accum. dep.</th><th className="p-3 text-right">Net book value</th>
              <th className="p-3">Posted through</th><th className="p-3">Status</th><th className="p-3"></th>
            </tr></thead>
            <tbody>
              {assets.map(a => (
                <tr key={a.id} className="border-t border-slate-100 hover:bg-slate-50/60">
                  <td className="p-3"><p className="font-semibold text-slate-800">{a.name}</p><p className="text-xs text-slate-500">{a.assetType}</p></td>
                  <td className="p-3">{siteName(a.siteId)}</td>
                  <td className="p-3 text-xs">{METHOD_LABEL[a.method]}{a.method === 'straight_line' ? ` · ${a.usefulLifeMonths}m` : ` · ${a.reducingRate}%`}</td>
                  <td className="p-3 whitespace-nowrap">{formatDate(a.purchaseDate)}</td>
                  <td className="p-3 text-right font-semibold whitespace-nowrap">{formatCurrency(a.purchaseCost)}</td>
                  <td className="p-3 text-right whitespace-nowrap">{formatCurrency(assetAccumulated(a))}</td>
                  <td className="p-3 text-right font-bold whitespace-nowrap">{formatCurrency(assetNbvAt(a, '9999-12-01'))}</td>
                  <td className="p-3 text-xs text-slate-500 whitespace-nowrap">{a.postedThrough ? formatDate(a.postedThrough.slice(0, 7) + '-28') : 'Not yet'}</td>
                  <td className="p-3">{a.status === 'disposed' ? <span className="badge bg-slate-200 text-slate-600">Disposed {a.disposedOn ? formatDate(a.disposedOn) : ''}</span> : <span className="badge bg-emerald-100 text-emerald-700">Active</span>}</td>
                  <td className="p-3 text-right whitespace-nowrap">
                    {canManage && a.status === 'active' && (
                      <button className="btn-secondary text-xs" onClick={() => setDispose({ asset: a, date: today(), proceeds: '', bankAccountId: a.bankAccountId })}>Dispose</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {form && (
        <AppOverlay aria-label="Register fixed asset" className="bg-black/40 p-4 flex items-center justify-center">
          <form onSubmit={submit} className="card p-6 w-full max-w-2xl max-h-[90vh] overflow-auto space-y-4">
            <h2 className="font-bold text-lg">Register fixed asset</h2>
            <p className="text-xs text-slate-500">The purchase itself is already booked through bills/expenses — registering posts no journal.</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block text-sm sm:col-span-2">Asset name<input required className="input mt-1" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></label>
              <label className="block text-sm">Asset type<input className="input mt-1" value={form.assetType} onChange={e => setForm({ ...form, assetType: e.target.value })} /></label>
              <label className="block text-sm">Facility<SearchableSelect className="input mt-1" value={form.siteId ?? ''} onChange={e => setForm({ ...form, siteId: e.target.value })}><option value="">Company-wide</option>{sites.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</SearchableSelect></label>
              <label className="block text-sm">Purchase date<input required className="input mt-1" type="date" max={today()} value={form.purchaseDate} onChange={e => setForm({ ...form, purchaseDate: e.target.value })} /></label>
              <label className="block text-sm">Purchase cost (₦)<input required className="input mt-1" type="number" min="0.01" step="0.01" value={form.purchaseCost || ''} onChange={e => setForm({ ...form, purchaseCost: Number(e.target.value) })} /></label>
              <label className="block text-sm">Salvage value (₦)<input className="input mt-1" type="number" min="0" step="0.01" value={form.salvageValue || ''} onChange={e => setForm({ ...form, salvageValue: Number(e.target.value) })} /></label>
              <label className="block text-sm">Depreciation method
                <SearchableSelect className="input mt-1" value={form.method} onChange={e => setForm({ ...form, method: e.target.value as NewFixedAsset['method'] })}>
                  <option value="straight_line">Straight line</option><option value="reducing_balance">Reducing balance</option>
                </SearchableSelect>
              </label>
              {form.method === 'straight_line'
                ? <label className="block text-sm">Useful life (months)<input required className="input mt-1" type="number" min="1" step="1" value={form.usefulLifeMonths || ''} onChange={e => setForm({ ...form, usefulLifeMonths: Number(e.target.value) })} /></label>
                : <label className="block text-sm">Annual reducing rate (%)<input required className="input mt-1" type="number" min="0.01" max="100" step="0.01" value={form.reducingRate || ''} onChange={e => setForm({ ...form, reducingRate: Number(e.target.value) })} /></label>}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {accountSelect('Asset GL account', form.assetAccountId, v => setForm({ ...form, assetAccountId: v }), fixedAccounts)}
              {accountSelect('Accumulated depreciation account', form.accumDepAccountId, v => setForm({ ...form, accumDepAccountId: v }), fixedAccounts)}
              {accountSelect('Depreciation expense account', form.depExpenseAccountId, v => setForm({ ...form, depExpenseAccountId: v }), expenseAccounts)}
              {accountSelect('Proceeds bank account (disposal)', form.bankAccountId ?? 'acc_1100', v => setForm({ ...form, bankAccountId: v }), bankAccounts)}
            </div>
            <div className="flex gap-2 justify-end pt-2">
              <button type="button" className="btn-secondary" onClick={() => setForm(null)}>Cancel</button>
              <button className="btn-primary" disabled={busy === 'form'}>{busy === 'form' ? 'Saving…' : 'Register asset'}</button>
            </div>
          </form>
        </AppOverlay>
      )}

      {dispose && (
        <AppOverlay aria-label="Dispose fixed asset" className="bg-black/40 p-4 flex items-center justify-center">
          <div className="card p-6 w-full max-w-md space-y-4">
            <h2 className="font-bold text-lg">Dispose {dispose.asset.name}</h2>
            <p className="text-xs text-slate-500">Posts any outstanding depreciation, then a balanced derecognition journal — accumulated depreciation released, proceeds banked, gain/loss to 6930. This cannot be undone.</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block text-sm">Disposal date<input required className="input mt-1" type="date" min={dispose.asset.purchaseDate} max={today()} value={dispose.date} onChange={e => setDispose({ ...dispose, date: e.target.value })} /></label>
              <label className="block text-sm">Proceeds (₦)<input className="input mt-1" type="number" min="0" step="0.01" placeholder="0 for write-off" value={dispose.proceeds} onChange={e => setDispose({ ...dispose, proceeds: e.target.value })} /></label>
            </div>
            {accountSelect('Proceeds received into', dispose.bankAccountId, v => setDispose({ ...dispose, bankAccountId: v }), bankAccounts)}
            <p className="text-xs text-slate-500">Current NBV: <strong>{formatCurrency(assetNbvAt(dispose.asset, '9999-12-01'))}</strong> · Accumulated in {accName(dispose.asset.accumDepAccountId)}</p>
            <div className="flex gap-2 justify-end pt-2">
              <button className="btn-secondary" onClick={() => setDispose(null)}>Cancel</button>
              <button className="btn-primary" disabled={busy === 'dispose' || !dispose.date} onClick={() => void confirmDispose()}>{busy === 'dispose' ? 'Disposing…' : 'Confirm disposal'}</button>
            </div>
          </div>
        </AppOverlay>
      )}
    </div>
  );
}
