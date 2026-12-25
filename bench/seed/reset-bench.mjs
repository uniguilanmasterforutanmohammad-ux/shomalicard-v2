// Resets benchmark write counters so each measured run starts from the same
// data state. Redis is flushed separately by the runner.
import { createRequire } from 'node:module';

const require = createRequire('/app/package.json');
const { Client } = require('pg');
const client = new Client({ connectionString: process.env.DATABASE_URL });

async function main() {
  await client.connect();
  await client.query(
    `DELETE FROM business_clicks
     WHERE "businessId" IN (SELECT id FROM businesses WHERE slug LIKE 'bench-biz-%')`,
  );
  await client.query(
    `DELETE FROM business_views
     WHERE "businessId" IN (SELECT id FROM businesses WHERE slug LIKE 'bench-biz-%')`,
  );
  await client.query(
    `UPDATE businesses SET "viewCount" = 0 WHERE slug LIKE 'bench-biz-%'`,
  );
  await client.query(
    `UPDATE business_posts SET "viewCount" = 0 WHERE id LIKE 'benchpost%'`,
  );
  console.log('bench reset complete');
  await client.end();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
