import type {
  FacilityVendorSLA, FaultReport, InsurancePolicy, LandlordPackItem, LandlordPackSection,
  PPMSchedule, ServiceChargeInvoice, Site, Tenant, TreasuryEntry, Vendor,
} from '../../types';
import type { PropertyUnit } from '../../lib/tenancyRegistry';
import { downloadFinanceWorkbook } from '../../lib/financeWorkbook';
import { formatCurrency, formatDate, formatWATDateTime } from '../../utils/helpers';
import { REPORT_LOGO } from '../fm/report/logo';
import { DOC_CHROME_CSS, pageNumber, tocBlock } from '../../lib/docChrome';
import { periodLabel } from './portalUtils';

export interface PackReportCtx {
  siteId: string;
  period: string;                 // 'YYYY-MM'
  sites: Site[];
  tenants: Tenant[];
  propertyUnits: PropertyUnit[];
  serviceChargeInvoices: ServiceChargeInvoice[];
  treasury: TreasuryEntry[];
  faultReports: FaultReport[];
  insurancePolicies: InsurancePolicy[];
  ppmSchedules: PPMSchedule[];
  facilityVendorSLAs: FacilityVendorSLA[];
  vendors: Vendor[];
}

export interface PackSectionSheet {
  key: string;
  title: string;
  status: string;
  note: string;
  headers: string[];
  rows: (string | number | undefined)[][];
  details: Record<string, string>;
}

const dateInPeriod = (iso: string | undefined, period: string) => !!iso && iso.slice(0, 7) === period;
const daysLeft = (iso?: string) => iso ? Math.ceil((new Date(iso).getTime() - Date.now()) / 86400000) : null;
const money = (n: number) => formatCurrency(n);

const POLICY_TYPE_LABELS: Record<InsurancePolicy['policyType'], string> = {
  property: 'Property', public_liability: 'Public liability', contents: 'Contents',
  employers_liability: "Employer's liability", terrorism: 'Terrorism', engineering: 'Engineering', other: 'Other',
};

