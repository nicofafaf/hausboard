import EmbeddedPostgres from '/tmp/pg/node_modules/embedded-postgres/dist/index.js';
import fs from 'node:fs';

const dir = '/tmp/pgdata-hausboard';
const pg = new EmbeddedPostgres({
  databaseDir: dir,
  user: 'postgres',
  password: 'postgres',
  port: 5433,
  persistent: true,
  autoRehydrateSymlinks: true,
});
if (!fs.existsSync(`${dir}/PG_VERSION`)) {
  console.log('initialise');
  await pg.initialise();
}
console.log('start');
await pg.start();
try {
  await pg.createDatabase('hausboard');
  console.log('database created');
} catch (error) {
  console.log('database exists or failed', String(error).slice(0, 200));
}
console.log('ready');
setInterval(() => {}, 1 << 30);
