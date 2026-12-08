import type {
  User, Site, Vendor, Asset, MaintenanceRequest, Checklist,
  TreasuryEntry, AuditEntry, FaultReport, Tenant, InsurancePolicy,
  LandlordPack, LandlordPackItem, LandlordPackSection
} from '../types';
import type { PropertyUnit } from '../lib/tenancyRegistry';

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
  { id: 'u13', name: 'Chiamaka Obi', email: 'chiamaka@propelwms.com', role: 'md', department: 'Executive', avatar: 'CO', phone: '', trade: '' },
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
    installationDate: '2021-06-15', lastRepairDate: '2026-02-10',
    totalRepairCost: 1250000, status: 'operational',
    maintenanceHistory: [
      { id: 'mh1', date: '2026-02-10', description: 'Oil change & filter replacement', cost: 85000, vendorId: 'v3' },
      { id: 'mh2', date: '2025-11-05', description: 'Full service overhaul', cost: 420000, vendorId: 'v3' },
    ],
  },
  {
    id: 'a2', name: 'Carrier 15-Ton Chiller Unit', siteId: 's1',
    installationDate: '2020-03-22', lastRepairDate: '2026-01-28',
    totalRepairCost: 680000, status: 'operational',
    maintenanceHistory: [
      { id: 'mh3', date: '2026-01-28', description: 'Refrigerant recharge', cost: 180000, vendorId: 'v2' },
    ],
  },
  {
    id: 'a3', name: 'Schneider UPS 80KVA', siteId: 's2',
    installationDate: '2022-09-01', lastRepairDate: '2025-12-15',
    totalRepairCost: 320000, status: 'under_repair',
    maintenanceHistory: [
      { id: 'mh4', date: '2025-12-15', description: 'Battery bank replacement', cost: 320000, vendorId: 'v1' },
    ],
  },
  {
    id: 'a4', name: 'Fire Suppression System', siteId: 's3',
    installationDate: '2019-11-12', lastRepairDate: '2025-09-20',
    totalRepairCost: 950000, status: 'operational',
    maintenanceHistory: [],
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

const packPeriod = new Date(now.getFullYear(), now.getMonth() - 1, 1).toISOString().slice(0, 7);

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
