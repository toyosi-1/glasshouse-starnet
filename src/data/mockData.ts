import type {
  User, Site, Vendor, Asset, MaintenanceRequest, Checklist,
  TreasuryEntry, AuditEntry, FaultReport, Tenant, InsurancePolicy,
  LandlordPack, LandlordPackItem, LandlordPackSection,
  PPMSchedule, Incident, PettyCashEntry, SupportTicket, JobCompletion,
  ChecklistTemplate, FacilityVendorSLA, VendorFieldDef, ReconciliationEntry,
  ServiceChargeInvoice, FinAccount, FinContact, FinItem, FinJournalEntry,
  FinJournalLine, FinDocument, FinDocKind, FinDocStatus, FinBudget,
  FinRecurring, FinActivity, BankStatement, BankStatementLine
} from '../types';
import type { PropertyUnit } from '../lib/tenancyRegistry';
import type { FixedAsset } from '../lib/fixedAssets';
import type { FacilityCategory, FacilityLineItem, FacilityAllocation, FacilityLineItemAllocation, FacilityPayment } from '../lib/facilityBudget';

const DEFAULT_SITE_EXTRA = {
  siteType: 'Full residential building' as const, floors: '', units: '', scope: '',
  electricityBilling: 'postpaid' as const, meterAccountNo: '', emergencyContact: '',
  securityDesk: '', status: 'healthy' as const,
};

export const MOCK_USERS: User[] = [
  { id: 'u1', name: 'Amara Osei', email: 'amara@facilityops.com', role: 'facility_manager', siteId: 's1', department: 'Operations', avatar: 'AO', phone: '+234 801 234 5678', trade: '' },
  { id: 'u2', name: 'Kwame Mensah', email: 'kwame@facilityops.com', role: 'facility_manager', siteId: 's2', department: 'Operations', avatar: 'KM', phone: '+234 802 345 6789', trade: '' },
  { id: 'u3', name: 'Chioma Eze', email: 'chioma@facilityops.com', role: 'procurement', department: 'Procurement', avatar: 'CE', phone: '', trade: '' },
  { id: 'u4', name: 'Bola Adeyemi', email: 'bola@facilityops.com', role: 'supervisor', department: 'Management', avatar: 'BA', phone: '', trade: '' },
  { id: 'u5', name: 'Tunde Fashola', email: 'tunde@facilityops.com', role: 'finance', department: 'Finance', avatar: 'TF', phone: '', trade: '' },
  { id: 'u6', name: 'Ngozi Okonkwo', email: 'ngozi@facilityops.com', role: 'admin', department: 'Administration', avatar: 'NO', phone: '', trade: '' },
  { id: 'u7', name: 'Segun Ade', email: 'segun@facilityops.com', role: 'technician', department: 'Maintenance', siteId: 's1', avatar: 'SA', phone: '+234 809 876 5432', trade: 'Electrical' },
  { id: 'u8', name: 'Kunle Balogun', email: 'kunle@facilityops.com', role: 'technician', department: 'Maintenance', siteId: 's1', avatar: 'KB', phone: '+234 809 876 5433', trade: 'HVAC' },
  { id: 'u9', name: 'Femi Adesanya', email: 'femi@facilityops.com', role: 'ict_admin', department: 'ICT', avatar: 'FA', phone: '', trade: '' },
  { id: 'u10', name: 'Zainab Bello', email: 'zainab@sunrisemart.ng', role: 'tenant', department: 'Sunrise Mart', avatar: 'ZB', phone: '+234 803 111 2222', trade: '', siteId: 's1', tenantId: 't1' },
  { id: 'u11', name: 'Otunba Layiwola', email: 'layiwola@marinaheights.ng', role: 'landlord', department: 'Marina Heights Ltd', avatar: 'OL', phone: '+234 802 555 0100', trade: '', siteId: 's1' },
  { id: 'u12', name: 'Barrister Ada Iwu', email: 'ada@iwuchambers.ng', role: 'legal', department: 'Legal', avatar: 'AI', phone: '+234 806 777 9090', trade: '' },
];

export const MOCK_SITES: Site[] = [
  {
    id: 's1', name: 'Lagos Head Office', address: '14 Marina Street, Lagos Island, Lagos',
    size: '12,500 sqft', contactName: 'Amara Osei', contactPhone: '+234 801 234 5678',
    contactEmail: 'amara@facilityops.com', pettyCashEnabled: true, floatLimit: 150000,
    monthlyBudget: 2500000, currentMonthSpend: 1850000,
    slaExpiryDate: '2026-12-31', createdAt: '2024-01-15',
    siteType: 'Full commercial building — multiple floors', floors: '5 + penthouse + basement', units: 'Office block', scope: 'Whole building including common areas, plant rooms and grounds',
    electricityBilling: 'postpaid', meterAccountNo: 'EKEDC-44821', emergencyContact: '0801 234 5678', securityDesk: '0809 876 5432', status: 'healthy',
  },
  {
    id: 's2', name: 'Abuja Regional Office', address: '7 Gana Street, Maitama, Abuja',
    size: '8,200 sqft', contactName: 'Kwame Mensah', contactPhone: '+234 802 345 6789',
    contactEmail: 'kwame@facilityops.com', pettyCashEnabled: true, floatLimit: 100000,
    monthlyBudget: 1800000, currentMonthSpend: 1200000,
    slaExpiryDate: '2026-09-30', createdAt: '2024-03-01',
    ...DEFAULT_SITE_EXTRA,
  },
  {
    id: 's3', name: 'Port Harcourt Depot', address: '22 Aba Road, Port Harcourt, Rivers',
    size: '25,000 sqft', contactName: 'Emeka Nwosu', contactPhone: '+234 803 456 7890',
    contactEmail: 'emeka@facilityops.com', pettyCashEnabled: false, floatLimit: 50000,
    monthlyBudget: 3200000, currentMonthSpend: 2980000,
    slaExpiryDate: '2026-06-30', createdAt: '2024-02-10',
    ...DEFAULT_SITE_EXTRA,
    status: 'overspent',
  },
];

export const MOCK_VENDORS: Vendor[] = [
  {
    id: 'v1', name: 'TechFix Solutions Ltd', category: 'Electrical', type: 'recurring',
    bankName: 'First Bank', accountNumber: '3012345678', accountName: 'TechFix Solutions Ltd',
    totalJobsCompleted: 34, totalAmountPaid: 8450000, avgCompletionDays: 2.3,
    lastJobDate: '2026-03-10', riskScore: 'low', createdAt: '2024-01-20',
    tier: '1', contactPerson: 'Emeka Nwosu', phone: '0801 234 5678', tin: '12345678-0001',
    verified: true,
  },
  {
    id: 'v2', name: 'CoolAir HVAC Services', category: 'HVAC', type: 'recurring',
    bankName: 'GTBank', accountNumber: '0123456789', accountName: 'CoolAir HVAC Services',
    totalJobsCompleted: 18, totalAmountPaid: 5200000, avgCompletionDays: 3.1,
    lastJobDate: '2026-03-05', riskScore: 'low', createdAt: '2024-02-15',
    tier: '2', contactPerson: 'Amina Bello', phone: '0802 345 6789', tin: '',
    verified: false,
  },
  {
    id: 'v3', name: 'SwiftGen Power Ltd', category: 'Generator', type: 'recurring',
    bankName: 'Zenith Bank', accountNumber: '2234567890', accountName: 'SwiftGen Power Ltd',
    totalJobsCompleted: 52, totalAmountPaid: 14200000, avgCompletionDays: 1.5,
    lastJobDate: '2026-03-14', riskScore: 'medium', createdAt: '2023-11-01',
    tier: '1', contactPerson: 'Tunde Bakare', phone: '0803 456 7890', tin: '98765432-0001',
    verified: true,
  },
  {
    id: 'v4', name: 'ProClean Facilities', category: 'Cleaning', type: 'one_time',
    bankName: 'Access Bank', accountNumber: '0987654321', accountName: 'ProClean Facilities',
    totalJobsCompleted: 5, totalAmountPaid: 750000, avgCompletionDays: 4.8,
    lastJobDate: '2026-02-20', riskScore: 'high', createdAt: '2025-08-10',
    tier: '3', contactPerson: 'Ngozi Obi', phone: '0804 567 8901', tin: '', verified: false,
  },
  {
    id: 'v5', name: 'Concrete & Civil Works', category: 'Civil', type: 'one_time',
    bankName: 'UBA', accountNumber: '1122334455', accountName: 'Concrete & Civil Works',
    totalJobsCompleted: 8, totalAmountPaid: 22000000, avgCompletionDays: 14.2,
    lastJobDate: '2026-01-15', riskScore: 'medium', createdAt: '2024-05-12',
    tier: '3', contactPerson: 'Kola Adesanya', phone: '0805 678 9012', tin: '', verified: false,
  },
];

export const MOCK_ASSETS: Asset[] = [
  {
    id: 'a1', name: 'Perkins 500KVA Generator', siteId: 's1',
    purchaseDate: '2021-04-10', purchasePrice: 8500000, shelfLifeMonths: 120,
    installationDate: '2021-06-15', lastRepairDate: '2026-02-10',
    totalRepairCost: 1250000, status: 'operational',
    maintenanceHistory: [
      { id: 'mh1', date: '2026-02-10', description: 'Oil change & filter replacement', cost: 85000, vendorId: 'v3' },
      { id: 'mh2', date: '2025-11-05', description: 'Full service overhaul', cost: 420000, vendorId: 'v3' },
    ],
  },
  {
    id: 'a2', name: 'Carrier 15-Ton Chiller Unit', siteId: 's1',
    purchaseDate: '2020-01-15', purchasePrice: 3200000, shelfLifeMonths: 84,
    installationDate: '2020-03-22', lastRepairDate: '2026-01-28',
    totalRepairCost: 680000, status: 'operational',
    maintenanceHistory: [
      { id: 'mh3', date: '2026-01-28', description: 'Refrigerant recharge', cost: 180000, vendorId: 'v2' },
    ],
  },
  {
    id: 'a3', name: 'Schneider UPS 80KVA', siteId: 's2',
    purchaseDate: '2022-07-20', purchasePrice: 550000,
    installationDate: '2022-09-01', lastRepairDate: '2025-12-15',
    totalRepairCost: 320000, status: 'under_repair',
    maintenanceHistory: [
      { id: 'mh4', date: '2025-12-15', description: 'Battery bank replacement', cost: 320000, vendorId: 'v1' },
    ],
  },
  {
    id: 'a4', name: 'Fire Suppression System', siteId: 's3',
    purchaseDate: '2019-08-05', purchasePrice: 1250000, shelfLifeMonths: 96,
    installationDate: '2019-11-12', lastRepairDate: '2025-09-20',
    totalRepairCost: 950000, status: 'operational',
    maintenanceHistory: [],
  },
  {
    id: 'a5', name: 'Otis Passenger Lift — Car 1', siteId: 's1',
    purchaseDate: '2018-05-02', purchasePrice: 2000000, shelfLifeMonths: 96,
    installationDate: '2018-07-18', lastRepairDate: '2026-03-02',
    totalRepairCost: 1460000, status: 'under_repair',
    maintenanceHistory: [
      { id: 'mh5', date: '2026-03-02', description: 'Controller board replacement', cost: 610000, vendorId: 'v2' },
      { id: 'mh6', date: '2025-08-14', description: 'Traction motor rewind', cost: 480000, vendorId: 'v2' },
    ],
  },
  {
    id: 'a6', name: 'Daikin VRV Condenser — Roof', siteId: 's1',
    purchaseDate: '2024-02-11', purchasePrice: 4200000, shelfLifeMonths: 120,
    installationDate: '2024-03-01', lastRepairDate: '2026-02-20',
    totalRepairCost: 880000, status: 'operational',
    maintenanceHistory: [
      { id: 'mh7', date: '2026-02-20', description: 'PCB & fan motor replacement', cost: 640000, vendorId: 'v2' },
      { id: 'mh8', date: '2025-10-30', description: 'Refrigerant leak repair', cost: 240000, vendorId: 'v2' },
    ],
  },
];

