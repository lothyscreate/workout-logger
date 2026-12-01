const test=require('node:test'),assert=require('node:assert/strict');
const K=require('../ranks-core.js'),D=require('../gym-core.js'),reference=require('../strength-reference.js');
const now=Date.now(),day=86400000;
const ex=(change={})=>({id:'e',name:'Bench Press',equipment:'Barbell',loadUnit:'kg',trackingMode:'bilateral',sets:[{weight:80,reps:5,rir:2}],...change});
const session=(ago=2,change={})=>({id:'s'+ago,gymId:'apartment',title:'Push',startedAt:new Date(now-ago*day-3600000).toISOString(),finishedAt:new Date(now-ago*day).toISOString(),exercises:[ex()],...change});
const profile={weight:80,weightUnit:'kg',age:25,gender:'male'};
const group=()=>K.series([session()],'apartment',now)[0];
const confirmed=g=>K.settings({confirmations:{[g.key]:{confirmed:true}}});
test('only standard free-barbell lifts match; machines and variations never borrow a bench/squat percentile',()=>{
  for(const name of ['Bench Press','Barbell bench press','Flat Barbell Bench Press'])assert.equal(K.standardLift(ex({name})),'bench');
  for(const name of ['Incline bench press','Dumbbell bench press','Smith bench press','Chest Press','Front squat','Romanian deadlift','Rack pull','Hack squat','Leg press'])assert.equal(K.standardLift(ex({name})),null,name);
  assert.equal(K.standardLift(ex({name:'Squat'})),'squat');assert.equal(K.standardLift(ex({name:'Sumo deadlift'})),'deadlift');
  assert.equal(K.standardLift(ex({equipment:'Machine A'})),null);
});
test('personal ranks cover timed/bodyweight lifts and keep gyms, equipment and arms separate',()=>{
  const logs=[session(2),session(1,{gymId:'university'}),session(3,{exercises:[ex({equipment:'Other'}),ex({name:'Push-up',sets:[{weight:0,reps:10}]}),ex({name:'Isometric external rotations',sets:[{holdSeconds:20}]}),ex({name:'Curl',trackingMode:'unilateral',sets:[{left:{weight:5,reps:10},right:{weight:10,reps:10}}]})]})];
  const groups=K.series(logs,'apartment',now);assert.equal(groups.length,6);assert.equal(groups.find(g=>g.exercise.name==='Push-up').xp,20);
  assert.equal(groups.find(g=>g.exercise.name==='Isometric external rotations').xp,20);
  assert.notEqual(groups.find(g=>g.side==='left').best.estimate,groups.find(g=>g.side==='right').best.estimate);
});
test('XP rewards dates and honest followups, never extra sets, load or painful effort',()=>{
  const first=session(2), repeat=session(2,{id:'again',exercises:[ex({sets:[{weight:300,reps:1,recovery:{pain:9}}]})]});
  assert.equal(K.series([first,repeat],'apartment',now)[0].xp,20);
  repeat.recovery={nextMorning:9,returned24:'no',nextMorningRecordedAt:new Date(now-day).toISOString()};
  assert.equal(K.series([first,repeat],'apartment',now)[0].xp,30);
  assert.equal(K.tier(100).name,'Bronze');assert.equal(K.tier(1600).name,'Diamond');
});
test('unlogged placeholders and future records cannot earn a rank or collection slot',()=>{
  assert.equal(K.series([session(2,{exercises:[ex({sets:[{weight:'',reps:''}]})]}),session(-1)],'apartment',now).length,0);
});
test('benchmark estimates retain true singles and exclude high-rep, invalid and stale sets',()=>{
  assert.equal(K.estimate({weight:100,reps:1}),100);assert.ok(Math.abs(K.estimate({weight:100,reps:10})-100*4/3)<1e-9);
  for(const reps of [0,11,1.5,Infinity])assert.equal(K.estimate({weight:100,reps}),null);
  const g=K.series([session(100)],'apartment',now)[0];assert.equal(K.comparison(g,profile,confirmed(g),reference,'community',now).available,false);
});
test('profile, unit and technique confirmation are required; kilograms and pounds agree',()=>{
  const g=group();assert.equal(K.comparison(g,profile,K.settings(),reference,'community',now).available,false);
  assert.equal(K.comparison(g,{...profile,age:''},confirmed(g),reference,'community',now).available,false);
  const a=K.comparison(g,profile,confirmed(g),reference,'community',now);
  const b=K.comparison(g,{...profile,weight:80/K.KG,weightUnit:'lb'},confirmed(g),reference,'community',now);
  assert.equal(a.percentile.label,b.percentile.label);assert.equal(a.n,37875);
  const lb=K.series([session(2,{exercises:[ex({loadUnit:'lb',sets:[{weight:80/K.KG,reps:5}]})]})],'apartment',now)[0];
  assert.equal(K.comparison(lb,profile,confirmed(lb),reference,'community',now).percentile.label,a.percentile.label);
  const unknown={...g,exercise:{...g.exercise,loadUnit:'unspecified'}};assert.equal(K.comparison(unknown,profile,confirmed(unknown),reference,'tested',now).available,false);
});
test('actual bundled cohorts contain monotone quantiles and no small or individual records',()=>{
  assert.equal(reference.rowsScanned,4079444);assert.equal(reference.eligibleMeetEntries,1424441);
  assert.ok(Object.keys(reference.cohorts).length>900);
  for(const cohort of Object.values(reference.cohorts)){assert.ok(cohort.n>=50);assert.equal(cohort.q.length,99);for(let i=1;i<99;i++)assert.ok(cohort.q[i]>=cohort.q[i-1]);assert.deepEqual(Object.keys(cohort).sort(),['n','q']);}
  const g=group(),out=K.comparison(g,profile,confirmed(g),reference,'tested',now);assert.equal(out.available,true);assert.match(out.cohort,/80–<90 kg/);
  assert.equal(K.comparison(g,{...profile,weight:249,age:99,gender:'other'},{...confirmed(g),sex:'Mx'},reference,'tested',now).available,false);
});
test('ties and published tails show bands without invented precise percentiles',()=>{
  assert.deepEqual(K.percentile(10,[10,10,20],[20,50,80]),{low:20,high:50,label:'P20–P50'});
  assert.equal(K.percentile(5,[10,20],[20,50]).label,'Below P20');assert.equal(K.percentile(30,[10,20],[20,50]).label,'P50+');
  assert.equal(K.percentile(15,[10,20],[20,50]).label,'P20–P50');
  assert.equal(K.tier(90,K.percentileThresholds).name,'Platinum');
});
test('reduced-range and aggravated sets cannot establish external ranks, and rehab never gets load quests',()=>{
  const g=K.series([session(2,{exercises:[ex({recovery:{rom:60}})]})],'apartment',now)[0];
  assert.equal(K.comparison(g,profile,confirmed(g),reference,'community',now).available,false);
  const painful=K.series([session(2,{exercises:[ex({sets:[{weight:80,reps:5,recovery:{pain:7}}]})]})],'apartment',now)[0];
  assert.equal(K.comparison(painful,profile,confirmed(painful),reference,'community',now).available,false);
  const rehab={...g,exercise:{...g.exercise,recovery:{rehabId:'band-er'}}};assert.equal(K.blocked(rehab,[],null,{},now).blocked,true);
  assert.equal(K.blocked(group(),[session()],null,{enabled:true},now).blocked,true);
});
