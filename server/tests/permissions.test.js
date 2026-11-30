import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import { PERMISSION_CATALOG, isValidPermission } from '../src/constants/permissions.js';
import { SEEDED_ROLES } from '../scripts/seed.js';
import { listTransactions, getTransactionById, getAccountsSummary } from '../src/dal/services/accountService.js';
import { AccountTransaction, Project, User } from '../src/models/index.js';
import { connectTestDb, disconnectTestDb } from './testDb.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

describe('RBAC Permission Catalog Consistency & Ledger Scoping', () => {
  beforeAll(async () => {
    await connectTestDb();
  }, 30000);

  afterAll(async () => {
    await disconnectTestDb();
  });

  describe('1. Catalog Consistency Test', () => {
    it('every permission in SEEDED_ROLES exists in PERMISSION_CATALOG (or is wildcard "*")', () => {
      for (const role of SEEDED_ROLES) {
        for (const perm of role.permissions) {
          expect(
            isValidPermission(perm),
            `Permission "${perm}" in role "${role.name}" is not in PERMISSION_CATALOG!`
          ).toBe(true);
        }
      }
    });

    it('every requirePermission(...) call in routes matches a valid catalog permission', () => {
      const routesDir = path.resolve(__dirname, '../src/routes');
      const routeFiles = fs.readdirSync(routesDir).filter((f) => f.endsWith('.js'));

      const requirePermRegex = /requirePermission\(\s*['"]([^'"]+)['"]\s*\)/g;
      const requireAnyPermRegex = /requireAnyPermission\(\s*([^)]+)\s*\)/g;
      const foundPermissions = new Set();

      for (const file of routeFiles) {
        const content = fs.readFileSync(path.join(routesDir, file), 'utf-8');
        let match;
        while ((match = requirePermRegex.exec(content)) !== null) {
          foundPermissions.add({ file, permission: match[1] });
        }
        while ((match = requireAnyPermRegex.exec(content)) !== null) {
          const args = match[1].split(',').map((s) => s.trim().replace(/['"]/g, ''));
          for (const arg of args) {
            if (arg) foundPermissions.add({ file, permission: arg });
          }
        }
      }

      expect(foundPermissions.size).toBeGreaterThan(0);

      for (const { file, permission } of foundPermissions) {
        expect(
          isValidPermission(permission),
          `Route file "${file}" uses unknown permission "${permission}" not in PERMISSION_CATALOG!`
        ).toBe(true);
      }
    });

    it('fails when an unknown permission is checked against the catalog', () => {
      expect(isValidPermission('unknown:permission')).toBe(false);
      expect(isValidPermission('roles:manage')).toBe(false);
      expect(isValidPermission('accounts:read_project')).toBe(false);
    });
  });

  describe('2. Project Manager Ledger Scoping Invariants (PRD Table 5.1 & API Section 6.4)', () => {
    let dummyUser;
    let dummyProject;
    let projectTxn;
    let unlinkedTxn;

    beforeAll(async () => {
      dummyUser = await User.create({
        email: 'dummy_acc_user@club.org',
        passwordHash: 'dummyHash',
        roleId: new mongoose.Types.ObjectId()
      });

      dummyProject = await Project.create({
        title: 'Community Water Initiative',
        description: 'Clean drinking water',
        venue: 'Town Hall Auditorium',
        chairmanId: new mongoose.Types.ObjectId(),
        startDate: new Date(),
        endDate: new Date(Date.now() + 86400000)
      });

      projectTxn = await AccountTransaction.create({
        type: 'Expense',
        category: 'Project',
        amount: 250000,
        description: 'Water filtration pumps',
        paymentMode: 'Bank Transfer',
        relatedProjectId: dummyProject._id,
        createdBy: dummyUser._id
      });

      unlinkedTxn = await AccountTransaction.create({
        type: 'Income',
        category: 'Donation',
        amount: 500000,
        description: 'General unrestricted donation',
        paymentMode: 'Bank Transfer',
        relatedProjectId: null,
        createdBy: dummyUser._id
      });
    });

    it('Project Manager with accounts:read only receives project-linked transactions', async () => {
      const pmContext = {
        userRoleName: 'Project Manager',
        permissions: ['settings:read', 'members:read', 'accounts:read', 'projects:read']
      };

      const result = await listTransactions(pmContext);
      expect(result.transactions).toHaveLength(1);
      expect(result.transactions[0]._id.toString()).toBe(projectTxn._id.toString());
      expect(result.transactions[0].relatedProjectId).toBeDefined();

      // Unlinked transaction is completely absent
      const ids = result.transactions.map((t) => t._id.toString());
      expect(ids).not.toContain(unlinkedTxn._id.toString());
    });

    it('Project Manager cannot read an unlinked general transaction by ID (403 FORBIDDEN)', async () => {
      const pmContext = {
        userRoleName: 'Project Manager',
        permissions: ['settings:read', 'members:read', 'accounts:read', 'projects:read']
      };

      await expect(
        getTransactionById(unlinkedTxn._id, pmContext)
      ).rejects.toMatchObject({
        statusCode: 403,
        code: 'FORBIDDEN'
      });

      // But can read project-linked transaction by ID
      const allowed = await getTransactionById(projectTxn._id, pmContext);
      expect(allowed._id.toString()).toBe(projectTxn._id.toString());
    });

    it('Project Manager cannot access general accounts summary (403 FORBIDDEN)', async () => {
      const pmContext = {
        userRoleName: 'Project Manager',
        permissions: ['settings:read', 'members:read', 'accounts:read', 'projects:read']
      };

      await expect(
        getAccountsSummary(pmContext)
      ).rejects.toMatchObject({
        statusCode: 403,
        code: 'FORBIDDEN'
      });
    });

    it('Accounts Manager with accounts:read and accounts:manage reads all transactions and summary', async () => {
      const acctContext = {
        userRoleName: 'Accounts Manager',
        permissions: ['accounts:read', 'accounts:manage']
      };

      const result = await listTransactions(acctContext);
      expect(result.meta.total).toBe(2);
      expect(result.transactions).toHaveLength(2);

      const summary = await getAccountsSummary(acctContext);
      expect(summary.totalIncome).toBe(500000);
      expect(summary.totalExpense).toBe(250000);
      expect(summary.netBalance).toBe(250000);
    });
  });
});
