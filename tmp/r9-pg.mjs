import EmbeddedPostgres from '/tmp/pg/node_modules/embedded-postgres/dist/index.js';
import fs from 'node:fs';

const dir = '/tmp/pgdata-r9-deintag';
const pg = new EmbeddedPostgres({
  databaseDir: dir,
  user: 'postgres',
  password: 'postgres',
  port: 5591,
  persistent: true,
  autoRehydrateSymlinks: true,
});
if (!fs.existsSync(`${dir}/PG_VERSION`)) {
  console.log('initialise');
  await pg.initialise();
}
fs.appendFileSync(`${dir}/postgresql.conf`, "\nunix_socket_directories = '/tmp/pgdata-r9-deintag'\n");
console.log('start');
await pg.start();
try {
  await pg.createDatabase('r9mig');
  console.log('database created');
} catch (error) {
  console.log('database exists or failed', String(error).slice(0, 200));
}
console.log('ready');
setInterval(() => {}, 1 << 30);
