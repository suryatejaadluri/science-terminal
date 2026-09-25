import '../design/tokens.css';
import './style.css';
import {DEFAULT_STATE,normalizeState,calculate,PART_IDS} from './model.js';
import {createThrusterScene} from './scene.js';

const $=id=>document.getElementById(id);
const icon=(name)=>({cube:'<path d="m12 2 9 5v10l-9 5-9-5V7l9-5Zm0 10 9-5M12 12 3 7m9 5v10"/>',send:'<path d="m5 12 7-7 7 7m-7-7v15"/>',play:'<path d="m8 5 11 7-11 7V5Z"/>',expand:'<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/>',reset:'<path d="M3 10a9 9 0 1 1 2 9M3 4v6h6"/>',close:'<path d="m6 6 12 12M6 18 18 6"/>'}[name]||'');
const svg=name=>`<svg viewBox="0 0 24 24" aria-hidden="true">${icon(name)}</svg>`;
const parts={
  tank:{label:'Propellant tank',short:'Tank',index:'01',description:'Stores xenon as reaction mass. A feed system meters gas into the chamber. The tank supplies matter; the power supply provides the energy.',prompt:'Why is xenon used as propellant, and what alternatives exist?'},
  ppu:{label:'Power processor',short:'Power',index:'02',description:'Converts the electrical supply into the voltages and currents the thruster needs. Real conversion losses reduce useful beam power.',prompt:'What does a power processing unit do, and where is energy lost?'},
  chamber:{label:'Discharge chamber',short:'Chamber',index:'03',description:'Energetic electrons collide with propellant atoms, creating positive ions. This is where gas becomes a plasma that electric fields can accelerate.',prompt:'How do electrons turn xenon gas into a plasma?'},
  grids:{label:'Accelerator grids',short:'Grids',index:'04',description:'A voltage difference creates an electric field that accelerates positive ions through aligned openings. Geometry, erosion and beam divergence matter in a real design.',prompt:'How do the grids accelerate ions without stopping them?'},
  neutralizer:{label:'Neutralizer',short:'Neutralizer',index:'05',description:'Adds electrons to the outgoing beam to balance the charge leaving the spacecraft. The ion beam provides most of the useful momentum.',prompt:'Why does an ion engine need a neutralizer?'}
};
let state={...DEFAULT_STATE},history=[],clips=[],jobs=[],activeClip=null,chatBusy=false,renderBusy=false,scene,questionController;
let saveWarning=false;
try{const stored=JSON.parse(localStorage.getItem('science-terminal-v1')||'null');if(stored){state=normalizeState(stored.state);history=Array.isArray(stored.history)?stored.history.filter(m=>['user','assistant'].includes(m.role)&&typeof m.content==='string').slice(-30):[];}}catch{}
if(matchMedia('(prefers-reduced-motion: reduce)').matches)state.playing=false;
function save(){try{localStorage.setItem('science-terminal-v1',JSON.stringify({state,history:history.slice(-30)}));}catch{if(!saveWarning){saveWarning=true;toast('This browser could not save the session.');}}}
document.getElementById('app').innerHTML=`
<header class="topbar"><div class="brand">${svg('cube')}<span>SCIENCE <b>TERMINAL</b></span><span class="edition">01</span></div><div class="breadcrumb">Research <span>/</span> Ion thruster</div><button id="focus-mode" class="quiet">${svg('expand')}<span>Focus view</span></button></header>
<main class="terminal">
 <aside class="conversation panel" aria-label="Conversation">
  <div class="panel-head"><span class="eyebrow">THE INVESTIGATION</span><span id="connection" class="connection">Checking Codex</span></div>
  <div class="question-title"><span class="tiny">START WITH A QUESTION</span><h1>How does electricity <br>become a push?</h1><p>Pull it apart. Follow the flow.<br>Ask the next question.</p></div>
  <div id="messages" class="messages" role="log" aria-label="Science conversation"><div class="field-note"><span class="tiny">STARTING POINT</span><p>Electricity gives the propellant energy. Expelling that propellant transfers momentum to the spacecraft.</p><p>Explore the engine, or ask why faster exhaust can produce less thrust.</p></div></div>
  <div id="followups" class="followups"></div>
  <form id="chat-form" class="composer"><label for="question" class="sr-only">Ask Codex about this model</label><textarea id="question" maxlength="4000" rows="2" placeholder="Ask about what you see…"></textarea><div class="composer-bottom"><span id="chat-hint">Includes the current model settings</span><button type="button" id="cancel-question" aria-label="Cancel question" hidden>Stop</button><button type="submit" id="send" aria-label="Send question">${svg('send')}</button></div></form>
  <div class="voice-note">For live voice, return to this Codex task.<button id="copy-context">Copy scene context</button></div>
 </aside>
 <section class="workspace" aria-label="Interactive thruster workbench">
  <div class="workbench panel">
   <div class="panel-head"><div><span class="eyebrow">THE WORKBENCH</span><h2>Gridded ion thruster</h2></div><span class="model-tag">ILLUSTRATIVE MODEL</span></div>
   <div class="scene-tools"><button id="explode" aria-pressed="false">${svg('cube')}Explode</button><button id="flow" aria-pressed="true"><span class="flow-symbol">↝</span>Follow the flow</button><span class="tool-spacer"></span><button id="pause" class="icon-button" aria-label="Pause animation">Ⅱ</button><button id="camera-reset" class="icon-button" aria-label="Reset camera">${svg('reset')}</button></div>
   <div class="scene-wrap"><div id="scene" aria-label="Interactive 3D gridded ion thruster; drag to rotate and scroll to zoom"></div><div class="scene-annotation"><span class="annotation-dot"></span><span id="selected-label">Discharge chamber</span></div><div class="scene-legend"><span><i class="gas"></i>Propellant</span><span><i class="ion"></i>Ions</span><span><i class="electron"></i>Electrons</span><span><i class="electric"></i>Power</span></div><span class="scene-instruction">Drag to orbit · scroll to zoom · click a part</span></div>
   <div class="parts-strip" aria-label="Select a component">${Object.entries(parts).map(([id,p])=>`<button data-part="${id}" aria-pressed="false"><span>${p.index}</span>${p.short}</button>`).join('')}</div>
   <div class="part-detail"><div><span id="part-index" class="tiny">03 / 05</span><h3 id="part-name">Discharge chamber</h3></div><p id="part-description"></p><button id="ask-part" class="link-button" title="Ask Codex about the selected component">Explore this ↗</button></div>
  </div>
  <section class="experiment panel" aria-label="Change the physical parameters">
   <div class="experiment-heading"><span class="eyebrow">CHANGE ONE THING</span><button id="reset-model" class="link-button">Reset values ↺</button></div>
   <div class="sliders"><label>Electrical power<output id="powerKw-value"></output><input id="powerKw" type="range" min=".2" max="5" step=".1" aria-label="Electrical power in kilowatts"></label><label>Exhaust speed<output id="exhaustKms-value"></output><input id="exhaustKms" type="range" min="10" max="60" step="1" aria-label="Exhaust speed in kilometres per second"></label><label>Beam efficiency<output id="efficiency-value"></output><input id="efficiency" type="range" min=".2" max=".8" step=".01" aria-label="Beam efficiency"></label></div>
   <div class="readouts"><div><span>THRUST</span><strong id="thrust"></strong><small>momentum each second</small></div><div><span>PROPELLANT FLOW</span><strong id="massflow"></strong><small>mass expelled each second</small></div><div><span>USEFUL BEAM POWER</span><strong id="beam"></strong><small id="loss"></small></div></div>
   <div class="causal-note"><span>↳</span><p id="causal-text"></p></div>
  </section>
  <details class="model-notes"><summary>Model, assumptions & sources <span>+</span></summary><p>Ideal steady beam: thrust = 2 × efficiency × electrical power ÷ exhaust speed. Mass flow = 2 × efficiency × electrical power ÷ exhaust speed². Efficiency is an assumed lumped conversion factor; it is not predicted from this geometry.</p><p>These values are illustrative. Motion is schematic, not to scale or a plasma simulation. No mass, cost, lifetime or mission feasibility is inferred.</p><a href="https://www.nasa.gov/wp-content/uploads/2015/08/ionpropfact_sheet_ps-01628.pdf" target="_blank" rel="noreferrer">NASA · How ion propulsion works ↗</a><a href="https://science.nasa.gov/mission/dawn/technology/ion-propulsion/" target="_blank" rel="noreferrer">NASA · Dawn's ion propulsion ↗</a></details>
 </section>
 <aside class="media-column panel" aria-label="Explanations and generated videos">
  <div class="panel-head"><span class="eyebrow">THE EXPLANATIONS</span><span id="clip-count" class="count">01</span></div>
  <div class="media-intro"><h2>See it in motion.</h2><p>Short explanations you can replay<br>while you follow a question.</p></div>
  <div id="clip-list" class="clip-list"></div>
  <div class="render-card"><div class="render-title"><span class="render-symbol">✧</span><span>Make this comparison<br><b>into a video.</b></span></div><p>Use your current power, speed and efficiency to compare two exhaust speeds, with Kokoro narration.</p><button id="generate-video" class="primary">${svg('play')}Generate comparison</button><span id="render-hint">A new clip will appear here when ready.</span><div id="render-jobs" aria-live="polite"></div></div>
  <div class="question-to-keep"><span class="tiny">A QUESTION TO CARRY FORWARD</span><p>Where does the power go before it becomes useful thrust?</p><button id="next-question" class="link-button">Investigate this ↗</button></div>
 </aside>
</main>
<footer class="statusbar"><span><i></i>Local workspace <span class="foot-divider">/</span> Learning through mechanisms</span><span>Model → question → experiment</span></footer>
<dialog id="video-dialog"><div class="dialog-header"><div><span class="tiny">EXPLANATION</span><h2 id="video-title"></h2></div><button id="close-video" class="icon-button" aria-label="Close video">${svg('close')}</button></div><video id="video-player" controls playsinline preload="metadata"></video><div class="dialog-footer"><span>Kokoro narration · idealized comparison</span><button id="ask-video" class="link-button">Ask about this moment ↗</button></div></dialog>
<div id="toast" role="status" class="toast" hidden></div>`;

