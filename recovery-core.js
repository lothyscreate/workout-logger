(function (root) {
  'use strict';
  const D = root.WorkoutDomain || (typeof require === 'function' ? require('./gym-core.js') : null);
  const DAY = 86400000;
  const flags = ['sharp', 'painful clicking', 'instability', 'sudden weakness', 'numbness'];
  const phases = ['Rehabilitation tolerance', 'Modified pressing', 'Restore pressing range', 'Conventional pressing'];
  const number = (v, max = 10) => v == null || String(v).trim() === '' || !Number.isFinite(Number(v)) ? null : Math.min(max, Math.max(0, Number(v)));
  const mean = values => { const xs = values.filter(v => v !== null && Number.isFinite(v)); return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null; };
  const library = [
    {id:'band-er', name:'Band external rotations', dose:'2 × 12–15', sets:2, reps:'12–15', muscles:'Infraspinatus and teres minor (rotator cuff)', cues:'Anchor a light band at elbow height. Keep your elbow bent beside your ribs, with a small towel if helpful. Rotate the forearm outward within a comfortable range; return slowly.', mistakes:'Twisting the trunk, letting the elbow drift, or forcing the end range.', alternative:'Gentle isometric external rotation if movement is uncomfortable.'},
    {id:'iso-er', name:'Isometric external rotations', dose:'3 × 20 seconds', sets:3, seconds:20, muscles:'External rotator cuff', cues:'With elbow bent at your side, gently press the back of your hand outward into a wall or your other hand without moving the arm. Breathe normally; use comfortable, submaximal effort.', mistakes:'Maximal straining, breath holding, or pushing through sharp pain.', alternative:'Shorter holds with less pressure; stop if symptoms persist.'},
    {id:'retraction', name:'Scapular retractions', dose:'2 × 15', sets:2, reps:'15', muscles:'Middle trapezius and rhomboids', cues:'With arms supported or relaxed, gently draw shoulder blades toward each other, then release. Keep neck relaxed and ribs still.', mistakes:'Hard pinching, arching the back, or holding shoulder blades rigid during every movement.', alternative:'Very light chest-supported row with a comfortable elbow path.'},
    {id:'serratus', name:'Supine serratus punches', dose:'2 × 12–15', sets:2, reps:'12–15', muscles:'Serratus anterior', cues:'Lie on your back, arm comfortably directed toward the ceiling. With elbow nearly straight, reach upward by moving the shoulder blade around your ribs, then lower with control. Begin without a weight.', mistakes:'Bending the elbow to press, shrugging hard, or using a painful starting position.', alternative:'Supported wall reach at a lower arm angle.'},
    {id:'slide', name:'Wall slides', dose:'2 × 10', sets:2, reps:'10', muscles:'Serratus anterior, lower trapezius; scapular upward rotation', cues:'Rest forearms on a wall or towel. Slide upward only as far as comfortable, allowing shoulder blades to rotate naturally. Keep ribs over pelvis; lower slowly.', mistakes:'Arching to gain height, forcing overhead range, or pinning shoulder blades down.', alternative:'Supported table slides in a comfortable range.'},
    {id:'scaption', name:'Light thumbs-up scaption', dose:'2 × 10–12', sets:2, reps:'10–12', muscles:'Supraspinatus, deltoid and scapular stabilizers', cues:'Raise arms slightly forward of your sides with thumbs up. Start unweighted and stay within a comfortable range; lower slowly. Height is optional, not a target to force.', mistakes:'Heavy loads, swinging, forced elevation, or turning thumbs down.', alternative:'Shorter-range unweighted elevation or supported table slides.'},
    {id:'low-row', name:'Light supported low row', dose:'Optional alternative: 2 × 10–12', sets:2, reps:'10–12', muscles:'Middle/lower trapezius and rhomboids', cues:'Support your chest or use a light band. Keep elbows near your sides and draw them back without forcing the shoulder beyond the torso. Let shoulder blades move naturally on the return.', mistakes:'Shrugging, excessive shoulder extension, or pulling with momentum.', alternative:'Unloaded scapular retractions.'}
  ];
  const sources = [
    ['JOSPT 2025 clinical practice guideline', 'https://pubmed.ncbi.nlm.nih.gov/40165544/', 'Supports individualized active rehabilitation with motor-control and resistance exercise; return decisions also consider function and load tolerance.'],
    ['Scapular exercise systematic review (2024)', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC11065746/', 'Scapular exercise can support rehabilitation; no exercise is a guaranteed solution for an individual shoulder.'],
    ['AAOS shoulder conditioning', 'https://www.orthoinfo.org/bodypart/shoulder/rotator-cuff-and-shoulder-conditioning-program/', 'Exercise technique and clinician-guided conditioning.'],
    ['NHS shoulder exercise guidance', 'https://www.nhsinform.scot/illnesses-and-conditions/muscle-bone-and-joints/arm-shoulder-and-hand-problems-and-conditions/exercises-for-shoulder-problems/', 'Adjust exercise to symptoms and monitor the next morning.'],
    ['NHS: when shoulder symptoms need assessment', 'https://www.nhs.uk/symptoms/shoulder-pain/', 'Escalation guidance for persistent or acute concerning symptoms.']
  ];
  function settings(raw = {}) {
    raw = raw && typeof raw === 'object' ? raw : {};
    const episodes = Array.isArray(raw.episodes) && raw.episodes.length ? raw.episodes : [{id:'shoulder-initial', label:'Right shoulder', side:'right', region:'shoulder', phase:0}];
    return { ...raw, enabled:raw.enabled === true, updatedAt:raw.updatedAt || null,
      stop:Math.max(1, Math.min(3, Number(raw.stop) || 3)), discontinue:Math.max(3, Math.min(5, Number(raw.discontinue) || 5)), severe:Math.max(5, Math.min(7, Number(raw.severe) || 7)),
      toleratedSessions:Math.max(2, Math.min(6, Number(raw.toleratedSessions) || 3)), rehabTarget:raw.rehabTarget === 3 ? 3 : 2,
      episodes:episodes.map(e => ({...e, side:['right','left','both'].includes(e.side) ? e.side : 'right', region:e.region || 'shoulder', phase:Math.max(0,Math.min(3,Number(e.phase)||0)), criteria:e.criteria || {}})),
      activeEpisodeId:episodes.some(e => e.id === raw.activeEpisodeId) ? raw.activeEpisodeId : episodes[0].id };
  }
  const episode = config => config.episodes.find(e => e.id === config.activeEpisodeId) || config.episodes[0];
  function mergeSettings(a, b) {
    a=settings(a); b=settings(b);
    const stamp = x => Date.parse(x.updatedAt || '') || 0;
    const primary = stamp(b) > stamp(a) ? b : a;
    const episodes = new Map();
    for (const e of [...a.episodes, ...b.episodes]) if (!episodes.has(e.id) || stamp(e) > stamp(episodes.get(e.id))) episodes.set(e.id, e);
    return settings({...primary, episodes:[...episodes.values()]});
  }
  function painRecord(raw = {}) {
    raw = raw && typeof raw === 'object' ? raw : {};
    return {...raw, pain:number(raw.pain), flags:Array.isArray(raw.flags) ? raw.flags.filter(f=>flags.includes(f)) : [], sensation:raw.sensation || '', location:raw.location || '', range:raw.range || '', fatigue:raw.fatigue === true};
  }
  function action(record = {}, config = {}) {
    const s=settings(config), r=painRecord(record);
    if (r.flags.length || r.sensation === 'sharp') return {level:3, label:'Stop shoulder loading', text:'Sharp pain, painful clicking, instability, sudden weakness or numbness overrides the score. Stop the provoking activity and seek professional assessment; new weakness or numbness needs prompt medical advice.'};
    if (r.pain === null) return {level:-1,label:'Not recorded',text:'Missing pain data is not evidence of tolerance.'};
    if (r.pain >= s.severe) return {level:3,label:'Stop shoulder loading',text:'Severe reported pain: stop shoulder-loading activity and seek medical assessment as appropriate.'};
    if (r.pain >= s.discontinue) return {level:2,label:'Discontinue this exercise',text:'Do not continue this exercise today. Reduce shoulder workload and review symptoms.'};
    if (r.pain >= s.stop) return {level:1,label:'Stop this set; modify',text:'Stop the current set. Try less resistance or a smaller comfortable range; discontinue if symptoms persist.'};
    return {level:0,label:r.pain === 0 ? 'No pain reported' : 'Monitor closely',text:r.pain === 0 ? 'Keep technique and range consistent; check the next morning too.' : 'Mild discomfort: continue cautiously only if stable, with no warning symptoms.'};
  }
  function characteristics(ex) {
    const n=String(ex.name||'').toLowerCase();
    if (ex.recovery?.rehabId || /external rotation|serratus|wall slide|scapular retraction/.test(n)) return {loads:true, flagged:false, target:'shoulder', reason:'Rehabilitation still loads the shoulder.'};
    if (/leg press|leg extension|leg curl|calf raise|hip (adduction|abduction)|adductor|abductor|belt squat/.test(n)) return {loads:false,flagged:false,target:'lower',reason:'Usually little shoulder demand; positioning can still provoke symptoms.'};
    const overhead=/overhead|shoulder press|military press|arnold press|behind.the.neck/.test(n);
    const chest=/bench|chest press|push.?up|dip|pec|chest fly/.test(n);
    const raise=/lateral raise|upright row|scaption/.test(n);
    const triceps=/tricep|pushdown|skull.?crusher/.test(n);
    const pull=/row|pulldown|pull.?up|chin.?up|face pull|reverse fly/.test(n);
    const loads=overhead||chest||raise||triceps||pull||/curl|deadlift|squat|plank|carry|hang|raise/.test(n);
    return {loads:loads ? true : null, flagged:overhead||chest||/lateral raise|upright row/.test(n), target:triceps?'triceps':chest?'chest':raise?'delts':pull?'back':overhead?'delts':'unknown', reason:overhead?'Elevated-arm loading; establish personal tolerance.':chest?'Pressing or deep shoulder extension may provoke symptoms.':raise?'Elevation angle and resistance matter.':pull?'Grip, support and elbow path change shoulder demand.':'Shoulder loading depends on setup and technique.'};
  }
  function entries(ex) {
    return (ex.sets||[]).flatMap(set => D.unilateral(ex) ? ['left','right'].map(side=>({...set[side], side, recovery:set.recovery, holdSeconds:set.holdSeconds})) : [set]);
  }
  const logged = set => Number(set.reps)>0 || Number(set.holdSeconds)>0;
  const scoredSets = ex => (ex.sets||[]).filter(set => logged(set) || (D.unilateral(ex) && ['left','right'].some(s=>logged(set[s]||{}))));
  const observedSets = ex => (ex.sets||[]).filter(set => scoredSets({...ex,sets:[set]}).length || number(set.recovery?.pain)!==null || painRecord(set.recovery).flags.length || set.recovery?.sensation==='sharp');
  function loadProfile(ex, planned=false) {
    const sets=entries(ex).filter(set=>(planned || logged(set)) && number(set.weight,2000)!==null);
    return (D.unilateral(ex)?['left','right']:[null]).map(side=>{
      const weights=sets.filter(set=>(set.side||null)===side).map(set=>Number(set.weight));
      return weights.length?Math.max(...weights):null;
    });
  }
  function contextSessions(sessions, workout, episodeId, days=30) {
    const end=Date.parse(workout?.startedAt||'') || Date.now();
    return sessions.filter(s => s.id !== workout?.id && s.recovery?.episodeId === episodeId && D.timestamp(s) < end && D.timestamp(s) >= end-days*DAY).sort((a,b)=>D.timestamp(b)-D.timestamp(a));
  }
  function history(sessions, workout, ex, episodeId) {
    return contextSessions(sessions,workout,episodeId).filter(s=>D.gymId(s.gymId)===D.gymId(workout.gymId)).flatMap(session=>{
      const matches=(session.exercises||[]).filter(e=>D.exerciseKey(e)===D.exerciseKey(ex));
      return matches.length ? [{session, exercise:{...matches[0], sets:matches.flatMap(e=>e.sets||[])}}] : [];
    });
  }
  function symptomStatus(session, config) {
    const r=session?.recovery || {};
    const before=number(r.before), after=number(r.after), morning=number(r.nextMorning);
    const check=action({pain:Math.max(...[before,after,morning].filter(v=>v!==null),-1),flags:r.flags},config);
    const aggravated=r.returned24==='no' || (before!==null && ((after!==null && after>before) || (morning!==null && morning>before))) || check.level>0;
    const morningAfterSession=Boolean(session?.finishedAt) && (Date.parse(r.nextMorningRecordedAt||'')||0)>=D.timestamp(session)+8*60*60*1000;
    return {aggravated, severe:check.level===3, complete:before!==null && after!==null && morning!==null && morningAfterSession && r.returned24==='yes', before, after, morning};
  }
  function tolerated(item, config) {
    const sets=scoredSets(item.exercise), symptom=symptomStatus(item.session,config);
    const nearFailure=item.exercise.recovery?.rehabId && entries(item.exercise).some(set=>logged(set) && (String(set.rir??'').match(/\d+(?:\.\d+)?/g)||[]).some(v=>Number(v)<=1));
    return sets.length>0 && !nearFailure && observedSets(item.exercise).every(set=>{const a=action(set.recovery,config); return a.level===0;}) && symptom.complete && !symptom.aggravated;
  }
  function assess(sessions, workout, ex, config) {
    const s=settings(config), ep=episode(s), epId=workout?.recovery?.episodeId || ep.id, traits=characteristics(ex);
    const rows=history(sessions,workout,ex,epId);
    const current=(ex.sets||[]).map(set=>action(set.recovery,s));
    const explicit=ex.recovery?.exposure;
    const loading=traits.flagged || ex.recovery?.rehabId ? true : explicit==='yes' ? true : explicit==='no' ? false : traits.loads;
    const recent=contextSessions(sessions,workout,epId).filter(x=>D.timestamp(x)>=(Date.parse(workout?.startedAt||'')||Date.now())-3*DAY);
    const warning=current.some(a=>a.level===3) || (loading!==false && [workout,...recent].some(x=>symptomStatus(x,s).severe || (x?.exercises||[]).some(e=>(e.sets||[]).some(set=>action(set.recovery,s).level===3))));
    const badNow=current.some(a=>a.level>0);
    const previous=rows[0];
    const lastBad=previous && ((previous.exercise.sets||[]).some(set=>action(set.recovery,s).level>0) || symptomStatus(previous.session,s).aggravated);
    const recentFlare=loading!==false && [workout,...recent].some(x=>symptomStatus(x,s).aggravated);
    let streak=0;
    const setup=e=>JSON.stringify([number(e.recovery?.rom,100),e.recovery?.grip||'',loadProfile(e)]);
    for (const row of rows) { if (!tolerated(row,s) || setup(row.exercise)!==setup(rows[0].exercise)) break; streak++; }
    const planned=loadProfile(ex,true), prior=previous?loadProfile(previous.exercise):[];
    const loadChanged=previous && planned.some((v,i)=>v!==null && v!==prior[i]);
    const increased=previous && (planned.some((v,i)=>v!==null && (prior[i]===null || v>prior[i])) || (number(ex.recovery?.rom,100)!==null && (number(previous.exercise.recovery?.rom,100)===null || Number(ex.recovery.rom)>Number(previous.exercise.recovery.rom))) || (ex.recovery?.grip||'')!==(previous.exercise.recovery?.grip||''));
    const changedRange=previous && (String(ex.recovery?.rom??'')!==String(previous.exercise.recovery?.rom??'') || (ex.recovery?.grip||'')!==(previous.exercise.recovery?.grip||''));
    const completeCurrent=scoredSets(ex).length>0 && scoredSets(ex).every(set=>action(set.recovery,s).level===0);
    const rehabNearFailure=ex.recovery?.rehabId && entries(ex).some(set=>logged(set) && (String(set.rir??'').match(/\d+(?:\.\d+)?/g)||[]).some(v=>Number(v)<=1));
    const canProgress=loading!==null && number(ex.recovery?.rom,100)!==null && streak>=s.toleratedSessions && !warning && !badNow && !lastBad && !recentFlare && !loadChanged && !increased && !changedRange && !rehabNearFailure;
    let classification='Insufficient personal data', reason='Record shoulder pain and next-day response at this gym and setup.';
    if (warning || badNow || lastBad || recentFlare) {classification='High concern'; reason=warning?'Warning symptoms or severe pain: stop shoulder loading and arrange assessment.':badNow?'Current pain calls for stopping or modifying this exercise.':'Recent symptoms worsened; reduce shoulder workload and review the response.';}
    else if (increased || changedRange) {classification='Moderate concern'; reason='Load, grip or range differs from the last exposure. Re-establish tolerance; change only one variable.';}
    else if (streak>=s.toleratedSessions || (loading===false && (completeCurrent || rows.some(row=>tolerated(row,s))))) {classification='Low concern'; reason='Reported tolerance in this context. This is not a guarantee of safety.';}
    else if (traits.flagged || streak>0) {classification='Moderate concern'; reason=traits.flagged?'Initial caution for a previously aggravating movement family. Personal tolerance can change this classification.':'Some tolerance recorded; more complete follow-ups are needed.';}
    let recommendation;
    if (warning) recommendation='Stop shoulder-loading activity. Acute weakness, persistent numbness, inability to move the arm or severe pain warrants prompt medical assessment.';
    else if (badNow || lastBad || recentFlare) recommendation='No PR or load-increase recommendation. Stop/modify as indicated; reduce resistance, range or sets on affected movements and monitor the next morning.';
    else if (loading===false) recommendation='Keep normal hypertrophy progression if this exercise and its setup do not provoke symptoms. Add reps within your planned range, then use a small load increase when all sets meet the target at your intended RIR.';
    else if (loading===null) recommendation='Confirm whether this movement loads your shoulder before applying progression. Missing symptom data cannot establish tolerance.';
    else if (rehabNearFailure) recommendation='Rehabilitation effort is recorded close to failure. Reduce resistance or repetitions on the next set and keep several repetitions in reserve; holds should remain submaximal.';
    else if (canProgress) recommendation=`Eligible to consider one small change: ${{reps:ex.recovery?.rehabId==='iso-er'?'slightly extend a comfortable submaximal hold':'add repetitions within your target range',weight:'use the smallest practical resistance increase',rom:'slightly expand your comfortable range'}[ex.recovery?.variable||'reps']||'add repetitions'}. Keep the other variables stable and re-check the next morning; this is not medical clearance.`;
    else recommendation=`Hold a conservative load and comfortable range with about 3–4 RIR. Record the range used and complete ${s.toleratedSessions} consecutive well-tolerated sessions with before/after and next-day checks before considering an increase.`;
    if (ex.recovery?.rehabId) recommendation+=' Rehabilitation: stay well short of failure, including holds; use submaximal effort.';
    return {classification,reason,recommendation,streak,canProgress,loading,warning,rows,traits};
  }
  function substitutions(ex) {
    const t=characteristics(ex).target;
    const map={
      chest:[['Neutral-grip dumbbell floor press','Chest, triceps','Limit the bottom range with the floor; start lighter.'],['Neutral-grip machine chest press','Chest, triceps','Adjust seat and start position; use only a comfortable arc.'],['Standing cable chest press','Chest, triceps','Try a comfortable cable height and smaller range.']],
      delts:[['Light thumbs-up scaption','Deltoids, cuff','Start unweighted and keep elevation below the provoking range.'],['Single-arm cable lateral raise','Side deltoids','Try a different cable angle, low resistance and shorter range.'],['Landmine press','Anterior deltoid, triceps','An angled press still loads the shoulder; test only if tolerated.']],
      triceps:[['Cable triceps pushdown','Triceps','Keep elbows near the torso; adjust grip and cable position.'],['Single-arm cable triceps extension at side','Triceps','Avoid the overhead position and reduce resistance.']],
      back:[['Chest-supported neutral-grip row','Mid-back, lats, biceps','Support the torso; keep a comfortable elbow path and range.'],['Neutral-grip pulldown to front','Lats, biceps','Avoid behind-neck range; adjust seat, grip and resistance.']],
      shoulder:[['Isometric external rotations','External rotator cuff','Gentle pressure, shorter holds if needed.'],['Supported table slides','Comfortable mobility','Slide only through a comfortable range; not a strengthening equivalent.']],
      unknown:[],lower:[]
    };
    return map[t] || [];
  }
  function dashboard(sessions, config, gym, days=14, now=Date.now()) {
    const s=settings(config), ep=episode(s), cutoff=now-days*DAY;
    const all=sessions.filter(x=>x.recovery?.episodeId===ep.id && D.timestamp(x)>=cutoff && D.timestamp(x)<=now).sort((a,b)=>D.timestamp(a)-D.timestamp(b));
    const atGym=all.filter(x=>D.gymId(x.gymId)===D.gymId(gym));
    const byDay=new Map(), byExercise=new Map();
    for (const session of all) {
      const day=new Date(D.timestamp(session)).toLocaleDateString('en-CA');
      const vals=[number(session.recovery.before),number(session.recovery.after),number(session.recovery.nextMorning),...(session.exercises||[]).flatMap(e=>observedSets(e).map(set=>number(set.recovery?.pain)))].filter(v=>v!==null);
      if (!byDay.has(day)) byDay.set(day,[]);
      byDay.get(day).push(...vals);
    }
    for (const session of atGym) for (const ex of session.exercises||[]) {
      const key=D.exerciseKey(ex), items=observedSets(ex);
      if (!items.length) continue;
      if (!byExercise.has(key)) byExercise.set(key,{key,exercise:ex,rows:[],flareIds:new Set()});
      const group=byExercise.get(key);
      for (const set of items) group.rows.push({date:session.finishedAt||session.startedAt,pain:number(set.recovery?.pain),weight:D.unilateral(ex)?['left','right'].map(side=>`${side}: ${set[side]?.weight||'—'}`).join(' / '):set.weight,reps:D.unilateral(ex)?['left','right'].map(side=>`${side}: ${set[side]?.reps||'—'}`).join(' / '):set.reps,seconds:set.holdSeconds});
      if (items.some(set=>action(set.recovery,s).level>0) || (characteristics(ex).loads!==false && symptomStatus(session,s).aggravated)) group.flareIds.add(session.id);
    }
    const daily=[...byDay].map(([day,values])=>({day,mean:mean(values),count:values.length}));
    const rehab=all.filter(x=>x.kind==='rehabilitation' && (x.exercises||[]).some(e=>e.recovery?.rehabId && scoredSets(e).length));
    return {all,atGym,daily,average:mean(daily.map(d=>d.mean)),rehabCount:rehab.length,rehabTarget:Math.ceil(days/7*s.rehabTarget),
      nextDay:all.filter(x=>number(x.recovery.nextMorning)!==null).map(x=>({session:x,...symptomStatus(x,s)})),
      mobility:all.filter(x=>number(x.recovery.romPercent,100)!==null && x.recovery.mobilityTest).map(x=>({session:x,value:number(x.recovery.romPercent,100),test:x.recovery.mobilityTest})),
      exercises:[...byExercise.values()].map(x=>({...x,mean:mean(x.rows.map(r=>r.pain)),flares:x.flareIds.size}))};
  }
  function returnCriteria(sessions, config, gym, now=Date.now()) {
    const s=settings(config), ep=episode(s), all=sessions.filter(x=>x.recovery?.episodeId===ep.id && D.timestamp(x)<=now && D.timestamp(x)>=now-30*DAY).sort((a,b)=>D.timestamp(b)-D.timestamp(a));
    const relevant=all.filter(x=>D.gymId(x.gymId)===D.gymId(gym));
    const target=ep.phase===0 ? e=>Boolean(e.recovery?.rehabId) : e=>characteristics(e).target==='chest' || /press/i.test(e.name||'');
    const exposures=relevant.filter(x=>x.finishedAt && D.timestamp(x)>=(Date.parse(ep.phaseStartedAt||'')||0) && (x.exercises||[]).some(e=>target(e)&&scoredSets(e).length));
    let count=0;
    for (const session of exposures) {
      if (!(session.exercises||[]).filter(e=>target(e)&&scoredSets(e).length).every(exercise=>tolerated({session,exercise},s))) break;
      count++;
    }
    const criteria=ep.criteria||{}, reviewed=Date.parse(ep.reviewedAt||'')||0;
    const recentWorse=all.some(x=>D.timestamp(x)>now-3*DAY && (symptomStatus(x,s).aggravated || (x.exercises||[]).some(e=>observedSets(e).some(set=>action(set.recovery,s).level>0))));
    const reviewedLatest=exposures.length>0 && reviewed>=D.timestamp(exposures[0]);
    return {count, reviewedLatest, recentWorse, eligible:ep.phase<3 && count>=s.toleratedSessions && reviewedLatest && !recentWorse && ['function','control','capacity','guidance'].every(key=>criteria[key]===true)};
  }
  const api={DAY,flags,phases,number,mean,library,sources,settings,episode,mergeSettings,painRecord,action,characteristics,entries,scoredSets,observedSets,history,symptomStatus,tolerated,assess,substitutions,dashboard,returnCriteria};
  root.RecoveryDomain=api;
  if (typeof module!=='undefined' && module.exports) module.exports=api;
})(globalThis);
