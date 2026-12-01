const test=require('node:test'),assert=require('node:assert/strict');
const K=require('../ranks-core.js'),G=require('../gym-ranks-core.js'),data=require('../gym-reference.js');
const now=Date.now(),day=86400000,profile={weight:80,weightUnit:'kg',age:25,gender:'male'};
function group(change={},ago=2,gym='apartment'){
  const ex={name:'Dumbbell Curl',equipment:'Dumbbells',loadUnit:'lb',sets:[{weight:35,reps:10}],...change};
  return K.series([{id:'s'+ago,gymId:gym,finishedAt:new Date(now-ago*day).toISOString(),exercises:[ex]}],gym,now)[0];
}
const compare=(g,p=profile,s={})=>G.comparison(g,p,K.settings(s),now);
test('all 101 references retain monotone numeric aggregates and exact provenance; no lifter records',()=>{
  assert.equal(G.catalog.length,101);
  for(const entry of G.catalog){
    assert.ok(entry.url.startsWith('https://gravitus.com/'));assert.ok(['total','per-hand','added'].includes(entry.basis));
    for(const c of Object.values(entry.cohorts)){assert.ok(c.n>0);assert.equal(c.q10.length,101);assert.deepEqual(Object.keys(c).sort(),['n','q10']);assert.ok(c.q10.every((x,i,a)=>x>=0&&(!i||x>=a[i-1])));}
  }
  assert.equal(data.entries['dumbbell-curl'].cohorts.M.n,21003);
  assert.equal(data.entries['dumbbell-curl'].cohorts.F.n,4020);
});
test('dumbbells, cables and machines get actual performance ranks, independent of logging XP',()=>{
  for(const [name,equipment,id] of [['Dumbbell Curl','Dumbbells','dumbbell-curl'],['Machine Lateral Raises','Machine','lateral-raise-machine'],['Lat Pulldown','Cable','lat-pulldown'],['Chest Press','Machine','chest-press-machine'],['Seated Leg Curl','Machine','seated-leg-curl'],['Leg Extension','Machine','leg-extension']]){
    const g=group({name,equipment}),r=compare(g);assert.equal(r.available,true,name);assert.equal(r.entry.id,id);assert.equal(r.source,'gravitus');
  }
  const weak=compare(group({sets:[{weight:15,reps:10}]})),strong=compare(group({sets:[{weight:65,reps:10}]}));
  assert.ok(strong.tier.index>weak.tier.index);assert.equal(group().xp,20);
});
test('Brzycki comparison uses the source 10-rep scale, not raw curves as 1RM',()=>{
  const g=group({sets:[{weight:33.1,reps:10}]}),r=compare(g);
  assert.ok(Math.abs(r.kg-33.1*4/3*K.KG)<1e-8);assert.equal(r.percentile.low,50);assert.equal(r.tier.name,'Silver');
  assert.equal(G.estimate({weight:100,reps:1}),100);assert.equal(G.estimate({weight:100,reps:15}),G.estimate({weight:100,reps:10}));
  assert.equal(compare(group({sets:[{weight:35,reps:15}]})).highReps,true);
  for(const reps of [0,-1,1.5,101,Infinity])assert.equal(G.estimate({weight:10,reps}),null);
});
test('kg, lb and combined-dumbbell logging agree; unilateral loads are never halved',()=>{
  const a=compare(group()),b=compare(group({loadUnit:'kg',sets:[{weight:35*K.KG,reps:10}]}));assert.equal(a.percentile.label,b.percentile.label);
  const pair=group({sets:[{weight:70,reps:10}]}),config={matches:{[G.mappingKey(pair)]:{loadBasis:'pair'}}};
  assert.equal(compare(pair,profile,config).kg,a.kg);
  const unilateral=group({trackingMode:'unilateral',sets:[{left:{weight:35,reps:10},right:{weight:45,reps:10}}]});
  assert.equal(compare(unilateral,profile,{matches:{[G.mappingKey(unilateral)]:{loadBasis:'pair'}}}).kg,a.kg);
});
test('published adjustments are explicit, missing demographics are not fabricated',()=>{
  const curl=compare(group());assert.match(curl.adjustment,/not adjusted for bodyweight or age/);
  assert.equal(curl.percentile.label,compare(group(),{...profile,weight:120,age:70}).percentile.label);
  const bench=compare(group({name:'Bench Press',equipment:'Barbell',sets:[{weight:225,reps:1}]}));
  assert.match(bench.cohort,/180 lb bodyweight bracket/);assert.match(bench.adjustment,/age is not adjusted/);
  assert.equal(compare(group(),{...profile,gender:'other'}).available,false);
  assert.equal(compare(group({name:'Bayesian Cable Curl',equipment:'Cable'}),{...profile,gender:'female'}).available,false);
  assert.equal(compare(group({loadUnit:'unspecified'})).available,false);
});
test('ambiguous names and mismatched equipment/limbs require a correct database match',()=>{
  for(const change of [{name:'Curl'},{name:'Bicep Curl',equipment:''},{name:'Bench Press',equipment:'Machine'},{name:'Chest Press',equipment:'Dumbbells'},{name:'Leg Extension',equipment:'Machine',trackingMode:'unilateral',sets:[{left:{weight:20,reps:10}}]}]){
    const g=group(change);if(change.name==='Curl')assert.equal(G.match(g).entry.id,'dumbbell-curl');else assert.equal(G.match(g).entry,null,JSON.stringify(change));
  }
  const g=group({name:'My favourite curl',equipment:'Dumbbells'}),key=G.mappingKey(g);
  assert.equal(compare(g).available,false);assert.equal(compare(g,profile,{matches:{[key]:{exerciseId:'hammer-curl'}}}).available,true);
  assert.equal(compare(g,profile,{matches:{[key]:{exerciseId:'leg-press'}}}).available,false);
  assert.equal(compare(group(),profile,{matches:{[G.mappingKey(group())]:{exerciseId:'none'}}}).available,false);
});
test('mapping and load conventions remain isolated by gym and survive concurrent settings merges',()=>{
  const a=group(),b=group({},2,'university');assert.notEqual(G.mappingKey(a),G.mappingKey(b));
  const config={matches:{[G.mappingKey(a)]:{exerciseId:'hammer-curl',updatedAt:'2026-12-01T12:00:00Z'}}};
  assert.equal(G.match(a,config).entry.id,'hammer-curl');assert.equal(G.match(b,config).entry.id,'dumbbell-curl');
  const merged=K.mergeSettings(config,{matches:{[G.mappingKey(b)]:{exerciseId:'none',updatedAt:'2026-12-01T12:01:00Z'}}});
  assert.equal(Object.keys(merged.matches).length,2);
  const reset=K.mergeSettings(merged,{matches:{[G.mappingKey(a)]:{exerciseId:'auto',updatedAt:'2026-12-01T12:02:00Z'}}});
  assert.equal(G.match(a,reset).entry.id,'dumbbell-curl');
});
test('eligible lower sets survive a heavier painful set; recovery and stale records never establish a rank',()=>{
  const r=compare(group({sets:[{weight:100,reps:10,recovery:{pain:5}},{weight:35,reps:10,recovery:{pain:0}}]}));
  assert.equal(r.available,true);assert.equal(r.point.entry.weight,35);
  for(const change of [{recovery:{rehabId:'er'}},{recovery:{rom:70}},{sets:[{weight:35,reps:10,recovery:{sensation:'sharp',pain:0}}]}])assert.equal(compare(group(change)).available,false);
  assert.equal(compare(group({},100)).available,false);
});
test('non-powerlifts fall back to the actual exercise reference, never the squat/bench database',()=>{
  const r=K.comparison(group(),profile,K.settings({source:'tested'}),require('../strength-reference.js'),'tested',now);
  assert.equal(r.source,'gravitus');assert.equal(r.available,true);assert.equal(r.entry.id,'dumbbell-curl');
});
