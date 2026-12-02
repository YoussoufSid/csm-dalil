import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import {execFileSync} from 'node:child_process';
const oldRef='3aba3c3ce51b7d0bf2e9c3021430f9e0320bc617';
const readOld=p=>execFileSync('git',['show',oldRef+':'+p],{encoding:'utf8'});
const old=readOld('app.js'),current=await fs.readFile('app.js','utf8');
const workers={'89':readOld('sw.js'),'91':await fs.readFile('sw.js','utf8')};
const updater=s=>{const a=s.indexOf('const APP_VERSION='),b=s.indexOf('/* ================= التشغيل ================= */',a);assert.ok(a>=0&&b>a);return s.slice(a,b)};
const code={89:updater(old),91:updater(current),92:updater(current).replace('APP_VERSION="91"','APP_VERSION="92"')};
workers['92']=workers['91'].replace('csm-v91','csm-v92');
const harness="window.APP={};const S={};const $=s=>document.querySelector(s);let view='home',store=null,me=null;const dlg=$('#dlg');const t=(k,o)=>o?k+':'+o.v:k;const L=x=>x[0];const esc=v=>String(v).replace(/&/g,'&amp;').replace(/</g,'&lt;');const ls={get(k,d){try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}},set(k,v){localStorage.setItem(k,JSON.stringify(v))}};const toast=x=>{document.querySelector('#toast').textContent=x};";
let version='89',badVersion=false;
const requests=[];
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,'http://localhost');requests.push({path:u.pathname,version});
 res.setHeader('Cache-Control','no-store');
 if(u.pathname==='/version.json'){if(badVersion){res.writeHead(503);res.end('unavailable');return}res.setHeader('Content-Type','application/json');res.end(JSON.stringify({v:version}));return}
 if(u.pathname==='/sw.js'){res.setHeader('Content-Type','text/javascript');res.end(workers[version]);return}
 if(u.pathname==='/app.js'){res.setHeader('Content-Type','text/javascript');res.end(harness+'\n'+code[version]+'\nwindow.runningVersion=APP_VERSION;');return}
 if(u.pathname==='/'||u.pathname==='/index.html'){res.setHeader('Content-Type','text/html; charset=utf-8');res.end('<!doctype html><meta charset="utf-8"><body><main>Public visitor — no account</main><footer id="publicUpdate"><span id="publicUpdateVersion"></span><button id="publicUpdateBtn" onclick="APP.checkUpdate()">Update</button></footer><dialog id="dlg"><form id="frm"><input></form></dialog><div id="toast"></div><script src="/app.js"></script></body>');return}
 res.writeHead(200,{'Content-Type':'text/plain'});res.end('synthetic asset');
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port+'/';
const browser=await chromium.launch({headless:true});
try{
 for(const [label,viewport] of [['mobile',{width:390,height:844}],['desktop',{width:1366,height:900}]]){
  version='89';badVersion=false;
  const ctx=await browser.newContext({viewport}),page=await ctx.newPage(),errors=[];
  page.on('pageerror',e=>{errors.push(String(e));console.error('BROWSER_EXCEPTION '+String(e.stack||e).slice(0,500))});
  let n=0;const check=(name,ok)=>{assert.ok(ok,label+' '+name);n++;console.log('PASS '+label+' '+name)};
  await page.goto(url+'#i/mosques/synthetic-1');await page.waitForFunction(()=>window.runningVersion==='89');
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
  check('old service worker controls visitor',await page.evaluate(()=>!!navigator.serviceWorker.controller));
  await page.evaluate(()=>localStorage.setItem('synthetic-user-data','preserved'));
  version='91';await page.evaluate(()=>window.dispatchEvent(new Event('online')));
  await page.waitForFunction(()=>window.runningVersion==='91',{},{timeout:20000});
  check('V89 to V91 automatically without account',await page.evaluate(()=>window.runningVersion==='91'&&me===null));
  check('public QR hash retained',page.url().endsWith('#i/mosques/synthetic-1'));
  check('local data retained',await page.evaluate(()=>localStorage.getItem('synthetic-user-data'))==='preserved');
  check('public version visible',(await page.locator('#publicUpdateVersion').innerText()).includes('91'));
  const offlineReady=()=>page.evaluate(async()=>{const c=await caches.match('/app.js',{cacheName:'csm-shell-v91'}),h=await caches.match('/index.html',{cacheName:'csm-shell-v91'});return !!h&&!!c&&(await c.text()).includes('APP_VERSION="91"')});
  await page.waitForFunction(async()=>{const c=await caches.match('/app.js',{cacheName:'csm-shell-v91'}),h=await caches.match('/index.html',{cacheName:'csm-shell-v91'});return !!h&&!!c&&(await c.text()).includes('APP_VERSION="91"')},{},{timeout:20000});
  await page.waitForTimeout(500);
  check('new offline shell survives legacy refresh',await offlineReady());
  await ctx.setOffline(true);await page.reload();await page.waitForFunction(()=>window.runningVersion==='91',{},{timeout:20000});
  check('new version opens offline without account',await page.evaluate(()=>window.runningVersion==='91'&&me===null));
  await ctx.setOffline(false);
  badVersion=true;await page.locator('#publicUpdateBtn').click();await page.waitForFunction(()=>document.querySelector('#toast').textContent.includes('تعذر'));
  check('failed check not falsely current',(await page.locator('#toast').innerText()).includes('تعذر'));badVersion=false;
  await page.evaluate(()=>document.querySelector('#dlg').showModal());version='92';
  await page.evaluate(()=>window.dispatchEvent(new Event('online')));await page.locator('#updbar').waitFor();
  check('open form blocks automatic refresh',await page.evaluate(()=>window.runningVersion==='91'));
  await page.evaluate(()=>document.querySelector('#dlg').close());
  await page.locator('#updbar .bp').click();await page.waitForFunction(()=>window.runningVersion==='92',{},{timeout:20000});
  check('visitor accepts deferred upgrade',await page.evaluate(()=>window.runningVersion==='92'&&me===null));
  check('no JavaScript errors',errors.length===0);
  console.log(label+': '+n+' actual service worker upgrade checks passed');await ctx.close();
 }
}finally{await browser.close();await new Promise(r=>server.close(r))}
