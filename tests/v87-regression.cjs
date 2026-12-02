'use strict';
// Node regression checks, synthetic data only, no Firebase requests.
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const root=path.join(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
async function regression(app,sw,version,rules){
  let n=0;const assert=(v,label)=>{if(!v)throw Error("FAIL: "+label);n++};
  const moduleBody=app.replace(/^import \{ firebaseConfig, OWNER_EMAIL \} from "\.\/firebase-config\.js";\s*$/m,"");
  if(moduleBody===app)throw Error("Import anchor");
  new Function('"use strict";\n'+moduleBody);new Function(sw);n+=2;
  const helpers=app.slice(app.indexOf("const isAdmin=()=>"),app.indexOf("function syncOrder()"));
  new Function("assert",`let me=null;const BAMAKO="مقاطعة باماكو";\n${helpers}
  const a={region:BAMAKO,commune:"A"},b={region:BAMAKO,commune:"B"},k={region:"Koulikoro",commune:"X"};
  for(const role of ["contributor","regadmin"]){
    me={role,region:BAMAKO,commune:"A"};assert(canEditRec(a),"own directorate "+role);assert(!canEditRec(b),"other directorate "+role);assert(!canEditRec(k),"another region "+role);assert(!!canVerify(a)===(role==="regadmin"),"verification "+role);
    me.commune="";assert(!canEditRec(a),"unassigned "+role);assert(!canVerify(a),"unassigned verify "+role);
    me={role,region:"Koulikoro",commune:""};assert(canEditRec(k),"own region "+role);assert(!canEditRec(a),"other region "+role);
    me.suspended=true;assert(!canWrite()&&!canRead(),"suspended "+role);
  }
  me={role:"admin"};assert(canEditRec(a)&&canEditRec(b)&&canVerify(k),"admin");
  me.suspended=true;assert(!canWrite()&&!canRead(),"suspended admin");
  me.owner=true;assert(canRead()&&canEditRec(a),"owner exception");
  me={role:"viewer",adminCommittee:true,suspended:true};assert(!canOffices()&&!canRead(),"suspended committee");
  me={role:"viewer",adminCommittee:true};assert(canOffices()&&!canWrite(),"committee read only");
  me={role:"guest"};assert(canRead()&&!canWrite()&&!canOffices(),"guest");
  me=null;assert(!canRead()&&!canWrite()&&!canEditRec(a),"anonymous");`)(assert);
  const start=app.indexOf("async function FirebaseStore()"),end=app.indexOf("\n/*",start+10);
  const orig=app.slice(start,end);
  const store=orig.slice(0,orig.indexOf("{")+1)+"\n  const auth=mockAuth,fs={};\n"+orig.slice(orig.indexOf("  let unsubs="));
  await new Function("assert",`return (async()=>{
  let me=null,view="home",phones={},users=[],logs=[],news=[],reports=[],cards=[],pendingWrites=0;
  const BAMAKO="مقاطعة باماكو",OWNER_EMAIL="owner@example.invalid",ALLC=["mosques","offices"],ORDER=[...ALLC],data={mosques:[],offices:[]},raw={mosques:[],offices:[]},CONFIG={};
  const location={hash:"#home"},dlg={open:false,close(){this.open=false}};
  const closePrivateMosque=()=>{},render=()=>{},renderAuth=()=>{},syncBadge=()=>{},keepRec=()=>true,applyScope=()=>{},toast=()=>{},errMsg=e=>String(e),t=k=>k,authMsg=()=>{},authErr=e=>e;
  ${helpers}
  const syncOrder=()=>{},canIssue=()=>isAdmin();
  const mockAuth={currentUser:null};let authCallback;
  const A={getRedirectResult:async()=>{},onAuthStateChanged:(auth,cb)=>{authCallback=cb}};
  let profile={role:"admin",name:"Synthetic",email:"staff@example.invalid"};const listeners=[];
  const F={doc:(_,c,id)=>c+"/"+id,collection:(_,c)=>c,query:c=>c,where:()=>null,orderBy:()=>null,limit:()=>null,getDoc:async()=>({exists:()=>true,data:()=>({...profile})}),setDoc:async()=>{},
  onSnapshot:(target,...args)=>{const cb=args.find(x=>typeof x==="function");const l={target,cb,active:true};listeners.push(l);return()=>{l.active=false}}};
  ${store}
  const st=await FirebaseStore();await st.start();
  mockAuth.currentUser={uid:"synthetic",email:"staff@example.invalid",emailVerified:true};
  await authCallback(mockAuth.currentUser);
  const watcher=listeners.find(l=>l.target==="users/synthetic");assert(watcher?.active,"profile watcher survives initial load");
  const contact=listeners.find(l=>l.target==="contacts");assert(contact?.active,"admin data listener");
  contact.cb({docs:[{id:"sample",data:()=>({phone:"synthetic"})}]});assert(phones.sample==="synthetic","admin data populated");
  profile={...profile,role:"viewer"};watcher.cb({exists:()=>true,data:()=>profile});
  assert(watcher.active&&!contact.active,"profile survives role change");
  assert(me.role==="viewer"&&Object.keys(phones).length===0,"admin data cleared");
  contact.cb({docs:[{id:"stale",data:()=>({phone:"synthetic"})}]});assert(!phones.stale,"stale callback ignored");
  profile={...profile,suspended:true};watcher.cb({exists:()=>true,data:()=>profile});assert(!canRead()&&watcher.active,"suspension");
  mockAuth.currentUser=null;await authCallback(null);assert(!watcher.active&&me===null,"logout stops watcher");
  st.guest();assert(me.role==="guest"&&Object.keys(phones).length===0,"guest starts clean");
  })();`)(assert);
  assert(JSON.parse(version).v==="91"&&app.includes('APP_VERSION="91"')&&sw.includes('VERSION = "csm-v91"'),"version parity");
  assert(sw.includes('^csm-v[0-9]+
  assert(rules.includes("|| (ok() && me().role in ['viewer','contributor','regadmin']"),"active committee rule");
  assert(rules.includes("allow update: if isAdmin() || (regZone(resource.data) && regZone(request.resource.data));"),"report scope rule");
  return n;
}
(async()=>{for(const f of ['app.js','sw.js'])cp.execFileSync(process.execPath,['--check',path.join(root,f)],{stdio:'inherit'});console.log((await regression(...['app.js','sw.js','version.json','firestore.rules'].map(read)))+' regression checks passed')})().catch(e=>{console.error(e);process.exitCode=1});
)&&!app.slice(app.indexOf('async function hardRefresh('),app.indexOf('async function checkUpdate(')).includes('caches.delete'),"cache scope and preserved offline cache");
  assert(rules.includes("|| (ok() && me().role in ['viewer','contributor','regadmin']"),"active committee rule");
  assert(rules.includes("allow update: if isAdmin() || (regZone(resource.data) && regZone(request.resource.data));"),"report scope rule");
  return n;
}
(async()=>{for(const f of ['app.js','sw.js'])cp.execFileSync(process.execPath,['--check',path.join(root,f)],{stdio:'inherit'});console.log((await regression(...['app.js','sw.js','version.json','firestore.rules'].map(read)))+' regression checks passed')})().catch(e=>{console.error(e);process.exitCode=1});