const now = new Date();
const daysAgo = (d: number) => new Date(now.getTime() - d * 86400000).toISOString();
const hoursAgo = (h: number) => new Date(now.getTime() - h * 3600000).toISOString();

const buildTrail = (entries: Omit<AuditEntry, 'id' | 'requestId'>[], reqId: string): AuditEntry[] =>
  entries.map((e, i) => ({ ...e, id: `ae-${reqId}-${i}`, requestId: reqId }));

export const MOCK_REQUESTS: MaintenanceRequest[] = [
  {
    id: 'req1', requestNumber: 'REQ-2026-0041',
    siteId: 's1', siteName: 'Lagos Head Office',
    submittedBy: 'u1', submittedByName: 'Amara Osei',
    description: 'Generator fuel injector fault causing intermittent power cuts to server room. Urgent intervention needed.',
    priority: 'critical', status: 'SUPERVISOR_APPROVAL',
    vendorId: 'v3', vendorName: 'SwiftGen Power Ltd', vendorType: 'recurring',
    invoiceAmount: 480000,
    assetId: 'a1', assetName: 'Perkins 500KVA Generator',
    budgetCategoryId: 'fbc1', budgetLineItemId: 'fli1',
    purchaseOrder: {
      id: 'po1', poNumber: 'PO-2026-0041', requestId: 'req1',
      vendorId: 'v3', description: 'Generator fuel injector replacement + labour',
      amount: 480000, generatedBy: 'Chioma Eze', generatedAt: hoursAgo(18),
    },
    isBudgetWarning: false,
    slaDeadline: hoursAgo(-2), slaBreached: true,
    createdAt: daysAgo(3), updatedAt: hoursAgo(18),
    auditTrail: buildTrail([
      { userId: 'u1', userName: 'Amara Osei', userRole: 'facility_manager', department: 'Operations', action: 'Request created', timestamp: daysAgo(3), tatHours: 0 },
      { userId: 'u3', userName: 'Chioma Eze', userRole: 'procurement', department: 'Procurement', action: 'Invoice verified — vendor approved for PO generation', timestamp: daysAgo(2), tatHours: 24 },
      { userId: 'u3', userName: 'Chioma Eze', userRole: 'procurement', department: 'Procurement', action: 'Purchase Order PO-2026-0041 generated', timestamp: hoursAgo(18), tatHours: 6 },
    ], 'req1'),
  },
  {
    id: 'req2', requestNumber: 'REQ-2026-0039',
    siteId: 's1', siteName: 'Lagos Head Office',
    submittedBy: 'u1', submittedByName: 'Amara Osei',
    description: 'HVAC unit on 3rd floor not cooling. Compressor suspected fault. Staff complaints received.',
    priority: 'high', status: 'PAYMENT_PENDING',
    vendorId: 'v2', vendorName: 'CoolAir HVAC Services', vendorType: 'recurring',
    invoiceAmount: 320000,
    taxType: '5pct_wht', grossAmount: 320000, taxAmount: 16000, netPayment: 304000,
    assetId: 'a2', assetName: 'Carrier 15-Ton Chiller Unit',
    budgetCategoryId: 'fbc1', budgetLineItemId: 'fli2',
    purchaseOrder: {
      id: 'po2', poNumber: 'PO-2026-0039', requestId: 'req2',
      vendorId: 'v2', description: 'HVAC compressor repair + gas recharge',
      amount: 320000, generatedBy: 'Chioma Eze', generatedAt: daysAgo(4),
    },
    isBudgetWarning: false,
    slaDeadline: hoursAgo(5), slaBreached: true,
    createdAt: daysAgo(6), updatedAt: daysAgo(2),
    auditTrail: buildTrail([
      { userId: 'u1', userName: 'Amara Osei', userRole: 'facility_manager', department: 'Operations', action: 'Request created', timestamp: daysAgo(6), tatHours: 0 },
      { userId: 'u3', userName: 'Chioma Eze', userRole: 'procurement', department: 'Procurement', action: 'Invoice verified and PO generated', timestamp: daysAgo(5), tatHours: 8 },
      { userId: 'u4', userName: 'Bola Adeyemi', userRole: 'supervisor', department: 'Management', action: 'Request approved — proceed to payment', timestamp: daysAgo(3), tatHours: 48 },
      { userId: 'u5', userName: 'Tunde Fashola', userRole: 'finance', department: 'Finance', action: 'Tax calculated: 5% WHT = ₦16,000. Net payable: ₦304,000', timestamp: daysAgo(2), tatHours: 24 },
    ], 'req2'),
  },
  {
    id: 'req3', requestNumber: 'REQ-2026-0038',
    siteId: 's2', siteName: 'Abuja Regional Office',
    submittedBy: 'u2', submittedByName: 'Kwame Mensah',
    description: 'Plumbing burst in male restroom, 2nd floor. Water damage to flooring. Requires immediate attention.',
    priority: 'high', status: 'PROCUREMENT_REVIEW',
    vendorId: 'v4', vendorName: 'ProClean Facilities', vendorType: 'one_time',
    invoiceAmount: 185000,
    isBudgetWarning: false,
    slaDeadline: hoursAgo(-6), slaBreached: false,
    createdAt: daysAgo(1), updatedAt: daysAgo(1),
    auditTrail: buildTrail([
      { userId: 'u2', userName: 'Kwame Mensah', userRole: 'facility_manager', department: 'Operations', action: 'Request created — marked high priority', timestamp: daysAgo(1), tatHours: 0 },
    ], 'req3'),
  },
  {
    id: 'req4', requestNumber: 'REQ-2026-0036',
    siteId: 's3', siteName: 'Port Harcourt Depot',
    submittedBy: 'u1', submittedByName: 'Amara Osei',
    description: 'Routine office repainting — 4th floor executive wing. Scheduled PPM.',
    priority: 'low', status: 'PAID',
    vendorId: 'v4', vendorName: 'ProClean Facilities', vendorType: 'one_time',
    invoiceAmount: 750000,
    taxType: '10pct_wht', grossAmount: 750000, taxAmount: 75000, netPayment: 675000,
    purchaseOrder: {
      id: 'po3', poNumber: 'PO-2026-0036', requestId: 'req4',
      vendorId: 'v4', description: 'Executive wing repainting — 4th floor',
      amount: 750000, generatedBy: 'Chioma Eze', generatedAt: daysAgo(14),
    },
    paymentReceiptUrl: 'receipt_req4.pdf',
    paidAt: daysAgo(7),
    isBudgetWarning: false,
    slaDeadline: daysAgo(5), slaBreached: false,
    createdAt: daysAgo(18), updatedAt: daysAgo(7),
    auditTrail: buildTrail([
      { userId: 'u1', userName: 'Amara Osei', userRole: 'facility_manager', department: 'Operations', action: 'Request created — PPM repainting', timestamp: daysAgo(18), tatHours: 0 },
      { userId: 'u3', userName: 'Chioma Eze', userRole: 'procurement', department: 'Procurement', action: 'PO-2026-0036 generated', timestamp: daysAgo(15), tatHours: 72 },
      { userId: 'u4', userName: 'Bola Adeyemi', userRole: 'supervisor', department: 'Management', action: 'Approved for payment', timestamp: daysAgo(13), tatHours: 48 },
      { userId: 'u5', userName: 'Tunde Fashola', userRole: 'finance', department: 'Finance', action: 'Payment processed — 10% WHT applied. Receipt uploaded.', timestamp: daysAgo(7), tatHours: 144 },
    ], 'req4'),
  },
  {
    id: 'req5', requestNumber: 'REQ-2026-0035',
    siteId: 's1', siteName: 'Lagos Head Office',
    submittedBy: 'u1', submittedByName: 'Amara Osei',
    description: 'Main entrance sliding door motor failure. Security risk — door stuck open.',
    priority: 'critical', status: 'ADMIN_APPROVED',
    assignedTo: 'u7',
    vendorId: 'v1', vendorName: 'TechFix Solutions Ltd', vendorType: 'recurring',
    invoiceAmount: 210000,
    isEmergencyBypass: true,
    isBudgetWarning: true,
    slaDeadline: hoursAgo(-1), slaBreached: false,
    createdAt: hoursAgo(6), updatedAt: hoursAgo(4),
    auditTrail: buildTrail([
      { userId: 'u1', userName: 'Amara Osei', userRole: 'facility_manager', department: 'Operations', action: 'Emergency request created — sliding door motor failure', timestamp: hoursAgo(6), tatHours: 0 },
      { userId: 'u6', userName: 'Ngozi Okonkwo', userRole: 'admin', department: 'Administration', action: '⚡ EMERGENCY BYPASS ACTIVATED — Admin override applied. Routed directly to Payment.', timestamp: hoursAgo(4), tatHours: 2 },
    ], 'req5'),
  },
  {
    id: 'req6', requestNumber: 'REQ-2026-0033',
    siteId: 's2', siteName: 'Abuja Regional Office',
    submittedBy: 'u2', submittedByName: 'Kwame Mensah',
    description: 'External perimeter fencing repair — section 3 damaged by vehicle impact.',
    priority: 'medium', status: 'REJECTED',
    vendorId: 'v5', vendorName: 'Concrete & Civil Works', vendorType: 'one_time',
    invoiceAmount: 1200000,
    rejectionComment: 'Invoice amount exceeds approved vendor rate card. Vendor must re-submit with revised pricing. Previous quote was ₦850,000.',
    isBudgetWarning: true,
    slaDeadline: daysAgo(2), slaBreached: true,
    createdAt: daysAgo(10), updatedAt: daysAgo(5),
    auditTrail: buildTrail([
      { userId: 'u2', userName: 'Kwame Mensah', userRole: 'facility_manager', department: 'Operations', action: 'Request created', timestamp: daysAgo(10), tatHours: 0 },
      { userId: 'u3', userName: 'Chioma Eze', userRole: 'procurement', department: 'Procurement', action: 'PO generated pending supervisor review', timestamp: daysAgo(8), tatHours: 48 },
      { userId: 'u4', userName: 'Bola Adeyemi', userRole: 'supervisor', department: 'Management', action: 'REJECTED — Invoice exceeds vendor rate card. Re-submission required.', comment: 'Invoice amount exceeds approved vendor rate card.', timestamp: daysAgo(5), tatHours: 72 },
    ], 'req6'),
  },
  {
    id: 'req7', requestNumber: 'REQ-2026-0044',
    siteId: 's1', siteName: 'Lagos Head Office',
    submittedBy: 'u1', submittedByName: 'Amara Osei',
    description: 'VRV condenser PCB and fan motor replacement — roof unit tripping on compressor start.',
    priority: 'high', status: 'PAID',
    vendorId: 'v2', vendorName: 'CoolAir HVAC Services', vendorType: 'recurring',
    invoiceAmount: 640000,
    taxType: '5pct_wht', grossAmount: 640000, taxAmount: 32000, netPayment: 608000,
    assetId: 'a6', assetName: 'Daikin VRV Condenser — Roof',
    budgetCategoryId: 'fbc1', budgetLineItemId: 'fli2',
    purchaseOrder: {
      id: 'po7', poNumber: 'PO-2026-0044', requestId: 'req7',
      vendorId: 'v2', description: 'VRV PCB & fan motor replacement + refrigerant top-up',
      amount: 640000, generatedBy: 'Chioma Eze', generatedAt: daysAgo(6),
    },
    paymentReceiptUrl: 'receipt_req7.pdf',
    paidAt: daysAgo(3),
    isBudgetWarning: false,
    slaDeadline: daysAgo(2), slaBreached: false,
    createdAt: daysAgo(9), updatedAt: daysAgo(3),
    auditTrail: buildTrail([
      { userId: 'u1', userName: 'Amara Osei', userRole: 'facility_manager', department: 'Operations', action: 'Request created — roof condenser fault', timestamp: daysAgo(9), tatHours: 0 },
      { userId: 'u3', userName: 'Chioma Eze', userRole: 'procurement', department: 'Procurement', action: 'PO-2026-0044 generated', timestamp: daysAgo(6), tatHours: 72 },
      { userId: 'u4', userName: 'Bola Adeyemi', userRole: 'supervisor', department: 'Management', action: 'Approved — within HVAC rate card', timestamp: daysAgo(5), tatHours: 24 },
      { userId: 'u5', userName: 'Tunde Fashola', userRole: 'finance', department: 'Finance', action: 'Payment processed — TRF/45280. Receipt uploaded.', timestamp: daysAgo(3), tatHours: 48 },
    ], 'req7'),
  },
];

