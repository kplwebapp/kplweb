/**
 * Creates the local kpl_migration_test database when it is missing.
 * Refuses any host other than localhost.
 */
const path = require('path');
const { Client } = require('pg');
require('dotenv').config({ path: path.join(__dirname, '../backend/.env'), quiet: true });

const TEST_DB = 'kpl_migration_test';
const host = process.env.DB_HOST || 'localhost';

async function main() {
  if (!['localhost', '127.0.0.1', '::1'].includes(host)) {
    throw new Error(`Refusing to create a test database on ${host}`);
  }
  const client = new Client({
    host,
    port: Number(process.env.DB_PORT) || 5432,
    database: 'postgres',
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD || '',
    ssl: false,
  });
  await client.connect();
  const exists = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [TEST_DB]);
  if (!exists.rowCount) {
    await client.query(`CREATE DATABASE ${TEST_DB}`);
    console.log(`Created ${TEST_DB}`);
  } else {
    console.log(`${TEST_DB} already exists`);
  }
  await client.end();
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