const tokenNumber=name=>parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name));
function layout(){const width=document.documentElement.clientWidth;$('app').dataset.layout=width<=tokenNumber('--bp-narrow')?'phone':width<tokenNumber('--bp-two-views')?'narrow':'wide';}
layout();window.addEventListener('resize',layout);
function toast(text){$('toast').textContent=text;$('toast').hidden=false;clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('toast').hidden=true,tokenNumber('--dur-toast'));}
function setState(patch){state=normalizeState({...state,...patch});renderState();save();}
function renderState(){
  const m=calculate(state),part=parts[state.selected];
  $('selected-label').textContent=part.label;$('part-name').textContent=part.label;$('part-description').textContent=part.description;$('part-index').textContent=`${part.index} / 05`;
  for(const key of ['powerKw','exhaustKms','efficiency'])$(key).value=state[key];
  $('powerKw-value').textContent=`${state.powerKw.toFixed(1)} kW`;$('exhaustKms-value').textContent=`${state.exhaustKms.toFixed(0)} km/s`;$('efficiency-value').textContent=`${Math.round(state.efficiency*100)}%`;
  $('thrust').innerHTML=`${m.thrustMN.toFixed(1)} <small>mN</small>`;$('massflow').innerHTML=`${m.massFlowMgS.toFixed(2)} <small>mg/s</small>`;$('beam').innerHTML=`${m.usefulPowerW.toFixed(0)} <small>W</small>`;$('loss').textContent=`${m.lossW.toFixed(0)} W not in directed beam`;
  $('causal-text').textContent='Hold power and efficiency fixed: doubling exhaust speed halves thrust and reduces propellant flow to one quarter.';
  $('explode').setAttribute('aria-pressed',state.exploded);$('flow').setAttribute('aria-pressed',state.flow);$('pause').textContent=state.playing?'Ⅱ':'▶';$('pause').setAttribute('aria-label',state.playing?'Pause animation':'Play animation');
  document.querySelectorAll('[data-part]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.part===state.selected));
}
for(const key of ['powerKw','exhaustKms','efficiency'])$(key).addEventListener('input',e=>setState({[key]:Number(e.target.value)}));
document.querySelectorAll('[data-part]').forEach(b=>b.addEventListener('click',()=>setState({selected:b.dataset.part})));
$('explode').onclick=()=>setState({exploded:!state.exploded});$('flow').onclick=()=>setState({flow:!state.flow});$('pause').onclick=()=>setState({playing:!state.playing});$('reset-model').onclick=()=>setState({...DEFAULT_STATE});$('camera-reset').onclick=()=>scene?.resetCamera();
$('focus-mode').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{document.body.classList.toggle('focus');scene?.resize();}};
function addMessage(role,text,{saveMessage=true}={}){
  const article=document.createElement('article');article.className=`message ${role}`;
  const label=document.createElement('span');label.className='tiny';label.textContent=role==='user'?'YOU':'CODEX';
  const body=document.createElement('p');body.textContent=text;article.append(label,body);$('messages').append(article);$('messages').scrollTop=$('messages').scrollHeight;
  if(saveMessage){history.push({role,content:text});save();}
}
for(const m of history)addMessage(m.role,m.content,{saveMessage:false});
function followups(list){$('followups').replaceChildren();for(const q of list.slice(0,3)){const b=document.createElement('button');b.textContent=q;b.onclick=()=>{ $('question').value=q;$('question').focus();};$('followups').append(b);}}
followups(['Why does faster exhaust give less thrust?','Explode the engine and explain the grids.']);
async function api(path,options){const response=await fetch(path,options);const body=await response.json();if(!response.ok)throw new Error(body.error||`Request failed (${response.status})`);return body;}
async function ask(question){
  if(chatBusy||!question.trim())return;
  const prior=history.slice(-14);addMessage('user',question.trim());$('question').value='';chatBusy=true;$('send').disabled=true;$('chat-hint').textContent='Codex is thinking about this scene…';
  questionController=new AbortController();$('cancel-question').hidden=false;
  try{
    const response=await api('/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message:question.trim(),history:prior,state}),signal:questionController.signal});
    addMessage('assistant',response.answer);
    const patch={};for(const a of response.actions||[])if(a.type==='set'&&Object.hasOwn(DEFAULT_STATE,a.key))patch[a.key]=a.value;
    if(Object.keys(patch).length){setState(patch);toast('Model updated from your question.');}
    followups(response.followups||[]);
  }catch(error){const note=document.createElement('p');note.className='chat-error';note.textContent=error.name==='AbortError'?'Question cancelled.':`Question not answered: ${error.message}`;$('messages').append(note);$('messages').scrollTop=$('messages').scrollHeight;$('question').value=question;}
  finally{chatBusy=false;questionController=null;$('cancel-question').hidden=true;$('send').disabled=false;$('chat-hint').textContent='Includes the current model settings';}
}
$('cancel-question').onclick=()=>questionController?.abort();
$('chat-form').onsubmit=e=>{e.preventDefault();ask($('question').value);};
$('question').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();ask($('question').value);}});
$('ask-part').onclick=()=>ask(parts[state.selected].prompt);$('next-question').onclick=()=>ask('Where does the input power go before it becomes useful thrust?');
$('copy-context').onclick=async()=>{const current=activeClip?`Video: ${activeClip.title}; paused at ${$('video-player').currentTime.toFixed(1)} seconds. `:'';const context=`Science Terminal: gridded ion thruster. ${current}Selected component: ${parts[state.selected].label}. Parameters: ${JSON.stringify(state)}. Calculated model: ${JSON.stringify(calculate(state))}. Idealized learning model, not physical validation. Latest question: ${history.filter(m=>m.role==='user').at(-1)?.content||'How does electricity become a push?'}`;try{await navigator.clipboard.writeText(context);toast('Scene context copied. Paste it into this Codex task.');}catch{toast('Clipboard unavailable. The settings above describe the current scene.');}};
function openClip(clip){activeClip=clip;$('video-title').textContent=clip.title;$('video-player').src=clip.videoUrl;$('video-player').poster=clip.posterUrl||'';$('video-dialog').showModal();}
$('close-video').onclick=()=>$('video-dialog').close();$('video-dialog').addEventListener('close',()=>$('video-player').pause());$('video-dialog').addEventListener('click',e=>{if(e.target===$('video-dialog'))$('video-dialog').close();});
$('ask-video').onclick=()=>{const moment=$('video-player').currentTime;$('video-dialog').close();$('question').value=`In “${activeClip.title}”, around ${Math.floor(moment/60)}:${String(Math.floor(moment%60)).padStart(2,'0')}, explain what is happening.`;$('question').focus();toast('Add what you noticed, then send your question.');};
function renderClips(){
  $('clip-count').textContent=String(clips.length).padStart(2,'0');$('clip-list').replaceChildren();
  for(const clip of clips){const b=document.createElement('button');b.className='clip';const image=document.createElement('img');image.src=clip.posterUrl||'/media/propulsion.jpg';image.alt='';image.loading='lazy';const poster=document.createElement('div');poster.className='clip-image';poster.append(image);const play=document.createElement('span');play.className='clip-play';play.innerHTML=svg('play');poster.append(play);const length=document.createElement('span');length.className='duration';const duration=Number(clip.duration)||0;length.textContent=`${Math.floor(duration/60)}:${String(Math.floor(duration%60)).padStart(2,'0')}`;poster.append(length);const title=document.createElement('h3');title.textContent=clip.title;const meta=document.createElement('p');meta.textContent=clip.id==='propulsion-intro'?'FOUNDATION / 01':'YOUR EXPERIMENT';b.append(poster,meta,title);b.onclick=()=>openClip(clip);$('clip-list').append(b);}
  $('render-jobs').replaceChildren();const active=jobs.filter(j=>j.status==='queued'||j.status==='running');renderBusy=active.length>0;$('generate-video').disabled=renderBusy;
  for(const job of jobs.filter(j=>j.status!=='ready').slice(0,3)){const row=document.createElement('p');row.className=`job ${job.status}`;row.textContent=job.status==='failed'?`Could not create the clip: ${job.error||'Try again.'}`:`${job.status==='queued'?'Queued':'Rendering narration and animation'}… You can keep exploring.`;$('render-jobs').append(row);}
}
let clipSignature='';
async function refreshClips(){try{const data=await api('/api/clips');const sig=JSON.stringify(data);if(sig!==clipSignature){clipSignature=sig;clips=data.clips||[];jobs=data.jobs||[];renderClips();}}catch(error){$('render-hint').textContent=`Gallery unavailable: ${error.message}`;}}
$('generate-video').onclick=async()=>{if(renderBusy)return;renderBusy=true;$('generate-video').disabled=true;try{await api('/api/clips',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({state})});toast('Creating a narrated comparison from these settings.');await refreshClips();}catch(error){toast(error.message);renderBusy=false;$('generate-video').disabled=false;}};
async function status(){try{const s=await api('/api/status');$('connection').textContent=s.codex?'Codex connected':'Codex unavailable';$('connection').classList.toggle('online',s.codex);$('connection').title=s.detail||'';if(!s.kokoro)$('render-hint').textContent='Kokoro is unavailable. Existing clips still play.';}catch{$('connection').textContent='Server unavailable';}}
renderState();try{scene=createThrusterScene($('scene'),id=>setState({selected:id}));}catch(error){$('scene').textContent='The 3D view could not start. The model controls and conversation remain available.';console.error(error);}
let last=performance.now();function frame(now){const dt=Math.min((now-last)/1000,.06);last=now;scene?.update(state,calculate(state),dt);requestAnimationFrame(frame);}requestAnimationFrame(frame);
window.addEventListener('pagehide',()=>{save();scene?.dispose();});
await Promise.allSettled([status(),refreshClips()]);setInterval(refreshClips,tokenNumber('--dur-clip-refresh'));
window.scienceTerminal={getState:()=>({...state}),getMetrics:()=>calculate(state),setState,getHistory:()=>history.map(m=>({...m})),getClips:()=>clips.map(c=>({...c}))};
