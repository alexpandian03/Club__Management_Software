import mongoose from 'mongoose';
import { listRoles } from '../repositories/roleRepository.js';
import { getClub } from './clubService.js';
import { calculateFiscalYearLabel } from './counterService.js';

/**
 * Workflow Service (DAL Layer)
 * Provides system workflow metadata and operational overview for the developer and client consoles.
 */
export const getWorkflowOverview = async () => {
  const club = await getClub();
  const fiscalYearStartMonth = club?.fiscalYearStartMonth || 1;
  const yearLabel = calculateFiscalYearLabel(new Date(), fiscalYearStartMonth);

  let roles = [];
  if (mongoose.connection.readyState === 1) {
    roles = await listRoles();
  } else {
    roles = [
      { name: 'Super Admin', description: 'Full access', permissions: ['*'], isSystemRole: true },
      { name: 'Club Admin', description: 'Operations', permissions: ['members:read'], isSystemRole: true }
    ];
  }

  return {
    motto: 'Service Above Self • We Serve',
    mission: 'A unified platform empowering civic service clubs with transparent governance, financial immutability, and vibrant community impact.',
    club: {
      clubName: club?.clubName || 'Service Club of Greater Heritage',
      email: club?.email || 'info@ourclub.org',
      phone: club?.phone || '+91 98765 43210',
      address: club?.address || '123 Civic Center Road, Bangalore - 560001',
      fiscalYearLabel: yearLabel,
      fiscalYearStartMonth
    },
    counters: {
      nextReceiptPreview: `REC-${yearLabel}-00001`,
      nextVoucherPreview: `REV-${yearLabel}-00001`,
      timezone: 'Asia/Kolkata'
    },
    financialInvariants: {
      currency: 'INR (Strict Integer Paise)',
      overpaymentGuard: 'Atomic database-level enforcement (LTE balance)',
      immutability: 'Payments and auto-generated ledger entries cannot be edited or deleted',
      derivedStatus: 'Subscription balance & status computed dynamically on read without cron jobs'
    },
    roles: roles.map((r) => ({
      name: r.name,
      description: r.description,
      permissionCount: r.permissions.length,
      isSystemRole: r.isSystemRole
    })),
    modules: [
      { id: 'auth', name: 'Auth & RBAC', status: 'Core Database Ready', icon: 'shield' },
      { id: 'settings', name: 'Club Settings Singleton', status: 'Active (60s Cache)', icon: 'cog' },
      { id: 'members', name: 'Member Directory & Lifecycle', status: 'Schema & DAL Ready', icon: 'users' },
      { id: 'subscriptions', name: 'Subscription Plans & Dues', status: '5-Level State Machine Ready', icon: 'credit-card' },
      { id: 'payments', name: 'Payments & Receipts', status: 'Atomic Sequential (REC-2026-X)', icon: 'receipt' },
      { id: 'reversals', name: 'Payment Reversals', status: 'Audited Offset (REV-2026-X)', icon: 'rotate-ccw' },
      { id: 'accounts', name: 'Accounts & Transactions', status: 'Immutable Ledger Active', icon: 'book' },
      { id: 'projects', name: 'Community Service Projects', status: 'Schema & Model Ready', icon: 'briefcase' },
      { id: 'meetings', name: 'Meetings & Attendance', status: 'Schema & Model Ready', icon: 'calendar' },
      { id: 'news', name: 'Club News & Bulletins', status: 'Schema & Model Ready', icon: 'newspaper' },
      { id: 'pages', name: 'Dynamic Pages (TipTap)', status: 'Server Sanitization Ready', icon: 'file-text' },
      { id: 'enquiries', name: 'Public Contact Enquiries', status: 'Schema & Model Ready', icon: 'mail' },
      { id: 'public_api', name: 'Public Sanitized API', status: 'Zero-PII Leakage Whitelists', icon: 'globe' }
    ]
  };
};
