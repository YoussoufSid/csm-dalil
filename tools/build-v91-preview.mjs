import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
function build(fs,path,assert,execFileSync,root){
 const read=f=>fs.readFileSync(path.join(root,f),"utf8");
 let app=read("app.js"),html=read("index.html");
 const rep=(s,a,b)=>{assert.equal(s.split(a).length,2,"Anchor: "+a.slice(0,80));return s.replace(a,()=>b)};
 app=rep(app,'import { firebaseConfig, OWNER_EMAIL } from "./firebase-config.js";','// Local preview: no Firebase config');
 app=rep(app,'const DEMO = !firebaseConfig.apiKey || firebaseConfig.apiKey.includes("PLACEHOLDER");','const DEMO = true;');
 const start=app.indexOf("async function FirebaseStore(){"),end=app.indexOf("\n/*",start+10);
 assert.ok(start>0&&end>start);app=app.slice(0,start)+app.slice(end);
 app=rep(app,'store=DEMO?LocalStore():await FirebaseStore();','store=LocalStore();');
 app=rep(app,'const K="csm-demo-v1";','const K="csm-v91-preview-synthetic-v1";');
 app=rep(app,'let db=load();',`let db=load();
  if(!db.previewSeed){
    const sample=(n,fr,commune,status)=>({name:n,name_fr:fr,region:BAMAKO,commune,status,kind:"جامع تقام فيه الجمعة",quarter:"حي تجريبي",createdAt:"2026-12-02T00:00:00Z",updatedAt:"2026-12-02T00:00:00Z",createdBy:"demo",createdByName:"Demo"});
    db={previewSeed:true,mosques:{sample1:{...sample("مسجد تجريبي ١","Mosquée fictive 1",DIRECTORATES[0],"verified"),gps:"12.60, -8.0",code:"TEST-M-001"},sample2:{...sample("مسجد تجريبي ٢","Mosquée fictive 2",DIRECTORATES[1],"pending"),gps:"12.70, -8.0"}},schools:{sample3:sample("مدرسة تجريبية","École fictive",DIRECTORATES[0],"verified")},centers:{sample4:{...sample("مركز تجريبي","Centre fictif", "كاتي","verified"),region:"كوليكورو",gps:"13.1, -8.2"}},duat:{sample5:{...sample("شخص تجريبي","Personne fictive",DIRECTORATES[0],"verified"),gps:"12.61, -8.01"}}};
  }
  const profiles={admin:{role:"admin",owner:true},supervisor:{role:"regadmin",region:BAMAKO,commune:DIRECTORATES[0]},delegate:{role:"contributor",region:BAMAKO,commune:DIRECTORATES[0]},viewer:{role:"viewer"},guest:{role:"guest"},pending:{role:"pending"},suspended:{role:"regadmin",region:BAMAKO,commune:DIRECTORATES[0],suspended:true}};
  APP.previewRole=key=>{if(!Object.prototype.hasOwnProperty.call(profiles,key))return;closePrivateMosque();if(dlg.open)dlg.close();me={uid:"demo-"+key,name:"Demo",email:"demo@example.invalid",...profiles[key]};ALLC.forEach(c=>{data[c]=[];raw[c]=[]});view="home";location.hash="home";syncOrder();emit()};`);
 const e=app.indexOf("const emit=()=>",app.indexOf("function LocalStore()")),e2=app.indexOf("\n  return {",e);
 assert.ok(e>0&&e2>e);app=app.slice(0,e)+`const emit=()=>{ALLC.forEach(c=>data[c]=[]);
    if(canRead())ORDER.forEach(c=>data[c]=Object.entries(db[c]||{}).map(([id,v])=>({...v,id})).filter(x=>me.role!=="guest"||x.status==="verified").filter(x=>c!=="offices"||offAll()||zoneOk(x)));
    phones=isAdmin()?{...(db.contacts||{})}:{};users=isAdmin()?Object.entries(db.users||{}).map(([uid,v])=>({...v,uid})):[];
    logs=isAdmin()?(db.logs||[]):[];news=Object.entries(db.news||{}).map(([id,v])=>({...v,id})).sort((x,y)=>String(y.at).localeCompare(String(x.at)));
    cards=isAdmin()?Object.entries(db.cards||{}).map(([id,v])=>({...v,id})):[];reports=(isAdmin()||isRegAdmin())?Object.entries(db.reports||{}).map(([id,v])=>({...v,id})).filter(x=>isAdmin()||zoneOk(x)):[];
    Object.assign(CONFIG,db.config||{});render()};`+app.slice(e2);
 const us=app.indexOf("let _swReg=null,_updShown=false;"),ue=app.indexOf("/* ================= التشغيل ================= */",us);
 assert.ok(us>0&&ue>us);app=app.slice(0,us)+'APP.update=APP.checkUpdate=()=>toast(L(["نسخة معاينة محلية","Aperçu local"]));\n'+app.slice(ue);
 const known=["logo.png","mosque.jpg","gate.jpg","mali-flag.svg","icons/icon-192.png","icons/icon-512.png","icons/apple-touch-icon.png","icons/favicon.png","lib/qrcode.js","lib/html2canvas.min.js","lib/xlsx.full.min.js"];
 const mime=f=>f.endsWith(".png")?"image/png":f.endsWith(".jpg")?"image/jpeg":f.endsWith(".svg")?"image/svg+xml":"text/javascript";
 const assets=new Map(known.filter(f=>fs.existsSync(path.join(root,f))).map(f=>[f,"data:"+mime(f)+";base64,"+fs.readFileSync(path.join(root,f)).toString("base64")]));
 const rx=new RegExp([...assets.keys()].map(f=>f.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")).join("|"),"g");
 const inline=s=>s.replace(rx,m=>assets.get(m));
 app=inline(app);html=inline(html.replace(/<link[^>]+(?:href="https:[^"]+"|rel="manifest")[^>]*>\s*/g,""));
 const controls='<details id="preview-controls" style="position:fixed;bottom:75px;left:8px;z-index:2147483640;max-width:90vw;background:#fff;color:#183e31;border:2px solid #0f5132;border-radius:10px;padding:7px 10px;font:14px system-ui"><summary>🧪 V91 — تجربة / Démo</summary><p>بيانات وهمية فقط · Données fictives</p><label>الدور / Rôle <select onchange="APP.previewRole(this.value)" style="max-width:180px"><option value="admin">الأمين الإداري / Admin</option><option value="supervisor">مشرف المديرية / Superviseur</option><option value="delegate">مندوب / Délégué</option><option value="viewer">مشاهد / Lecteur</option><option value="guest">زائر / Visiteur</option><option value="pending">معلق / En attente</option><option value="suspended">حساب موقوف / Suspendu</option></select></label><p>لا تدخل بيانات حقيقية. الملفات الإدارية الوهمية تُفقد عند إعادة تحميل الصفحة؛ احفظ نسخة مشفرة للتجربة.</p></details>';
 html=rep(html,"<body>","<body>"+controls);
 html=rep(html,"<head>",`<head><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' data:; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; connect-src 'none'; worker-src 'none'; object-src 'none'; form-action 'none'; base-uri 'none'">`);
 assert.ok(!app.includes("FirebaseStore()")&&!app.includes("firebase-config.js")&&!app.includes("navigator.serviceWorker.register(")&&!app.includes("https://firestore.googleapis.com/v1/projects/"));
 const out=path.join(root,"preview-output");fs.mkdirSync(out,{recursive:true});
 const tmp=path.join(out,"check.mjs");fs.writeFileSync(tmp,app);execFileSync(process.execPath,["--check",tmp],{stdio:"inherit"});fs.unlinkSync(tmp);
 html=rep(html,'<script type="module" src="app.js"></script>','<script type="module">\n'+app.replace(/<\/script/gi,"<\\/script")+"\n</script>");
 fs.writeFileSync(path.join(out,"CSM-V91-PREVIEW.html"),html);
 // Test-only actual Leaflet, locally installed. Blank synthetic tiles; no external requests.
 if(process.env.CSM_MAP_TEST_LEAFLET==="1"){
  const leaf=fs.readFileSync(path.join(root,"node_modules/leaflet/dist/leaflet.js"));
  const css=fs.readFileSync(path.join(root,"node_modules/leaflet/dist/leaflet.css"),"utf8");
  let test=rep(html,'loadCss("https://unpkg.com/leaflet@1.9.4/dist/leaflet.css")','void 0');
  test=rep(test,'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js','data:text/javascript;base64,'+leaf.toString("base64"));
  test=rep(test,'https://tile.openstreetmap.org/{z}/{x}/{y}.png','data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7');
  test=rep(test,'</head>','<style>'+css+'</style></head>');
  fs.writeFileSync(path.join(out,"CSM-V91-MAP-TEST.html"),test);
 }
 console.log("Preview built: "+Buffer.byteLength(html)+" bytes; no Firebase or service worker.");
}
build(fs,path,assert,execFileSync,path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'));
