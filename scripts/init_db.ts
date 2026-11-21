import dotenv from 'dotenv';
dotenv.config();

import { dbManager } from '../gateway/storage/db.ts';

async function main() {
  console.log('========================================================');
  console.log(' SENTINELLM 2.0 — POSTGRESQL DATABASE MIGRATION SCRIPT');
  console.log('========================================================\n');

  const status = await dbManager.getStatus();
  console.log('PostgreSQL Configuration Status:');
  console.log(`  Configured: ${status.isConfigured}`);
  console.log(`  Connection Status: ${status.status}`);
  console.log(`  Masked Endpoint: ${status.urlMasked || 'n/a'}`);
  console.log(`  Message: ${status.message}\n`);

  if (!status.isConfigured) {
    console.log('[NOTE] DATABASE_URL is not set in environment.');
    console.log('SentinelLM will continue to operate with disk-backed persistent storage.');
    console.log('To connect to PostgreSQL, set DATABASE_URL="postgresql://user:pass@host:port/dbname" in .env');
    process.exit(0);
  }

  console.log('Executing schema initialization from database/schema.sql...');
  const initResult = await dbManager.initSchema();
  console.log(`Result: ${initResult.success ? 'SUCCESS' : 'FAILED'}`);
  console.log(`Details: ${initResult.message}`);

  const postStatus = await dbManager.getStatus();
  if (postStatus.tables) {
    console.log('\nVerified Database Tables:');
    console.log(`  security_scans: ${postStatus.tables.scansCount} rows`);
    console.log(`  audit_logs: ${postStatus.tables.auditLogsCount} rows`);
    console.log(`  security_events: ${postStatus.tables.eventsCount} rows`);
    console.log(`  api_keys: ${postStatus.tables.apiKeysCount} rows`);
  }
}

main().catch((err) => {
  console.error('Fatal error during database initialization:', err);
  process.exit(1);
});