export const MOCK_CHECKLISTS: Checklist[] = [
  {
    id: 'cl1', title: 'Generator Daily Walkaround', siteId: 's1',
    type: 'generator_walkaround', submittedToAdmin: true,
    completedBy: 'u1', completedAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
    items: [
      { id: 'i1', label: 'Check fuel level (minimum 75%)', checked: true, timestamp: hoursAgo(2) },
      { id: 'i2', label: 'Inspect coolant level', checked: true, timestamp: hoursAgo(2) },
      { id: 'i3', label: 'Check oil level and quality', checked: true, timestamp: hoursAgo(2) },
      { id: 'i4', label: 'Test manual start sequence', checked: true, timestamp: hoursAgo(2) },
      { id: 'i5', label: 'Inspect exhaust for abnormal smoke', checked: false },
      { id: 'i6', label: 'Check battery terminals for corrosion', checked: true, timestamp: hoursAgo(2) },
      { id: 'i7', label: 'Verify auto-changeover switch operation', checked: false },
    ],
  },
  {
    id: 'cl2', title: 'Weekly Facility Inspection', siteId: 's1',
    type: 'facility_inspection', submittedToAdmin: false,
    createdAt: daysAgo(2),
    items: [
      { id: 'i8', label: 'Inspect all fire exits are unobstructed', checked: true, timestamp: daysAgo(2) },
      { id: 'i9', label: 'Check all fire extinguishers are mounted', checked: true, timestamp: daysAgo(2) },
      { id: 'i10', label: 'Verify CCTV cameras operational', checked: false },
      { id: 'i11', label: 'Inspect roof for leaks or damage', checked: true, timestamp: daysAgo(2) },
      { id: 'i12', label: 'Check all door locks and access control', checked: false },
      { id: 'i13', label: 'Verify elevator inspection certificate current', checked: true, timestamp: daysAgo(2) },
    ],
  },
  {
    id: 'cl3', title: 'Monthly Safety Inspection', siteId: 's2',
    type: 'safety_inspection', submittedToAdmin: true,
    completedBy: 'u2', completedAt: daysAgo(5),
    createdAt: daysAgo(5),
    items: [
      { id: 'i14', label: 'Test all smoke detectors', checked: true, timestamp: daysAgo(5) },
      { id: 'i15', label: 'Inspect fire suppression system pressure', checked: true, timestamp: daysAgo(5) },
      { id: 'i16', label: 'Check emergency lighting batteries', checked: true, timestamp: daysAgo(5) },
      { id: 'i17', label: 'Verify first aid kit stocked', checked: true, timestamp: daysAgo(5) },
      { id: 'i18', label: 'Inspect electrical panels for hazards', checked: true, timestamp: daysAgo(5) },
    ],
  },
];

export const MOCK_TREASURY: TreasuryEntry[] = [
  { id: 'tr6', description: 'November rent — Shop 1 (GF)', source: 'Sunrise Mart Ltd', amount: 1800000, type: 'inflow', date: daysAgo(36), recordedBy: 'Ngozi Okonkwo' },
  { id: 'tr7', description: 'November service charge — Shop 1 (GF)', source: 'Sunrise Mart Ltd', amount: 250000, type: 'inflow', date: daysAgo(36), recordedBy: 'Ngozi Okonkwo' },
  { id: 'tr8', description: 'November rent — Suite 201 (F2)', source: 'Bluefin Consulting', amount: 2400000, type: 'inflow', date: daysAgo(33), recordedBy: 'Ngozi Okonkwo' },
  { id: 'tr9', description: 'November service charge — Suite 201 (F2)', source: 'Bluefin Consulting', amount: 300000, type: 'inflow', date: daysAgo(33), recordedBy: 'Ngozi Okonkwo' },
  { id: 'tr10', description: 'November rent — Suite 305 (F3)', source: 'Harcourt Legal Chambers', amount: 2100000, type: 'inflow', date: daysAgo(29), recordedBy: 'Ngozi Okonkwo' },
  { id: 'tr1', description: 'Rental income — ground floor retail space', source: 'Retail Tenant A', amount: 850000, type: 'inflow', date: daysAgo(5), recordedBy: 'Ngozi Okonkwo' },
  { id: 'tr2', description: 'Billboard advertising revenue — Q1', source: 'AdVision Media', amount: 450000, type: 'inflow', date: daysAgo(10), recordedBy: 'Ngozi Okonkwo' },
  { id: 'tr3', description: 'Event space rental — conference room', source: 'Sterling Corp Ltd', amount: 200000, type: 'inflow', date: daysAgo(15), recordedBy: 'Tunde Fashola' },
  { id: 'tr4', description: 'Parking levy income — monthly', source: 'Staff Parking', amount: 120000, type: 'inflow', date: daysAgo(3), recordedBy: 'Tunde Fashola' },
  { id: 'tr5', description: 'Annual facility insurance premium', source: 'AIICO Insurance', amount: 1200000, type: 'outflow', date: daysAgo(20), recordedBy: 'Ngozi Okonkwo' },
];

export const MOCK_FAULTS: FaultReport[] = [
  {
    id: 'f1', faultNumber: 'FLT-00001', siteId: 's1', title: 'AC unit leaking in server room',
    description: 'Water dripping from the split unit onto the rack below. Needs urgent attention before equipment damage.',
    category: 'HVAC', floor: '2nd floor', location: 'Server room', assetId: 'a2', assetName: 'Carrier 15-Ton Chiller Unit',
    priority: 'critical', status: 'in_progress', reportedBy: 'u7', reportedByName: 'Segun Ade',
    assignedTo: 'u8', createdAt: daysAgo(1), updatedAt: daysAgo(1),
  },
  {
    id: 'f2', faultNumber: 'FLT-00002', siteId: 's1', title: 'Lobby lighting flickering',
    description: 'Three panels in the main lobby flicker intermittently, especially in the morning.',
    category: 'Electrical', floor: 'Ground floor', location: 'Main lobby',
    priority: 'low', status: 'open', reportedBy: 'u1', reportedByName: 'Amara Osei',
    createdAt: daysAgo(2), updatedAt: daysAgo(2),
  },
  {
    id: 'f3', faultNumber: 'FLT-00003', siteId: 's1', title: 'Fire exit door closer broken',
    description: 'The hydraulic closer on the east stairwell fire exit does not pull the door fully shut.',
    category: 'Safety', floor: '3rd floor', location: 'East stairwell',
    priority: 'high', status: 'open', reportedBy: 'u1', reportedByName: 'Amara Osei',
    createdAt: daysAgo(3), updatedAt: daysAgo(3),
  },
  {
    id: 'f4', faultNumber: 'FLT-00004', siteId: 's2', title: 'Borehole pump tripping breaker',
    description: 'Pump motor draws too much current and trips after ~10 minutes. Electrician suspects worn bearings.',
    category: 'Plumbing', location: 'Plant room', assetId: 'a3', assetName: 'Schneider UPS 80KVA',
    priority: 'high', status: 'resolved', reportedBy: 'u2', reportedByName: 'Kwame Mensah',
    resolutionNote: 'Bearings replaced and breaker reset. Monitoring for a week.',
    resolvedAt: daysAgo(4), createdAt: daysAgo(6), updatedAt: daysAgo(4),
  },
  {
    id: 'f5', faultNumber: 'FLT-00005', siteId: 's1', title: 'Generator fuel gauge stuck',
    description: 'Day-tank gauge reads full even after a long run. Verified physically that tank is ~40%.',
    category: 'Mechanical', location: 'Generator house', assetId: 'a1', assetName: 'Perkins 500KVA Generator',
    priority: 'medium', status: 'on_hold', reportedBy: 'u7', reportedByName: 'Segun Ade',
    resolutionNote: 'Awaiting replacement float sensor from vendor.',
    createdAt: daysAgo(8), updatedAt: daysAgo(2),
  },
  {
    id: 'flt-tenant1', faultNumber: 'FLT-00006', siteId: 's1', title: 'Shop shutter motor jammed',
    description: 'Roller shutter at Shop 1 stops halfway and makes a grinding noise.', category: 'Mechanical',
    location: 'Shop 1 (GF)', priority: 'high', status: 'in_progress', reportedBy: 'u10', reportedByName: 'Zainab Bello',
    resolutionNote: 'Technician assigned — visit scheduled tomorrow 9am.',
    createdAt: daysAgo(2), updatedAt: hoursAgo(6),
  },
  {
    id: 'flt-tenant2', faultNumber: 'FLT-00007', siteId: 's1', title: 'AC dripping in Suite 201',
    description: 'Ceiling unit dripping onto workstations.', category: 'HVAC',
    location: 'Suite 201 (F2)', priority: 'medium', status: 'resolved', reportedBy: 'u10', reportedByName: 'Zainab Bello',
    resolvedAt: daysAgo(4), createdAt: daysAgo(9), updatedAt: daysAgo(4),
  },
];

// ─── Portal & lease fixtures (tenant / landlord / legal / md) ────────────────

export const MOCK_TENANTS: Tenant[] = [
  { id: 't1', siteId: 's1', name: 'Sunrise Mart Ltd', unit: 'Shop 1 (GF)', email: 'zainab@sunrisemart.ng', phone: '+234 803 111 2222',
    monthlyRent: 1800000, serviceCharge: 250000, serviceChargeBilling: 'separate',
    leaseStart: '2024-01-01', leaseTermMonths: 36, leaseExpiry: '2026-12-31', rentReviewDate: '2026-07-01',
    leaseStatus: 'active', lastPaymentDate: daysAgo(20), nextRentDate: '2026-01-01',
    status: 'paid', createdAt: daysAgo(700), updatedAt: daysAgo(2) },
  { id: 't2', siteId: 's1', name: 'Bluefin Consulting', unit: 'Suite 201 (F2)', email: 'admin@bluefin.ng', phone: '+234 805 333 4444',
    monthlyRent: 2400000, serviceCharge: 300000, serviceChargeBilling: 'separate',
    leaseStart: '2023-04-01', leaseTermMonths: 36, leaseExpiry: '2026-03-31', breakDate: '2025-10-01',
    leaseStatus: 'active', lastPaymentDate: daysAgo(65), nextRentDate: daysAgo(-35).slice(0, 10),
    status: 'expiring_soon', createdAt: daysAgo(950), updatedAt: daysAgo(5) },
  { id: 't3', siteId: 's1', name: 'Harcourt Legal Chambers', unit: 'Suite 305 (F3)', email: 'ops@harcourtlegal.ng', phone: '+234 809 222 8888',
    monthlyRent: 2100000, serviceCharge: 280000, serviceChargeBilling: 'included',
    leaseStart: '2022-06-01', leaseTermMonths: 48, leaseExpiry: '2026-05-31',
    leaseStatus: 'holding_over', lastPaymentDate: daysAgo(95), nextRentDate: daysAgo(-10).slice(0, 10),
    status: 'overdue', createdAt: daysAgo(1200), updatedAt: daysAgo(12) },
  { id: 't4', siteId: 's2', name: 'Adaeze Nwosu', unit: 'Flat 4B', email: 'adaeze.n@gmail.com', phone: '+234 810 444 5555',
    monthlyRent: 950000, leaseStart: '2025-02-01', leaseTermMonths: 24, leaseExpiry: '2027-01-31',
    leaseStatus: 'active', lastPaymentDate: daysAgo(15),
    status: 'paid', createdAt: daysAgo(300), updatedAt: daysAgo(3) },
];

