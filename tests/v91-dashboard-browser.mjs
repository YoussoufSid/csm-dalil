import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
const html=await fs.readFile('preview-output/CSM-V91-PREVIEW.html');
const server=http.createServer((req,res)=>{res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});res.end(html)});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+server.address().port+'/';
const browser=await chromium.launch({headless:true});
try{
 for(const [label,viewport] of [['mobile',{width:390,height:844}],['desktop',{width:1366,height:900}]]){
  const ctx=await browser.newContext({viewport,acceptDownloads:true}),page=await ctx.newPage(),errors=[],external=[];
  page.on('pageerror',e=>{errors.push(String(e));console.error('BROWSER_EXCEPTION '+String(e.stack||e).slice(0,1000))});
  await page.route('**/*',r=>{if(r.request().url().startsWith(url))return r.continue();external.push(r.request().url());return r.abort()});
  let n=0;const check=(name,ok)=>{assert.ok(ok,label+' '+name);n++;console.log('PASS '+label+' '+name)};
  await page.goto(url);await page.waitForFunction(()=>typeof APP!=='undefined'&&typeof APP.previewRole==='function');
  const gate=page.locator('.g-go');if(await gate.isVisible()){await gate.click();await page.locator('#gate').waitFor({state:'detached'})}
  const role=async r=>{await page.evaluate(r=>APP.previewRole(r),r);await page.waitForTimeout(150)};
  const dash=async()=>{await page.evaluate(()=>{location.hash='dash'});await page.locator('.d91').waitFor()};
  const vals=()=>page.locator('.d91 .numg .numc b').allTextContents();
  const total=async()=>Number((await vals())[0].replace(/[٠-٩]/g,c=>'٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/\s/g,''));
  await role('admin');await dash();
  check('national current record count',await total()===5);
  check('all regions displayed',await page.locator('#d91-region option').count()>=20);
  await page.locator('#d91-region').selectOption('مقاطعة باماكو');
  check('Bamako only count',await total()===4);
  check('eight communes available',await page.locator('#d91-commune option').count()===9);
  check('empty commune included in geographic report',(await page.locator('.d91-table').first().innerText()).includes('مديرية كالابان كورو'));
  await page.locator('#d91-commune').selectOption('مديرية كالابان كورو');check('empty commune zero count',await total()===0);
  await page.evaluate(()=>APP.dashReset());
  await page.locator('#d91-category').selectOption('mosques');check('mosque category filter',await total()===2);
  await page.evaluate(()=>APP.dashSet('period','month'));await page.evaluate(()=>APP.dashSet('month','2026-11'));
  check('historical period does not replace current snapshot',await total()===2);
  check('monthly input rendered',await page.locator('.d91 input[type=month]').inputValue()==='2026-11');
  await page.evaluate(()=>APP.dashSet('period','year'));await page.evaluate(()=>APP.dashSet('year','2026'));
  check('annual input rendered',await page.locator('.d91 input[type=number]').inputValue()==='2026');
  const download=page.waitForEvent('download');await page.locator('.d91 button').filter({hasText:'تصدير CSV'}).click();const d=await download;const csv=await fs.readFile(await d.path(),'utf8');
  check('CSV downloaded',d.suggestedFilename().endsWith('.csv'));
  check('CSV aggregate only',csv.includes('2026')&&!csv.includes('sample1')&&!csv.includes('demo@example.invalid'));
  await page.emulateMedia({media:'print'});check('print layout hides controls',await page.locator('.d91 .tools').isHidden());await page.emulateMedia({media:'screen'});
  await page.evaluate(()=>APP.dashReset());await page.screenshot({path:'preview-output/V91-dashboard-'+label+'.png'});
  await role('supervisor');await dash();
  check('supervisor limited to one commune',await total()===3);
  check('supervisor cannot choose other regions',await page.locator('#d91-region').count()===0&&await page.locator('#d91-commune').count()===0);
  await page.evaluate(()=>APP.dashSet('region','كوليكورو'));check('forced region change denied',await total()===3);
  for(const r of ['viewer','delegate','guest','pending','suspended']){
   await role(r);await page.evaluate(()=>{location.hash='dash'});await page.waitForTimeout(200);
   check(r+' direct URL denied',await page.locator('.d91').count()===0);
  }
  await role('admin');await dash();await page.evaluate(()=>APP.lang());
  check('French dashboard heading',(await page.locator('.d91 h2').innerText()).includes('Tableau de bord administratif'));
  await page.locator('#d91-region').selectOption('مقاطعة باماكو');
  check('French Commune options',(await page.locator('#d91-commune').innerText()).includes('Commune de Kalaban Coro'));
  await page.screenshot({path:'preview-output/V91-dashboard-fr-'+label+'.png'});
  check('no JavaScript exceptions',errors.length===0);check('no external requests',external.length===0);
  console.log(label+': '+n+' dashboard browser checks passed');await ctx.close();
 }
}finally{await browser.close();await new Promise(r=>server.close(r))}
