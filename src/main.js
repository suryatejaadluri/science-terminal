import '../design/tokens.css';
import './style.css';
import {DEFAULT_STATE,normalizeState,calculate,PART_IDS} from './model.js';
import {createThrusterScene} from './scene.js';
import {createComparison} from './comparison.js';
import {SCENE_LOOK} from '../design/scene-look.js';
import {tokenNumber} from './ui-tokens.js';
import {openingSentence} from './answer-preview.js';

const $=id=>document.getElementById(id);
const icon=(name)=>({cube:'<path d="m12 2 9 5v10l-9 5-9-5V7l9-5Zm0 10 9-5M12 12 3 7m9 5v10"/>',send:'<path d="m5 12 7-7 7 7m-7-7v15"/>',play:'<path d="m8 5 11 7-11 7V5Z"/>',expand:'<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/>',reset:'<path d="M3 10a9 9 0 1 1 2 9M3 4v6h6"/>',close:'<path d="m6 6 12 12M6 18 18 6"/>'}[name]||'');
const svg=name=>`<svg viewBox="0 0 24 24" aria-hidden="true">${icon(name)}</svg>`;
const parts={
  tank:{job:"Stores xenon that the feed system meters into the chamber.",label:'Propellant tank',short:'Tank',index:'01',description:'Stores xenon as reaction mass. A feed system meters gas into the chamber. The tank supplies matter; the power supply provides the energy.',prompt:'Why is xenon used as propellant, and what alternatives exist?'},
  ppu:{job:"Turns input electricity into the voltages and currents the engine needs.",label:'Power processor',short:'Power',index:'02',description:'Converts the electrical supply into the voltages and currents the thruster needs. Real conversion losses reduce useful beam power.',prompt:'What does a power processing unit do, and where is energy lost?'},
  chamber:{job:"Uses energetic electrons to turn xenon atoms into positive ions.",label:'Discharge chamber',short:'Chamber',index:'03',description:'Energetic electrons collide with propellant atoms, creating positive ions. This is where gas becomes a plasma that electric fields can accelerate.',prompt:'How do electrons turn xenon gas into a plasma?'},
  grids:{job:"Accelerates positive ions through aligned openings.",label:'Accelerator grids',short:'Grids',index:'04',description:'A voltage difference creates an electric field that accelerates positive ions through aligned openings. Geometry, erosion and beam divergence matter in a real design.',prompt:'How do the grids accelerate ions without stopping them?'},
  neutralizer:{job:"Adds electrons to balance the outgoing ion beam\u2019s charge.",label:'Neutralizer',short:'Neutralizer',index:'05',description:'Adds electrons to the outgoing beam to balance the charge leaving the spacecraft. The ion beam provides most of the useful momentum.',prompt:'Why does an ion engine need a neutralizer?'}
};
let state={...DEFAULT_STATE},history=[],clips=[],jobs=[],activeClip=null,chatBusy=false,renderBusy=false,scene,questionController;
let saveWarning=false;
try{const stored=JSON.parse(localStorage.getItem('science-terminal-v1')||'null');if(stored){state=normalizeState(stored.state);history=Array.isArray(stored.history)?stored.history.filter(m=>['user','assistant'].includes(m.role)&&typeof m.content==='string').slice(-30):[];}}catch{}
if(matchMedia('(prefers-reduced-motion: reduce)').matches)state.playing=false;
function save(){try{localStorage.setItem('science-terminal-v1',JSON.stringify({state,history:history.slice(-30)}));}catch{if(!saveWarning){saveWarning=true;toast('This browser could not save the session.');}}}
document.getElementById('app').innerHTML=`
<main id="stage" class="stage" aria-label="Science Terminal research stage" tabindex="-1">
 <div id="scene" aria-label="Interactive 3D ion thruster; drag to rotate and scroll to zoom"></div>
 <nav class="path glass chrome" aria-label="Current investigation"><span class="path-brand">${svg('cube')} Research</span><span class="separator">›</span><span>Ion thruster</span><span class="separator">›</span><span id="selected-label">Discharge chamber</span></nav>
 <div class="top-status glass chrome"><span id="connection" class="connection">Checking Codex</span><button id="jobs-button" aria-controls="media-panel" aria-expanded="false"><span id="job-summary">Explanations</span><span id="clip-count" class="count">0</span></button></div>
 <div class="scene-tools glass chrome"><button id="explode" aria-pressed="false">${svg('cube')}<span>Explode</span></button><button id="flow" aria-pressed="true" title="Toggle particle flow"><span class="flow-symbol">↝</span><span>Flow</span></button><button id="pause" class="icon-button" aria-label="Pause animation">Ⅱ</button><button id="camera-reset" class="icon-button" aria-label="Reset camera">${svg('reset')}</button><button id="focus-mode" class="icon-button" aria-label="Enter full screen">${svg('expand')}</button></div>
 <nav class="lens-rail glass chrome" aria-label="Model views">${[['parts','Parts','◇'],['flow','Flow','≋'],['forces','Forces','⇒'],['equation','Equation','Σ'],['economics','Economics','$']].map(([id,label,glyph])=>`<button data-lens="${id}" aria-pressed="${id==='flow'}" title="${label} view"><span aria-hidden="true">${glyph}</span><span>${label}</span></button>`).join('')}</nav>
 <section id="lens-card" class="lens-card glass chrome" aria-label="Current view details" hidden>
  <div class="panel-head"><span id="lens-title" class="eyebrow">Parts</span><button id="close-lens" class="icon-button" aria-label="Close view details">${svg('close')}</button></div>
  <div id="parts-content"><div class="parts-strip" aria-label="Select a component">${Object.entries(parts).map(([id,p])=>`<button data-part="${id}" aria-pressed="false"><span>${p.index}</span>${p.short}</button>`).join('')}</div><p class="lens-content">Tap a component on the model, or choose its name here, to attach a card.</p></div>
  <div id="equation-content" class="lens-content" hidden><p class="formula">F = 2ηP / v</p><p>Thrust equals twice the useful beam power divided by exhaust speed.</p><dl><dt>Propellant flow</dt><dd id="massflow"></dd><dt>Useful beam power</dt><dd id="beam"></dd></dl><p id="loss" class="muted"></p><p id="causal-text"></p></div>
  <div id="forces-content" class="lens-content" hidden><h3>Momentum goes both ways.</h3><p>Ions leave to the right. Their momentum produces thrust in the opposite direction.</p><p>The sage arrow shows the calculated thrust. Its on-screen length is illustrative.</p></div>
  <div id="economics-content" class="lens-content" hidden><h3>A useful question, not a cost estimate.</h3><p>Lower propellant use can trade against electrical power, firing time and hardware life. This model calculates thrust and flow; it does not establish mission value or product cost.</p><button id="next-question" class="link-button">Ask what would determine value ↗</button></div>
 </section>
 <svg id="anchor-lines" class="anchor-lines" aria-hidden="true" hidden><line id="part-leader"/><circle id="part-anchor"/></svg>
 <article id="part-card" class="part-card glass" aria-label="Selected component" hidden><div class="panel-head"><span id="part-index" class="tiny">PART</span><button id="close-part" class="icon-button" aria-label="Close part card">${svg('close')}</button></div><div class="part-detail"><h3 id="part-name">Discharge chamber</h3><p id="part-description"></p><div class="part-metric"><span id="part-metric-label"></span><output id="part-metric-value"></output></div><button id="ask-part" class="link-button">Why? ↗</button></div></article>
 <div id="beam-hint" class="beam-hint chrome" hidden><span id="beam-tip-value"></span><span>Drag the ring to change speed</span></div><div id="previous-tag" class="previous-tag" hidden></div>
 <div class="scene-legend chrome"><span><i class="gas"></i>Neutral gas</span><span><i class="ion"></i>Ions</span><span><i class="electron"></i>Electrons</span><span><i class="electric"></i>Power</span></div>
 <section id="subtitle" class="subtitle" aria-label="Latest Codex answer" hidden><p id="subtitle-text"></p><button id="read-answer" type="button" aria-controls="conversation-panel">Read full answer ↗</button></section>
 <div class="bottom-dock">
  <div class="utility-bar glass chrome"><button id="gallery-toggle" aria-controls="media-panel" aria-expanded="false">${svg('play')}<span>Explanations</span></button><button id="notes-toggle" aria-controls="notes-panel" aria-expanded="false" title="Model assumptions and sources">ⓘ<span class="sr-only">Model assumptions and sources</span></button></div>
  <form id="chat-form" class="composer glass"><div class="question-row"><button type="button" id="history-toggle" class="icon-button" aria-label="Open conversation history" aria-controls="conversation-panel" aria-expanded="false">◷</button><label for="question" class="sr-only">Ask Codex about this model</label><textarea id="question" maxlength="4000" rows="1" placeholder="Ask about what you see…"></textarea><button type="button" id="cancel-question" hidden>Stop</button><button type="submit" id="send" class="send-button" aria-label="Send question">${svg('send')}</button></div><span id="chat-hint">Includes the current model settings</span></form>
  <section class="numbers-strip glass chrome" aria-label="Current physical values"><div><span>POWER</span><output id="powerKw-value"></output></div><div><span>EXHAUST</span><output id="exhaustKms-value"></output></div><div><span>EFFICIENCY</span><output id="efficiency-value"></output></div><div class="thrust-number"><span>THRUST</span><strong id="thrust"></strong></div><button id="adjust-toggle" aria-controls="adjust-panel" aria-expanded="false">Adjust</button></section>
 </div>
 <section id="adjust-panel" class="adjust-panel glass" aria-label="Adjust physical parameters" hidden><div class="panel-head"><span class="eyebrow">Change one thing</span><button id="close-adjust" class="icon-button" aria-label="Close parameter controls">${svg('close')}</button></div><div class="sliders"><label>Electrical power <span>kW</span><input id="powerKw" type="range" min=".2" max="5" step=".1" aria-label="Electrical power in kilowatts"></label><label>Exhaust speed <span>km/s</span><input id="exhaustKms" type="range" min="10" max="60" step="1" aria-label="Exhaust speed in kilometres per second"></label><label>Beam efficiency <span>fraction</span><input id="efficiency" type="range" min=".2" max=".8" step=".01" aria-label="Beam efficiency"></label></div><button id="reset-model" class="link-button">Reset values ↺</button></section>
 <aside id="conversation-panel" class="drawer conversation" aria-label="Conversation history" hidden><div class="panel-head"><h2>Conversation</h2><button data-close-panel="conversation-panel" class="icon-button" aria-label="Close conversation">${svg('close')}</button></div><div id="messages" class="messages" role="log" aria-label="Science conversation"><div class="field-note"><span class="tiny">STARTING POINT</span><p>Electricity gives the propellant energy. Expelling that propellant transfers momentum to the engine.</p><p>Explore the model, or ask why faster exhaust can produce less thrust.</p></div></div><div id="followups" class="followups"></div><div class="voice-note">This is a separate Codex conversation. Native voice stays in the Codex app.<button id="copy-context">Copy scene context</button></div></aside>
 <aside id="media-panel" class="drawer media-column" aria-label="Explanations and generated videos" hidden><div class="panel-head"><h2>Explanations</h2><button data-close-panel="media-panel" class="icon-button" aria-label="Close explanations">${svg('close')}</button></div><div id="clip-list" class="clip-list"></div><div class="render-card"><h3>Make this comparison into a video.</h3><p>Compare two exhaust speeds at your current power and efficiency, with Kokoro narration.</p><button id="generate-video" class="primary">${svg('play')}Generate comparison</button><span id="render-hint">A new clip will appear here when ready.</span><div id="render-jobs" aria-live="polite"></div></div></aside>
 <aside id="notes-panel" class="drawer notes-panel" aria-label="Model assumptions and sources" hidden><div class="panel-head"><h2>Model & sources</h2><button data-close-panel="notes-panel" class="icon-button" aria-label="Close model notes">${svg('close')}</button></div><div class="lens-content"><p>Ideal steady beam: thrust = 2 × efficiency × electrical power ÷ exhaust speed. Mass flow = 2 × efficiency × electrical power ÷ exhaust speed².</p><p>Efficiency is an assumed lumped conversion factor; it is not predicted from the geometry. Power outside the directed beam is not automatically all local waste heat.</p><p>Grid potential and beam current assume singly charged xenon (131.293 u). They describe an ideal beam, not measured operating values.</p><p>Particles, dimensions and arrow lengths are schematic. This is not a plasma solver or a prediction of mass, cost, lifetime or mission feasibility.</p><a href="https://www.nasa.gov/wp-content/uploads/2015/08/ionpropfact_sheet_ps-01628.pdf" target="_blank" rel="noreferrer">NASA · How ion propulsion works ↗</a><a href="https://science.nasa.gov/mission/dawn/technology/ion-propulsion/" target="_blank" rel="noreferrer">NASA · Dawn's ion propulsion ↗</a></div></aside>
 <p class="scene-instruction chrome">Drag to orbit · scroll to zoom · tap a part</p>
</main>
<dialog id="video-dialog"><div class="dialog-header"><div><span class="tiny">EXPLANATION</span><h2 id="video-title"></h2></div><button id="close-video" class="icon-button" aria-label="Close video">${svg('close')}</button></div><video id="video-player" controls playsinline preload="metadata"></video><div class="dialog-footer"><span>Kokoro narration · idealized comparison</span><button id="ask-video" class="link-button">Ask about this moment ↗</button></div></dialog>
<div id="toast" role="status" class="toast" hidden></div>
`;