const unitFixture = (u: Partial<PropertyUnit> & { id: string; site_id: string; label: string }): PropertyUnit => ({
  unit_type: 'office', floor: '', wing: '', area_sqm: 0, occupant_label: '', market_rent: 0,
  current_tenant_id: null, change_note: '', revision: 1, created_at: daysAgo(400), updated_at: daysAgo(10), ...u,
});

export const MOCK_UNITS: PropertyUnit[] = [
  unitFixture({ id: 'pu1', site_id: 's1', label: 'Shop 1', unit_type: 'retail', floor: 'Ground', area_sqm: 120, occupant_label: 'Sunrise Mart Ltd', market_rent: 1800000, current_tenant_id: 't1' }),
  unitFixture({ id: 'pu2', site_id: 's1', label: 'Suite 201', unit_type: 'office', floor: 'Floor 2', area_sqm: 180, occupant_label: 'Bluefin Consulting', market_rent: 2400000, current_tenant_id: 't2' }),
  unitFixture({ id: 'pu3', site_id: 's1', label: 'Suite 305', unit_type: 'office', floor: 'Floor 3', area_sqm: 160, occupant_label: 'Harcourt Legal Chambers', market_rent: 2100000, current_tenant_id: 't3' }),
  unitFixture({ id: 'pu4', site_id: 's1', label: 'Suite 310', unit_type: 'office', floor: 'Floor 3', area_sqm: 140, market_rent: 1950000 }),
  unitFixture({ id: 'pu5', site_id: 's1', label: 'Shop 2', unit_type: 'retail', floor: 'Ground', area_sqm: 95, market_rent: 1500000 }),
  unitFixture({ id: 'pu6', site_id: 's2', label: 'Flat 4B', unit_type: 'residential', floor: 'Floor 4', area_sqm: 110, occupant_label: 'Adaeze Nwosu', market_rent: 950000, current_tenant_id: 't4' }),
  unitFixture({ id: 'pu7', site_id: 's2', label: 'Flat 2A', unit_type: 'residential', floor: 'Floor 2', area_sqm: 105, market_rent: 900000 }),
];

export const MOCK_INSURANCE: InsurancePolicy[] = [
  { id: 'ip1', siteId: 's1', unitLabel: 'Whole building', insuredParty: 'Marina Heights Ltd', insurer: 'AXA Mansard', broker: 'Hogg Robinson',
    policyType: 'property', policyNumber: 'AXA-PRP-2025-44121', premium: 4850000, sumInsured: 950000000,
    startDate: '2025-06-01', expiryDate: '2026-05-31', claimsStatus: 'none',
    notes: 'Reinstatement value basis.', createdAt: daysAgo(180), updatedAt: daysAgo(30) },
  { id: 'ip2', siteId: 's1', unitLabel: 'Common areas', insuredParty: 'Marina Heights Ltd', insurer: 'Leadway Assurance', broker: 'Hogg Robinson',
    policyType: 'public_liability', policyNumber: 'LDW-PL-2025-88123', premium: 1250000, sumInsured: 100000000,
    startDate: '2025-06-01', expiryDate: daysAgo(-22).slice(0, 10), claimsStatus: 'none',
    notes: 'Renewal quote requested 15 Dec.', createdAt: daysAgo(180), updatedAt: daysAgo(8) },
  { id: 'ip3', siteId: 's1', tenantId: 't2', unitLabel: 'Suite 201', insuredParty: 'Bluefin Consulting', insurer: 'AIICO Insurance', broker: 'Direct',
    policyType: 'contents', policyNumber: 'AII-CNT-2025-02317', premium: 320000, sumInsured: 25000000,
    startDate: '2025-03-15', expiryDate: '2026-03-14', claimsStatus: 'open',
    notes: 'Water damage claim — adjuster report pending.', createdAt: daysAgo(270), updatedAt: daysAgo(14) },
];

export const MOCK_PACK_SECTIONS: LandlordPackSection[] = [
  { id: 'ps1', siteId: 's1', key: 'financials', label: 'Financial summary & P&L', ownerRole: 'finance', dueDay: 5, enabled: true, sort: 1 },
  { id: 'ps2', siteId: 's1', key: 'occupancy', label: 'Occupancy & lettings report', ownerRole: 'legal', dueDay: 7, enabled: true, sort: 2 },
  { id: 'ps3', siteId: 's1', key: 'maintenance', label: 'Maintenance & faults report', ownerRole: 'facility_manager', dueDay: 5, enabled: true, sort: 3 },
  { id: 'ps4', siteId: 's1', key: 'insurance', label: 'Insurance register extract', ownerRole: 'legal', dueDay: 10, enabled: true, sort: 4 },
  { id: 'ps5', siteId: 's1', key: 'compliance', label: 'Statutory compliance certificates', ownerRole: 'facility_manager', dueDay: 12, enabled: true, sort: 5 },
  { id: 'ps6', siteId: 's1', key: 'photos', label: 'Monthly photo survey', ownerRole: 'facility_manager', dueDay: 15, enabled: false, sort: 6 },
];

const packPrev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
const packPeriod = `${packPrev.getFullYear()}-${String(packPrev.getMonth() + 1).padStart(2, '0')}`;

export const MOCK_PACKS: LandlordPack[] = [
  { id: 'pk1', siteId: 's1', period: packPeriod, status: 'open', coverNote: '', createdAt: daysAgo(15), updatedAt: daysAgo(3) },
];

export const MOCK_PACK_ITEMS: LandlordPackItem[] = [
  { id: 'pi1', siteId: 's1', period: packPeriod, sectionId: 'ps1', status: 'submitted', note: 'November P&L attached.', submittedBy: 'u5', submittedAt: daysAgo(12), createdAt: daysAgo(15), updatedAt: daysAgo(12) },
  { id: 'pi2', siteId: 's1', period: packPeriod, sectionId: 'ps2', status: 'approved', note: '', submittedBy: 'u12', submittedAt: daysAgo(10), approvedBy: 'u13', approvedAt: daysAgo(9), createdAt: daysAgo(15), updatedAt: daysAgo(9) },
  { id: 'pi3', siteId: 's1', period: packPeriod, sectionId: 'ps3', status: 'submitted', note: 'All faults cleared except lift #2.', submittedBy: 'u1', submittedAt: daysAgo(6), createdAt: daysAgo(15), updatedAt: daysAgo(6) },
  { id: 'pi4', siteId: 's1', period: packPeriod, sectionId: 'ps4', status: 'pending', note: '', createdAt: daysAgo(15), updatedAt: daysAgo(15) },
  { id: 'pi5', siteId: 's1', period: packPeriod, sectionId: 'ps5', status: 'pending', note: '', createdAt: daysAgo(15), updatedAt: daysAgo(15) },
];

/* ---------- Demo fixtures: operational + finance modules ---------- */
const daysAhead = (d: number) => new Date(now.getTime() + d * 86400000).toISOString();
const dOnly = (d: number) => daysAhead(d).slice(0, 10);

export const MOCK_PPM_SCHEDULES: PPMSchedule[] = [
  { id: 'ppm1', siteId: 's1', assetId: 'a1', vendorId: 'v3', title: 'Generator monthly service', description: 'Oil, filters, coolant, load test and fuel system inspection.', frequencyMonths: 1, nextDueDate: dOnly(3), lastCompletedDate: dOnly(-28), status: 'due', assignedRole: 'Vendor', contractStart: dOnly(-300), contractEnd: dOnly(65), visitsIncluded: 12, createdAt: daysAgo(300), updatedAt: daysAgo(2) },
  { id: 'ppm2', siteId: 's1', assetId: 'a2', vendorId: 'v2', title: 'Chiller quarterly maintenance', description: 'Refrigerant pressure check, condenser coil cleaning, controls calibration.', frequencyMonths: 3, nextDueDate: dOnly(-6), lastCompletedDate: dOnly(-96), status: 'overdue', assignedRole: 'Vendor', contractStart: dOnly(-400), contractEnd: dOnly(200), visitsIncluded: 4, createdAt: daysAgo(400), updatedAt: daysAgo(6) },
  { id: 'ppm3', siteId: 's1', assetId: 'a5', vendorId: 'v2', title: 'Lift monthly safety inspection', description: 'Door interlocks, alarm, levelling, ride quality and emergency brake test.', frequencyMonths: 1, nextDueDate: dOnly(20), lastCompletedDate: dOnly(-10), status: 'deferred', deferralReason: 'Awaiting controller board replacement — inspect after repair.', assignedRole: 'Vendor', visitsIncluded: 12, createdAt: daysAgo(250), updatedAt: daysAgo(4) },
  { id: 'ppm4', siteId: 's1', title: 'Fire alarm weekly test', description: 'Call point rotation test, panel log entry and sounder check.', frequencyMonths: 0, nextDueDate: dOnly(1), lastCompletedDate: dOnly(-6), status: 'scheduled', assignedTo: 'u7', assignedRole: 'Technician', planDates: [dOnly(1), dOnly(8), dOnly(15), dOnly(22)], createdAt: daysAgo(120), updatedAt: daysAgo(6) },
  { id: 'ppm5', siteId: 's1', title: 'Water tank cleaning & chlorination', description: 'Drain, scrub, chlorinate and refill both storage tanks; lab test water sample.', frequencyMonths: 3, nextDueDate: dOnly(45), lastCompletedDate: dOnly(-48), status: 'scheduled', assignedRole: 'FM', visitsIncluded: 4, createdAt: daysAgo(180), updatedAt: daysAgo(20) },
  { id: 'ppm6', siteId: 's2', title: 'HVAC split units monthly filter clean', description: 'Filter wash, drain flush, refrigerant sight check across all office splits.', frequencyMonths: 1, nextDueDate: dOnly(0), lastCompletedDate: dOnly(-30), status: 'due', assignedTo: 'u2', assignedRole: 'FM', createdAt: daysAgo(150), updatedAt: daysAgo(1) },
  { id: 'ppm7', siteId: 's1', assetId: 'a4', vendorId: 'v1', title: 'Fire suppression annual certification', description: 'Cylinder weighing, valve inspection, certification for regulatory file.', frequencyMonths: 12, nextDueDate: dOnly(90), lastCompletedDate: dOnly(-275), status: 'scheduled', assignedRole: 'Vendor', contractStart: dOnly(-275), contractEnd: dOnly(455), visitsIncluded: 1, createdAt: daysAgo(300), updatedAt: daysAgo(30) },
];

