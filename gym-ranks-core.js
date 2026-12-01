(function(root){
  'use strict';
  const D=root.WorkoutDomain||(typeof require==='function'?require('./gym-core.js'):null);
  const R=root.RecoveryDomain||(typeof require==='function'?require('./recovery-core.js'):null);
  const K=root.RankDomain||(typeof require==='function'?require('./ranks-core.js'):null);
  const reference=root.GymReference||(typeof require==='function'?require('./gym-reference.js'):null);
  const DAY=86400000, ps=[5,20,50,80,90,99];
  const normalize=value=>String(value||'').toLowerCase().replace(/\bdb\b/g,'dumbbell').replace(/\bbb\b/g,'barbell').replace(/\btriceps\b/g,'tricep').replace(/\bbiceps\b/g,'bicep').replace(/\bdumbbells\b/g,'dumbbell').replace(/\bcurls\b/g,'curl').replace(/\braises\b/g,'raise').replace(/\bextensions\b/g,'extension').replace(/\bpresses\b/g,'press').replace(/[^a-z0-9]+/g,' ').trim();
  const aliases={
    'barbell bench press':'bench-press','flat bench press':'bench-press','flat barbell bench press':'bench-press',
    'barbell squat':'squat','back squat':'squat','barbell back squat':'squat','conventional deadlift':'deadlift','barbell deadlift':'deadlift',
    'barbell overhead press':'overhead-press','military press':'overhead-press','standing barbell press':'overhead-press',
    'barbell rdl':'romanian-deadlift','rdl':'romanian-deadlift','dumbbell romanian deadlift':'dumbbell-rdl',
    'bent over barbell row':'barbell-row','barbell bent over row':'barbell-row',
    'incline dumbbell bench press':'incline-dumbbell-press','flat dumbbell bench press':'dumbbell-bench-press',
    'seated dumbbell shoulder press':'dumbbell-shoulder-press','dumbbell overhead press':'dumbbell-shoulder-press',
    'dumbbell bicep curl':'dumbbell-curl','alternating dumbbell curl':'dumbbell-curl','dumbbell hammer curl':'hammer-curl',
    'dumbbell incline curl':'incline-dumbbell-curl','incline curl':'incline-dumbbell-curl',
    'ez curl':'ez-bar-curl','ez bar bicep curl':'ez-bar-curl','barbell bicep curl':'barbell-curl',
    'machine bicep curl':'bicep-curl-machine','machine curl':'bicep-curl-machine',
    'tricep pushdown':'pushdown','cable tricep pushdown':'pushdown','tricep cable pushdown':'pushdown',
    'rope tricep pushdown':'rope-pushdown','tricep rope pushdown':'rope-pushdown',
    'overhead cable tricep extension':'overhead-tricep-cable-extension','overhead rope tricep extension':'overhead-tricep-rope-extension',
    'lat pull down':'lat-pulldown','cable lat pulldown':'lat-pulldown','wide grip lat pulldown':'lat-pulldown',
    'seated cable row':'seated-row','cable row':'seated-row','low cable row':'seated-row',
    'machine chest press':'chest-press-machine','chest press':'chest-press-machine','machine shoulder press':'shoulder-press-machine',
    'machine lateral raise':'lateral-raise-machine','cable lateral raise':'lateral-raise-cable',
    'single arm cable lateral raise':'one-arm-cable-lateral-raise','single arm dumbbell row':'one-arm-dumbbell-row','dumbbell row':'one-arm-dumbbell-row',
    'pec fly':'pec-deck','pec deck fly':'pec-deck','chest fly machine':'machine-fly','machine chest fly':'machine-fly',
    'reverse pec deck':'rear-delt-machine','reverse fly machine':'rear-delt-machine','rear delt fly machine':'rear-delt-machine',
    'leg extension machine':'leg-extension','leg curl seated':'seated-leg-curl','leg curl lying':'lying-leg-curl',
    'hip abduction':'seated-hip-abduction','hip adduction':'seated-hip-adduction',
    '45 degree leg press':'leg-press','horizontal leg press':'seated-leg-press','smith squat':'smith-machine-squat',
    'cable crunch':'kneeling-cable-crunch','ab crunch machine':'abdominal-crunch-machine',
    'dumbbell lunge':'walking-dumbbell-lunge','dumbbell walking lunge':'walking-dumbbell-lunge'
  };
  function equipment(entry){
    const id=entry.id||'';
    if(id.includes('smith'))return 'smith';
    if(entry.basis==='per-hand'||/dumbbell|hammer-curl|arnold-press|goblet-squat|seated-lateral-raise/.test(id))return 'dumbbell';
    if(/cable|pushdown|pulldown|face-pull|^seated-row$|wide-grip-seated-row/.test(id))return 'cable';
    if(/machine|leg-press|leg-extension|leg-curl|pec-deck|hack-squat|pendulum|hip-abduction|hip-adduction|calf-press|seated-calf/.test(id))return 'machine';
    return 'barbell';
  }
  const catalog=Object.entries(reference?.entries||{}).map(([id,e])=>({...e,id})).sort((a,b)=>a.name.localeCompare(b.name));
  const byId=Object.fromEntries(catalog.map(e=>[e.id,e]));
  const names=Object.fromEntries(catalog.map(e=>[normalize(e.id),e.id]));
  function mappingKey(group){return JSON.stringify([group.gymId,group.key]);}
  function compatible(ex,entry){
    const eq=normalize(ex.equipment),kind=equipment(entry);
    if(/smith/.test(eq)&&kind!=='smith')return false;
    if(/dumbbell/.test(eq)&&kind!=='dumbbell')return false;
    if(/barbell|\bez bar\b/.test(eq)&&kind!=='barbell')return false;
    if(/machine/.test(eq)&&!['machine','smith','cable'].includes(kind))return false;
    if(/cable/.test(eq)&&kind!=='cable')return false;
    if(D.unilateral(ex)&&entry.basis!=='per-hand'&&!/one-arm|single-arm|single-leg|one-legged|bayesian/.test(entry.id))return false;
    return true;
  }
  function match(group,config={}){
    const saved=K.settings(config).matches[mappingKey(group)];
    if(saved?.exerciseId==='none')return {entry:null,saved,manual:true};
    if(saved?.exerciseId&&byId[saved.exerciseId])return {entry:byId[saved.exerciseId],saved,manual:true};
    const name=normalize(group.exercise.name),eq=normalize(group.exercise.equipment);
    let id=names[name]||aliases[name];
    // A generic curl / press is ambiguous. Equipment may supply an exact named variation.
    if(!id){for(const prefix of ['dumbbell','barbell','cable'])if(eq.includes(prefix)){id=names[`${prefix} ${name}`]||aliases[`${prefix} ${name}`];if(id)break;}}
    const entry=byId[id];
    return {entry:entry&&compatible(group.exercise,entry)?entry:null,saved:saved||{},manual:false};
  }
  // Match Gravitus's capped Brzycki estimate, without inferring effort/RIR.
  function estimate(set){const w=Number(set?.weight),r=Number(set?.reps);if(!Number.isFinite(w)||w<=0||!Number.isInteger(r)||r<1||r>100)return null;return w*36/(37-Math.min(r,10));}
  function comparison(group,profile,config,now=Date.now()){
    const matched=match(group,config),entry=matched.entry,s=K.settings(config);
    const problem=reason=>({available:false,reason,source:'gravitus',entry});
    if(group.exercise.recovery?.rehabId)return problem('Rehabilitation exercises are not strength tests. Recovery milestones remain available.');
    if(!entry)return problem('Choose the matching database exercise below. No strength score is invented for an unmatched movement.');
    if(!compatible(group.exercise,entry))return problem('This database exercise uses a different equipment or arm/leg setup. Choose the matching variation.');
    const sex=s.sex==='profile'?({male:'M',female:'F'}[profile.gender]||null):s.sex;
    if(!['M','F'].includes(sex))return problem('Choose a male or female reference category to use this source; it publishes no other categories.');
    if(D.unit(group.exercise)==='unspecified')return problem('Set this exercise’s load unit before comparing.');
    const weight=Number(profile.weight)*(profile.weightUnit==='kg'?1:K.KG),scale=entry.basis==='per-hand'&&matched.saved?.loadBasis==='pair'&&!group.side?0.5:1;
    const unitFactor=D.unit(group.exercise)==='lb'?K.KG:1;
    const candidates=(group.observations||group.points).filter(p=>p.timestamp>=now-90*DAY&&p.timestamp<=now&&!p.exercise.recovery?.rehabId&&(R.number(p.exercise.recovery?.rom,100)===null||Number(p.exercise.recovery.rom)===100)&&R.action(p.pain).level<=0&&!R.symptomStatus(p.session,{}).aggravated)
      .map(p=>({...p,gymEstimate:estimate(p.entry)})).filter(p=>p.gymEstimate!==null).sort((a,b)=>b.gymEstimate-a.gymEstimate);
    const point=candidates[0];
    if(!point)return problem('No eligible load-and-repetition set in the last 90 days. Reduced-range recovery and symptom-aggravating sets are excluded.');
    const kg=point.gymEstimate*unitFactor*scale;
    let quantiles,percentiles,cohort,n,adjustment,interpolated=false,url=entry.url;
    const rows=entry.bodyweightRows?.[sex];
    if(rows?.length&&Number.isFinite(weight)&&weight>0){
      const pounds=weight/K.KG,row=[...rows].sort((a,b)=>Math.abs(a.bodyweight_lb-pounds)-Math.abs(b.bodyweight_lb-pounds)||a.bodyweight_lb-b.bodyweight_lb)[0];
      quantiles=['beginner','novice','intermediate','advanced','elite'].map(k=>row[k]*K.KG);percentiles=[5,20,50,80,95];n=row.n;interpolated=row.source!=='data';url=entry.standardsUrl;
      cohort=`${sex} · nearest ${row.bodyweight_lb} lb bodyweight bracket · ${n.toLocaleString()} lifters${interpolated?' · source-modelled thresholds':''}`;
      adjustment='Bodyweight bracket matched; age is not adjusted. End brackets pool out-of-range bodyweights.';
    }else{
      const data=entry.cohorts?.[sex];
      if(!data)return problem('The source has no published comparison for this exercise and category.');
      quantiles=ps.map(p=>data.q10[p]/.75*K.KG);percentiles=ps;n=data.n;
      cohort=`${sex} · all bodyweights and ages · ${n.toLocaleString()} lifters`;
      adjustment='This exercise’s published data is not adjusted for bodyweight or age.';
    }
    const p=K.percentile(kg,quantiles,percentiles),rank=K.tier(p.low,K.percentileThresholds),next=rank.next===null?-1:percentiles.findIndex(x=>x>=rank.next),nextKg=next<0?null:quantiles[next];
    // Rank progress is measured in load between source milestones, never in logging XP.
    const floorIndex=percentiles.findLastIndex(x=>x<=rank.floor),floor=floorIndex<0?0:quantiles[floorIndex];
    const progress=nextKg===null?100:Math.max(0,Math.min(100,(kg-floor)/(nextKg-floor||1)*100));
    return {available:true,source:'gravitus',entry,point,kg,ratio:Number.isFinite(weight)&&weight>0?kg/weight:null,cohort,n,percentile:p,tier:{...rank,progress},nextKg,url,adjustment,interpolated,
      basis:entry.basis,loadScale:scale,machine:['machine','cable','smith'].includes(equipment(entry)),highReps:Number(point.entry.reps)>10};
  }
  const api={catalog,byId,normalize,equipment,mappingKey,compatible,match,estimate,comparison};root.GymRankDomain=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(globalThis);