/** Build the full tabular content of one pack section from live store data. */
export function buildPackSheet(section: LandlordPackSection, item: LandlordPackItem | undefined, ctx: PackReportCtx): PackSectionSheet {
  const base: PackSectionSheet = {
    key: section.key, title: section.label, status: item?.status ?? 'pending', note: item?.note ?? '',
    headers: [], rows: [], details: {},
  };
  switch (section.key) {
    case 'financials': {
      const siteTenants = ctx.tenants.filter(t => t.siteId === ctx.siteId);
      const rentRoll = siteTenants.reduce((s, t) => s + t.monthlyRent, 0);
      const periodTx = ctx.treasury.filter(t => dateInPeriod(t.date, ctx.period));
      const tx = periodTx.length ? periodTx : ctx.treasury;
      const income = tx.filter(t => t.type === 'inflow').reduce((s, t) => s + t.amount, 0);
      const spend = tx.filter(t => t.type === 'outflow').reduce((s, t) => s + t.amount, 0);
      const arrears = ctx.serviceChargeInvoices
        .filter(i => i.siteId === ctx.siteId && i.status !== 'paid' && i.status !== 'cancelled')
        .reduce((s, i) => s + i.amount, 0);
      base.details = {
        'Period': periodLabel(ctx.period),
        'Rent roll (monthly)': money(rentRoll),
        'Income': money(income),
        'Operating spend': money(spend),
        'Net operating income': money(income - spend),
        'Service-charge arrears': money(arrears),
      };
      if (!periodTx.length) base.details['Note'] = 'No transactions dated in this period — showing latest ledger activity';
      base.headers = ['Date', 'Description', 'Source', 'Direction', `Amount (₦)`];
      base.rows = [...tx].sort((a, b) => a.date.localeCompare(b.date))
        .map(t => [formatDate(t.date), t.description, t.source, t.type === 'inflow' ? 'Inflow' : 'Outflow', t.amount]);
      if (!base.rows.length) base.rows = [['—', 'No ledger activity recorded', '—', '—', '—']];
      return base;
    }
    case 'occupancy': {
      const units = ctx.propertyUnits.filter(u => u.site_id === ctx.siteId);
      const siteTenants = ctx.tenants.filter(t => t.siteId === ctx.siteId);
      const tenantById = new Map(siteTenants.map(t => [t.id, t]));
      const occupied = units.filter(u => u.current_tenant_id).length;
      const total = units.length || siteTenants.length;
      const expiring = siteTenants.filter(t => { const d = daysLeft(t.leaseExpiry); return d !== null && d <= 120; });
      base.details = {
        'Occupancy': `${total ? Math.round(((occupied || siteTenants.length) / total) * 100) : 0}%`,
        'Units': `${occupied || siteTenants.length} occupied of ${total}`,
        'Vacant': units.filter(u => !u.current_tenant_id).map(u => u.label).join(', ') || 'none',
        'Leases expiring ≤120 days': expiring.map(t => `${t.name} (${t.leaseExpiry})`).join('; ') || 'none',
      };
      if (units.length) {
        base.headers = ['Unit', 'Floor', 'Type', 'Area (sqm)', 'Tenant', 'Annual market rent (₦)', 'Status'];
        base.rows = units.map(u => {
          const t = u.current_tenant_id ? tenantById.get(u.current_tenant_id) : undefined;
          return [u.label, u.floor, u.unit_type, u.area_sqm, t?.name ?? '— vacant —', u.market_rent, u.current_tenant_id ? 'Occupied' : 'Vacant'];
        });
      } else {
        base.headers = ['Tenant', 'Unit(s)', 'Monthly rent (₦)', 'Lease expiry', 'Status'];
        base.rows = siteTenants.map(t => [t.name, t.unit, t.monthlyRent, t.leaseExpiry ?? '—', t.leaseStatus ?? 'active']);
        if (!base.rows.length) base.rows = [['—', 'No tenancy records', '—', '—', '—']];
      }
      return base;
    }
    case 'maintenance': {
      const faults = ctx.faultReports.filter(f => f.siteId === ctx.siteId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      const inPeriod = faults.filter(f => dateInPeriod(f.createdAt, ctx.period));
      const listed = inPeriod.length ? inPeriod : faults;
      const open = faults.filter(f => f.status !== 'resolved').length;
      base.details = {
        'Period': periodLabel(ctx.period),
        'Reported in period': String(inPeriod.length),
        'Resolved to date': String(faults.length - open),
        'Open items': String(open),
      };
      if (!inPeriod.length && faults.length) base.details['Note'] = 'No faults dated in this period — showing full register';
      base.headers = ['Ref', 'Title', 'Category', 'Priority', 'Status', 'Reported', 'Resolved'];
      base.rows = listed.map(f => [f.faultNumber, f.title, f.category, f.priority, f.status, formatDate(f.createdAt), f.resolvedAt ? formatDate(f.resolvedAt) : '—']);
      if (!base.rows.length) base.rows = [['—', 'No faults on record for this facility', '—', '—', '—', '—', '—']];
      return base;
    }
    case 'insurance': {
      const policies = ctx.insurancePolicies.filter(p => p.siteId === ctx.siteId);
      const expired = policies.filter(p => (daysLeft(p.expiryDate) ?? 1) < 0).length;
      const expiring = policies.filter(p => { const d = daysLeft(p.expiryDate); return d !== null && d >= 0 && d <= 30; }).length;
      base.details = {
        'Policies on register': String(policies.length),
        'Total premium': money(policies.reduce((s, p) => s + p.premium, 0)),
        'Expired': String(expired),
        'Expiring ≤30 days': String(expiring),
      };
      base.headers = ['Policy no.', 'Cover', 'Insurer', 'Broker', 'Insured party', 'Unit', 'Premium (₦)', 'Sum insured (₦)', 'Expiry', 'Status'];
      base.rows = policies.map(p => {
        const d = daysLeft(p.expiryDate);
        const st = d === null ? '—' : d < 0 ? `Expired ${Math.abs(d)}d ago` : d <= 30 ? `Expires in ${d}d` : 'Valid';
        return [p.policyNumber, POLICY_TYPE_LABELS[p.policyType] ?? p.policyType, p.insurer, p.broker, p.insuredParty, p.unitLabel || '—', p.premium, p.sumInsured, p.expiryDate ?? '—', st];
      });
      if (!base.rows.length) base.rows = [['—', 'No insurance policies on the register', '—', '—', '—', '—', '—', '—', '—', '—']];
      return base;
    }
    case 'compliance': {
      const ppm = ctx.ppmSchedules.filter(p => p.siteId === ctx.siteId && p.status !== 'completed');
      const slas = ctx.facilityVendorSLAs.filter(s => s.siteId === ctx.siteId);
      const vendorName = (id?: string) => ctx.vendors.find(v => v.id === id)?.name ?? '—';
      const overdue = ppm.filter(p => p.status === 'overdue').length;
      base.details = {
        'Inspections tracked': String(ppm.length),
        'Overdue': String(overdue),
        'Vendor agreements': `${slas.filter(s => !s.suspended).length} active${slas.some(s => s.suspended) ? `, ${slas.filter(s => s.suspended).length} suspended` : ''}`,
      };
      base.headers = ['Requirement', 'Provider', 'Frequency', 'Last done', 'Next due', 'Status'];
      base.rows = ppm.map(p => [
        p.title, vendorName(p.vendorId), p.frequencyMonths ? `Every ${p.frequencyMonths} mo` : 'Per contract',
        p.lastCompletedDate ?? '—', p.nextDueDate ?? '—', p.status,
      ]);
      slas.forEach(s => {
        const d = daysLeft(s.expiryDate);
        base.rows.push([`SLA — ${s.category}`, vendorName(s.vendorId), 'Agreement', s.startDate ?? '—', s.expiryDate ?? '—',
          s.suspended ? 'suspended' : d !== null && d < 0 ? 'expired' : d !== null && d <= 30 ? `expires in ${d}d` : 'active']);
      });
      if (!base.rows.length) base.rows = [['—', 'No statutory inspections or agreements tracked', '—', '—', '—', '—']];
      return base;
    }
    case 'photos': {
      const withPhotos = ctx.faultReports.filter(f => f.siteId === ctx.siteId && f.photoUrl);
      base.details = { 'Photo records': String(withPhotos.length) };
      base.headers = ['Ref', 'Subject', 'Photo', 'Date'];
      base.rows = withPhotos.map(f => [f.faultNumber, f.title, f.photoUrl ?? '—', formatDate(f.createdAt)]);
      if (!base.rows.length) base.rows = [['—', 'No photo survey submitted this period', '—', '—']];
      return base;
    }
    default: {
      const data = item?.autoData ?? {};
      const entries = Object.entries(data);
      base.headers = ['Field', 'Value'];
      base.rows = entries.length
        ? entries.map(([k, v]) => [k, typeof v === 'object' ? JSON.stringify(v) : String(v)])
        : [['—', 'Awaiting department submission — no data attached yet']];
      return base;
    }
  }
}

/** Single-section .xlsx download. */
export function downloadPackSectionSheet(sheet: PackSectionSheet, siteName: string, period: string) {
  return downloadFinanceWorkbook(
    `pack-${siteName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${period}-${sheet.key}`,
    sheet.headers, sheet.rows,
    { 'Section': sheet.title, 'Status': sheet.status, 'Period': periodLabel(period), 'Facility': siteName, ...sheet.details },
  );
}

/** Combined pack — cover summary sheet + one worksheet per section. */
export async function downloadCombinedPack(name: string, cover: Record<string, string>, sheets: PackSectionSheet[]) {
  const { Workbook } = await import('exceljs');
  const book = new Workbook();
  const summary = book.addWorksheet('Pack summary');
  summary.addRow(['Field', 'Value']);
  Object.entries(cover).forEach(([k, v]) => summary.addRow([k, v]));
  summary.addRow([]);
  summary.addRow(['Section', 'Status', 'Note']);
  sheets.forEach(s => summary.addRow([s.title, s.status, s.note]));
  summary.getRow(1).font = { bold: true };
  summary.getRow(summary.rowCount - sheets.length).font = { bold: true };
  summary.columns.forEach(c => { c.width = 42; });
  for (const s of sheets) {
    const ws = book.addWorksheet(s.title.slice(0, 31));
    Object.entries(s.details).forEach(([k, v]) => ws.addRow([k, v]));
    if (Object.keys(s.details).length) ws.addRow([]);
    ws.addRow(s.headers);
    s.rows.forEach(row => ws.addRow(row.map(v => v ?? '')));
    ws.getRow(ws.rowCount - s.rows.length).font = { bold: true };
    ws.columns.forEach(c => { c.width = 24; });
  }
  const buffer = await book.xlsx.writeBuffer();
  const url = URL.createObjectURL(new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name.replace(/\.(csv|xlsx)$/i, '') + '.xlsx';
  link.click();
  URL.revokeObjectURL(url);
}

const esc = (value: unknown) => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

/**
 * Letterheaded A4 document for a compiled pack — viewed in DocPreview and
 * printed/saved as PDF from there. Same chrome as the forms library output.
 */
export function packDocumentHtml(title: string, cover: Record<string, string>, sheets: PackSectionSheet[]): string {
  const metaRows = Object.entries(cover).map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('');
  const body = sheets.map(s => {
    const detailRows = Object.entries(s.details).map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('');
    const head = `<tr class="hd">${s.headers.map(h => `<th>${esc(h)}</th>`).join('')}</tr>`;
    const rows = s.rows.map(row => `<tr>${row.map(cell => `<td>${esc(cell ?? '—')}</td>`).join('')}</tr>`).join('');
    const status = `<p class="secnote">Status: ${esc(s.status)}${s.note ? ` · ${esc(s.note)}` : ''}</p>`;
    return `<h2>${esc(s.title)}</h2>${status}${detailRows ? `<table>${detailRows}</table>` : ''}<table>${head}${rows}</table>`;
  }).join('');
  const now = formatWATDateTime(new Date().toISOString());
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>
  @page{size:A4 portrait;margin:14mm}*{box-sizing:border-box}body{font:11.5px/1.45 Arial,sans-serif;color:#17222d;max-width:820px;margin:24px auto;padding:0 20px}header{display:flex;align-items:center;gap:18px;border-bottom:3px solid #0E9F6E;padding-bottom:12px}header img{width:120px;max-height:80px;object-fit:contain}header strong{font-size:15px}h1{font-size:20px;margin:16px 0 2px;text-align:center}.ref{text-align:center;font-size:10.5px;color:#5a6a74;letter-spacing:.08em;margin-bottom:10px}h2{font-size:13.5px;margin-top:18px;background:#eef2e8;padding:5px 8px;break-after:avoid}.secnote{font-size:10.5px;color:#5a6a74;margin:2px 0 0}table{border-collapse:collapse;width:100%;margin-top:6px;break-inside:auto}tr{break-inside:avoid}th,td{padding:6px 8px;border:1px solid #9aa5ab;text-align:left;vertical-align:top;overflow-wrap:anywhere}th{background:#f5f7f2;font-size:10.5px;letter-spacing:.02em;width:34%}tr.hd th{width:auto;text-align:left}.sig{display:inline-block;width:46%;margin-top:26px;break-inside:avoid}.signame{border-bottom:1px solid #17222d;min-height:18px;font-weight:600;margin:8px 0 4px}footer{margin-top:22px;border-top:1px solid #d6ddd1;padding-top:8px;font-size:9.5px;color:#5a6a74}@media print{body{margin:0;max-width:none;padding:0}}${DOC_CHROME_CSS}
  </style></head><body><header><img src="${REPORT_LOGO}" alt="Glasshouse"><div><strong>Glasshouse Works Management</strong><br>Facilities Management</div></header>
  <h1>${esc(title.toUpperCase())}</h1><p class="ref">MONTHLY LANDLORD PACK</p>
  <table>${metaRows}</table>
  ${tocBlock(sheets.map(s => s.title).concat('Sign-off'))}
  ${body}
  <h2>Sign-off</h2><div class="sig"><strong>Prepared by — Property manager</strong><p class="signame">&nbsp;</p><p>Signature: ______________________&nbsp;&nbsp;Date: ____________</p></div><div class="sig"><strong>Received by — Landlord</strong><p class="signame">&nbsp;</p><p>Signature: ______________________&nbsp;&nbsp;Date: ____________</p></div>
  <footer>Generated in Glasshouse · ${esc(title)} · ${esc(now)}</footer>${pageNumber()}</body></html>`;
}
