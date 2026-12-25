// Idempotent benchmark data seed. Run inside the compose network against the
// test database only (never production).
import { createRequire } from 'node:module';

const require = createRequire('/app/package.json');
const { Client } = require('pg');
const client = new Client({ connectionString: process.env.DATABASE_URL });

const BUSINESS_COUNT = Number(process.env.BENCH_BUSINESS_COUNT || 300);
const POST_COUNT = Number(process.env.BENCH_POST_COUNT || 300);

async function upsertUser(phone, fullName) {
  const result = await client.query(
    `INSERT INTO users (id, phone, "fullName", role, status, "createdAt", "updatedAt")
     VALUES ($1, $2, $3, 'USER', 'ACTIVE', NOW(), NOW())
     ON CONFLICT (phone) DO UPDATE
       SET "fullName" = EXCLUDED."fullName", "updatedAt" = NOW()
     RETURNING id`,
    [`bench-${phone}`, phone, fullName],
  );
  return result.rows[0].id;
}

async function main() {
  await client.connect();

  const benchUserId = await upsertUser('09120000001', 'Bench User');
  const ownerUserId = await upsertUser('09120000002', 'Bench Owner');

  let categories = (
    await client.query('SELECT id FROM categories ORDER BY slug LIMIT 20')
  ).rows;
  if (categories.length === 0) {
    await client.query(
      `INSERT INTO categories (id, slug, name, "updatedAt")
       VALUES ('bench-cat-1', 'bench-cat', 'دسته آزمایشی', NOW())
       ON CONFLICT (slug) DO NOTHING`,
    );
    categories = (await client.query('SELECT id FROM categories LIMIT 1')).rows;
  }

  let cities = (
    await client.query('SELECT id FROM cities ORDER BY slug LIMIT 20')
  ).rows;
  if (cities.length === 0) {
    await client.query(
      `INSERT INTO cities (id, slug, name, "updatedAt")
       VALUES ('bench-city-1', 'bench-city', 'شهر آزمایشی', NOW())
       ON CONFLICT (slug) DO NOTHING`,
    );
    cities = (await client.query('SELECT id FROM cities LIMIT 1')).rows;
  }

  for (let index = 1; index <= BUSINESS_COUNT; index += 1) {
    const slug = `bench-biz-${String(index).padStart(3, '0')}`;
    const publicCode = `BC${String(index).padStart(4, '0')}`;
    const ownerId = index === 1 ? benchUserId : ownerUserId;
    const categoryId = categories[(index - 1) % categories.length].id;
    const cityId = cities[(index - 1) % cities.length].id;
    await client.query(
      `INSERT INTO businesses (
         id, slug, "publicCode", name, "managerName", description,
         "logoUrl", "coverUrl", phone, address, status, "isVerified",
         "ratingAverage", "reviewCount", "viewCount", "ownerId",
         "categoryId", "cityId", "createdAt", "updatedAt"
       )
       VALUES (
         $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'ACTIVE', true,
         $11, $12, 0, $13, $14, $15, NOW() - make_interval(mins => $16), NOW()
       )
       ON CONFLICT (slug) DO UPDATE SET
         name = EXCLUDED.name,
         status = 'ACTIVE',
         "isVerified" = true,
         "categoryId" = EXCLUDED."categoryId",
         "cityId" = EXCLUDED."cityId",
         "updatedAt" = NOW()`,
      [
        `benchbiz${String(index).padStart(4, '0')}`,
        slug,
        publicCode,
        `کسب‌وکار آزمایشی ${index}`,
        `مدیر ${index}`,
        `توضیحات آزمایشی برای کسب‌وکار شماره ${index} جهت تست بار`,
        '/minio/shomalicard/bench/sample.webp',
        '/minio/shomalicard/bench/sample.webp',
        `0912${String(index).padStart(7, '0')}`,
        `آدرس آزمایشی ${index}`,
        3 + (index % 5) * 0.2,
        index % 40,
        ownerId,
        categoryId,
        cityId,
        index,
      ],
    );
  }

  for (let index = 1; index <= POST_COUNT; index += 1) {
    const postId = `benchpost${String(index).padStart(4, '0')}`;
    const businessIndex = ((index - 1) % BUSINESS_COUNT) + 1;
    const businessSlug = `bench-biz-${String(businessIndex).padStart(3, '0')}`;
    await client.query(
      `INSERT INTO business_posts (
         id, "businessId", "createdById", content, images, status,
         "publishedAt", "createdAt", "updatedAt",
         "likeCount", "commentCount", "shareCount", "viewCount"
       )
       SELECT
         $1, b.id, $2, $3, '[]'::jsonb, 'APPROVED',
         NOW() - make_interval(mins => $4),
         NOW() - make_interval(mins => $4),
         NOW(), $5, $6, $7, 0
       FROM businesses b
       WHERE b.slug = $8
       ON CONFLICT (id) DO UPDATE SET
         content = EXCLUDED.content,
         status = 'APPROVED',
         "publishedAt" = EXCLUDED."publishedAt",
         "updatedAt" = NOW()`,
      [
        postId,
        benchUserId,
        `پست آزمایشی شماره ${index} برای تست بار`,
        index,
        index % 20,
        index % 5,
        index % 3,
        businessSlug,
      ],
    );
  }

  const packages = [
    ['ladder', 'نردبان', 10, 5],
    ['targeted-ladder', 'نردبان هدفمند', 10, 5],
    ['top-ad', 'تبلیغات صدر', 2, 5],
    ['in-list-ad', 'تبلیغات در لیست', 2, 5],
    ['featured', 'ویژه‌ها', 6, 5],
  ];
  for (const [slug, name, maxSlots, insertEvery] of packages) {
    await client.query(
      `INSERT INTO boost_packages (
         id, slug, name, "maxSlots", "insertEvery", "isActive", "updatedAt"
       )
       VALUES ($1, $2, $3, $4, $5, true, NOW())
       ON CONFLICT (slug) DO UPDATE SET
         name = EXCLUDED.name,
         "maxSlots" = EXCLUDED."maxSlots",
         "insertEvery" = EXCLUDED."insertEvery",
         "isActive" = true,
         "updatedAt" = NOW()`,
      [`bench-pkg-${slug}`, slug, name, maxSlots, insertEvery],
    );
  }

  const packageRows = (
    await client.query(
      `SELECT id, slug FROM boost_packages WHERE slug IN ('ladder','top-ad','in-list-ad')`,
    )
  ).rows;
  const packageBySlug = Object.fromEntries(
    packageRows.map((row) => [row.slug, row.id]),
  );

  for (let index = 1; index <= 10; index += 1) {
    await client.query(
      `INSERT INTO business_boosts (
         id, "businessId", "packageId", "userId", status, "startedAt", "expiresAt",
         "createdAt", "updatedAt"
       )
       SELECT $1, b.id, $2, $3, 'ACTIVE',
              NOW() - interval '1 day', NOW() + interval '29 days', NOW(), NOW()
       FROM businesses b WHERE b.slug = $4
       ON CONFLICT (id) DO UPDATE SET
         status = 'ACTIVE',
         "expiresAt" = EXCLUDED."expiresAt",
         "updatedAt" = NOW()`,
      [
        `benchboost${String(index).padStart(4, '0')}`,
        packageBySlug.ladder,
        ownerUserId,
        `bench-biz-${String(index).padStart(3, '0')}`,
      ],
    );
  }

  for (const [index, slug, packageSlug] of [
    [11, 'bench-biz-011', 'top-ad'],
    [12, 'bench-biz-012', 'in-list-ad'],
  ]) {
    await client.query(
      `INSERT INTO business_boosts (
         id, "businessId", "packageId", "userId", status, "startedAt", "expiresAt",
         "createdAt", "updatedAt"
       )
       SELECT $1, b.id, $2, $3, 'ACTIVE',
              NOW() - interval '1 day', NOW() + interval '29 days', NOW(), NOW()
       FROM businesses b WHERE b.slug = $4
       ON CONFLICT (id) DO UPDATE SET
         status = 'ACTIVE',
         "expiresAt" = EXCLUDED."expiresAt",
         "updatedAt" = NOW()`,
      [
        `benchboost${String(index).padStart(4, '0')}`,
        packageBySlug[packageSlug],
        ownerUserId,
        slug,
      ],
    );
  }

  const counts = await client.query(
    `SELECT
       (SELECT count(*) FROM businesses WHERE slug LIKE 'bench-biz-%') AS businesses,
       (SELECT count(*) FROM business_posts WHERE id LIKE 'benchpost%') AS posts,
       (SELECT count(*) FROM business_boosts WHERE id LIKE 'benchboost%') AS boosts`,
  );
  console.log('bench seed complete', counts.rows[0]);
  await client.end();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