export const MOCK_INCIDENTS: Incident[] = [
  { id: 'inc1', siteId: 's1', reportedBy: 'u7', title: 'Unauthorised access attempt — rear gate', description: 'Night guard reported two individuals attempting to force the rear service gate at 02:40. CCTV footage preserved; police report filed.', category: 'security', severity: 'high', status: 'investigating', attachments: [], occurredAt: hoursAgo(30), locationDetail: 'Rear service gate, car park level', sequenceOfEvents: '02:40 alarm triggered; guard patrol found two men at the gate who fled on approach. Entry not gained.', securityMeasures: 'Gate padlock replaced; overnight patrol frequency doubled; CCTV retention extended for the covering period.', createdAt: hoursAgo(28), updatedAt: hoursAgo(6) },
  { id: 'inc2', siteId: 's1', reportedBy: 'u1', title: 'Water leak — Suite 305 ceiling', description: 'Tenant reported water ingress above Suite 305 tracing to the F3 riser. Area cordoned; ceiling tiles stained but no electrical fittings affected.', category: 'damage', severity: 'medium', status: 'resolved', attachments: [], occurredAt: daysAgo(9), resolvedAt: daysAgo(7), resolutionNotes: 'Riser joint re-sealed; ceiling tiles replaced; tenant advised claim route via contents insurer (AIICO).', locationDetail: 'Suite 305, Floor 3 — riser closet', createdAt: daysAgo(9), updatedAt: daysAgo(7) },
  { id: 'inc3', siteId: 's1', reportedBy: 'u8', title: 'False fire alarm activation — Floor 2', description: 'Smoke head in the F2 corridor triggered during drilling works by the fit-out contractor. Panel reset after verification; no evacuation required.', category: 'fire', severity: 'low', status: 'closed', attachments: [], occurredAt: daysAgo(16), resolvedAt: daysAgo(16), resolutionNotes: 'Contractor reminded of dust-cover protocol; head cleaned and returned to service.', createdAt: daysAgo(16), updatedAt: daysAgo(15) },
  { id: 'inc4', siteId: 's2', reportedBy: 'u2', title: 'Slip hazard — lobby entrance', description: 'Rain tracking at the main entrance created a slip risk during morning peak. Additional matting and signage deployed pending threshold seal repair.', category: 'safety', severity: 'medium', status: 'open', attachments: [], occurredAt: hoursAgo(5), locationDetail: 'Main entrance lobby', createdAt: hoursAgo(5), updatedAt: hoursAgo(5) },
];

export const MOCK_PETTY_CASH: PettyCashEntry[] = [
  { id: 'pc1', siteId: 's1', amount: 150000, type: 'top_up', purpose: 'petty', description: 'November float replenishment', recordedBy: 'u1', approvedBy: 'u5', status: 'approved', createdAt: daysAgo(38) },
  { id: 'pc2', siteId: 's1', amount: 18500, type: 'expense', purpose: 'petty', description: 'Cleaning consumables — bleach, mops, refuse bags', recordedBy: 'u1', approvedBy: 'u5', status: 'approved', createdAt: daysAgo(30) },
  { id: 'pc3', siteId: 's1', amount: 42000, type: 'expense', purpose: 'petty', description: 'Diesel top-up for generator — emergency run during outage', recordedBy: 'u7', approvedBy: 'u5', status: 'approved', createdAt: daysAgo(18) },
  { id: 'pc4', siteId: 's1', amount: 12500, type: 'expense', purpose: 'petty', description: 'Replacement padlocks & gate chain after access attempt', recordedBy: 'u1', status: 'pending', createdAt: daysAgo(2) },
  { id: 'pc5', siteId: 's1', amount: 80000, type: 'top_up', purpose: 'utilities', description: 'Utilities float — December', recordedBy: 'u1', approvedBy: 'u5', status: 'approved', createdAt: daysAgo(10) },
  { id: 'pc6', siteId: 's1', amount: 33000, type: 'expense', purpose: 'utilities', description: 'IKEDC recharge token — common area meter', recordedBy: 'u1', status: 'pending', createdAt: hoursAgo(8) },
  { id: 'pc7', siteId: 's2', amount: 100000, type: 'top_up', purpose: 'petty', description: 'Site float', recordedBy: 'u2', approvedBy: 'u5', status: 'approved', createdAt: daysAgo(25) },
];

export const MOCK_TICKETS: SupportTicket[] = [
  { id: 'st1', raisedBy: 'u1', page: '/fm/assets', subject: 'Photo upload fails on asset documents', body: 'Uploading a 4MB commissioning PDF times out on mobile data. Works on Wi-Fi.', priority: 'medium', status: 'resolved', createdAt: daysAgo(12), updatedAt: daysAgo(9) },
  { id: 'st2', raisedBy: 'u5', page: '/finance/ledger', subject: 'Excel export button missing on receivables tab', body: 'The export control only appears after a site is selected — expected it enabled for portfolio-wide export.', priority: 'low', status: 'in_progress', createdAt: daysAgo(4), updatedAt: daysAgo(1) },
  { id: 'st3', raisedBy: 'u3', page: '/procurement/queue', subject: 'Cannot reopen a rejected PO', body: 'Vendor resubmitted a corrected invoice but there is no way to link it to the rejected PO.', priority: 'high', status: 'open', createdAt: hoursAgo(18), updatedAt: hoursAgo(18) },
];

export const MOCK_JOB_COMPLETIONS: JobCompletion[] = [
  { id: 'jc1', ppmScheduleId: 'ppm1', submittedBy: 'v3', narrative: 'Monthly service completed — oil and filters changed, coolant topped, load test 78% for 20 min stable. Fuel injector wear noted; recommend planning replacement.', createdAt: daysAgo(28) },
  { id: 'jc2', ppmScheduleId: 'ppm4', submittedBy: 'u7', narrative: 'Weekly call-point test on zones 3–4. All sounders operational; panel log updated and no faults latched.', createdAt: daysAgo(6) },
  { id: 'jc3', requestId: 'req1', submittedBy: 'v3', narrative: 'Injector replaced and bench-tested. Generator running clean under load; vibration within tolerance. Old part retained for inspection.', createdAt: hoursAgo(20) },
];

export const MOCK_CHECKLIST_TEMPLATES: ChecklistTemplate[] = [
  { id: 'ct1', siteId: 's1', title: 'Daily facility walk', frequency: 'daily', createdAt: daysAgo(200), updatedAt: daysAgo(20),
    zones: [
      { id: 'ctz1', name: 'Reception & common areas', icon: 'lobby', active: true, items: [
        { id: 'cti1', name: 'Entrance & lobby condition', type: 'rating', role: 'fm' },
        { id: 'cti2', name: 'Corridors clear of obstruction', type: 'passfail', role: 'fm' },
        { id: 'cti3', name: 'Toilets clean & stocked', type: 'rating', role: 'fm' },
      ]},
      { id: 'ctz2', name: 'Plant room', icon: 'plant', active: true, items: [
        { id: 'cti4', name: 'Generator fuel level', type: 'numeric', role: 'tech', unit: 'litres' },
        { id: 'cti5', name: 'No leaks or abnormal noise', type: 'passfail', role: 'tech' },
        { id: 'cti6', name: 'Panel indicators normal', type: 'passfail', role: 'tech' },
      ]},
      { id: 'ctz3', name: 'Perimeter & security', icon: 'security', active: true, items: [
        { id: 'cti7', name: 'Gates, fences & locks intact', type: 'passfail', role: 'fm' },
        { id: 'cti8', name: 'External lighting working', type: 'rating', role: 'fm' },
      ]},
    ]},
  { id: 'ct2', siteId: 's1', title: 'Weekly fire & safety check', frequency: 'weekly', daysOfWeek: [1], createdAt: daysAgo(150), updatedAt: daysAgo(30),
    zones: [
      { id: 'ctz4', name: 'Fire safety', icon: 'fire', active: true, locked: true, items: [
        { id: 'cti9', name: 'Extinguishers in place & tagged', type: 'passfail', role: 'fm', locked: true },
        { id: 'cti10', name: 'Escape routes unobstructed', type: 'passfail', role: 'fm', locked: true },
        { id: 'cti11', name: 'Alarm panel shows no faults', type: 'passfail', role: 'fm', locked: true },
      ]},
    ]},
  { id: 'ct3', siteId: 's2', title: 'Monthly HVAC & comfort review', frequency: 'monthly', createdAt: daysAgo(90), updatedAt: daysAgo(15),
    zones: [
      { id: 'ctz5', name: 'HVAC', icon: 'hvac', active: true, items: [
        { id: 'cti12', name: 'All units cooling correctly', type: 'rating', role: 'tech' },
        { id: 'cti13', name: 'Condensate drains clear', type: 'passfail', role: 'tech' },
      ]},
    ]},
];

export const MOCK_SLAS: FacilityVendorSLA[] = [
  { id: 'sla1', siteId: 's1', vendorId: 'v3', category: 'Generator', responseSlaHours: 4, startDate: dOnly(-300), expiryDate: dOnly(65), paymentModel: 'per_service', createdBy: 'u4', createdAt: daysAgo(300), updatedAt: daysAgo(30) },
  { id: 'sla2', siteId: 's1', vendorId: 'v2', category: 'HVAC', responseSlaHours: 8, startDate: dOnly(-400), expiryDate: dOnly(25), paymentModel: 'per_service', renewalReview: true, breachNotices: [{ issuedBy: 'u4', at: daysAgo(40), reason: 'Missed 8h response window on refrigerant leak call-out (11h actual).' }], createdBy: 'u4', createdAt: daysAgo(400), updatedAt: daysAgo(12) },
  { id: 'sla3', siteId: 's1', vendorId: 'v1', category: 'Electrical', responseSlaHours: 24, startDate: dOnly(-200), expiryDate: dOnly(165), paymentModel: 'prepaid', createdBy: 'u4', createdAt: daysAgo(200), updatedAt: daysAgo(60) },
  { id: 'sla4', siteId: 's2', vendorId: 'v1', category: 'Electrical', responseSlaHours: 24, startDate: dOnly(-180), expiryDate: dOnly(-10), suspended: true, createdBy: 'u4', createdAt: daysAgo(180), updatedAt: daysAgo(10) },
];

export const MOCK_VENDOR_FIELD_DEFS: VendorFieldDef[] = [
  { id: 'vfd1', label: 'CAC registration number', required: true, position: 1, active: true },
  { id: 'vfd2', label: 'Insurance certificate expiry', required: false, position: 2, active: true },
  { id: 'vfd3', label: 'Tax identification number (TIN)', required: true, position: 3, active: true },
];

export const MOCK_RECONCILIATION: ReconciliationEntry[] = [
  { id: 'rc1', entryDate: dOnly(-20), reference: 'TRF/44901', payee: 'SwiftGen Power Ltd', siteId: 's1', amount: 480000, state: 'confirmed', note: 'PO-2026-0041 injector replacement', recordedBy: 'u5', createdAt: daysAgo(20) },
  { id: 'rc2', entryDate: dOnly(-14), reference: 'TRF/45022', payee: 'Sunrise Mart Ltd', siteId: 's1', amount: 1800000, state: 'confirmed', note: 'December rent — Shop 1', recordedBy: 'u5', createdAt: daysAgo(14) },
  { id: 'rc3', entryDate: dOnly(-7), reference: 'TRF/45280', payee: 'CoolAir HVAC Services', siteId: 's1', amount: 640000, state: 'pending', note: 'VRV PCB & fan motor — awaiting invoice match', recordedBy: 'u5', createdAt: daysAgo(7) },
  { id: 'rc4', entryDate: dOnly(-3), reference: 'POS/99213', payee: 'Unknown — narr "WEB PAYMENT"', siteId: 's1', amount: 96000, state: 'exception', note: 'No matching invoice or petty-cash voucher; under query', recordedBy: 'u5', createdAt: daysAgo(3) },
];

export const MOCK_SERVICE_CHARGE_INVOICES: ServiceChargeInvoice[] = [
  { id: 'sci1', tenantId: 't1', siteId: 's1', amount: 250000, periodLabel: 'November 2026', dueDate: dOnly(-25), status: 'paid', issuedBy: 'u5', issuedAt: daysAgo(40), createdAt: daysAgo(40) },
  { id: 'sci2', tenantId: 't2', siteId: 's1', amount: 300000, periodLabel: 'November 2026', dueDate: dOnly(-25), status: 'paid', issuedBy: 'u5', issuedAt: daysAgo(40), createdAt: daysAgo(40) },
  { id: 'sci3', tenantId: 't3', siteId: 's1', amount: 280000, periodLabel: 'November 2026', dueDate: dOnly(-25), status: 'sent', issuedBy: 'u5', issuedAt: daysAgo(40), createdAt: daysAgo(40) },
  { id: 'sci4', tenantId: 't1', siteId: 's1', amount: 250000, periodLabel: 'December 2026', dueDate: dOnly(7), status: 'sent', issuedBy: 'u5', issuedAt: daysAgo(9), createdAt: daysAgo(9) },
  { id: 'sci5', tenantId: 't2', siteId: 's1', amount: 300000, periodLabel: 'December 2026', dueDate: dOnly(7), status: 'issued', issuedBy: 'u5', issuedAt: daysAgo(9), createdAt: daysAgo(9) },
  { id: 'sci6', tenantId: 't4', siteId: 's2', amount: 120000, periodLabel: 'December 2026', dueDate: dOnly(7), status: 'issued', issuedBy: 'u5', issuedAt: daysAgo(9), createdAt: daysAgo(9) },
];

