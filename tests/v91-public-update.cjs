'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const app=read('app.js'),html=read('index.html'),sw=read('sw.js');
const start=app.indexOf('let _swReg=null,_updShown=false;'),end=app.indexOf('/* ================= التشغيل ================= */',start);
assert.ok(start>=0&&end>start);
function harness({role=null,remote='92',online=true,editing=false,stored={},confirmAnswer=false}={}){
 const actions={fetches:[],reloads:[],toasts:[],events:{},timers:[],state:{...stored},elements:new Map()};
 const el=id=>({id,textContent:'',innerHTML:'',open:false});
 for(const id of ['publicUpdateBtn','publicUpdateVersion','dlg'])actions.elements.set(id,el(id));
 actions.elements.get('dlg').open=editing;
 const document={getElementById:id=>actions.elements.get(id)||null,querySelector:()=>null,querySelectorAll:()=>[],createElement:()=>el(''),body:{appendChild:e=>actions.elements.set(e.id,e)},addEventListener:(k,f)=>actions.events[k]=f,visibilityState:'visible'};
 const ls={get:(k,d)=>actions.state[k]??d,set:(k,v)=>actions.state[k]=v};
 const navigator={onLine:online};
 const location={protocol:'https:',pathname:'/csm-dalil/',search:'',hash:'#i/mosques/sample1',replace:u=>actions.reloads.push(u)};
 const fetch=async(url,opts)=>{actions.fetches.push({url,opts});if(remote===null)throw Error('offline');return {ok:true,json:async()=>({v:remote})}};
 const APP={};
 const code=app.slice(start,end)+'\nreturn {checkUpdate,hardRefresh,updateDecision,updateBusy,APP};';
 const fn=new Function('document','navigator','location','fetch','ls','$','t','L','esc','toast','APP','view','store','me','addEventListener','setTimeout','setInterval','confirm','history','APP_VERSION',code);
 const h=fn(document,navigator,location,fetch,ls,id=>actions.elements.get(id.slice(1))||null,(k,o)=>o?k+':'+o.v:k,x=>x[0],String,x=>actions.toasts.push(x),APP,'home',null,role?{role}:null,(k,f)=>actions.events[k]=f,f=>{actions.timers.push(f)},()=>{},()=>confirmAnswer,{replaceState(){}},'91');
 return {h,actions,document,navigator};
}
(async()=>{
 let n=0;const check=async(k,fn)=>{await fn();n++;console.log('PASS '+k)};
 for(const role of [null,'guest','viewer','contributor','admin','pending','regadmin']){
  await check('automatic update '+(role||'signed out'),async()=>{const {h,actions}=harness({role});await h.checkUpdate();assert.equal(actions.reloads.length,1);assert.ok(actions.reloads[0].endsWith('#i/mosques/sample1'));assert.equal(actions.state['csm-justupd'],'92')});
 }
 await check('no session or token in version request',async()=>{const {h,actions}=harness();await h.checkUpdate();assert.equal(actions.fetches[0].opts.cache,'no-store');assert.ok(actions.fetches[0].url.startsWith('version.json?t='))});
 await check('current version message only when verified',async()=>{const {h,actions}=harness({remote:'91'});await h.checkUpdate(true);assert.deepEqual(actions.toasts,['updLatest:91']);assert.equal(actions.reloads.length,0)});
 for(const remote of [null,'90','91.1','bad',92,'0'])await check('unverified '+String(remote)+' not reported current',async()=>{const {h,actions}=harness({remote});await h.checkUpdate(true);assert.ok(actions.toasts[0].includes('تعذر'));assert.equal(actions.reloads.length,0)});
 await check('offline does not reload',async()=>{const {h,actions}=harness({online:false});await h.checkUpdate(true);assert.deepEqual(actions.toasts,['updOff']);assert.equal(actions.fetches.length,0)});
 await check('editing defers automatic update',async()=>{const {h,actions}=harness({editing:true});await h.checkUpdate();assert.equal(actions.reloads.length,0);assert.ok(actions.elements.has('updbar'))});
 await check('manual update protects editing unless confirmed',async()=>{const {h,actions}=harness({editing:true});await h.checkUpdate();await h.APP.update();assert.equal(actions.reloads.length,0)});
 await check('confirmed manual update',async()=>{const {h,actions}=harness({editing:true,confirmAnswer:true});await h.checkUpdate();await h.APP.update();assert.equal(actions.reloads.length,1)});
 await check('failed reload does not loop',async()=>{const {h,actions}=harness({stored:{'csm-updtried':'92'}});await h.checkUpdate();assert.equal(actions.reloads.length,0);assert.ok(actions.elements.has('updbar'))});
 await check('reconnect and resume listeners',()=>{const {actions}=harness();for(const k of ['online','focus','pageshow','visibilitychange'])assert.equal(typeof actions.events[k],'function')});
 await check('public footer outside account nav',()=>{assert.ok(html.includes('id="publicUpdateBtn"')&&html.indexOf('id="publicUpdate"')>html.indexOf('<main id="main"'))});
 await check('no destructive cache clearing',()=>{assert.ok(!app.slice(start,end).includes('caches.delete'));assert.ok(sw.includes('cache:"reload"'));assert.ok(sw.includes('url.pathname.endsWith("/version.json")'))});
 await check('version-specific completion guard',()=>{assert.ok(app.includes('updateDecision(String(requestedUpdate),APP_VERSION)==="current"'))});
 console.log(n+' public update checks passed');
})().catch(e=>{console.error(e);process.exitCode=1});
