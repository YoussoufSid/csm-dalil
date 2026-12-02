'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),vm=require('node:vm');
const app=fs.readFileSync(path.join(__dirname,'..','app.js'),'utf8');
const start=app.indexOf('function publicMosqueId('),end=app.indexOf('let publicMosqueRequest=',start);
assert.ok(start>=0&&end>start);
const h=new Function('MOSQUE_CARD_FIELDS','L','t','esc','locLine','mosqueCardRows','mosqueValidation','parseGps','DEMO',app.slice(start,end)+';return {publicMosqueId,publicMosqueProjection,publicMosqueMarkup}')(
 ['kind','operatingStatus','region','commune','city','quarter','capacity','jumuah','mosqueActivities'],l=>l[0],k=>k,s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])),x=>x.region||'',x=>[['Type',x.kind||'']],(k,v)=>/^[-\d.]+, [-\d.]+$/.test(v)?null:'gps',s=>s.split(',').map(Number),false);
const row={id:'synthetic-1',status:'verified',name:'Synthetic mosque',region:'Bamako',code:'TEST-M-001',kind:'Friday mosque',gps:'12.6, -8.0',phone:'PRIVATE_PHONE',notes:'PRIVATE_NOTES',imam:'PRIVATE_IMAM',members:{president:{name:'PRIVATE_NAME'}},deputyImam:'PRIVATE_DEPUTY',createdBy:'PRIVATE_USER'};
let n=0;function check(label,fn){fn();n++;console.log('PASS '+label)}
check('verified projection explicit allowlist',()=>{const x=h.publicMosqueProjection(row);assert.equal(x.name,row.name);assert.equal(x.code,row.code);for(const k of ['phone','notes','imam','members','deputyImam','createdBy'])assert.ok(!Object.hasOwn(x,k))});
check('pending not public',()=>assert.equal(h.publicMosqueProjection({...row,status:'pending'}),null));
check('unknown status not public',()=>assert.equal(h.publicMosqueProjection({...row,status:'other'}),null));
check('missing record',()=>assert.equal(h.publicMosqueProjection(null),null));
check('malformed id denied',()=>{for(const id of ['', 'a/b','a\nb','x'.repeat(1501)])assert.equal(h.publicMosqueId(id),false)});
check('legacy id accepted',()=>assert.equal(h.publicMosqueId('synthetic-1'),true));
check('unknown array values stripped',()=>assert.deepEqual(h.publicMosqueProjection({...row,mosqueActivities:['test',{private:'secret'}]}).mosqueActivities,['test']));
check('public markup has identity and map',()=>{const s=h.publicMosqueMarkup(h.publicMosqueProjection(row));assert.ok(s.includes('TEST-M-001')&&s.includes('https://www.google.com/maps?q=12.6,-8'));assert.ok(!s.includes('PRIVATE_'))});
check('invalid GPS not linked',()=>assert.ok(!h.publicMosqueMarkup(h.publicMosqueProjection({...row,gps:'invalid'})).includes('google.com/maps')));
check('HTML escaped',()=>assert.ok(h.publicMosqueMarkup(h.publicMosqueProjection({...row,name:'<script>test</script>'})).includes('&lt;script&gt;')));
check('direct public route before auth gate',()=>assert.ok(app.includes('if(view.startsWith("i/mosques/")&&store){renderPublicMosque(view.slice(10));return}')));
check('server only and no pending writes',()=>assert.ok(app.includes('F.getDocFromServer(F.doc(fs,"mosques",id))')&&app.includes('snap.metadata.fromCache||snap.metadata.hasPendingWrites')));
check('stale async response cannot change route',()=>assert.ok(app.includes('publicMosqueRequest!==request||view!==route')));
check('manual revalidation',()=>assert.ok(app.includes('$("#publicMosqueRefresh").onclick=()=>renderPublicMosque(id,true)')));
check('old hash route preserved',()=>assert.ok(app.includes('base+"#i/"+c+"/"+encodeURIComponent(id)')));
check('malformed hash handled',()=>assert.ok(app.includes('catch(e){view="home"}')));
check('no new public collection',()=>assert.ok(!app.includes('F.collection(fs,"mosque_public")')));
console.log(n+' public mosque checks passed');
const lib=fs.readFileSync(path.join(__dirname,'..','lib','qrcode.js'),'utf8'),context=vm.createContext({});
vm.runInContext(lib,context);
const qr=context.qrcode(0,'M'),url='https://csm-mali.github.io/csm-dalil/#i/mosques/synthetic-1';qr.addData(url);qr.make();
const scale=8,margin=4,size=(qr.getModuleCount()+2*margin)*scale,rgba=new Uint8ClampedArray(size*size*4).fill(255);
for(let y=0;y<qr.getModuleCount();y++)for(let x=0;x<qr.getModuleCount();x++)if(qr.isDark(y,x))for(let dy=0;dy<scale;dy++)for(let dx=0;dx<scale;dx++){const i=4*((y+margin)*scale*size+dy*size+(x+margin)*scale+dx);rgba[i]=rgba[i+1]=rgba[i+2]=0}
const decoded=require('jsqr')(rgba,size,size);assert.ok(decoded);assert.equal(decoded.data,url);
console.log('PASS independent QR image decoding: exact existing URL');