/* ---------- Finance ledger fixtures ---------- */
export const MOCK_FIN_ACCOUNTS: FinAccount[] = [
  { id: 'fa-1000', code: '1000', name: 'Cash & bank', type: 'Bank', locked: true },
  { id: 'fa-1010', code: '1010', name: 'GTBank current account', type: 'Bank', parentId: 'fa-1000', locked: false },
  { id: 'fa-1020', code: '1020', name: 'Petty cash float', type: 'Cash', parentId: 'fa-1000', locked: false },
  { id: 'fa-1200', code: '1200', name: 'Accounts receivable', type: 'Accounts Receivable', locked: true },
  { id: 'fa-1500', code: '1500', name: 'Fixed assets', type: 'Fixed Asset', locked: true },
  { id: 'fa-1510', code: '1510', name: 'Plant & machinery', type: 'Fixed Asset', parentId: 'fa-1500', locked: false },
  { id: 'fa-1520', code: '1520', name: 'Accumulated depreciation', type: 'Fixed Asset', parentId: 'fa-1500', locked: false },
  { id: 'fa-2000', code: '2000', name: 'Accounts payable', type: 'Accounts Payable', locked: true },
  { id: 'fa-2100', code: '2100', name: 'VAT payable', type: 'Other Current Liability', locked: true },
  { id: 'fa-3000', code: '3000', name: 'Retained earnings', type: 'Equity', locked: true },
  { id: 'fa-4000', code: '4000', name: 'Operating income', type: 'Income', locked: true },
  { id: 'fa-4010', code: '4010', name: 'Rent income', type: 'Income', parentId: 'fa-4000', locked: false },
  { id: 'fa-4020', code: '4020', name: 'Service charge income', type: 'Income', parentId: 'fa-4000', locked: false },
  { id: 'fa-4030', code: '4030', name: 'Other income', type: 'Other Income', parentId: 'fa-4000', locked: false },
  { id: 'fa-5000', code: '5000', name: 'Operating expenses', type: 'Expense', locked: true },
  { id: 'fa-5010', code: '5010', name: 'Repairs & maintenance', type: 'Expense', parentId: 'fa-5000', locked: false },
  { id: 'fa-5020', code: '5020', name: 'Utilities', type: 'Expense', parentId: 'fa-5000', locked: false },
  { id: 'fa-5030', code: '5030', name: 'Cleaning & janitorial', type: 'Expense', parentId: 'fa-5000', locked: false },
  { id: 'fa-5040', code: '5040', name: 'Security services', type: 'Expense', parentId: 'fa-5000', locked: false },
  { id: 'fa-5050', code: '5050', name: 'Insurance', type: 'Expense', parentId: 'fa-5000', locked: false },
  { id: 'fa-5060', code: '5060', name: 'Fuel & diesel', type: 'Expense', parentId: 'fa-5000', locked: false },
  { id: 'fa-5070', code: '5070', name: 'Professional fees', type: 'Expense', parentId: 'fa-5000', locked: false },
  { id: 'fa-5080', code: '5080', name: 'Depreciation expense', type: 'Expense', parentId: 'fa-5000', locked: false },
  { id: 'fa-6930', code: '6930', name: 'Gain/loss on disposal of assets', type: 'Other Expense', locked: true },
];

export const MOCK_FIN_CONTACTS: FinContact[] = [
  { id: 'fc1', name: 'Sunrise Mart Ltd', type: 'customer', email: 'accounts@sunrisemart.ng', phone: '+234 803 111 2222', address: 'Shop 1, 14 Marina Street, Lagos', bankName: 'Zenith Bank', bankAccountNo: '1012233445' },
  { id: 'fc2', name: 'Bluefin Consulting', type: 'customer', email: 'admin@bluefin.ng', phone: '+234 805 333 4444', address: 'Suite 201, 14 Marina Street, Lagos' },
  { id: 'fc3', name: 'Harcourt Legal Chambers', type: 'customer', email: 'ops@harcourtlegal.ng', phone: '+234 809 222 8888', address: 'Suite 305, 14 Marina Street, Lagos' },
  { id: 'fc4', name: 'Adaeze Nwosu', type: 'customer', email: 'adaeze.n@gmail.com', phone: '+234 810 444 5555', address: 'Flat 4B, Abuja Regional Office' },
  { id: 'fc5', name: 'TechFix Solutions Ltd', type: 'vendor', email: 'billing@techfix.ng', bankName: 'Access Bank', bankAccountNo: '0099887766', vendorId: 'v1' },
  { id: 'fc6', name: 'CoolAir HVAC Services', type: 'vendor', email: 'accounts@coolair.ng', bankName: 'GTBank', bankAccountNo: '0223344556', vendorId: 'v2' },
  { id: 'fc7', name: 'SwiftGen Power Ltd', type: 'vendor', email: 'invoices@swiftgen.ng', bankName: 'First Bank', bankAccountNo: '3112233445', vendorId: 'v3' },
  { id: 'fc8', name: 'ProClean Facilities', type: 'vendor', email: 'admin@proclean.ng', vendorId: 'v4' },
];

export const MOCK_FIN_ITEMS: FinItem[] = [
  { id: 'fi1', name: 'Generator service & repairs', description: 'Preventive and corrective generator works', price: 250000, accountId: 'fa-5010' },
  { id: 'fi2', name: 'HVAC repairs', description: 'Air-conditioning repair works', price: 180000, accountId: 'fa-5010' },
  { id: 'fi3', name: 'Cleaning contract — monthly', description: 'Common area cleaning services', price: 320000, accountId: 'fa-5030' },
  { id: 'fi4', name: 'Security guarding — monthly', description: 'Manned guarding, day & night shifts', price: 950000, accountId: 'fa-5040' },
  { id: 'fi5', name: 'Diesel supply', description: 'Generator fuel per litre delivery', price: 1150000, accountId: 'fa-5060' },
  { id: 'fi6', name: 'Rent — office unit', description: 'Monthly rent invoice line', price: 0, accountId: 'fa-4010' },
  { id: 'fi7', name: 'Service charge — monthly', description: 'Monthly service charge line', price: 0, accountId: 'fa-4020' },
];

const je = (id: string, no: string, source: FinJournalEntry['source'], date: string, status: FinJournalEntry['status'], extra: Partial<FinJournalEntry> = {}): FinJournalEntry =>
  ({ id, no, source, date, status, createdBy: 'u5', createdAt: `${date}T09:00:00.000Z`, ...extra });

export const MOCK_FIN_JOURNAL_ENTRIES: FinJournalEntry[] = [
  je('je1', 'JV-0001', 'receipt', dOnly(-38), 'published', { ref: 'TRF/45022', notes: 'December rent — Sunrise Mart, Shop 1' }),
  je('je2', 'JV-0002', 'receipt', dOnly(-38), 'published', { ref: 'TRF/45031', notes: 'December rent — Bluefin Consulting, Suite 201' }),
  je('je3', 'JV-0003', 'receipt', dOnly(-35), 'published', { ref: 'TRF/45090', notes: 'November service charges — all s1 tenants' }),
  je('je4', 'JV-0004', 'payment', dOnly(-20), 'published', { ref: 'TRF/44901', notes: 'SwiftGen — generator injector replacement (PO-2026-0041)' }),
  je('je5', 'JV-0005', 'payment', dOnly(-16), 'published', { ref: 'TRF/45102', notes: 'Security guarding — November' }),
  je('je6', 'JV-0006', 'payment', dOnly(-15), 'published', { ref: 'TRF/45120', notes: 'ProClean — cleaning contract November' }),
  je('je7', 'JV-0007', 'expense', dOnly(-11), 'published', { ref: 'PC-2026-118', notes: 'Petty cash recap — diesel & consumables' }),
  je('je8', 'JV-0008', 'payment', dOnly(-8), 'published', { ref: 'TRF/45280', notes: 'CoolAir — VRV PCB & fan motor' }),
  je('je9', 'JV-0009', 'receipt', dOnly(-4), 'published', { ref: 'TRF/45310', notes: 'December rent — Adaeze Nwosu, Flat 4B' }),
  je('je10', 'JV-0010', 'journal', dOnly(-2), 'pending_approval', { ref: '', notes: 'Accrual — December insurance premium', submittedBy: 'u5', submittedAt: daysAgo(2) }),
  je('je11', 'JV-0011', 'journal', dOnly(0), 'draft', { notes: 'Draft — December depreciation run' }),
];

const jl = (id: string, entryId: string, accountId: string, debit: number, credit: number, memo?: string, contactId?: string, siteId?: string): FinJournalLine =>
  ({ id, entryId, accountId, debit, credit, memo, contactId, siteId });

export const MOCK_FIN_JOURNAL_LINES: FinJournalLine[] = [
  jl('jl1', 'je1', 'fa-1010', 1800000, 0, 'Rent received', 'fc1', 's1'),
  jl('jl2', 'je1', 'fa-4010', 0, 1800000, 'December rent — Shop 1', 'fc1', 's1'),
  jl('jl3', 'je2', 'fa-1010', 2400000, 0, 'Rent received', 'fc2', 's1'),
  jl('jl4', 'je2', 'fa-4010', 0, 2400000, 'December rent — Suite 201', 'fc2', 's1'),
  jl('jl5', 'je3', 'fa-1010', 830000, 0, 'Service charges received', undefined, 's1'),
  jl('jl6', 'je3', 'fa-4020', 0, 830000, 'Nov service charges', undefined, 's1'),
  jl('jl7', 'je4', 'fa-5010', 480000, 0, 'Injector replacement', 'fc7', 's1'),
  jl('jl8', 'je4', 'fa-1010', 0, 480000, 'Paid to SwiftGen', 'fc7', 's1'),
  jl('jl9', 'je5', 'fa-5040', 950000, 0, 'Guarding November', undefined, 's1'),
  jl('jl10', 'je5', 'fa-1010', 0, 950000, 'Paid to security contractor', undefined, 's1'),
  jl('jl11', 'je6', 'fa-5030', 320000, 0, 'Cleaning November', 'fc8', 's1'),
  jl('jl12', 'je6', 'fa-1010', 0, 320000, 'Paid to ProClean', 'fc8', 's1'),
  jl('jl13', 'je7', 'fa-5060', 42000, 0, 'Diesel top-up', undefined, 's1'),
  jl('jl14', 'je7', 'fa-5030', 18500, 0, 'Cleaning consumables', undefined, 's1'),
  jl('jl15', 'je7', 'fa-1020', 0, 60500, 'Petty cash recap', undefined, 's1'),
  jl('jl16', 'je8', 'fa-5010', 640000, 0, 'VRV PCB & fan motor', 'fc6', 's1'),
  jl('jl17', 'je8', 'fa-1010', 0, 640000, 'Paid to CoolAir', 'fc6', 's1'),
  jl('jl18', 'je9', 'fa-1010', 950000, 0, 'Rent received', 'fc4', 's2'),
  jl('jl19', 'je9', 'fa-4010', 0, 950000, 'December rent — Flat 4B', 'fc4', 's2'),
  jl('jl20', 'je10', 'fa-5050', 4850000, 0, 'AXA property premium accrual', undefined, 's1'),
  jl('jl21', 'je10', 'fa-2000', 0, 4850000, 'Accrued premium payable', undefined, 's1'),
  jl('jl22', 'je11', 'fa-5010', 210000, 0, 'Depreciation — plant & machinery'),
  jl('jl23', 'je11', 'fa-1510', 0, 210000, 'Accumulated depreciation'),
];

