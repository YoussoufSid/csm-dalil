// Run ONLY with a local Firestore emulator and synthetic data.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { doc, setDoc, getDoc, updateDoc, deleteDoc, collection, getDocs, query, where } from 'firebase/firestore';

const host = process.env.FIRESTORE_EMULATOR_HOST;
if (!host || !/^(127\.0\.0\.1|localhost):\d+$/.test(host)) throw new Error('Local emulator required');
const env = await initializeTestEnvironment({
  projectId: 'demo-csm-v87',
  firestore: { rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8') }
});
const B = 'مقاطعة باماكو', A = 'المديرية الأولى', C = 'المديرية الثانية', K = 'كوليكورو';
const profile = (role, region=B, commune=A, more={})=>({role,region,commune,...more});
const record = (region=B,commune=A,status='pending',createdBy='delegate')=>({name:'Synthetic mosque',region,commune,status,createdBy});
const as = uid => env.authenticatedContext(uid, {email:uid+'@example.invalid',email_verified:true}).firestore();
const guest = env.unauthenticatedContext().firestore();
let count=0;
async function test(label, ok, promise){
  await (ok ? assertSucceeds(promise) : assertFails(promise));
  count++; console.log('PASS '+label);
}
try {
  await env.withSecurityRulesDisabled(async ctx=>{
    const db=ctx.firestore();
    for(const [uid,p] of Object.entries({
      delegate:profile('contributor'), supervisor:profile('regadmin'),
      noDirectorate:profile('contributor',B,''), supervisorNoDirectorate:profile('regadmin',B,''),
      regionSupervisor:profile('regadmin',K,''), viewer:profile('viewer'),
      pending:profile('pending'), suspended:profile('regadmin',B,A,{suspended:true,adminCommittee:true}),
      committee:profile('viewer',B,A,{adminCommittee:true}), admin:profile('admin')
    })) await setDoc(doc(db,'users',uid),p);
    for(const [id,r] of Object.entries({own:record(),other:record(B,C),regional:record(K,'X'),verified:record(B,A,'verified')}))
      await setDoc(doc(db,'mosques',id),r);
    await setDoc(doc(db,'offices','own'),record());
    await setDoc(doc(db,'offices','other'),record(B,C));
    await setDoc(doc(db,'reports','own'),{region:B,commune:A,status:'new',text:'Synthetic report'});
    await setDoc(doc(db,'contacts','mosques__own'),{phone:'00000000',cat:'mosques',ref:'own'});
  });
  const d=as('delegate'),s=as('supervisor'),a=as('admin'),v=as('viewer'),p=as('pending');
  const m=(db,id)=>doc(db,'mosques',id);
  await test('delegate create own directorate',true,setDoc(m(d,'newOwn'),record()));
  await test('delegate create outside directorate',false,setDoc(m(d,'newOther'),record(B,C)));
  await test('delegate cannot forge creator',false,setDoc(m(d,'forged'),record(B,A,'pending','admin')));
  await test('delegate edit own',true,updateDoc(m(d,'own'),{name:'Edited'}));
  await test('delegate edit other',false,updateDoc(m(d,'other'),{name:'Denied'}));
  await test('delegate cannot approve',false,updateDoc(m(d,'own'),{status:'verified',verifiedBy:'delegate'}));
  await test('delegate cannot move record',false,updateDoc(m(d,'own'),{commune:C}));
  await test('supervisor approves own',true,updateDoc(m(s,'own'),{status:'verified',verifiedBy:'supervisor'}));
  await test('supervisor cannot approve other',false,updateDoc(m(s,'other'),{status:'verified'}));
  await test('unassigned delegate cannot add',false,setDoc(m(as('noDirectorate'),'unassigned'),record(B,A,'pending','noDirectorate')));
  await test('unassigned supervisor cannot edit',false,updateDoc(m(as('supervisorNoDirectorate'),'own'),{name:'Denied'}));
  await test('regional supervisor edits region',true,updateDoc(m(as('regionSupervisor'),'regional'),{name:'Edited'}));
  await test('regional supervisor cannot edit Bamako',false,updateDoc(m(as('regionSupervisor'),'own'),{name:'Denied'}));
  await test('admin can edit all directorates',true,updateDoc(m(a,'other'),{name:'Edited'}));
  await test('viewer cannot write',false,updateDoc(m(v,'own'),{name:'Denied'}));
  await test('pending cannot read unverified',false,getDoc(m(p,'other')));
  await test('guest reads verified',true,getDoc(m(guest,'verified')));
  await test('guest cannot read unverified',false,getDoc(m(guest,'other')));
  await test('guest verified query',true,getDocs(query(collection(guest,'mosques'),where('status','==','verified'))));
  await test('guest unfiltered query denied',false,getDocs(collection(guest,'mosques')));
  await test('suspended committee cannot read office',false,getDoc(doc(as('suspended'),'offices','own')));
  await test('active committee can read office',true,getDoc(doc(as('committee'),'offices','other')));
  await test('committee cannot edit office',false,updateDoc(doc(as('committee'),'offices','own'),{name:'Denied'}));
  await test('supervisor can read own office',true,getDoc(doc(s,'offices','own')));
  await test('supervisor cannot read other office',false,getDoc(doc(s,'offices','other')));
  await test('supervisor can handle own report',true,updateDoc(doc(s,'reports','own'),{status:'done'}));
  await test('supervisor cannot move report',false,updateDoc(doc(s,'reports','own'),{commune:C}));
  await test('admin reads private contact',true,getDoc(doc(a,'contacts','mosques__own')));
  await test('viewer cannot read private contact',false,getDoc(doc(v,'contacts','mosques__own')));
  await test('delegate cannot read private contact',false,getDoc(doc(d,'contacts','mosques__own')));
  await test('viewer cannot promote self',false,updateDoc(doc(v,'users','viewer'),{role:'admin'}));
  await test('admin cannot grant admin role',false,updateDoc(doc(a,'users','viewer'),{role:'admin'}));
  // All private fixtures are synthetic; no personal data.
  const pm=(db,id='own')=>doc(db,'mosque_admin',id);
  const roles=['president','secretary','treasurer','media','externalRelations','other1','other2','other3'];
  const members=Object.fromEntries(roles.map(k=>[k,{name:'',phone:'',title:''}]));
  members.president={name:'Fictional member',phone:'00000000',title:''};
  const privateRow={deputyImam:'Fictional deputy',members,revision:1,updatedBy:'admin',updatedAt:'2026-12-02T00:00:00.000Z'};
  await test('admin creates separate profile',true,setDoc(pm(a),privateRow));
  await test('admin reads profile',true,getDoc(pm(a)));
  await test('guest cannot read private profile',false,getDoc(pm(guest)));
  await test('viewer cannot read private profile',false,getDoc(pm(v)));
  await test('delegate cannot read private profile',false,getDoc(pm(d)));
  await test('supervisor cannot read private profile',false,getDoc(pm(s)));
  await test('pending cannot read private profile',false,getDoc(pm(p)));
  await test('suspended supervisor cannot read private profile',false,getDoc(pm(as('suspended'))));
  await test('committee observer cannot read private profile',false,getDoc(pm(as('committee'))));
  await test('admin list denied',false,getDocs(collection(a,'mosque_admin')));
  await test('delegate cannot write private profile',false,updateDoc(pm(d),{revision:2,updatedBy:'delegate'}));
  await test('supervisor cannot write private profile',false,updateDoc(pm(s),{revision:2,updatedBy:'supervisor'}));
  await test('admin cannot create orphan profile',false,setDoc(pm(a,'absent'),privateRow));
  await test('admin cannot forge updater',false,updateDoc(pm(a),{revision:2,updatedBy:'other'}));
  await test('admin cannot skip revision',false,updateDoc(pm(a),{revision:3}));
  await test('admin cannot reuse revision',false,updateDoc(pm(a),{deputyImam:'stale'}));
  await test('reject unknown document field',false,updateDoc(pm(a),{revision:2,extra:'invalid'}));
  await test('reject unknown committee role',false,updateDoc(pm(a),{revision:2,'members.extra':{name:'',phone:'',title:''}}));
  await test('reject long phone',false,updateDoc(pm(a),{revision:2,'members.president.phone':'0'.repeat(41)}));
  await test('reject nonstring name',false,updateDoc(pm(a),{revision:2,'members.president.name':42}));
  await test('admin updates next revision',true,updateDoc(pm(a),{revision:2,deputyImam:'Fictional edited deputy'}));
  await test('admin cannot delete before retention decision',false,deleteDoc(pm(a)));
  await test('public mosque remains independent',true,getDoc(m(guest,'verified')));
  const pub=await getDoc(m(a,'own'));assert.equal(pub.data().deputyImam,undefined);assert.equal(pub.data().members,undefined);
  assert.equal(count,55);
  console.log(count+' emulator assertions passed');
} finally { await env.cleanup(); }
