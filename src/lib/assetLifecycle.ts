import type { Asset } from '../types';

export type LifecycleBand = 'healthy' | 'review' | 'observe' | 'critical';

export interface Lifecycle {
  ageDays: number | null;          // days since purchase
  spendPct: number | null;         // repair spend as % of purchase price
  band: LifecycleBand;
  label: string;
  advice: string;
  lifeUsedPct: number | null;      // % of expected shelf life consumed
  lifeVerdict: string | null;      // early/late context vs shelf life
}

const BANDS: Record<LifecycleBand, { label: string; advice: string }> = {
  healthy:  { label: 'Healthy',             advice: 'Repair spend within normal range.' },
  review:   { label: 'Maintenance review',  advice: 'Watch maintenance — review the maintenance procedure for this equipment.' },
  observe:  { label: 'Under observation',   advice: 'Monitor closely — flag for observation pending next service.' },
  critical: { label: 'Retire / replace',    advice: 'Repair spend is a strong bad sign — review history and documents, decide replacement.' },
};

export function assessAsset(asset: Asset, now = new Date()): Lifecycle {
  const spendPct = asset.purchasePrice && asset.purchasePrice > 0
    ? (asset.totalRepairCost / asset.purchasePrice) * 100 : null;
  const band: LifecycleBand = spendPct === null ? 'healthy'
    : spendPct >= 70 ? 'critical' : spendPct >= 50 ? 'observe' : spendPct >= 20 ? 'review' : 'healthy';

  const ageDays = asset.purchaseDate
    ? Math.max(0, Math.floor((now.getTime() - new Date(asset.purchaseDate).getTime()) / 86400000)) : null;

  let lifeUsedPct: number | null = null;
  let lifeVerdict: string | null = null;
  if (ageDays !== null && asset.shelfLifeMonths && asset.shelfLifeMonths > 0) {
    const lifeDays = asset.shelfLifeMonths * 30.44;
    lifeUsedPct = Math.min(999, (ageDays / lifeDays) * 100);
    if (spendPct !== null) {
      if (spendPct >= 70 && lifeUsedPct < 50) lifeVerdict = 'Critical spend early in expected life';
      else if (spendPct >= 70) lifeVerdict = 'Critical spend late in expected life';
      else if (spendPct >= 20 && lifeUsedPct < 33) lifeVerdict = 'Elevated spend early in expected life';
      else if (lifeUsedPct >= 100) lifeVerdict = 'Past expected shelf life';
    } else if (lifeUsedPct >= 100) lifeVerdict = 'Past expected shelf life';
  }
  return { ageDays, spendPct, band, label: BANDS[band].label, advice: BANDS[band].advice, lifeUsedPct, lifeVerdict };
}

export const BAND_TONE: Record<LifecycleBand, { chip: string; bar: string; tick: string }> = {
  healthy:  { chip: 'bg-emerald-50 text-emerald-700 border-emerald-200', bar: '#10B981', tick: 'text-emerald-600' },
  review:   { chip: 'bg-amber-50 text-amber-700 border-amber-200',       bar: '#F59E0B', tick: 'text-amber-600' },
  observe:  { chip: 'bg-orange-50 text-orange-700 border-orange-200',    bar: '#F97316', tick: 'text-orange-600' },
  critical: { chip: 'bg-red-50 text-red-700 border-red-200',             bar: '#EF4444', tick: 'text-red-600' },
};