/* ---------- Fixed asset register + generated depreciation journals ---------- */
const mAgoFirst = (n: number) => { const d = new Date(now.getFullYear(), now.getMonth() - n, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`; };
const mAgoDay = (n: number, day: number) => { const d = new Date(now.getFullYear(), now.getMonth() - n, day); return d.toISOString().slice(0, 10); };
const monthEndOf = (mFirst: string) => { const [y, mo] = mFirst.split('-').map(Number); return new Date(y, mo, 0).toISOString().slice(0, 10); };
const nextMonthOf = (m: string) => { const [y, mo] = m.split('-').map(Number); return mo === 12 ? `${y + 1}-01-01` : `${y}-${String(mo + 1).padStart(2, '0')}-01`; };

export const MOCK_FIXED_ASSETS: FixedAsset[] = [
  { id: 'fas1', name: 'Toyota Hilux — operations fleet', assetType: 'Vehicle', purchaseDate: mAgoDay(9, 10), purchaseCost: 32000000, salvageValue: 6200000, siteId: 's1', method: 'straight_line', usefulLifeMonths: 60, assetAccountId: 'fa-1510', accumDepAccountId: 'fa-1520', depExpenseAccountId: 'fa-5080', bankAccountId: 'fa-1010', postedThrough: mAgoFirst(2), status: 'active', createdBy: 'u5', createdAt: mAgoDay(9, 10) + 'T09:00:00.000Z' },
  { id: 'fas2', name: 'Perkins 60kVA generator', assetType: 'Plant & machinery', purchaseDate: mAgoDay(6, 2), purchaseCost: 14500000, salvageValue: 1450000, siteId: 's1', method: 'reducing_balance', reducingRate: 25, assetAccountId: 'fa-1510', accumDepAccountId: 'fa-1520', depExpenseAccountId: 'fa-5080', bankAccountId: 'fa-1010', postedThrough: mAgoFirst(2), status: 'active', createdBy: 'u5', createdAt: mAgoDay(6, 2) + 'T09:00:00.000Z' },
  { id: 'fas3', name: 'VRV air-conditioning plant', assetType: 'Plant & machinery', purchaseDate: mAgoDay(3, 20), purchaseCost: 9800000, salvageValue: 480000, siteId: 's1', method: 'straight_line', usefulLifeMonths: 96, assetAccountId: 'fa-1510', accumDepAccountId: 'fa-1520', depExpenseAccountId: 'fa-5080', bankAccountId: 'fa-1010', postedThrough: mAgoFirst(2), status: 'active', createdBy: 'u5', createdAt: mAgoDay(3, 20) + 'T09:00:00.000Z' },
  { id: 'fas4', name: 'HP LaserJet Pro fleet', assetType: 'Office equipment', purchaseDate: mAgoDay(4, 15), purchaseCost: 1850000, salvageValue: 180000, method: 'straight_line', usefulLifeMonths: 24, assetAccountId: 'fa-1510', accumDepAccountId: 'fa-1520', depExpenseAccountId: 'fa-5080', bankAccountId: 'fa-1010', postedThrough: mAgoFirst(1), status: 'disposed', disposedOn: mAgoDay(1, 14), disposalProceeds: 420000, disposalJournalId: 'je-fa-dsp1', createdBy: 'u5', createdAt: mAgoDay(4, 15) + 'T09:00:00.000Z' },
];

const seedCharge = (a: FixedAsset, nbv: number) => {
  const room = nbv - a.salvageValue;
  if (room <= 0) return 0;
  const monthly = a.method === 'straight_line'
    ? Math.round(((a.purchaseCost - a.salvageValue) / (a.usefulLifeMonths ?? 1)) * 100) / 100
    : Math.round(nbv * (a.reducingRate ?? 0) / 100 / 12 * 100) / 100;
  return Math.min(monthly, room);
};

(() => {
  let seq = 0;
  MOCK_FIXED_ASSETS.forEach(a => {
    let nbv = a.purchaseCost;
    for (let m = a.purchaseDate.slice(0, 7) + '-01'; a.postedThrough && m <= a.postedThrough; m = nextMonthOf(m)) {
      const c = seedCharge(a, nbv);
      if (c <= 0) break;
      seq++;
      const id = `je-fa-${seq}`;
      MOCK_FIN_JOURNAL_ENTRIES.push(je(id, `DEP-${a.id}-${m.slice(0, 7).replace('-', '')}`, 'depreciation', monthEndOf(m), 'published', { sourceId: a.id, ref: `Depreciation — ${a.name}`, notes: a.method === 'straight_line' ? `Straight line over ${a.usefulLifeMonths} months` : `Reducing balance at ${a.reducingRate}% per annum`, systemLocked: true }));
      MOCK_FIN_JOURNAL_LINES.push(
        jl(`jl-fa-${seq}a`, id, a.depExpenseAccountId, c, 0, `Depreciation — ${a.name}`, undefined, a.siteId),
        jl(`jl-fa-${seq}b`, id, a.accumDepAccountId, 0, c, `Accumulated depreciation — ${a.name}`, undefined, a.siteId));
      nbv -= c;
    }
    if (a.status === 'disposed' && a.disposedOn) {
      const accum = a.purchaseCost - nbv;
      const proceeds = a.disposalProceeds ?? 0;
      const id = a.disposalJournalId ?? 'je-fa-dsp';
      MOCK_FIN_JOURNAL_ENTRIES.push(je(id, `DSP-${a.id}-${a.disposedOn.replaceAll('-', '')}`, 'depreciation', a.disposedOn, 'published', { sourceId: a.id, ref: `Disposal — ${a.name}`, notes: 'Asset derecognised; accumulated depreciation released, proceeds banked', systemLocked: true }));
      const dspLines: FinJournalLine[] = [
        jl('jl-fa-d1', id, a.accumDepAccountId, accum, 0, 'Accumulated depreciation released', undefined, a.siteId),
        jl('jl-fa-d4', id, a.assetAccountId, 0, a.purchaseCost, 'Asset cost derecognised', undefined, a.siteId),
      ];
      if (proceeds > 0) dspLines.push(jl('jl-fa-d2', id, a.bankAccountId, proceeds, 0, 'Disposal proceeds', undefined, a.siteId));
      if (nbv - proceeds > 0) dspLines.push(jl('jl-fa-d3', id, 'fa-6930', nbv - proceeds, 0, `Loss on disposal of ${a.name}`, undefined, a.siteId));
      if (proceeds - nbv > 0) dspLines.push(jl('jl-fa-d5', id, 'fa-6930', 0, proceeds - nbv, `Gain on disposal of ${a.name}`, undefined, a.siteId));
      MOCK_FIN_JOURNAL_LINES.push(...dspLines);
    }
  });
})();

const doc = (id: string, kind: FinDocKind, no: string, date: string, status: FinDocStatus, total: number, paid: number, extra: Partial<FinDocument> = {}): FinDocument =>
  ({ id, kind, no, date, status, total, paid, payload: {}, createdBy: 'u5', createdAt: `${date}T09:00:00.000Z`, ...extra });

export const MOCK_FIN_DOCUMENTS: FinDocument[] = [
  doc('fd1', 'invoice', 'INV-0126', dOnly(-40), 'paid', 1800000, 1800000, { contactId: 'fc1', siteId: 's1', dueDate: dOnly(-30), payload: { lines: [{ itemId: 'fi6', description: 'December rent — Shop 1', qty: 1, unitPrice: 1800000 }] } }),
  doc('fd2', 'invoice', 'INV-0127', dOnly(-40), 'paid', 2400000, 2400000, { contactId: 'fc2', siteId: 's1', dueDate: dOnly(-30), payload: { lines: [{ itemId: 'fi6', description: 'December rent — Suite 201', qty: 1, unitPrice: 2400000 }] } }),
  doc('fd3', 'invoice', 'INV-0128', dOnly(-40), 'part_paid', 2100000, 900000, { contactId: 'fc3', siteId: 's1', dueDate: dOnly(-10), payload: { lines: [{ itemId: 'fi6', description: 'December rent — Suite 305', qty: 1, unitPrice: 2100000 }] } }),
  doc('fd4', 'invoice', 'INV-0129', dOnly(-40), 'paid', 950000, 950000, { contactId: 'fc4', siteId: 's2', dueDate: dOnly(-20), payload: { lines: [{ itemId: 'fi6', description: 'December rent — Flat 4B', qty: 1, unitPrice: 950000 }] } }),
  doc('fd5', 'invoice', 'INV-0130', dOnly(-9), 'issued', 250000, 0, { contactId: 'fc1', siteId: 's1', dueDate: dOnly(7), payload: { lines: [{ itemId: 'fi7', description: 'December service charge', qty: 1, unitPrice: 250000 }] } }),
  doc('fd6', 'invoice', 'INV-0131', dOnly(-9), 'issued', 300000, 0, { contactId: 'fc2', siteId: 's1', dueDate: dOnly(7), payload: { lines: [{ itemId: 'fi7', description: 'December service charge', qty: 1, unitPrice: 300000 }] } }),
  doc('fd7', 'bill', 'BILL-0044', dOnly(-22), 'paid', 480000, 480000, { contactId: 'fc7', siteId: 's1', dueDate: dOnly(-20), payload: { lines: [{ itemId: 'fi1', description: 'Generator injector replacement', qty: 1, unitPrice: 480000 }] } }),
  doc('fd8', 'bill', 'BILL-0045', dOnly(-10), 'issued', 640000, 0, { contactId: 'fc6', siteId: 's1', dueDate: dOnly(4), payload: { lines: [{ itemId: 'fi2', description: 'VRV PCB & fan motor', qty: 1, unitPrice: 640000 }] } }),
  doc('fd9', 'bill', 'BILL-0046', dOnly(-17), 'paid', 950000, 950000, { contactId: 'fc8', siteId: 's1', payload: { lines: [{ itemId: 'fi4', description: 'Guarding — November', qty: 1, unitPrice: 950000 }] } }),
  doc('fd10', 'receipt', 'RCP-0201', dOnly(-38), 'reconciled', 1800000, 1800000, { contactId: 'fc1', siteId: 's1', payload: { ref: 'TRF/45022', linkedDocId: 'fd1' } }),
  doc('fd11', 'receipt', 'RCP-0202', dOnly(-4), 'reconciled', 950000, 950000, { contactId: 'fc4', siteId: 's2', payload: { ref: 'TRF/45310', linkedDocId: 'fd4' } }),
  doc('fd12', 'expense', 'EXP-0088', dOnly(-11), 'published', 60500, 60500, { siteId: 's1', payload: { lines: [{ description: 'Diesel top-up', unitPrice: 42000 }, { description: 'Cleaning consumables', unitPrice: 18500 }] } }),
  doc('fd13', 'quote', 'QT-0012', dOnly(-6), 'issued', 1850000, 0, { contactId: 'fc2', siteId: 's1', payload: { lines: [{ description: 'Suite 201 fit-out works', unitPrice: 1850000 }] } }),
];

export const MOCK_FIN_BUDGETS: FinBudget[] = [
  { id: 'fb1', name: 'FY2026 operating budget — Lagos Head Office', period: '2026', budgetPeriod: 'yearly', lines: [
    { accountId: 'fa-5010', amount: 8000000 }, { accountId: 'fa-5020', amount: 4200000 },
    { accountId: 'fa-5030', amount: 3900000 }, { accountId: 'fa-5040', amount: 11400000 },
    { accountId: 'fa-5050', amount: 6100000 }, { accountId: 'fa-5060', amount: 5000000 },
    { accountId: 'fa-5070', amount: 2400000 },
  ]},
];

export const MOCK_FIN_RECURRING: FinRecurring[] = [
  { id: 'fr1', kind: 'invoice', name: 'Monthly service charge — Sunrise Mart', contactId: 'fc1', lines: [{ accountId: 'fa-4020', amount: 250000, memo: 'Service charge' }], vat: 0, frequency: 'monthly', dayOfMonth: 1, nextRun: dOnly(23), active: true, createdBy: 'u5' },
  { id: 'fr2', kind: 'invoice', name: 'Monthly service charge — Bluefin', contactId: 'fc2', lines: [{ accountId: 'fa-4020', amount: 300000, memo: 'Service charge' }], vat: 0, frequency: 'monthly', dayOfMonth: 1, nextRun: dOnly(23), active: true, createdBy: 'u5' },
  { id: 'fr3', kind: 'expense', name: 'Security guarding retainer', lines: [{ accountId: 'fa-5040', amount: 950000, memo: 'Guarding' }], vat: 0, frequency: 'monthly', dayOfMonth: 5, nextRun: dOnly(27), active: true, createdBy: 'u5' },
];

export const MOCK_FIN_ACTIVITY: FinActivity[] = [
  { id: 'act1', actor: 'Tunde Fashola', action: 'Published JV-0009 — December rent, Flat 4B', ref: 'JV-0009', at: daysAgo(4) },
  { id: 'act2', actor: 'Tunde Fashola', action: 'Issued INV-0130 to Sunrise Mart Ltd', ref: 'INV-0130', at: daysAgo(9) },
  { id: 'act3', actor: 'Tunde Fashola', action: 'Submitted JV-0010 for approval', ref: 'JV-0010', at: daysAgo(2) },
  { id: 'act4', actor: 'Ngozi Okonkwo', action: 'Locked ledger period through 30 Nov 2026', at: daysAgo(6) },
  { id: 'act5', actor: 'Tunde Fashola', action: 'Imported bank statement GTBank-Nov.csv', at: daysAgo(7) },
];

export const MOCK_BANK_STATEMENTS: BankStatement[] = [
  { id: 'bs1', bankAccountId: 'fa-1010', filename: 'GTBank-Nov-2026.csv', importedBy: 'u5', createdAt: daysAgo(7) },
];

export const MOCK_BANK_STATEMENT_LINES: BankStatementLine[] = [
  { id: 'bsl1', statementId: 'bs1', bankAccountId: 'fa-1010', lineDate: dOnly(-38), description: 'TRF/SUNRISE MART LTD/RENT DEC', reference: 'TRF/45022', amount: 1800000, status: 'matched', matchedLineId: 'jl1', note: '', createdAt: daysAgo(7) },
  { id: 'bsl2', statementId: 'bs1', bankAccountId: 'fa-1010', lineDate: dOnly(-38), description: 'TRF/BLUEFIN CONSULTING/RENT DEC', reference: 'TRF/45031', amount: 2400000, status: 'matched', matchedLineId: 'jl3', note: '', createdAt: daysAgo(7) },
  { id: 'bsl3', statementId: 'bs1', bankAccountId: 'fa-1010', lineDate: dOnly(-20), description: 'TRF/SWIFTGEN POWER LTD', reference: 'TRF/44901', amount: -480000, status: 'matched', matchedLineId: 'jl8', note: '', createdAt: daysAgo(7) },
  { id: 'bsl4', statementId: 'bs1', bankAccountId: 'fa-1010', lineDate: dOnly(-16), description: 'TRF/SECUREGUARD NIG LTD', reference: 'TRF/45102', amount: -950000, status: 'matched', matchedLineId: 'jl10', note: '', createdAt: daysAgo(7) },
  { id: 'bsl5', statementId: 'bs1', bankAccountId: 'fa-1010', lineDate: dOnly(-8), description: 'TRF/COOLAIR HVAC SERVICES', reference: 'TRF/45280', amount: -640000, status: 'unmatched', note: 'Journal posted — awaiting match confirmation', createdAt: daysAgo(7) },
  { id: 'bsl6', statementId: 'bs1', bankAccountId: 'fa-1010', lineDate: dOnly(-3), description: 'WEB PAYMENT/NIP', reference: 'POS/99213', amount: -96000, status: 'unreconciled', note: 'No matching voucher — under query', createdAt: daysAgo(7) },
  { id: 'bsl7', statementId: 'bs1', bankAccountId: 'fa-1010', lineDate: dOnly(-2), description: 'BANK CHARGES/NOV', reference: 'CHG/2211', amount: -12500, status: 'ignored', note: 'Immaterial — expensed in bulk', createdAt: daysAgo(7) },
];

/* ---------- Facility budget module fixtures ---------- */
export const MOCK_FACILITY_CATEGORIES: FacilityCategory[] = [
  { id: 'fbc1', site_id: 's1', name: 'Maintenance & repairs', active: true, account_id: 'fa-5010', code: 'MNT', category_group: 'Operations', sort_order: 1 },
  { id: 'fbc2', site_id: 's1', name: 'Utilities', active: true, account_id: 'fa-5020', code: 'UTL', category_group: 'Operations', sort_order: 2 },
  { id: 'fbc3', site_id: 's1', name: 'Security & cleaning', active: true, account_id: 'fa-5040', code: 'SEC', category_group: 'Services', sort_order: 3 },
  { id: 'fbc4', site_id: 's3', name: 'Civil & repainting', active: true, account_id: 'fa-5010', code: 'CIV', category_group: 'Projects', sort_order: 1 },
  { id: 'fbc5', site_id: 's2', name: 'General maintenance', active: true, account_id: 'fa-5010', code: 'MNT', category_group: 'Operations', sort_order: 1 },
];

export const MOCK_FACILITY_LINE_ITEMS: FacilityLineItem[] = [
  { id: 'fli1', category_id: 'fbc1', site_id: 's1', code: 'GEN-01', name: 'Generator maintenance & parts', item_type: 'Planned Maintenance', active: true, account_id: 'fa-5010' },
  { id: 'fli2', category_id: 'fbc1', site_id: 's1', code: 'HVAC-01', name: 'HVAC repairs', item_type: 'Repairs & Consumables', active: true, account_id: 'fa-5010' },
  { id: 'fli3', category_id: 'fbc1', site_id: 's1', code: 'LFT-01', name: 'Lift maintenance contract', item_type: 'Service Contract', active: true, account_id: 'fa-5010' },
  { id: 'fli4', category_id: 'fbc2', site_id: 's1', code: 'PWR-01', name: 'Electricity (EKEDC)', item_type: 'Utility', active: true, advance_funded: true, account_id: 'fa-5020' },
  { id: 'fli5', category_id: 'fbc2', site_id: 's1', code: 'DSL-01', name: 'Diesel supply', item_type: 'Utility', active: true, account_id: 'fa-5060' },
  { id: 'fli6', category_id: 'fbc3', site_id: 's1', code: 'SEC-01', name: 'Security guarding', item_type: 'Service Contract', active: true, account_id: 'fa-5040' },
  { id: 'fli7', category_id: 'fbc3', site_id: 's1', code: 'CLN-01', name: 'Cleaning contract', item_type: 'Service Contract', active: true, account_id: 'fa-5030' },
  { id: 'fli8', category_id: 'fbc4', site_id: 's3', code: 'RPT-01', name: 'Repainting & civil works', item_type: 'One-off', active: true, account_id: 'fa-5010' },
  { id: 'fli9', category_id: 'fbc5', site_id: 's2', code: 'MNT-01', name: 'General repairs', item_type: 'Repairs & Consumables', active: true, account_id: 'fa-5010' },
];

const allocYear = new Date().getFullYear();
const months12 = Array.from({ length: 12 }, (_, i) => i + 1);
const alloc = (category_id: string, amount: number): FacilityAllocation[] =>
  months12.map(month => ({ category_id, year: allocYear, month, amount }));
const ialloc = (line_item_id: string, amount: number): FacilityLineItemAllocation[] =>
  months12.map(month => ({ line_item_id, year: allocYear, month, amount }));

export const MOCK_FACILITY_ALLOCATIONS: FacilityAllocation[] = [
  ...alloc('fbc1', 450000), ...alloc('fbc2', 380000), ...alloc('fbc3', 1270000),
  ...alloc('fbc4', 750000), ...alloc('fbc5', 300000),
];

export const MOCK_FACILITY_ITEM_ALLOCATIONS: FacilityLineItemAllocation[] = [
  ...ialloc('fli1', 200000), ...ialloc('fli2', 150000), ...ialloc('fli3', 100000),
  ...ialloc('fli4', 260000), ...ialloc('fli5', 120000),
  ...ialloc('fli6', 950000), ...ialloc('fli7', 320000),
  ...ialloc('fli8', 750000), ...ialloc('fli9', 300000),
];

export const MOCK_FACILITY_PAYMENTS: FacilityPayment[] = [
  { id: 'fp1', request_id: 'req7', category_id: 'fbc1', site_id: 's1', paid_on: dOnly(-3), gross_amount: 640000, tax_amount: 32000, net_amount: 608000, reference: 'TRF/45280', receipt_url: 'receipt_req7.pdf', recorded_by: 'u5' },
  { id: 'fp2', request_id: 'req4', category_id: 'fbc4', site_id: 's3', paid_on: dOnly(-7), gross_amount: 750000, tax_amount: 75000, net_amount: 675000, reference: 'TRF/44980', receipt_url: 'receipt_req4.pdf', recorded_by: 'u5' },
];

/* ---------- Demo notifications (per user id) ---------- */
export const MOCK_NOTIFICATIONS: Record<string, { id: string; title: string; body: string; link?: string; readAt?: string; createdAt: string }[]> = {
  u1: [
    { id: 'n-u1-1', title: 'SLA breach — REQ-2026-0041', body: 'Generator fuel injector fault passed its response deadline.', link: '/fm/requests', createdAt: hoursAgo(4) },
    { id: 'n-u1-2', title: 'New fault reported — Lobby AC', body: 'Zainab Bello reported a leaking AC unit at Shop 1 (GF).', link: '/fm/faults', createdAt: hoursAgo(9) },
    { id: 'n-u1-3', title: 'Weekly fire test due tomorrow', body: 'Fire alarm weekly test is scheduled for tomorrow.', link: '/fm/ppm', readAt: daysAgo(1), createdAt: daysAgo(1) },
  ],
  u3: [
    { id: 'n-u3-1', title: 'PO-2026-0039 awaiting verification', body: 'CoolAir invoice needs rate-card check before submission.', link: '/procurement/queue', createdAt: hoursAgo(6) },
  ],
  u4: [
    { id: 'n-u4-1', title: '2 requests awaiting approval', body: 'REQ-2026-0041 and REQ-2026-0044 need supervisor sign-off.', link: '/supervisor/approvals', createdAt: hoursAgo(8) },
  ],
  u5: [
    { id: 'n-u5-1', title: 'Payment pending — REQ-2026-0039', body: 'HVAC compressor repair approved, awaiting payment.', link: '/finance/payments', createdAt: hoursAgo(3) },
    { id: 'n-u5-2', title: 'Reconciliation exception logged', body: 'Unmatched debit POS/99213 requires review.', link: '/finance/recon', createdAt: daysAgo(1) },
  ],
  u9: [
    { id: 'n-u9-1', title: 'New support ticket — blocking', body: 'Cannot reopen a rejected PO — raised by Chioma Eze.', link: '/ict/support-tickets', createdAt: hoursAgo(18) },
  ],
  u10: [
    { id: 'n-u10-1', title: 'Fault update — Lobby AC', body: 'Your reported fault is now in progress with the maintenance team.', link: '/tenant', createdAt: hoursAgo(6) },
  ],
  u11: [
    { id: 'n-u11-1', title: 'November pack — 2 sections pending', body: 'Insurance register extract and compliance certificates are outstanding.', link: '/landlord/packs', createdAt: daysAgo(1) },
  ],
};
