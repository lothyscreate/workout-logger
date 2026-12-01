const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../recovery-core.js');
const config = R.settings({enabled:true});
const now = Date.parse('2026-12-01T12:00:00Z');
const iso = t=>new Date(t).toISOString();
const ex = (overrides={})=>({id:'ex',name:'Chest Press',equipment:'Machine A',loadUnit:'lb',trackingMode:'bilateral',recovery:{rom:70,grip:'neutral'},sets:[{id:'set',weight:20,reps:12,rir:4,recovery:{pain:0}}],...overrides});
const session = (day, overrides={})=>({id:'w'+day,gymId:'apartment',startedAt:iso(now-day*R.DAY-3600000),finishedAt:iso(now-day*R.DAY),recovery:{episodeId:'shoulder-initial',before:0,after:0,nextMorning:0,nextMorningRecordedAt:iso(now-(day-1)*R.DAY),returned24:'yes'},exercises:[ex()],...overrides});
const current = {id:'current',gymId:'apartment',startedAt:iso(now),recovery:{episodeId:'shoulder-initial'}};
const history = [session(2),session(5),session(8)];

test('all default pain boundaries and warning symptoms override even zero pain',()=>{
  for(let pain=0;pain<=10;pain++)assert.equal(R.action({pain},config).level,pain<3?0:pain<5?1:pain<7?2:3);
  for(const flag of R.flags)assert.equal(R.action({pain:0,flags:[flag]},config).level,3);
  assert.equal(R.action({pain:0,sensation:'sharp'},config).level,3);
  assert.equal(R.action({},config).level,-1);
  assert.equal(R.action({pain:'bad'},config).level,-1);
  assert.equal(R.action({pain:'',fatigue:true},config).level,-1);
});
test('stricter thresholds cannot relax defaults or bypass warning symptoms',()=>{
  assert.equal(R.action({pain:2},{stop:2}).level,1);
  assert.equal(R.action({pain:3},{stop:9}).level,1);
  assert.equal(R.action({pain:7},{severe:10}).level,3);
});
test('previously aggravating movement names prompt caution, not permanent danger',()=>{
  for(const name of ['Overhead shoulder press','Machine lateral raise','Chest press','Overhead triceps extension','Deep dips','Upright rows','Behind-the-neck pulldown']) {
    assert.equal(R.assess([],current,ex({name,sets:[]}),config).classification,'Moderate concern',name);
  }
  const result=R.assess(history,current,ex({sets:[]}),config);
  assert.equal(result.classification,'Low concern');
  assert.equal(result.canProgress,true);
  assert.equal(R.assess([],current,ex({name:'Mystery machine',sets:[]}),config).classification,'Insufficient personal data');
});
test('shoulder increases require full followups, a recorded range and repeatable tolerance',()=>{
  for(const field of ['before','after','nextMorning','returned24','nextMorningRecordedAt']) {
    const sessions=structuredClone(history);delete sessions[0].recovery[field];
    assert.equal(R.assess(sessions,current,ex({sets:[]}),config).canProgress,false,field);
  }
  assert.equal(R.assess(history,current,ex({sets:[],recovery:{grip:'neutral'}}),config).canProgress,false);
  assert.equal(R.assess(history,current,ex({sets:[]}),{...config,toleratedSessions:4}).canProgress,false);
  const missingPain=structuredClone(history);delete missingPain[0].exercises[0].sets[0].recovery;
  assert.equal(R.assess(missingPain,current,ex({sets:[]}),config).streak,0);
  const premature=structuredClone(history);premature[0].recovery.nextMorningRecordedAt=premature[0].finishedAt;
  assert.equal(R.assess(premature,current,ex({sets:[]}),config).canProgress,false);
});
test('gym, equipment, units, episode and time isolate tolerance',()=>{
  const variants=[{gymId:'university'},{recovery:{episodeId:'new'}},{startedAt:iso(now-7*R.DAY)},{id:'w2'}];
  for(const change of variants)assert.equal(R.assess(history,{...current,...change},ex({sets:[]}),config).canProgress,false);
  for(const change of [{equipment:'Other'},{loadUnit:'kg'},{trackingMode:'unilateral'}])assert.equal(R.assess(history,current,ex({...change,sets:[]}),config).canProgress,false);
  assert.equal(R.assess([session(40),session(45),session(50)],current,ex({sets:[]}),config).streak,0);
});
test('higher load or changed range/grip requires re-establishing tolerance',()=>{
  for(const change of [{sets:[{weight:25,reps:10,recovery:{pain:0}}]},{recovery:{rom:90,grip:'neutral'}},{recovery:{rom:70,grip:'wide'}}]) {
    const result=R.assess(history,current,ex(change),config);assert.equal(result.canProgress,false);assert.equal(result.classification,'Moderate concern');
  }
  const altered=structuredClone(history);altered[1].exercises[0].recovery.rom=40;
  assert.equal(R.assess(altered,current,ex({sets:[]}),config).streak,1);
});
test('next-day worsening, abandoned painful sets and warning symptoms block progression',()=>{
  const worse=structuredClone(history);worse[0].recovery.nextMorning=2;
  assert.equal(R.assess(worse,current,ex({sets:[]}),config).classification,'High concern');
  const abandoned=structuredClone(history);abandoned[0].exercises[0].sets.push({reps:'',recovery:{pain:0,flags:['instability']}});
  assert.equal(R.assess(abandoned,current,ex({sets:[]}),config).canProgress,false);
  assert.equal(R.tolerated({session:abandoned[0],exercise:abandoned[0].exercises[0]},config),false);
  assert.match(R.assess(history,current,ex({sets:[{recovery:{pain:4}}]}),config).recommendation,/No PR/);
});
test('unaffected lower-body guidance remains available while upper-body symptoms flare',()=>{
  const bad=structuredClone(current);bad.recovery.before=6;
  const leg=R.assess(history,bad,ex({name:'Leg extension',sets:[]}),config);
  assert.match(leg.recommendation,/normal hypertrophy/);
  const reported=R.assess(history,bad,ex({name:'Leg extension',sets:[{reps:10,recovery:{pain:5}}]}),config);
  assert.equal(reported.classification,'High concern');
});
test('dashboard excludes missing pain, separates gyms, counts real rehab work and stopped sets',()=>{
  const one=session(2,{kind:'rehabilitation',exercises:[ex({recovery:{rehabId:'iso-er'},sets:[{holdSeconds:20,recovery:{pain:0}}]})]});
  const blank=session(3,{kind:'rehabilitation',recovery:{episodeId:'shoulder-initial',warmup:{'band-er':true}},exercises:[ex({sets:[{reps:'',recovery:{pain:null}}]})]});
  const other=session(4,{gymId:'university'});
  const stopped=session(5,{exercises:[ex({sets:[{reps:'',recovery:{pain:6}}]})]});
  const d=R.dashboard([one,blank,other,stopped,session(40)],config,'apartment',14,now);
  assert.equal(d.all.length,4);assert.equal(d.rehabCount,1);assert.equal(d.atGym.length,3);
  assert.equal(d.daily.filter(x=>x.mean===null).length,1);
  assert.equal(d.exercises.find(x=>x.rows.some(r=>r.pain===6)).flares,1);
  assert.equal(R.dashboard([blank],config,'apartment',7,now).average,null);
});
test('return phases require function, professional guidance, current review and stage-specific exposures',()=>{
  const rehab=history.map(s=>({...s,kind:'rehabilitation',exercises:[ex({recovery:{rehabId:'band-er',rom:70}})]}));
  let settings=R.settings({...config,episodes:[{...config.episodes[0],criteria:{function:true,control:true,capacity:true,guidance:true},reviewedAt:iso(now)}]});
  assert.equal(R.returnCriteria(rehab,settings,'apartment',now).eligible,true);
  settings.episodes[0].criteria.guidance=false;
  assert.equal(R.returnCriteria(rehab,settings,'apartment',now).eligible,false);
  settings.episodes[0].criteria.guidance=true;settings.episodes[0].phase=1;settings.episodes[0].phaseStartedAt=iso(now-1*R.DAY);
  assert.equal(R.returnCriteria(history,settings,'apartment',now).eligible,false);
  settings.episodes[0].phase=3;assert.equal(R.returnCriteria(history,settings,'apartment',now).eligible,false);
});
test('episode merge preserves independent episodes and latest settings',()=>{
  const a=R.settings({updatedAt:iso(now-1000),episodes:[{id:'a',side:'right',label:'A',updatedAt:iso(now-1000)}]});
  const b=R.settings({enabled:true,updatedAt:iso(now),episodes:[{id:'b',side:'left',label:'B',updatedAt:iso(now)}]});
  const merged=R.mergeSettings(a,b);assert.equal(merged.enabled,true);assert.equal(merged.episodes.length,2);assert.equal(merged.activeEpisodeId,'b');
});
test('new load tolerance must repeat on each unilateral side; planned load is checked before reps',()=>{
  const changed=structuredClone(history);changed[0].exercises[0].sets[0].weight=25;
  assert.equal(R.assess(changed,current,ex({sets:[]}),config).streak,1);
  assert.equal(R.assess(history,current,ex({sets:[{weight:25,reps:''}]}),config).classification,'Moderate concern');
  const armEx=ex({trackingMode:'unilateral',sets:[{left:{weight:30,reps:10},right:{weight:10,reps:10},recovery:{pain:0}}]});
  const armHistory=history.map(s=>({...s,exercises:[structuredClone(armEx)]}));
  armEx.sets[0].right.weight=15;
  assert.equal(R.assess(armHistory,current,armEx,config).canProgress,false);
});
test('behind-neck pulldown alternatives preserve pulling targets and rehab effort never targets failure',()=>{
  assert.match(R.substitutions(ex({name:'Behind-the-neck pulldown'}))[0][0],/row/);
  const rehab=ex({recovery:{rehabId:'band-er'},sets:[{weight:5,reps:10,rir:'0-1',recovery:{pain:0}}]});
  assert.match(R.assess([],current,rehab,config).recommendation,/close to failure/);
});
test('return advancement is blocked by recent symptoms at either gym and in an active workout',()=>{
  const rehab=history.map(s=>({...s,kind:'rehabilitation',exercises:[ex({recovery:{rehabId:'band-er',rom:70}})]}));
  const settings=R.settings({...config,episodes:[{...config.episodes[0],criteria:{function:true,control:true,capacity:true,guidance:true},reviewedAt:iso(now)}]});
  const flare=session(1,{gymId:'university',recovery:{episodeId:'shoulder-initial',before:5}});
  assert.equal(R.returnCriteria([...rehab,flare],settings,'apartment',now).eligible,false);
  const active={...current,recovery:{episodeId:'shoulder-initial',flags:['numbness']}};
  assert.equal(R.returnCriteria([...rehab,active],settings,'apartment',now).eligible,false);
});
