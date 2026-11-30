import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import '../src/models/index.js';
import { reconcileAllSubscriptions } from '../src/dal/services/reconciliationService.js';
import { logger } from '../src/utils/logger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config();

/**
 * Executes a REPORT-ONLY financial reconciliation across all subscriptions.
 * Never writes or mutates subscriptions, payments, or ledger transactions.
 * Exits non-zero (1) if any discrepancies exist; exits 0 if fully healthy.
 * Strictly avoids outputting member PII (names, phones, emails).
 */
export const runReconciliation = async () => {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    logger.error('MONGODB_URI environment variable is missing.');
    process.exit(1);
  }

  logger.info('--- Starting Financial Reconciliation Script (Report-Only) ---');
  if (mongoose.connection.readyState !== 1) {
    await mongoose.connect(uri);
  }

  try {
    const report = await reconcileAllSubscriptions();
    logger.info(
      {
        totalSubscriptions: report.total,
        matched: report.matchedCount,
        mismatched: report.mismatchedCount,
        isHealthy: report.isHealthy
      },
      'Reconciliation complete'
    );

    if (!report.isHealthy) {
      const mismatches = report.results
        .filter((r) => !r.matches)
        .map((r) => ({
          subscriptionId: String(r.subscriptionId),
          title: r.title,
          amountPaid: r.amountPaid,
          expectedAmountPaid: r.expectedAmountPaid,
          difference: r.difference
        }));

      logger.warn({ mismatches }, 'Reconciliation report: Discrepancies identified');

      console.error('\n======================================================');
      console.error('FINANCIAL RECONCILIATION REPORT: DISCREPANCIES DETECTED');
      console.error('======================================================');
      console.error(`Total Subscriptions: ${report.total}`);
      console.error(`Matched: ${report.matchedCount} | Mismatched: ${report.mismatchedCount}`);
      console.error('------------------------------------------------------');
      mismatches.forEach((m, idx) => {
        console.error(
          `#${idx + 1} Subscription ID: ${m.subscriptionId} | Plan: "${m.title}" | Stored amountPaid: ${m.amountPaid} paise | Expected: ${m.expectedAmountPaid} paise | Difference: ${m.difference} paise`
        );
      });
      console.error('======================================================\n');

      process.exit(1);
    } else {
      logger.info('All subscriptions reconciled successfully with zero discrepancy.');
      console.log('\n======================================================');
      console.log('FINANCIAL RECONCILIATION REPORT: ALL RECORDS MATCH');
      console.log(`Total Subscriptions: ${report.total} | Discrepancies: 0`);
      console.log('======================================================\n');
      process.exit(0);
    }
  } catch (err) {
    logger.error({ err }, 'Reconciliation failed with error');
    process.exit(1);
  } finally {
    if (mongoose.connection.readyState === 1) {
      await mongoose.disconnect();
    }
  }
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  runReconciliation();
}
