/* Explicit deployment-time migration hook. Web requests never run schema DDL. */
const {PrismaClient}=require('@prisma/client');
const {spawnSync,spawn}=require('node:child_process');
function command(args,extra={}) {
  const result=spawnSync(process.execPath,args,{stdio:'inherit',windowsHide:true,env:{...process.env,...extra}});
  if(result.status!==0)throw new Error('Release migration failed; application startup stopped.');
}
async function migrate() {
  if(process.env.RUN_DATABASE_MIGRATIONS!=='1')return;
  const db=new PrismaClient();let names;
  try {const tables=await db.$queryRaw`SELECT table_name FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE' ORDER BY table_name`;names=tables.map(t=>t.table_name);}
  finally {await db.$disconnect();}
  if(names.includes('_prisma_migrations')||names.length===0)command(['node_modules/prisma/build/index.js','migrate','deploy']);
  else if(JSON.stringify(names)===JSON.stringify(['User','UserSession'])&&process.env.AUTH_ONLY_BOOTSTRAP==='confirm-reviewed-backup')command(['scripts/bootstrap-auth-schema.cjs','--apply']);
  else throw new Error('Unbaselined database requires a reviewed release procedure; startup stopped without schema changes.');
  if(process.env.SYNC_BUNDLED_MATERIALS==='1')command(['node_modules/tsx/dist/cli.mjs','scripts/sync_all_analyzed_materials_to_db.ts']);
}
async function main(){
  await migrate();
  if(process.argv.includes('--migrate-only'))return;
  const port=process.env.PORT||'3000';
  if(!/^\d+$/.test(port)||Number(port)<1||Number(port)>65535)throw new Error('Invalid application port.');
  let redis;
  if (process.env.RISE_REDIS_SOCKET && process.env.RISE_REDIS_DISABLED !== '1') {
    redis = spawn('redis-server', [
      '--port', '0', '--unixsocket', process.env.RISE_REDIS_SOCKET, '--unixsocketperm', '700',
      '--maxmemory', '512mb', '--maxmemory-policy', 'allkeys-lru',
      '--save', '', '--appendonly', 'no', '--dir', '/app/.redis',
    ], { stdio: 'inherit', windowsHide: true });
    redis.on('error', () => console.warn('Redis unavailable. Using local Next.js cache.'));
    redis.on('exit', () => console.warn('Redis stopped. Using local Next.js cache.'));
  }
  const child=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-H','0.0.0.0','-p',port],{stdio:'inherit',windowsHide:true,env:process.env});
  // Only warm fixed public URLs on this instance, after startup.
  child.once('spawn', async () => {
    const base = 'http://127.0.0.1:' + port;
    for (let attempt = 0; attempt < 30 && child.exitCode === null; attempt++) {
      await new Promise(resolve => setTimeout(resolve, 1000));
      try {
        const health = await fetch(base + '/api/health', { signal: AbortSignal.timeout(3000) });
        await health.body?.cancel();
        if (health.ok) break;
      } catch { /* Server is still starting. */ }
    }
    for (const path of require('./public-warm-paths.json')) {
      if (child.exitCode !== null) return;
      try {
        const response = await fetch(base + path, { redirect: 'error', signal: AbortSignal.timeout(10000) });
        await response.arrayBuffer();
        if (!response.ok) console.warn('Cache warm failed', path, response.status);
      } catch { console.warn('Cache warm failed', path); }
    }
  });
  for(const signal of ['SIGTERM','SIGINT'])process.on(signal,()=>child.kill(signal));
  child.once('error',()=>{redis?.kill();console.error('Application startup failed.');process.exitCode=1;});
  child.once('exit',code=>{redis?.kill();process.exitCode=code??1;});
}
module.exports={migrate};
if(require.main===module)main().catch(error=>{console.error(error.message);process.exitCode=1;});