const comparison=createComparison({holdMs:tokenNumber('--dur-ghost-hold'),fadeMs:tokenNumber('--dur-ghost-fade')});
let cardOpen=false,lens='flow', idleTimer, lastPanelTrigger=null;
let answerText='',layoutQueued=false;
function activeDetail(){return document.querySelector('.drawer:not([hidden]),#adjust-panel:not([hidden]),#lens-card:not([hidden])')||(cardOpen?$('part-card'):null);}
function scheduleLayout(){if(!layoutQueued){layoutQueued=true;requestAnimationFrame(()=>{layoutQueued=false;layout();});}}
function layout(){
  const stage=$('stage'),width=stage.clientWidth,height=stage.clientHeight,edge=tokenNumber('--stage-edge'),gap=tokenNumber('--s3');
  const phone=width<=tokenNumber('--bp-phone');stage.dataset.layout=phone?'phone':width<tokenNumber('--bp-two-views')?'narrow':'wide';
  const detail=activeDetail();stage.toggleAttribute('data-detail-open',!!detail);
  const dockTop=Math.min(...[document.querySelector('.bottom-dock'),...(phone?[document.querySelector('.utility-bar'),document.querySelector('.top-status')]:[])].map(e=>e.getBoundingClientRect().top));
  const footer=height-dockTop+gap;
  stage.style.setProperty('--footer-clearance',`${footer}px`);
  const detailWidth=phone?width-edge*2:detail?.classList.contains('drawer')?tokenNumber('--drawer-width'):detail?.id==='part-card'?tokenNumber('--card-width'):tokenNumber('--view-card-width');
  const sceneLeft=detail&&!phone?edge+detailWidth+gap:0;
  const subtitle=$('subtitle'),preview=$('subtitle-text');
  subtitle.style.left=`${sceneLeft+edge}px`;subtitle.style.width=`${width-sceneLeft-edge*2}px`;subtitle.style.bottom=`${footer}px`;
  preview.hidden=false;preview.textContent=openingSentence(answerText);
  // Keep complete source sentences. If the first sentence cannot fit, offer the complete answer instead.
  const previewLines=tokenNumber('--subtitle-lines'),lineHeight=parseFloat(getComputedStyle(preview).lineHeight);
  preview.hidden=!preview.textContent||preview.scrollHeight>lineHeight*previewLines+1;
  $('read-answer').textContent=preview.hidden?'Read Codex’s answer ↗':'Read full answer ↗';
  const answerHeight=subtitle.hidden?0:subtitle.offsetHeight+gap;
  const availableBottom=height-footer-(phone?answerHeight:0);
  const panelTop=tokenNumber('--lens-card-top');
  const maxDetailHeight=phone?Math.max(0,Math.min(tokenNumber('--phone-detail-max'),availableBottom-panelTop-tokenNumber('--scene-min-height')-gap)):Math.max(0,availableBottom-panelTop);
  stage.style.setProperty('--detail-width',`${detailWidth}px`);stage.style.setProperty('--detail-max-height',`${maxDetailHeight}px`);
  if(detail){
    detail.style.transform='none';detail.style.left=`${edge}px`;detail.style.width=`${detailWidth}px`;detail.style.bottom='auto';detail.style.top=`${panelTop}px`;
    const detailHeight=Math.min(detail.offsetHeight,maxDetailHeight);
    if(phone)detail.style.top=`${availableBottom-detailHeight}px`;
    $('scene').style.inset=`${panelTop}px 0px ${phone?height-availableBottom+detailHeight+gap:footer+answerHeight}px ${sceneLeft}px`;
  }else $('scene').style.inset='0';
  const sceneRect=$('scene').getBoundingClientRect();
  stage.style.setProperty('--scene-middle',`${sceneRect.top+sceneRect.height/2}px`);
  scene?.resize();
}
const layoutObserver=new ResizeObserver(scheduleLayout);
for(const el of [$('stage'),document.querySelector('.bottom-dock'),$('subtitle'),...document.querySelectorAll('.drawer,#adjust-panel,#lens-card,#part-card')])layoutObserver.observe(el);
const detailObserver=new MutationObserver(scheduleLayout);
for(const el of document.querySelectorAll('.drawer,#adjust-panel,#lens-card,#part-card'))detailObserver.observe(el,{attributes:true,attributeFilter:['hidden']});
layout();
function wake(){
  $('stage').classList.remove('is-idle');clearTimeout(idleTimer);
  idleTimer=setTimeout(()=>{if(!document.querySelector('.drawer:not([hidden]),#adjust-panel:not([hidden]),#lens-card:not([hidden])')&&!$('stage').contains(document.activeElement?.closest('button,input,textarea,a'))&&!chatBusy&&!document.querySelector('dialog[open]'))$('stage').classList.add('is-idle');},tokenNumber('--dur-controls-hide-delay'));
}
for(const event of ['pointermove','pointerdown','keydown','focusin'])document.addEventListener(event,wake,{passive:true});wake();
function closePanels(){
  document.querySelectorAll('.drawer,#adjust-panel,#lens-card').forEach(p=>p.hidden=true);cardOpen=false;$('part-card').hidden=true;$('anchor-lines').setAttribute('hidden','');
  document.querySelectorAll('[aria-controls$="-panel"]').forEach(b=>b.setAttribute('aria-expanded','false'));scheduleLayout();wake();
}
function revealLatestAnswer(){const message=[...$('messages').querySelectorAll('.message.assistant')].at(-1);if(!message)return;const panel=$('conversation-panel'),phone=$('stage').dataset.layout==='phone',scroller=phone?panel:$('messages');scroller.scrollTop+=message.getBoundingClientRect().top-scroller.getBoundingClientRect().top-(phone?panel.querySelector('.panel-head').offsetHeight:0);}
function openPanel(id,trigger){const wasOpen=!$(id).hidden;closePanels();if(wasOpen)return;$(id).hidden=false;lastPanelTrigger=trigger||document.activeElement;document.querySelectorAll(`[aria-controls="${id}"]`).forEach(b=>b.setAttribute('aria-expanded','true'));$(id).querySelector('[data-close-panel]')?.focus();scheduleLayout();if(id==='conversation-panel')requestAnimationFrame(()=>requestAnimationFrame(revealLatestAnswer));wake();}
for(const [button,panel] of [['history-toggle','conversation-panel'],['gallery-toggle','media-panel'],['jobs-button','media-panel'],['notes-toggle','notes-panel']])$(button).onclick=()=>openPanel(panel,$(button));
document.querySelectorAll('[data-close-panel]').forEach(b=>b.onclick=()=>{closePanels();lastPanelTrigger?.focus();});
function adjust(open){closePanels();$('adjust-panel').hidden=!open;$('adjust-toggle').setAttribute('aria-expanded',String(open));if(open)$('powerKw').focus();scheduleLayout();wake();}
$('adjust-toggle').onclick=()=>adjust($('adjust-panel').hidden);$('close-adjust').onclick=()=>{adjust(false);$('adjust-toggle').focus();};
function setLens(next){closePanels();lens=next;document.querySelectorAll('[data-lens]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.lens===lens));$('lens-card').hidden=lens==='flow';$('lens-title').textContent=lens;for(const id of ['parts','equation','forces','economics'])$(id+'-content').hidden=lens!==id;scheduleLayout();wake();}
document.querySelectorAll('[data-lens]').forEach(b=>b.onclick=()=>setLens(b.dataset.lens));$('close-lens').onclick=()=>setLens('flow');
document.addEventListener('keydown',e=>{if(e.key!=='Escape'||$('video-dialog').open)return;const detail=activeDetail();closePanels();if(detail?.id==='adjust-panel')$('adjust-toggle').focus();else if(detail?.classList.contains('drawer'))lastPanelTrigger?.focus();else if(detail?.id==='lens-card')document.querySelector(`[data-lens="${lens}"]`)?.focus();else $('question').focus();});
function showSubtitle(text){answerText=text;$('subtitle').hidden=!text;scheduleLayout();}
$('read-answer').onclick=()=>openPanel('conversation-panel',$('read-answer'));
function toast(text){$('toast').textContent=text;$('toast').hidden=false;clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('toast').hidden=true,tokenNumber('--dur-toast'));}
function setState(patch){const next=normalizeState({...state,...patch});comparison.record(state,next,performance.now());state=next;beforeSignature='';if(Object.hasOwn(patch,'selected')){closePanels();cardOpen=true;$('part-card').hidden=false;scheduleLayout();}renderState();save();wake();}
function renderState(){
  const m=calculate(state),part=parts[state.selected];
  $('selected-label').textContent=part.label;$('part-name').textContent=part.label;$('part-description').textContent=part.job;$('part-index').textContent=`${part.index} / 05`;
  for(const key of ['powerKw','exhaustKms','efficiency'])$(key).value=state[key];
  $('powerKw-value').textContent=`${state.powerKw.toFixed(1)} kW`;$('exhaustKms-value').textContent=`${state.exhaustKms.toFixed(0)} km/s`;$('efficiency-value').textContent=`${Math.round(state.efficiency*100)}%`;
  const partMetric={tank:['Propellant flow',`${m.massFlowMgS.toFixed(2)} mg/s`],ppu:['Electrical input',`${state.powerKw.toFixed(1)} kW`],chamber:['Useful beam power (model)',`${m.usefulPowerW.toFixed(0)} W`],grids:['Ideal Xe⁺ potential',`${m.gridVoltageV.toFixed(0)} V`],neutralizer:['Beam current to balance',`${m.beamCurrentA.toFixed(2)} A`]}[state.selected];
  $('part-metric-label').textContent=partMetric[0];$('part-metric-value').textContent=partMetric[1];
  $('thrust').innerHTML=`${m.thrustMN.toFixed(1)} <small>mN</small>`;$('massflow').innerHTML=`${m.massFlowMgS.toFixed(2)} <small>mg/s</small>`;$('beam').innerHTML=`${m.usefulPowerW.toFixed(0)} <small>W</small>`;$('loss').textContent=`${m.lossW.toFixed(0)} W not in directed beam`;
  $('causal-text').textContent='Hold power and efficiency fixed: doubling exhaust speed halves thrust and reduces propellant flow to one quarter.';
  $('explode').setAttribute('aria-pressed',state.exploded);$('flow').setAttribute('aria-pressed',state.flow);$('pause').textContent=state.playing?'Ⅱ':'▶';$('pause').setAttribute('aria-label',state.playing?'Pause animation':'Play animation');
  document.querySelectorAll('[data-part]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.part===state.selected));
}
for(const key of ['powerKw','exhaustKms','efficiency']){
  const input=$(key);
  input.addEventListener('pointerdown',()=>comparison.begin(state));
  input.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End','PageUp','PageDown'].includes(e.key))comparison.begin(state);});
  input.addEventListener('input',e=>setState({[key]:Number(e.target.value)}));
  for(const event of ['change','pointerup','pointercancel','keyup','blur'])input.addEventListener(event,()=>comparison.end(performance.now()));
}
window.addEventListener('pointerup',()=>comparison.end(performance.now()));window.addEventListener('pointercancel',()=>comparison.end(performance.now()));
$('scene').addEventListener('beam-drag',e=>{const {phase,exhaustKms}=e.detail;wake();if(phase==='start')comparison.begin(state);if(phase==='change')setState({exhaustKms});if(phase==='end'||phase==='cancel')comparison.end(performance.now());});
$('close-part').onclick=()=>{closePanels();$('question').focus();};
document.querySelectorAll('[data-part]').forEach(b=>b.addEventListener('click',()=>{setState({selected:b.dataset.part});$('lens-card').hidden=true;}));
$('explode').onclick=()=>setState({exploded:!state.exploded});$('flow').onclick=()=>setState({flow:!state.flow});$('pause').onclick=()=>setState({playing:!state.playing});$('reset-model').onclick=()=>setState({powerKw:DEFAULT_STATE.powerKw,exhaustKms:DEFAULT_STATE.exhaustKms,efficiency:DEFAULT_STATE.efficiency});$('camera-reset').onclick=()=>scene?.resetCamera();
$('focus-mode').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{toast('Full screen is unavailable in this browser. The model already fills the window.');}};
function addMessage(role,text,{saveMessage=true}={}){
  const article=document.createElement('article');article.className=`message ${role}`;
  const label=document.createElement('span');label.className='tiny';label.textContent=role==='user'?'YOU':'CODEX';
  const body=document.createElement('p');body.textContent=text;article.append(label,body);$('messages').append(article);$('messages').scrollTop=$('messages').scrollHeight;
  if(role==='assistant')showSubtitle(text);
  if(saveMessage){history.push({role,content:text});save();}
}
for(const m of history)addMessage(m.role,m.content,{saveMessage:false});
function followups(list){$('followups').replaceChildren();for(const q of list.slice(0,3)){const b=document.createElement('button');b.textContent=q;b.onclick=()=>{ $('question').value=q;closePanels();$('question').focus();};$('followups').append(b);}}
followups(['Why does faster exhaust give less thrust?','Explode the engine and explain the grids.']);
async function api(path,options){const response=await fetch(path,options);const body=await response.json();if(!response.ok)throw new Error(body.error||`Request failed (${response.status})`);return body;}
async function ask(question){
  if(chatBusy||!question.trim())return;
  closePanels();showSubtitle('');const prior=history.slice(-14);addMessage('user',question.trim());$('question').value='';chatBusy=true;$('send').disabled=true;$('chat-hint').textContent='Codex is thinking about this scene…';
  questionController=new AbortController();$('cancel-question').hidden=false;
  try{
    const response=await api('/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message:question.trim(),history:prior,state}),signal:questionController.signal});
    addMessage('assistant',response.answer);
    const patch={};for(const a of response.actions||[])if(a.type==='set'&&Object.hasOwn(DEFAULT_STATE,a.key))patch[a.key]=a.value;
    if(Object.keys(patch).length){setState(patch);toast('Model updated from your question.');}
    followups(response.followups||[]);
  }catch(error){const note=document.createElement('p');note.className='chat-error';note.textContent=error.name==='AbortError'?'Question cancelled.':`Question not answered: ${error.message}`;$('messages').append(note);$('messages').scrollTop=$('messages').scrollHeight;$('question').value=question;showSubtitle(note.textContent);toast(note.textContent);}
  finally{chatBusy=false;questionController=null;$('cancel-question').hidden=true;$('send').disabled=false;$('chat-hint').textContent='Includes the current model settings';}
}
$('cancel-question').onclick=()=>questionController?.abort();
$('chat-form').onsubmit=e=>{e.preventDefault();ask($('question').value);};
$('question').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();ask($('question').value);}});
$('ask-part').onclick=()=>ask(parts[state.selected].prompt);$('next-question').onclick=()=>ask('What mission evidence, lifetime data and costs would determine whether improving this thruster is economically valuable?');
$('copy-context').onclick=async()=>{const current=activeClip?`Video: ${activeClip.title}; paused at ${$('video-player').currentTime.toFixed(1)} seconds. `:'';const context=`Science Terminal: gridded ion thruster. ${current}Selected component: ${parts[state.selected].label}. Parameters: ${JSON.stringify(state)}. Calculated model: ${JSON.stringify(calculate(state))}. Idealized learning model, not physical validation. Latest question: ${history.filter(m=>m.role==='user').at(-1)?.content||'How does electricity become a push?'}`;try{await navigator.clipboard.writeText(context);toast('Scene context copied. Paste it into this Codex task.');}catch{toast('Clipboard unavailable. The settings above describe the current scene.');}};
function openClip(clip){activeClip=clip;$('video-title').textContent=clip.title;$('video-player').src=clip.videoUrl;$('video-player').poster=clip.posterUrl||'';$('video-dialog').showModal();}
$('close-video').onclick=()=>$('video-dialog').close();$('video-dialog').addEventListener('close',()=>$('video-player').pause());$('video-dialog').addEventListener('click',e=>{if(e.target===$('video-dialog'))$('video-dialog').close();});
$('ask-video').onclick=()=>{const moment=$('video-player').currentTime;$('video-dialog').close();$('question').value=`In “${activeClip.title}”, around ${Math.floor(moment/60)}:${String(Math.floor(moment%60)).padStart(2,'0')}, explain what is happening.`;$('question').focus();toast('Add what you noticed, then send your question.');};
function renderClips(){
  $('clip-count').textContent=String(clips.length).padStart(2,'0');const failed=jobs.find(j=>j.status==='failed');$('job-summary').textContent=jobs.some(j=>j.status==='queued'||j.status==='running')?'Rendering…':failed?'Render failed':'Explanations';document.querySelector('.top-status').classList.toggle('has-error',!!failed);$('clip-list').replaceChildren();
  for(const clip of clips){const b=document.createElement('button');b.className='clip';const image=document.createElement('img');image.src=clip.posterUrl||'/media/propulsion.jpg';image.alt='';image.loading='lazy';const poster=document.createElement('div');poster.className='clip-image';poster.append(image);const play=document.createElement('span');play.className='clip-play';play.innerHTML=svg('play');poster.append(play);const length=document.createElement('span');length.className='duration';const duration=Number(clip.duration)||0;length.textContent=`${Math.floor(duration/60)}:${String(Math.floor(duration%60)).padStart(2,'0')}`;poster.append(length);const title=document.createElement('h3');title.textContent=clip.title;const meta=document.createElement('p');meta.textContent=clip.id==='propulsion-intro'?'FOUNDATION / 01':'YOUR EXPERIMENT';b.append(poster,meta,title);b.onclick=()=>openClip(clip);$('clip-list').append(b);}
  $('render-jobs').replaceChildren();const active=jobs.filter(j=>j.status==='queued'||j.status==='running');renderBusy=active.length>0;$('generate-video').disabled=renderBusy;
  for(const job of jobs.filter(j=>j.status!=='ready').slice(0,3)){const row=document.createElement('p');row.className=`job ${job.status}`;row.textContent=job.status==='failed'?`Could not create the clip: ${job.error||'Try again.'}`:`${job.status==='queued'?'Queued':'Rendering narration and animation'}… You can keep exploring.`;$('render-jobs').append(row);}
}
let clipSignature='';
async function refreshClips(){try{const data=await api('/api/clips');const sig=JSON.stringify(data);if(sig!==clipSignature){clipSignature=sig;clips=data.clips||[];jobs=data.jobs||[];renderClips();}}catch(error){$('render-hint').textContent=`Gallery unavailable: ${error.message}`;}}
$('generate-video').onclick=async()=>{if(renderBusy)return;renderBusy=true;$('generate-video').disabled=true;try{await api('/api/clips',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({state})});toast('Creating a narrated comparison from these settings.');await refreshClips();}catch(error){toast(error.message);renderBusy=false;$('generate-video').disabled=false;}};
async function status(){try{const s=await api('/api/status');$('connection').textContent=s.codex?'Codex connected':'Codex unavailable';$('connection').classList.toggle('online',s.codex);$('connection').title=s.detail||'';if(!s.kokoro)$('render-hint').textContent='Kokoro is unavailable. Existing clips still play.';}catch{$('connection').textContent='Server unavailable';}}
renderState();try{scene=createThrusterScene($('scene'),id=>{setState({selected:id});$('lens-card').hidden=true;});}catch(error){$('scene').textContent='The 3D view could not start. The model controls and conversation remain available.';console.error(error);}
function renderBefore(previous){
  const old=previous?.state,metrics=previous?.metrics;
  const before=(current,former,unit,changed)=>`${old&&changed?`<span class="before-value" style="opacity:${previous.opacity}">${former} ▸ </span>`:''}${current} <small>${unit}</small>`;
  $('powerKw-value').innerHTML=before(state.powerKw.toFixed(1),old?.powerKw.toFixed(1),'kW',old?.powerKw!==state.powerKw);
  $('exhaustKms-value').innerHTML=before(state.exhaustKms.toFixed(1),old?.exhaustKms.toFixed(1),'km/s',old?.exhaustKms!==state.exhaustKms);
  $('efficiency-value').innerHTML=before(Math.round(state.efficiency*100),Math.round((old?.efficiency||0)*100),'%',old?.efficiency!==state.efficiency);
  $('thrust').innerHTML=before(calculate(state).thrustMN.toFixed(1),metrics?.thrustMN.toFixed(1),'mN',true);
}
let beforeSignature='';
function stageAnchors(){
  const anchors=scene?.getAnchors?.();if(!anchors)return anchors;
  const rect=$('scene').getBoundingClientRect(),stage=$('stage').getBoundingClientRect();
  const project=p=>p&&({...p,x:p.x+rect.left-stage.left,y:p.y+rect.top-stage.top});
  return {...anchors,parts:Object.fromEntries(Object.entries(anchors.parts||{}).map(([id,p])=>[id,project(p)])),beamStart:project(anchors.beamStart),beamTip:project(anchors.beamTip),previousBeamTip:project(anchors.previousBeamTip)};
}
function updateAnchoredUI(previous){
  const anchors=stageAnchors();
  const point=anchors?.parts?.[state.selected],detail=activeDetail();
  const visible=cardOpen&&point?.visible;
  $('anchor-lines').toggleAttribute('hidden',!visible);
  if(visible){
    const rect=$('part-card').getBoundingClientRect(),stageRect=$('stage').getBoundingClientRect();
    const lx=Math.max(rect.left-stageRect.left,Math.min(rect.right-stageRect.left,point.x)),ly=Math.max(rect.top-stageRect.top,Math.min(rect.bottom-stageRect.top,point.y));
    for(const [key,value]of Object.entries({x1:point.x,y1:point.y,x2:lx,y2:ly}))$('part-leader').setAttribute(key,value);
    for(const [key,value]of Object.entries({cx:point.x,cy:point.y,r:SCENE_LOOK.labels.dotRadiusCard}))$('part-anchor').setAttribute(key,value);
  }
  const tip=anchors?.beamTip,edge=tokenNumber('--stage-edge'),gap=tokenNumber('--s5'),width=$('stage').clientWidth;
  $('beam-hint').hidden=!tip?.visible||!!detail;
  if(!$('beam-hint').hidden){$('beam-tip-value').textContent=`${state.exhaustKms.toFixed(1)} km/s`;$('beam-hint').style.transform=`translate(${Math.max(edge,Math.min(width-$('beam-hint').offsetWidth-tokenNumber('--lens-rail-width')-edge-gap,tip.x))}px,${Math.max(tokenNumber('--lens-card-top'),tip.y-gap-$('beam-hint').offsetHeight)}px)`;}
  const oldTip=anchors?.previousBeamTip;$('previous-tag').hidden=!previous||!oldTip?.visible||!!detail;
  if(!$('previous-tag').hidden){const p=previous.state;$('previous-tag').textContent=`Before · ${p.powerKw.toFixed(1)} kW · ${p.exhaustKms.toFixed(1)} km/s · ${Math.round(p.efficiency*100)}% · ${previous.metrics.thrustMN.toFixed(1)} mN`;$('previous-tag').style.opacity=previous.opacity;$('previous-tag').style.transform=`translate(${Math.max(edge,Math.min(width-$('previous-tag').offsetWidth-tokenNumber('--lens-rail-width')-edge-gap,oldTip.x))}px,${Math.min($('subtitle').hidden?$('stage').clientHeight-parseFloat($('stage').style.getPropertyValue('--footer-clearance'))-gap:$('subtitle').getBoundingClientRect().top-gap-$('previous-tag').offsetHeight,oldTip.y+gap)}px)`;}
}
let last=performance.now();function frame(now){const dt=Math.min((now-last)/1000,.06);last=now;const previous=comparison.snapshot(now);scene?.update({...state,lens,previousBeam:previous},calculate(state),dt);updateAnchoredUI(previous);const signature=JSON.stringify([state.powerKw,state.exhaustKms,state.efficiency,previous]);if(signature!==beforeSignature){renderBefore(previous);beforeSignature=signature;}requestAnimationFrame(frame);}requestAnimationFrame(frame);
window.addEventListener('pagehide',()=>{save();scene?.dispose();});
await Promise.allSettled([status(),refreshClips()]);setInterval(refreshClips,tokenNumber('--dur-clip-refresh'));
window.scienceTerminal={getState:()=>({...state}),getMetrics:()=>calculate(state),setState,setLens,getAnchors:stageAnchors,getComparison:()=>comparison.snapshot(performance.now()),getHistory:()=>history.map(m=>({...m})),getClips:()=>clips.map(c=>({...c}))};
