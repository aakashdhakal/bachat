const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { getDatabaseProvider, sqliteFilePath, containsInsensitive } = require('../lib/db-provider.ts');
const { renderPostgresSchema, POSTGRES_SCHEMA } = require('../prisma/sync-postgres-schema.ts');

function withDatabaseUrl(url, fn) {
  const before = process.env.DATABASE_URL;
  if (url === undefined) delete process.env.DATABASE_URL;
  else process.env.DATABASE_URL = url;
  try { return fn(); } finally {
    if (before === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = before;
  }
}

test('SQLite is the default database', () => {
  withDatabaseUrl(undefined, () => assert.equal(getDatabaseProvider(), 'sqlite'));
  withDatabaseUrl('', () => assert.equal(getDatabaseProvider(), 'sqlite'));
});

test('DATABASE_URL scheme picks the provider', () => {
  assert.equal(getDatabaseProvider('file:/data/bachat.db'), 'sqlite');
  assert.equal(getDatabaseProvider('postgresql://u:p@h:5432/d'), 'postgresql');
  assert.equal(getDatabaseProvider('postgres://u:p@h:5432/d'), 'postgresql');
  assert.throws(() => getDatabaseProvider('mysql://u:p@h/d'), /Unsupported DATABASE_URL/);
});

test('relative SQLite paths resolve from the working directory', () => {
  assert.equal(sqliteFilePath('file:./data/bachat.db'), path.resolve('data/bachat.db'));
  assert.equal(sqliteFilePath('file:/data/bachat.db?connection_limit=1'), '/data/bachat.db');
});

test('case-insensitive filter only adds `mode` on PostgreSQL', () => {
  withDatabaseUrl('file:./x.db', () => assert.deepEqual(containsInsensitive('Wallet'), { contains: 'Wallet' }));
  withDatabaseUrl('postgresql://u:p@h/d', () =>
    assert.deepEqual(containsInsensitive('Wallet'), { contains: 'Wallet', mode: 'insensitive' }));
});

test('committed PostgreSQL schema matches prisma/schema.prisma', () => {
  const source = fs.readFileSync(path.join(__dirname, '../prisma/schema.prisma'), 'utf8');
  const rendered = renderPostgresSchema(source);
  assert.match(rendered, /provider = "postgresql"/);
  assert.doesNotMatch(rendered, /provider = "sqlite"/);
  assert.equal(fs.readFileSync(POSTGRES_SCHEMA, 'utf8'), rendered,
    'prisma/postgres/schema.prisma is stale: run any prisma command with a postgresql:// DATABASE_URL to regenerate it');
});
