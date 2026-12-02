'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const app=fs.readFileSync(path.join(__dirname,'..','app.js'),'utf8');
const start=app.indexOf('const mapFilters='),end=app.indexOf('const mapAllowPending=',start);
assert.ok(start>=0&&end>start);
const h=new Function(app.slice(start,end)+';return {mapText,mapGps,mapFilterRows,mapDistance,mapNearest}')();
const fixtures=[
 {c:'mosques',x:{id:'m1',name:'مسجد أم القرى',name_fr:'Mosquée Oumou',code:'BKO-M-0004',region:'باماكو',commune:'6',quarter:'سيراكورو',status:'verified',gps:'12.6, -8.0',phone:'SECRET_PHONE',notes:'SECRET_NOTE'}},
 {c:'mosques',x:{id:'m2',name:'مسجد تجريبي',region:'كوليكورو',commune:'كاتي',quarter:'الحي الثاني',status:'pending',gps:'13, -8'}},
 {c:'schools',x:{id:'s1',name:'École fictive',region:'باماكو',commune:'6',quarter:'سيراكورو',status:'verified'}},
 {c:'centers',x:{id:'c1',name:'Centre fictif',region:'كوليكورو',commune:'كاتي',status:'verified',gps:'13.1, -8.2'}},
 {c:'duat',x:{id:'person',name:'Private individual',status:'verified',gps:'12.6,-8'}}];
const f={category:'',region:'',commune:'',quarter:'',query:'',status:'verified'};
const ids=(patch={},allow=false)=>h.mapFilterRows(fixtures,{...f,...patch},allow).map(r=>r.x.id);
let n=0;function check(label,fn){fn();n++;console.log('PASS '+label)}
check('default verified institutional records',()=>assert.deepEqual(ids(),['m1','s1','c1']));
check('guest cannot opt into pending',()=>assert.deepEqual(ids({status:'all'}),['m1','s1','c1']));
check('authorized all records',()=>assert.deepEqual(ids({status:'all'},true),['m1','m2','s1','c1']));
check('individuals never mapped',()=>assert.deepEqual(ids({category:'duat',status:'all'},true),[]));
check('category',()=>assert.deepEqual(ids({category:'mosques'}),['m1']));
check('region',()=>assert.deepEqual(ids({region:'كوليكورو'}),['c1']));
check('commune',()=>assert.deepEqual(ids({commune:'6'}),['m1','s1']));
check('quarter',()=>assert.deepEqual(ids({quarter:'سيراكورو'}),['m1','s1']));
check('combined filters',()=>assert.deepEqual(ids({category:'schools',region:'باماكو',commune:'6',quarter:'سيراكورو'}),['s1']));
check('Arabic diacritic search',()=>assert.deepEqual(ids({query:'أُمّ القُرَى'}),['m1']));
check('French accent-insensitive search',()=>assert.deepEqual(ids({query:'ecole'}),['s1']));
check('stored ID search',()=>assert.deepEqual(ids({query:'bko-m-0004'}),['m1']));
check('search excludes phone',()=>assert.deepEqual(ids({query:'SECRET_PHONE'}),[]));
check('search excludes notes',()=>assert.deepEqual(ids({query:'SECRET_NOTE'}),[]));
check('translated location search',()=>assert.deepEqual(h.mapFilterRows(fixtures,{...f,query:'Bamako'},false,v=>v==='باماكو'?'Bamako':v).map(r=>r.x.id),['m1','s1']));
for(const [v,g] of [['12.6, -8.0',[12.6,-8]],['12.6، -8',[12.6,-8]],['12.6 -8',[12.6,-8]],['0, -8',[0,-8]],['0,0',null],['91,0',null],['0,181',null],['text 12, -8',null],['12,-8 trailing',null],['',null],[null,null],['NaN, -8',null]])check('GPS '+String(v),()=>assert.deepEqual(h.mapGps(v),g));
check('zero distance',()=>assert.equal(h.mapDistance([12,-8],[12,-8]),0));
check('one degree latitude',()=>assert.ok(Math.abs(h.mapDistance([0,0],[1,0])-111.195)<0.01));
check('antipodal distance finite',()=>assert.ok(Number.isFinite(h.mapDistance([0,0],[0,180]))));
check('nearest ignores missing GPS',()=>assert.deepEqual(h.mapNearest(h.mapFilterRows(fixtures,f),[12.6,-8]).map(r=>r.x.id),['m1','c1']));
check('nearest max ten',()=>assert.equal(h.mapNearest(Array.from({length:15},(_,i)=>({c:'mosques',x:{id:i,gps:'12.6,-8'}})),[12.6,-8]).length,10));
check('existing QR route used',()=>assert.ok(app.includes('const mapHash=(c,id)=>"#i/"+c+"/"+encodeURIComponent(id)')));
check('async route and geolocation guard',()=>assert.ok(app.includes('mapEpoch===epoch&&el.isConnected')&&app.includes('mapNearEpoch===epoch&&box.isConnected')));
check('list works before tiles',()=>assert.ok(app.includes('mapRenderResults();\n try{loadCss')));
check('straight line disclosed',()=>assert.ok(app.includes('المسافة بخط مستقيم وليست مسافة الطريق')));
const dirs=JSON.parse(app.match(/const DIRECTORATES=(\[[^\n;]+\]);/)[1]);
const choices=new Function(app.slice(app.indexOf('function mapCommuneChoices('),app.indexOf('function mapOptions('))+';return mapCommuneChoices')();
check('all eight organizational communes even without data',()=>assert.deepEqual(choices('مقاطعة باماكو',[],dirs),dirs));
check('Kalaban Coro and Moribabougou N’Gabacoro retained',()=>{assert.ok(dirs.includes('مديرية كالابان كورو'));assert.ok(dirs.includes('مديرية موريبابوغو وانغاباكورو'))});
check('duplicate communes removed',()=>assert.equal(choices('مقاطعة باماكو',[dirs[0]],dirs).length,8));
console.log(n+' national map checks passed');
