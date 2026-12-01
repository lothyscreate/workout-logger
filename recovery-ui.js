/* Optional recovery UI. Workout, set and episode records remain inside the existing backup/sync payload. */
const recoveryCore = globalThis.RecoveryDomain;
let recoveryDays = 14;
const recoveryDefaultSelection = {'band-er':true,serratus:true,slide:true};

function recoveryEpisode(workout) {
  return state.recovery.episodes.find(e => e.id === workout?.recovery?.episodeId) || recoveryCore.episode(state.recovery);
}
function recoveryVisible(workout) { return state.recovery.enabled || Boolean(workout?.recovery); }
function recoveryAttach(workout) {
  const ep=recoveryCore.episode(state.recovery);
  if (!workout.recovery) workout.recovery = {episodeId:ep.id,side:ep.side,region:ep.region};
  return workout.recovery;
}
function recoveryEpisodeUsed(ep=recoveryEpisode()) {
  return [...state.sessions,state.activeWorkout].some(w=>w?.recovery?.episodeId===ep.id);
}
function rcAttrs(kind, key, scope='', ex='', set='') {
  return `data-rc-kind="${kind}" data-rc-key="${escapeAttribute(key)}" data-rc-scope="${escapeAttribute(scope)}" data-rc-ex="${ex}" data-rc-set="${set}"`;
}
function rcField(label, value, attrs, type='text', extra='') {
  return `<label class="field rc-field"><span>${escapeHtml(label)}</span><input type="${type}" value="${escapeAttribute(value??'')}" ${attrs} ${extra}></label>`;
}
function rcSelect(label, value, attrs, options) {
  return `<label class="field rc-field"><span>${escapeHtml(label)}</span><select ${attrs}>${options.map(([v,l])=>`<option value="${escapeAttribute(v)}" ${String(value??'')===String(v)?'selected':''}>${escapeHtml(l)}</option>`).join('')}</select></label>`;
}
function rcCheckbox(label, checked, attrs) {
  return `<label class="rc-check"><input type="checkbox" ${checked?'checked':''} ${attrs}><span>${escapeHtml(label)}</span></label>`;
}
function rcButton(action,label,extra='',primary=false) { return `<button class="${primary?'button':'ghost-button'}" data-rc-action="${action}" ${extra}>${escapeHtml(label)}</button>`; }
function rcNumber(value,suffix='') { return value==null ? '—' : `${Number(value).toFixed(1).replace(/\.0$/,'')}${suffix}`; }
function rcBadge(assessment) { return `<span class="rc-badge rc-${assessment.classification.split(' ')[0].toLowerCase()}">${escapeHtml(assessment.classification)}</span>`; }
function renderRecoveryEntry() {
  const ep=recoveryEpisode(state.activeWorkout);
  return `<div class="rc-entry"><div><strong>Shoulder recovery</strong><span>${state.recovery.enabled?`${escapeHtml(ep.label)} · ${escapeHtml(recoveryCore.phases[ep.phase])}`:'Optional tracking, preparation and rehabilitation'}</span></div>${rcButton('open','Recovery')}</div>${renderRecoveryPending()}`;
}
function renderRecoveryPending() {
  const ep=recoveryEpisode(), now=Date.now();
  const pending=state.sessions.filter(s=>s.recovery?.episodeId===ep.id && recoveryCore.number(s.recovery.nextMorning)===null && now-domain.timestamp(s)>=8*60*60*1000 && now-domain.timestamp(s)<=3*recoveryCore.DAY).sort((a,b)=>domain.timestamp(b)-domain.timestamp(a));
  if (!pending.length) return '';
  return `<div class="rc-notice"><strong>Next-morning check-in</strong><p>${escapeHtml(pending[0].title)} · ${escapeHtml(domain.gymName(pending[0].gymId))} · ${formatDate(pending[0].finishedAt)}. Record your response; a missing check-in holds shoulder progression.</p>${rcButton('checkin','Record symptoms',`data-rc-id="${escapeAttribute(pending[0].id)}"`)}</div>`;
}
function renderRecoverySession(workout,scope) {
  if (!recoveryVisible(workout)) return '';
  const r=workout.recovery||{}, ep=recoveryEpisode(workout), attrs=key=>rcAttrs('workout',key,scope);
  const morningReady=workout.finishedAt && Date.now()-domain.timestamp(workout)>=8*60*60*1000;
  return `<section class="rc-session">
    <details class="rc-details" ${workout.kind==='rehabilitation'?'open':''}><summary>${escapeHtml(ep.label)} check-in <span class="muted">Before · after · next morning</span></summary>
      <p class="muted">Report shoulder pain, separate from muscle effort or normal soreness. Blank means unknown. Check the next morning and whether symptoms settle to your pre-training baseline within 24 hours.</p>
      <div class="rc-grid">${rcField('Before training · 0–10',r.before,attrs('before'),'number','min="0" max="10" step="1" inputmode="numeric"')}${rcField('After training · 0–10',r.after,attrs('after'),'number','min="0" max="10" step="1" inputmode="numeric"')}${rcField('Next morning · 0–10',r.nextMorning,attrs('nextMorning'),'number',`min="0" max="10" step="1" inputmode="numeric" ${morningReady?'':'disabled'}`)}${rcSelect('Back to baseline within 24 hours?',r.returned24||'',attrs('returned24'),[['','Not yet known'],['yes','Yes'],['no','No']])}</div>
      ${morningReady?'':'<p class="rc-caption">Return the following morning. The app opens that field at least 8 hours after a finished workout; this timing guard is an app rule, not a recovery test.</p>'}
      <div class="rc-flags">${recoveryCore.flags.map(flag=>rcCheckbox(flag,(r.flags||[]).includes(flag),attrs('flag')+` data-rc-flag="${flag}"`)).join('')}</div>
      <div class="rc-grid">${rcField('Pain-free movement being tracked',r.mobilityTest,attrs('mobilityTest'),'text','placeholder="e.g. forward reach, same setup" maxlength="160"')}${rcField('Comfortable range · % of your reference',r.romPercent,attrs('romPercent'),'number','min="0" max="100" inputmode="numeric"')}${rcField('Symptoms / daily function notes',r.notes,attrs('notes'),'text','maxlength="1000" placeholder="Location, sleep, reaching, dressing…"')}</div>
      <p class="muted">Range is a personal estimate, not a clinical measurement. Compare only the same movement and setup; never force a test.</p>
      <div data-rc-session-alert>${renderRecoverySessionAlert(workout)}</div>
    </details>
    ${!workout.finishedAt && workout.kind!=='rehabilitation' ? renderRecoveryWarmup(workout,scope):''}
  </section>`;
}
function renderRecoverySessionAlert(workout) {
  const r=workout.recovery||{}, checks=[r.before,r.after,r.nextMorning].map(v=>recoveryCore.action({pain:v,flags:r.flags},state.recovery));
  const severe=checks.find(a=>a.level===3), symptom=recoveryCore.symptomStatus(workout,state.recovery);
  return severe?`<p class="rc-alert" role="status">${escapeHtml(severe.text)}</p>`:symptom.aggravated?'<p class="rc-alert" role="status">Symptoms increased or did not settle within 24 hours. Reduce affected workload; arrange assessment for repeated flare-ups, worsening weakness or loss of movement.</p>':'';
}
function renderRecoveryWarmup(workout,scope) {
  const done=workout.recovery?.warmup||{};
  return `<details class="rc-details"><summary>Optional shoulder preparation <span class="muted">5–10 min · upper-body days</span></summary>
    <p>Begin with a few minutes of easy movement. Choose 2–3 comfortable drills below: one easy set of 5–8 repetitions, or one gentle 10-second hold. Use little or no resistance and finish fresh. This checklist does not count as rehabilitation strengthening.</p>
    ${recoveryCore.library.slice(0,6).map(e=>`<div class="rc-warmup">${rcCheckbox(e.name,done[e.id]===true,rcAttrs('warmup',e.id,scope))}<details><summary>How</summary><p>${escapeHtml(e.cues)}</p><p class="muted">Avoid: ${escapeHtml(e.mistakes)}</p></details></div>`).join('')}
    <p class="muted">Stop any drill that provokes shoulder symptoms. The dedicated rehabilitation builder uses separate, larger starting prescriptions.</p>
  </details>`;
}
function renderRecoverySet(set,exerciseIndex,setIndex,scope) {
  const workout=workoutForScope(scope);
  if (scope==='template' || !recoveryVisible(workout)) return '';
  const ep=recoveryEpisode(workout), r=recoveryCore.painRecord(set.recovery), a=recoveryCore.action(r,state.recovery), attrs=key=>rcAttrs('set',key,scope,exerciseIndex,setIndex);
  const filled=r.pain!==null || r.flags.length || r.sensation;
  return `<details class="rc-set" ${filled?'open':''}><summary>${escapeHtml(ep.label)} pain <span data-rc-pain-summary>${r.pain===null?'Optional · not recorded':`${r.pain}/10 · ${escapeHtml(a.label)}`}</span></summary>
    <div class="rc-pain-control"><label>${escapeHtml(ep.label)} · set ${setIndex+1}<input aria-label="${escapeAttribute(ep.label)} pain, set ${setIndex+1}" type="range" min="0" max="10" step="1" value="${r.pain??0}" ${attrs('pain')}></label><output>${r.pain===null?'—':r.pain+'/10'}</output>${rcButton('zero-pain','0 · no pain',`data-rc-scope="${escapeAttribute(scope)}" data-rc-ex="${exerciseIndex}" data-rc-set="${setIndex}"`)}${rcButton('clear-pain','Clear',`data-rc-scope="${escapeAttribute(scope)}" data-rc-ex="${exerciseIndex}" data-rc-set="${setIndex}"`)}</div>
    <p class="rc-pain-help muted">The slider records joint/shoulder pain, including during either arm’s work. Touch the slider or select “0 · no pain” to record; its starting position is not a saved score.</p>
    <p class="rc-pain-action ${a.level>0?'rc-alert':'muted'}" role="status">${escapeHtml(a.label)}. ${escapeHtml(a.text)}</p>
    <details><summary>Location, range & warning symptoms</summary><div class="rc-grid">${rcField('Pain location',r.location,attrs('location'),'text','maxlength="160" placeholder="Front / side / back of shoulder"')}${rcField('Painful part of movement',r.range,attrs('range'),'text','maxlength="160" placeholder="e.g. bottom third or above shoulder height"')}${rcSelect('Sensation',r.sensation,attrs('sensation'),[['','Not specified'],['dull','Dull'],['pinching','Pinching'],['aching','Aching'],['sharp','Sharp — stop']])}</div><div class="rc-flags">${recoveryCore.flags.map(flag=>rcCheckbox(flag,r.flags.includes(flag),attrs('flag')+` data-rc-flag="${flag}"`)).join('')}</div>${rcCheckbox('Muscle fatigue / normal effort also present (separate from joint pain)',r.fatigue,attrs('fatigue'))}</details>
  </details>`;
}
function renderRecoveryReadOnlySet(set) {
  if (!set.recovery) return '';
  const r=recoveryCore.painRecord(set.recovery), a=recoveryCore.action(r,state.recovery);
  return `<div class="rc-set"><strong>Shoulder pain: ${r.pain===null?'Not recorded':`${r.pain}/10`}</strong><p class="${a.level>0?'rc-alert':'muted'}">${escapeHtml([a.label,r.location,r.range,r.sensation,...r.flags].filter(Boolean).join(' · '))}</p>${r.fatigue?'<span class="rc-caption">Muscular effort/fatigue also recorded separately</span>':''}</div>`;
}
function renderRecoveryAssessment(ex,index,scope) {
  const workout=workoutForScope(scope);
  if (!recoveryVisible(workout)) return '';
  const a=recoveryCore.assess(state.sessions,workout,ex,state.recovery), r=ex.recovery||{}, attrs=key=>rcAttrs('exercise',key,scope,index);
  const rehab=recoveryCore.library.find(e=>e.id===r.rehabId), alternatives=recoveryCore.substitutions(ex);
  return `<div class="rc-exercise" data-rc-assessment>
    <div class="rc-assessment-live">${renderRecoveryAssessmentLive(a)}</div>
    <details class="rc-exercise-options"><summary>Shoulder setup & alternatives</summary><p class="muted">${escapeHtml(a.traits.reason)} Concern labels are adjustable app heuristics, not injury probabilities or a diagnosis.</p>
      <div class="rc-grid">${rcSelect('Shoulder demand',r.exposure||'auto',attrs('exposure'),[['auto','Estimate from movement'],['yes','Loads my shoulder'],...(!a.traits.flagged&&!r.rehabId?[['no','No meaningful shoulder load']]:[])])}${rcField('Range used · % of consistent reference',r.rom,attrs('rom'),'number','min="0" max="100" inputmode="numeric" placeholder="Unknown"')}${rcField('Grip / angle / configuration',r.grip,attrs('grip'),'text','maxlength="160" placeholder="Neutral grip, seat 3…"')}${rcSelect('Variable to progress next',r.variable||'reps',attrs('variable'),[['reps','Repetitions'],['weight','Resistance'],['rom','Range of motion']])}</div>
      <p>Try one modification at a time: less resistance, a shorter comfortable range, a neutral grip, another cable angle, chest support or an adjusted machine setup. Re-check symptoms; alternatives are not assumed safe.</p>
      ${alternatives.length?alternatives.map((alt,i)=>`<div class="rc-alternative"><div><strong>${escapeHtml(alt[0])}</strong><span>${escapeHtml(alt[1])} · ${escapeHtml(alt[2])}</span></div>${rcButton('alternative','Add variation',`data-rc-scope="${escapeAttribute(scope)}" data-rc-ex="${index}" data-rc-alt="${i}"`)}</div>`).join(''):'<p class="muted">No confident muscle-matched substitution for this name. Edit its movement/setup or choose a suitable exercise with a physiotherapist.</p>'}
      <p class="muted">A variation is added as a separate exercise so original sets and machine history remain intact. Similar targets do not imply identical stimulus.</p>
    </details>${rehab?`<details><summary>Rehabilitation technique · ${escapeHtml(rehab.dose)}</summary>${renderRecoveryGuide(rehab)}<p class="muted">Starting example, not a required dose. Edit sets and target notes to match tolerance and professional guidance. Never train rehabilitation to failure.</p></details>`:''}
  </div>`;
}
function renderRecoveryAssessmentLive(a) {
  return `${rcBadge(a)}<p class="muted">${escapeHtml(a.reason)}</p><details class="rc-progression" ${a.classification==='High concern'?'open':''}><summary>Progression${a.loading!==false?` · ${a.streak}/${state.recovery.toleratedSessions} tolerated sessions`:''}</summary><p>${escapeHtml(a.recommendation)}</p>${a.loading!==false?'<span class="rc-caption">Complete follow-ups · same gym, equipment, resistance & range · last 30 days</span>':''}</details>`;
}
function recoveryReturnStatus() {
  return recoveryCore.returnCriteria([...state.sessions,...(state.activeWorkout?[state.activeWorkout]:[])],state.recovery,state.selectedGymId);
}
function renderRecoveryGuide(e) { return `<p><strong>Targets:</strong> ${escapeHtml(e.muscles)}</p><p>${escapeHtml(e.cues)}</p><p><strong>Common mistakes:</strong> ${escapeHtml(e.mistakes)}</p><p><strong>Alternative:</strong> ${escapeHtml(e.alternative)}</p>`; }
function renderRecoveryDashboard() {
  const s=state.recovery, ep=recoveryEpisode(), d=recoveryCore.dashboard(state.sessions,s,state.selectedGymId,recoveryDays);
  return `<div class="section-head"><div><span class="rc-eyebrow">Train around symptoms</span><h2>Shoulder recovery</h2></div>${rcCheckbox('Mode on',s.enabled,rcAttrs('settings','enabled'))}</div>
    <p class="muted">${escapeHtml(ep.label)} · suspected shoulder problem, not a confirmed diagnosis. Keep training tolerated muscle groups; adjust the movements that provoke symptoms.</p>
    ${renderRecoveryPending()}
    <div class="rc-toolbar"><label class="field rc-field"><span>Recovery episode</span><select ${rcAttrs('settings','activeEpisodeId')}>${s.episodes.map(e=>`<option value="${escapeAttribute(e.id)}" ${e.id===ep.id?'selected':''}>${escapeHtml(e.label)}</option>`).join('')}</select></label><div class="segmented" aria-label="Recovery time window">${[7,14,30].map(days=>`<button class="${recoveryDays===days?'active':''}" data-rc-action="days" data-rc-days="${days}" aria-pressed="${recoveryDays===days}">${days} days</button>`).join('')}</div></div>
    <div class="rc-metrics"><div><strong>${rcNumber(d.average,'/10')}</strong><span>Mean daily shoulder pain</span></div><div><strong>${d.rehabCount} / ${d.rehabTarget}</strong><span>Rehab sessions / chosen target</span></div><div><strong>${d.nextDay.filter(x=>x.aggravated).length} / ${d.nextDay.length}</strong><span>Follow-ups with symptom worsening</span></div></div>
    <p class="rc-caption">Pain and rehabilitation: all gyms, this episode. Mean of recorded daily averages (sets + check-ins); missing values are excluded. Follow-up counts show associations, not causes.</p>
    <section class="rc-panel"><h3>Pain over time</h3>${renderRecoveryPainChart(d.daily)}${renderRecoveryWindowComparison()}</section>
    <section class="rc-panel"><h3>Exercise tolerance <span class="gym-badge">${escapeHtml(domain.gymName(state.selectedGymId))}</span></h3><p class="muted">Only this gym, machine, unit and tracking setup are compared. Each set’s score refers to ${escapeHtml(ep.label.toLowerCase())}.</p>
      ${d.exercises.length?d.exercises.map(group=>renderRecoveryExerciseTrend(group)).join(''):'<div class="empty">No logged sets for this episode and gym. Old workouts remain in Days and Stats; unrecorded pain is not zero.</div>'}
    </section>
    <section class="rc-panel"><h3>Next-day response & comfortable range</h3>${renderRecoveryFollowups(d)}<p class="muted">Range percentages are self-reported. Compare only rows with the same movement, setup and reference; more range alone does not establish recovery.</p></section>
    ${renderRecoveryReturn()}
    ${renderRecoveryRehabBuilder()}
    ${renderRecoverySettings()}
    ${renderRecoveryEvidence()}`;
}
function renderRecoveryPainChart(daily) {
  const observed=daily.filter(d=>d.mean!==null);
  if (!observed.length) return '<div class="empty">No shoulder pain recorded yet. Log a score during training or in a session check-in.</div>';
  return `<div class="rc-bars" aria-label="Mean daily recorded pain, zero to ten">${observed.map(d=>`<div class="rc-bar-row"><span>${escapeHtml(d.day)}</span><div class="rc-bar-track"><i style="width:${d.mean*10}%"></i></div><strong>${rcNumber(d.mean)}</strong><span class="rc-caption">${d.count} entries</span></div>`).join('')}</div>`;
}
function renderRecoveryWindowComparison() {
  return `<div class="rc-table-wrap"><table class="rc-table"><caption>Compare rolling windows · all gyms</caption><thead><tr><th>Window</th><th>Daily pain mean</th><th>Rehab sessions</th><th>Next-day checks</th></tr></thead><tbody>${[7,14,30].map(days=>{const d=recoveryCore.dashboard(state.sessions,state.recovery,state.selectedGymId,days);return `<tr><th>${days} days</th><td>${rcNumber(d.average)}</td><td>${d.rehabCount}</td><td>${d.nextDay.length}</td></tr>`;}).join('')}</tbody></table></div>`;
}
function renderRecoveryExerciseTrend(group) {
  const ex=group.exercise, a=recoveryCore.assess(state.sessions,{gymId:state.selectedGymId,startedAt:new Date().toISOString(),recovery:{episodeId:recoveryEpisode().id}},{...ex,sets:[]},state.recovery);
  const known=group.rows.filter(r=>r.pain!==null);
  return `<details class="rc-trend"><summary><span>${escapeHtml(ex.name)}<small>${escapeHtml(ex.equipment||'Default setup')} · ${escapeHtml(domain.unit(ex))} · ${domain.unilateral(ex)?'Unilateral':'Bilateral'}</small></span>${rcBadge(a)}</summary><p>Mean reported pain ${rcNumber(group.mean,'/10')} · ${group.flares} session${group.flares===1?'':'s'} associated with symptom aggravation${group.flares>=2?' · recurring flare-ups: review with a professional':''}.</p><p class="muted">${known.length>1?`First → latest reported score: ${known[0].pain} → ${known.at(-1).pain}. Different loads and repetitions affect interpretation.`:'More observations are needed to describe a trend.'} ${escapeHtml(a.reason)}</p><p>${escapeHtml(a.recommendation)}</p><div class="rc-table-wrap"><table class="rc-table"><caption>Pain relative to load and repetitions · each recorded set</caption><thead><tr><th>Date</th><th>Load (${escapeHtml(domain.unit(ex))})</th><th>Reps / hold</th><th>Pain / 10</th></tr></thead><tbody>${group.rows.map(r=>`<tr><td>${formatDate(r.date)}</td><td>${escapeHtml(r.weight??'—')}</td><td>${r.seconds?`${r.seconds}s`:escapeHtml(r.reps??'—')}</td><td>${r.pain??'—'}</td></tr>`).join('')}</tbody></table></div></details>`;
}
function renderRecoveryFollowups(d) {
  if (!d.all.length) return '<div class="empty">Complete a workout, then return to its check-in the following morning.</div>';
  return `<div class="rc-table-wrap"><table class="rc-table"><thead><tr><th>Session</th><th>Before → morning</th><th>24h baseline</th><th>Pain-free range</th><th>Check-in</th></tr></thead><tbody>${[...d.all].reverse().map(w=>{const r=w.recovery;return `<tr><td>${formatDate(w.finishedAt)}<small>${escapeHtml(w.title)} · ${escapeHtml(domain.gymName(w.gymId))}</small></td><td>${rcNumber(recoveryCore.number(r.before))} → ${rcNumber(recoveryCore.number(r.nextMorning))}</td><td>${r.returned24==='yes'?'Returned':r.returned24==='no'?'Not returned':'Unknown'}</td><td>${rcNumber(recoveryCore.number(r.romPercent,100),'%')}<small>${escapeHtml(r.mobilityTest||'Movement not specified')}</small></td><td>${rcButton('checkin','Edit',`data-rc-id="${escapeAttribute(w.id)}"`)}</td></tr>`;}).join('')}</tbody></table></div>`;
}
function renderRecoveryReturn() {
  const ep=recoveryEpisode(), check=recoveryReturnStatus();
  const phaseCopy=['Build repeatable tolerance to an individualized rehabilitation program and everyday tasks.','Trial a light modified press with a comfortable grip, angle and limited range; keep several reps in reserve.','Gradually restore comfortable pressing range at stable resistance. Do not add range and load together.','Gradually build conventional pressing capacity if appropriate for your goals and professional advice. This stage does not mean the injury is healed.'];
  return `<section class="rc-panel"><h3>Return to pressing</h3><ol class="rc-phases">${recoveryCore.phases.map((p,i)=>`<li class="${ep.phase===i?'current':''}">${escapeHtml(p)}${ep.phase===i?' · current':''}</li>`).join('')}</ol><p>${phaseCopy[ep.phase]}</p><p class="muted">Criteria-based, not a recovery timeline. Recorded tolerance is only one input; this app cannot test strength, diagnose tissue health or give medical clearance.</p><p>${check.count}/${state.recovery.toleratedSessions} consecutive tolerated ${ep.phase===0?'rehabilitation':'pressing'} sessions at this gym in the last 30 days, with complete follow-ups.</p>
    ${[['function','Everyday movement and the intended next movement are stable and manageable'],['control','I can control the intended movement without compensating or forcing range'],['capacity','My current load and range are repeatably tolerated, including the next morning'],['guidance','I have reviewed the next stage with my clinician / physiotherapist']].map(([key,label])=>rcCheckbox(label,ep.criteria?.[key],rcAttrs('criteria',key))).join('')}
    <div class="action-row">${rcButton('review-stage','Record criteria review')}${rcButton('advance-stage','Advance one stage',check.eligible?'':'disabled',true)}${ep.phase>0?rcButton('regress-stage','Step back a stage'):''}</div><p class="rc-caption">Review after the latest exposure. ${check.recentWorse?'Recent worsening blocks advancement.':!check.reviewedLatest?'A current criteria review is still needed.':'Review recorded.'} Advancing clears the checklist for the next stage; no automatic “healed” status.</p>
  </section>`;
}
function renderRecoveryRehabBuilder() {
  const selection=recoveryEpisode().rehabSelection||recoveryDefaultSelection;
  return `<section class="rc-panel"><h3>Dedicated rehabilitation</h3><p>Aim for 2–3 sessions weekly as tolerated and guided. Choose appropriate exercises; this is a menu, not a requirement to do every drill. Start conservatively, rest as needed and stay well short of failure. Warm-up checks do not count here.</p><div class="rc-library">${recoveryCore.library.map(e=>`<details><summary>${rcCheckbox(e.name,selection[e.id],rcAttrs('rehab-choice',e.id)+` data-rc-rehab="${e.id}"`)}<span>${escapeHtml(e.dose)}</span></summary>${renderRecoveryGuide(e)}</details>`).join('')}</div><p class="muted">Selections are saved for this episode. These are customizable starting examples, not clinically validated doses for your shoulder. Working sets start blank: record only the repetitions or seconds you actually complete. Edit target notes or remove exercises that are not appropriate.</p>${rcButton('start-rehab',state.activeWorkout?'Finish current workout before rehab':'Start selected rehabilitation',state.activeWorkout?'disabled':'',true)}</section>`;
}
function renderRecoverySettings() {
  const s=state.recovery,ep=recoveryEpisode();
  return `<details class="rc-panel"><summary>Configure mode & recovery episodes</summary><div class="rc-grid">${rcField('Episode name',ep.label,rcAttrs('episode','label'),'text','maxlength="100"')}${rcSelect('Affected shoulder',ep.side,rcAttrs('episode','side')+(recoveryEpisodeUsed()?' disabled':''),[['right','Right'],['left','Left'],['both','Both']])}${rcSelect('Rehab sessions per week',s.rehabTarget,rcAttrs('settings','rehabTarget'),[[2,'2'],[3,'3']])}${rcSelect('Tolerated sessions before progression',s.toleratedSessions,rcAttrs('settings','toleratedSessions'),[[2,'2'],[3,'3 (default)'],[4,'4'],[5,'5'],[6,'6']])}</div><p class="muted">Keep an episode tied to one injury and side. Start a new episode for a new problem so its symptoms do not mix with old recovery data. The exercise library is shoulder-specific.</p>${rcField('Professional guidance / plan adjustments',ep.guidance,rcAttrs('episode','guidance'),'text','maxlength="2000" placeholder="Clinician advice, permitted range, review criteria…"')}
    <details><summary>Conservative pain rules</summary><p>Default: 0 no pain; 1–2 monitor if stable; 3–4 stop set and modify; 5–6 discontinue exercise; 7–10 stop shoulder loading and seek assessment as appropriate. Warning symptoms always override the number. You can choose stricter thresholds below.</p><div class="rc-grid">${rcSelect('Stop set at',s.stop,rcAttrs('settings','stop'),[[1,'1'],[2,'2'],[3,'3 (default)']])}${rcSelect('Discontinue exercise at',s.discontinue,rcAttrs('settings','discontinue'),[[3,'3'],[4,'4'],[5,'5 (default)']])}${rcSelect('Stop shoulder loading at',s.severe,rcAttrs('settings','severe'),[[5,'5'],[6,'6'],[7,'7 (default)']])}</div></details>
    <div class="action-row">${rcButton('new-episode','Start a new recovery episode')}</div><p class="rc-caption">Disabling mode hides optional logging for new workouts. Existing recovery records, routines and history remain saved and synced through your usual account.</p></details>`;
}
function renderRecoveryEvidence() {
  return `<details class="rc-panel"><summary>Evidence, limits & when to get help</summary><p>“Impingement” is suspected, not diagnosed here. Similar symptoms can have different causes. Individualized exercise-based rehabilitation is supported by clinical guidance; no named exercise is universally safe or required.</p><p><strong>App heuristics:</strong> concern labels, numeric pain cutoffs, the 3-day recent-symptom window, 30-day tolerance history, chosen session count, 8-hour next-morning entry guard, starting exercise doses and 3–4 RIR are conservative, customizable planning rules. They are not validated injury probabilities, diagnostic tests or medical clearance.</p><p><strong>Arrange professional evaluation</strong> for persistent symptoms, repeated flare-ups, worsening weakness or significant loss of movement. Seek prompt medical care for sudden severe pain, inability to move the arm, deformity after trauma, persistent numbness or sudden weakness; fever with a hot/swollen shoulder also needs assessment. Sharp pain, painful clicking or instability means stop the provoking activity even with a low score.</p><ul>${recoveryCore.sources.map(([title,url,note])=>`<li><a href="${url}" target="_blank" rel="noopener noreferrer">${escapeHtml(title)}</a> — ${escapeHtml(note)}</li>`).join('')}</ul><p class="rc-caption">Evidence reviewed December 2026. Professional advice and your response should guide the plan.</p></details>`;
}
function recoveryPersist(scope) {
  if (scope==='template') return;
  if (scope) persistWorkoutScope(scope,'recovery-edit'); else saveState('recovery-settings');
}
function recoveryUpdateField(field) {
  const {rcKind:kind,rcKey:key,rcScope:scope,rcEx:exIndex,rcSet:setIndex}=field.dataset;
  const value=field.type==='checkbox'?field.checked:field.value, now=new Date().toISOString();
  let target,workout;
  if (kind==='settings') target=state.recovery;
  else if (kind==='episode' || kind==='criteria' || kind==='rehab-choice') {
    target=recoveryEpisode();
    if (kind==='criteria') { target.criteria ||= {}; target=target.criteria; }
    if (kind==='rehab-choice') {target.rehabSelection ||= {...recoveryDefaultSelection};target=target.rehabSelection;}
  } else {
    workout=workoutForScope(scope); if (!workout) return;
    if (scope!=='template') recoveryAttach(workout);
    if (kind==='workout') target=workout.recovery;
    if (kind==='warmup') {workout.recovery.warmup ||= {}; target=workout.recovery.warmup;}
    if (kind==='exercise') {const ex=workout.exercises[Number(exIndex)]; ex.recovery ||= {}; target=ex.recovery;}
    if (kind==='set') {const set=workout.exercises[Number(exIndex)]?.sets[Number(setIndex)]; if(!set)return; set.recovery ||= {}; target=set.recovery;}
  }
  if (!target) return;
  if (kind==='episode' && key==='side' && recoveryEpisodeUsed()) {showToast('Use a new episode for a different shoulder');renderWithScrollRestore();return;}
  if (kind==='workout' && key==='nextMorning' && (!workout.finishedAt || Date.now()-domain.timestamp(workout)<8*60*60*1000)) return;
  if (key==='flag') {target.flags ||= []; target.flags=field.checked?[...new Set([...target.flags,field.dataset.rcFlag])]:target.flags.filter(f=>f!==field.dataset.rcFlag);}
  else if (['pain','before','after','nextMorning','rom','romPercent'].includes(key)) target[key]=recoveryCore.number(value,key.startsWith('rom')?100:10);
  else if (['rehabTarget','toleratedSessions','stop','discontinue','severe'].includes(key)) target[key]=Number(value);
  else target[key]=value;
  if (kind==='episode' && key==='side' && /^(Right|Left|Both) shoulder(s)?$/.test(target.label)) target.label=value==='both'?'Both shoulders':`${value==='left'?'Left':'Right'} shoulder`;
  if(kind==='workout' && key==='nextMorning')target.nextMorningRecordedAt=value===''?null:now;
  if (kind==='settings' || kind==='episode' || kind==='criteria' || kind==='rehab-choice') {
    state.recovery.updatedAt=now;
    if (kind!=='settings') recoveryEpisode().updatedAt=now;
    state.recovery=recoveryCore.settings(state.recovery);
  }
  recoveryPersist(scope);
  if (kind==='settings' || kind==='criteria') {renderWithScrollRestore(); return;}
  if (kind==='episode' && key==='side') {renderWithScrollRestore();return;}
  if (kind==='set') {
    const panel=field.closest('.rc-set'), set=workoutForScope(scope)?.exercises[Number(exIndex)]?.sets[Number(setIndex)];
    const r=recoveryCore.painRecord(set?.recovery), a=recoveryCore.action(r,state.recovery);
    if(panel){panel.querySelector('output').textContent=r.pain===null?'—':r.pain+'/10'; panel.querySelector('[data-rc-pain-summary]').textContent=r.pain===null?'Not recorded':`${r.pain}/10 · ${a.label}`; const help=panel.querySelector('.rc-pain-action');help.textContent=`${a.label}. ${a.text}`;help.className=`rc-pain-action ${a.level>0?'rc-alert':'muted'}`;}
  }
  refreshRecoveryLive();
}
function refreshRecoveryLive() {
  document.querySelectorAll('.exercise-card[data-scope]').forEach(card=>{
    const scope=card.dataset.scope,ex=exerciseForSet(scope,Number(card.dataset.exerciseIndex)), live=card.querySelector('.rc-assessment-live');
    if (live && ex) {const open=live.querySelector('.rc-progression')?.open; live.innerHTML=renderRecoveryAssessmentLive(recoveryCore.assess(state.sessions,workoutForScope(scope),ex,state.recovery)); if(open)live.querySelector('.rc-progression').open=true;}
  });
  document.querySelectorAll('[data-rc-session-alert]').forEach(panel=>{
    const field=panel.closest('.rc-session')?.querySelector('[data-rc-scope]');
    if(field)panel.innerHTML=renderRecoverySessionAlert(workoutForScope(field.dataset.rcScope));
  });
}
function wireRecovery(root=document) {
  root.querySelectorAll('[data-rc-kind]').forEach(field=>{
    if(field.dataset.rcBound)return; field.dataset.rcBound='true';
    field.addEventListener(field.type==='range'?'input':'change',()=>{try{recoveryUpdateField(field);}catch(error){console.error(error);showToast('Could not save recovery input');}});
  });
  root.querySelectorAll('[data-rc-action]').forEach(button=>{
    if(button.dataset.rcBound)return;button.dataset.rcBound='true';
    button.addEventListener('click',()=>{try{recoveryAction(button);}catch(error){console.error(error);showToast('Could not update recovery mode');}});
  });
}
function recoveryAction(button) {
  const d=button.dataset, action=d.rcAction, now=new Date().toISOString();
  if(action==='open'){selectedTab='recovery';render();return;}
  if(action==='days'){recoveryDays=Number(d.rcDays);renderWithScrollRestore();return;}
  if(action==='checkin'){
    const session=state.sessions.find(s=>s.id===d.rcId);if(!session)return;
    state.selectedGymId=domain.gymId(session.gymId);selectedTab='calendar';selectedCalendarDate=sessionDateKeyFromRecord(session);visibleCalendarMonth=selectedCalendarDate.slice(0,7);editingSessionId=session.id;saveState();render();return;
  }
  if(action==='zero-pain' || action==='clear-pain'){
    const workout=workoutForScope(d.rcScope),set=workout?.exercises[Number(d.rcEx)]?.sets[Number(d.rcSet)];if(!set)return;
    recoveryAttach(workout);set.recovery ||= {};set.recovery.pain=action==='zero-pain'?0:null;
    recoveryPersist(d.rcScope);renderWithScrollRestore();return;
  }
  if(action==='alternative'){
    const workout=workoutForScope(d.rcScope),ex=workout?.exercises[Number(d.rcEx)],alt=ex&&recoveryCore.substitutions(ex)[Number(d.rcAlt)];if(!alt)return;
    const variation=newExercise(alt[0]);variation.notes=`Target: ${alt[1]}. ${alt[2]} Monitor shoulder response; not assumed safe.`;variation.recovery={exposure:'yes'};
    const rehab=recoveryCore.library.find(e=>e.name===alt[0]);if(rehab)variation.recovery.rehabId=rehab.id;
    workout.exercises.push(variation);recoveryPersist(d.rcScope);renderWithScrollRestore();showToast('Variation added with a separate history');return;
  }
  if(action==='start-rehab'){
    if(state.activeWorkout){showToast('Finish the current workout first');return;}
    const ids=[...document.querySelectorAll('[data-rc-rehab]:checked')].map(el=>el.dataset.rcRehab), chosen=recoveryCore.library.filter(e=>ids.includes(e.id));
    if(!chosen.length){showToast('Choose at least one appropriate exercise');return;}
    state.recovery.enabled=true;state.recovery.updatedAt=now;
    state.activeWorkout=newWorkout('Shoulder rehabilitation',chosen.map(e=>({...newExercise(e.name),notes:`Starting target: ${e.dose}. Stay well short of failure. Adjust to professional guidance and symptoms.`,recovery:{rehabId:e.id,exposure:'yes'},sets:Array.from({length:e.sets},()=>newSet())})));
    state.activeWorkout.kind='rehabilitation';recoveryAttach(state.activeWorkout);selectedTab='train';saveAndRender('Rehabilitation started');return;
  }
  if(action==='new-episode'){
    const ep={id:uuid(),label:'New shoulder episode',region:'shoulder',side:'right',phase:0,criteria:{},updatedAt:now};
    state.recovery.episodes.push(ep);state.recovery.activeEpisodeId=ep.id;state.recovery.enabled=true;
  }
  const ep=recoveryEpisode();
  if(action==='review-stage')ep.reviewedAt=now;
  if(action==='advance-stage'){
    if(!recoveryReturnStatus().eligible){showToast('Complete the current stage criteria first');return;}
    ep.phase=Math.min(3,ep.phase+1);ep.phaseStartedAt=now;ep.criteria={};ep.reviewedAt=null;
  }
  if(action==='regress-stage'){ep.phase=Math.max(0,ep.phase-1);ep.phaseStartedAt=now;ep.criteria={};ep.reviewedAt=null;}
  ep.updatedAt=now;state.recovery.updatedAt=now;saveState('recovery-settings');renderWithScrollRestore();
}
