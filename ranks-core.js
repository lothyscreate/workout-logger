(function(root){
  'use strict';
  const D=root.WorkoutDomain||(typeof require==='function'?require('./gym-core.js'):null);
  const R=root.RecoveryDomain||(typeof require==='function'?require('./recovery-core.js'):null);
  const DAY=86400000, KG=0.45359237;
  const tiers=['Iron','Bronze','Silver','Gold','Platinum','Diamond'];
  const xpThresholds=[0,100,300,600,1000,1600], percentileThresholds=[0,20,50,80,90,99];
  // Numeric reference facts, not reproduced tables or an integration with Strength Level's private API.
  // Clark, Latella & van den Hoek (2026), doi:10.1186/s13102-026-02195-6, Tables 2–3.
  // Ratios at P20, P50, P80, P90; age bands deliberately match that study.
  const community={
    'M|12-17':{n:17253,squat:[1.37,1.71,2.08,2.29],bench:[.97,1.18,1.42,1.55],deadlift:[1.69,2.04,2.43,2.66]},
    'M|18-35':{n:37875,squat:[1.40,1.77,2.17,2.40],bench:[1.06,1.30,1.55,1.69],deadlift:[1.70,2.12,2.55,2.78]},
    'M|36-59':{n:8419,squat:[1.24,1.57,1.92,2.13],bench:[.97,1.21,1.45,1.59],deadlift:[1.49,1.88,2.27,2.50]},
    'M|60-79':{n:910,squat:[1.07,1.38,1.79,1.97],bench:[.87,1.10,1.32,1.44],deadlift:[1.34,1.70,2.07,2.30]},
    'F|12-17':{n:1110,squat:[1.02,1.35,1.73,1.93],bench:[.60,.79,1.00,1.13],deadlift:[1.23,1.59,1.99,2.23]},
    'F|18-35':{n:6200,squat:[.98,1.30,1.67,1.89],bench:[.59,.77,.99,1.11],deadlift:[1.21,1.58,1.99,2.22]},
    'F|36-59':{n:2831,squat:[.84,1.13,1.47,1.66],bench:[.55,.72,.90,1.02],deadlift:[1.08,1.43,1.83,2.04]},
    'F|60-79':{n:294,squat:[.74,.99,1.26,1.45],bench:[.51,.64,.82,.92],deadlift:[1.03,1.35,1.65,1.82]}
  };
  const band=(age,bands)=>bands.find(([lo,hi])=>age>=lo&&age<hi+1)?.join('-')||null;
  function settings(raw={}){raw=raw||{};return {...raw,source:['gravitus','community','tested','all'].includes(raw.source)?raw.source:'gravitus',sex:['profile','M','F','Mx'].includes(raw.sex)?raw.sex:'profile',confirmations:raw.confirmations||{},matches:raw.matches||{},updatedAt:raw.updatedAt||null};}
  function mergeSettings(a,b){a=settings(a);b=settings(b);const stamp=v=>Date.parse(v?.updatedAt||'')||0;const main=stamp(b)>stamp(a)?b:a;const out={...main};for(const field of ['confirmations','matches']){out[field]={...a[field]};for(const [key,value] of Object.entries(b[field]))if(!out[field][key]||stamp(value)>stamp(out[field][key]))out[field][key]=value;}return out;}
  function tier(value,thresholds=xpThresholds){let index=0;for(let i=1;i<thresholds.length;i++)if(value>=thresholds[i])index=i;return {index,name:tiers[index],floor:thresholds[index],next:thresholds[index+1]??null,progress:index===thresholds.length-1?100:Math.max(0,Math.min(100,(value-thresholds[index])/(thresholds[index+1]-thresholds[index])*100))};}
  function standardLift(ex){
    const name=String(ex.name||'').trim().toLowerCase().replace(/[-_]/g,' ').replace(/\s+/g,' ');
    if(D.unilateral(ex)||/machine|smith|cable|dumbbell|\bdb\b|band|assisted|lever|hammer/.test(`${name} ${String(ex.equipment||'').toLowerCase()}`))return null;
    if(/^(barbell |flat barbell |flat )?bench press$/.test(name))return 'bench';
    if(/^(barbell |barbell back |back )?squat$/.test(name))return 'squat';
    if(/^(barbell |conventional |sumo |conventional barbell |sumo barbell )?deadlift$/.test(name))return 'deadlift';
    return null;
  }
  function estimate(set){const weight=Number(set?.weight),reps=Number(set?.reps);if(!Number.isFinite(weight)||weight<=0||!Number.isInteger(reps)||reps<1||reps>10)return null;return reps===1?weight:weight*(1+reps/30);}
  function series(sessions,gym,now=Date.now()){
    const groups=new Map();
    for(const session of D.sessionsAt(sessions,gym).filter(s=>s.finishedAt&&D.timestamp(s)<=now).sort((a,b)=>D.timestamp(a)-D.timestamp(b))){
      for(const ex of session.exercises||[])for(const side of D.unilateral(ex)?['left','right']:[null]){
        if(!String(ex.name||'').trim())continue;
        const key=JSON.stringify([D.exerciseKey(ex),side]);
        if(!groups.has(key))groups.set(key,{key,gymId:D.gymId(gym),exercise:ex,side,points:[],observations:[],dates:new Set(),followupDates:new Set()});
        const group=groups.get(key), entries=(ex.sets||[]).map(set=>({entry:side?set[side]||{}:set,pain:set.recovery}));
        const logged=entries.filter(({entry})=>Number(entry.reps)>0||Number(entry.holdSeconds)>0);
        if(!logged.length)continue;
        const day=new Date(D.timestamp(session)).toLocaleDateString('en-CA');group.dates.add(day);
        if(R.number(session.recovery?.nextMorning)!==null&&['yes','no'].includes(session.recovery?.returned24)&&Date.parse(session.recovery.nextMorningRecordedAt||'')>=D.timestamp(session)+8*3600000)group.followupDates.add(day);
        group.exercise=ex;
        group.observations.push(...logged.map(p=>({...p,date:session.finishedAt,timestamp:D.timestamp(session),sessionId:session.id,exercise:ex,session})));
        const best=logged.map(({entry,pain})=>({entry,pain,estimate:estimate(entry)})).filter(x=>x.estimate!==null).sort((a,b)=>b.estimate-a.estimate)[0];
        if(best)group.points.push({...best,date:session.finishedAt,timestamp:D.timestamp(session),sessionId:session.id,exercise:ex,session});
      }
    }
    return [...groups.values()].filter(g=>g.dates.size>0).map(g=>{
      const xp=g.dates.size*20+g.followupDates.size*10, best=[...g.points].sort((a,b)=>b.estimate-a.estimate)[0]||null;
      const recent=g.points.filter(p=>p.timestamp>=now-90*DAY), current=[...recent].sort((a,b)=>b.estimate-a.estimate)[0]||null;
      return {...g,xp,days:g.dates.size,checkins:g.followupDates.size,tier:tier(xp),best,current,latest:g.points.at(-1)||null,baseline:g.points[0]||null};
    }).sort((a,b)=>b.xp-a.xp||a.exercise.name.localeCompare(b.exercise.name));
  }
  function percentile(value,quantiles,ps){
    if(value<quantiles[0])return {low:0,high:ps[0],label:`Below P${ps[0]}`};
    if(value>quantiles.at(-1))return {low:ps.at(-1),high:100,label:`P${ps.at(-1)}+`};
    const equal=quantiles.map((q,i)=>Math.abs(q-value)<1e-8?i:-1).filter(i=>i>=0);
    if(equal.length){const low=ps[equal[0]],high=ps[equal.at(-1)];return {low,high,label:low===high?`P${low}`:`P${low}–P${high}`};}
    for(let i=1;i<quantiles.length;i++)if(value<quantiles[i])return {low:ps[i-1],high:ps[i],label:`P${ps[i-1]}–P${ps[i]}`};
    return null;
  }
  function comparison(group,profile,config,reference,source=config.source,now=Date.now()){
    if(source==='gravitus'||!standardLift(group.exercise)){
      const gym=root.GymRankDomain||(typeof require==='function'?require('./gym-ranks-core.js'):null);
      return gym?gym.comparison(group,profile,config,now):{available:false,source:'gravitus',reason:'Exercise reference data could not be loaded. Reload the app.'};
    }
    const lift=standardLift(group.exercise), s=settings(config), sex=s.sex==='profile'?({male:'M',female:'F'}[profile.gender]||null):s.sex;
    const weight=Number(profile.weight)*(profile.weightUnit==='kg'?1:KG),age=Number(profile.age);
    const problem=reason=>({available:false,reason,source,lift});
    if(!lift)return problem('No calibrated database match for this variation or machine. Your personal rank still progresses at this exact setup.');
    if(!Number.isFinite(weight)||weight<=0||!Number.isFinite(age)||age<12||age>100||!sex)return problem('Add your current bodyweight, age and comparison category to unlock database ranks.');
    if(D.unit(group.exercise)==='unspecified')return problem('Set the correct load unit in the original workout before comparing.');
    if(!s.confirmations[group.key]?.confirmed)return problem('Confirm a standard free-barbell lift and total bar + plates below.');
    const candidates=group.points.filter(p=>p.timestamp>=now-90*DAY && p.timestamp<=now && standardLift(p.exercise)===lift && !p.exercise.recovery?.rehabId && (R.number(p.exercise.recovery?.rom,100)===null||Number(p.exercise.recovery.rom)===100) && R.action(p.pain).level<=0 && !R.symptomStatus(p.session,{}).aggravated);
    const point=[...candidates].sort((a,b)=>b.estimate-a.estimate)[0];
    if(!point)return problem('No eligible standard-range set from the last 90 days. Log normal working sets; a maximum attempt is not needed.');
    const kg=point.estimate*(D.unit(group.exercise)==='kg'?1:KG);
    let cohort, ageBand,quantiles,ps,detail;
    if(source==='community'){
      ageBand=band(age,[[12,17],[18,35],[36,59],[60,79]]);cohort=community[`${sex}|${ageBand}`];
      if(!cohort)return problem('This published community sample has no matching age/category cohort. Try the competition reference if available.');
      quantiles=cohort[lift].map(v=>v*weight);ps=[20,50,80,90];detail=`${sex} · age ${ageBand} · e1RM/bodyweight · ${cohort.n.toLocaleString()} submissions`;
    }else{
      ageBand=band(age,reference?.filters?.ageBands||[]);const weightBin=Math.floor(weight/10)*10;
      cohort=reference?.cohorts?.[`${source}|${sex}|${ageBand}|${weightBin}|${lift}`];
      if(!cohort)return problem('Fewer than 50 eligible lifters, or no matching cohort, in this age/bodyweight/category band. No percentile is assigned.');
      quantiles=cohort.q;ps=Array.from({length:99},(_,i)=>i+1);detail=`${sex} · age ${ageBand} · ${weightBin}–<${weightBin+10} kg · ${cohort.n.toLocaleString()} lifters`;
    }
    const p=percentile(kg,quantiles,ps),rank=tier(p.low,percentileThresholds),nextP=rank.next;
    const nextIndex=nextP===null?-1:ps.indexOf(nextP), nextKg=nextIndex>=0?quantiles[nextIndex]:null;
    return {available:true,source,lift,point,kg,ratio:kg/weight,ageBand,cohort:detail,n:cohort.n,percentile:p,tier:rank,nextKg};
  }
  function blocked(group,sessions,active,config,now=Date.now()){
    const c=R.settings(config);
    const current=D.gymId(active?.gymId)===group.gymId?active?.exercises?.find(ex=>D.exerciseKey(ex)===D.exerciseKey(group.exercise)):null;
    const assessment=R.assess([...sessions,...(active?[active]:[])],current?active:{id:'rank-preview',gymId:group.gymId,startedAt:new Date(now).toISOString(),recovery:{episodeId:R.episode(c).id}},current||{...group.exercise,sets:[]},c);
    if(group.exercise.recovery?.rehabId)return {blocked:true,reason:'Rehabilitation: earn consistency XP; no strength target or max testing.'};
    if(assessment.classification==='High concern')return {blocked:true,reason:'Shoulder symptoms take priority. Strength milestones are paused; logging and check-in XP stay available.'};
    if(c.enabled && assessment.loading!==false && !assessment.canProgress)return {blocked:true,reason:'Recovery mode: establish repeated tolerance before chasing strength milestones. Your earned XP stays.'};
    return {blocked:false,reason:''};
  }
  const api={KG,tiers,xpThresholds,percentileThresholds,community,settings,mergeSettings,tier,standardLift,estimate,series,percentile,comparison,blocked};root.RankDomain=api;
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(globalThis);
