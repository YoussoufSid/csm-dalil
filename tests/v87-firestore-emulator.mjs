// Run ONLY with a local Firestore emulator and synthetic data.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { doc, setDoc, getDoc, updateDoc, collection, getDocs, query, where } from 'firebase/firestore';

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
  assert.equal(count,32);
  console.log(count+' emulator assertions passed');
} finally { await env.cleanup(); }
