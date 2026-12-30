
(()=>{
const canvas=document.getElementById('scene'),ctx=canvas.getContext('2d');
const assetRoot=new URL(".",document.currentScript.src);
const airportMap=new Image();
airportMap.onload=()=>{ if(typeof draw==='function') draw(performance.now()); };
airportMap.onerror=()=>{ const s=document.getElementById('viewHint'); if(s) s.textContent='MAP IMAGE FAILED TO LOAD — check connection and reload'; };
airportMap.src=new URL('ewr_satellite.webp',assetRoot).href;
const aircraftSprites={};
['united','jetblue','delta','fedex'].forEach(k=>{
  const im=new Image(); im.onload=()=>{ if(typeof draw==='function') draw(performance.now()); };
  im.src=new URL('plane_'+k+'.png',assetRoot).href; aircraftSprites[k]=im;
});
function spriteFor(call){
 const c=(call||'').toUpperCase();
 if(c.includes('JETBLUE'))return aircraftSprites.jetblue;
 if(c.includes('DELTA'))return aircraftSprites.delta;
 if(c.includes('FEDEX')||c.includes('FDX'))return aircraftSprites.fedex;
 return aircraftSprites.united;
}

const $=id=>document.getElementById(id);
const aircraft=[
{id:1,call:'UNITED 2147',type:'B738',kind:'ARRIVAL',x:150,y:160,alt:2400,spd:145,hdg:220,phase:'approach',runway:'22L',color:'#77d6ff',progress:.38},
{id:2,call:'JETBLUE 602',type:'A320',kind:'ARRIVAL',x:300,y:90,alt:5200,spd:190,hdg:220,phase:'approach',runway:'22L',color:'#9de3bd',progress:.08},
{id:3,call:'UNITED 889',type:'B752',kind:'DEPARTURE',x:770,y:420,alt:0,spd:0,hdg:40,phase:'gate',runway:'22R',color:'#ffc66d',progress:0},
{id:4,call:'FEDEX 1832',type:'B763',kind:'DEPARTURE',x:850,y:455,alt:0,spd:0,hdg:40,phase:'gate',runway:'22R',color:'#d4a6ff',progress:0},
{id:5,call:'DELTA 451',type:'A321',kind:'ARRIVAL',x:80,y:270,alt:3600,spd:175,hdg:220,phase:'approach',runway:'22L',color:'#ff9c9c',progress:.22},
{id:6,call:'PORTER 208',type:'E195',kind:'DEPARTURE',x:940,y:490,alt:0,spd:0,hdg:40,phase:'gate',runway:'22R',color:'#e8e8a0',progress:0}
];
const initialAircraft=aircraft.map(a=>({...a}));
const scenarios={easy:{count:3,pace:.65,spawn:90},medium:{count:6,pace:1,spawn:50},hard:{count:10,pace:1.3,spawn:24}};
let sessionActive=false,spawnElapsed=0,spawnInterval=50,sessionLevel='medium';
let selected=1,view='tower',last=0,raf=0,recognition=null,listening=false,zoom=2.5,voiceProfiles={},lastHit=null;
const Pro=globalThis.EWRPro;
const weather={condition:'clear',hour:14,windDir:220,wind:8,visibility:10,pace:1};
let paused=false,pan=0;
const readSetting=(key,fallback)=>{try{return localStorage.getItem('ewr.pro.'+key)||fallback}catch{return fallback}};
const saveSetting=(key,value)=>{try{localStorage.setItem('ewr.pro.'+key,value)}catch{}};
let pttCode=readSetting('ptt','ControlRight'),audioEnabled=readSetting('audio','on')==='on',binding=false;
if(!Pro.validKey(pttCode))pttCode='ControlRight';
const getSel=()=>aircraft.find(a=>a.id===selected)||aircraft[0];
const phaseText=p=>({approach:'ON APPROACH',cleared:'CLEARED TO LAND',landing:'LANDING',rollout:'RUNWAY ROLLOUT',landed:'RUNWAY VACATED',taxi:'TAXIING TO GATE',pushback:'PUSHBACK',taxiRunway:'TAXIING TO RUNWAY',taxiReady:'PUSHBACK COMPLETE',hold:'HOLDING SHORT',lineup:'ENTERING RUNWAY',lineupReady:'LINED UP · WAITING',takeoff:'TAKEOFF ROLL',airborne:'AIRBORNE / CLIMB',goAround:'GO-AROUND / CLIMB',gate:'AT GATE',departed:'DEPARTED'}[p]||p.toUpperCase());
function log(who,words,pilot=false){const el=document.createElement('div');el.className='msg'+(pilot?' pilot':'');el.innerHTML='<div class="who">'+who+'</div><div class="words"></div>';el.querySelector('.words').textContent=words;$('comms').appendChild(el);while($('comms').children.length>150)$('comms').firstElementChild.remove();$('comms').scrollTop=$('comms').scrollHeight;}
function profileFor(a){if(!voiceProfiles[a.id]){const voices=speechSynthesis.getVoices().filter(v=>/^en/i.test(v.lang));voiceProfiles[a.id]={voice:voices.length?voices[(a.id*3)%voices.length]:null,rate:.88+((a.id*7)%10)/100,pitch:.84+((a.id*13)%35)/100};}return voiceProfiles[a.id]}
function speak(t,a){if(!audioEnabled||!('speechSynthesis'in window)||listening||voiceStarting)return;const u=new SpeechSynthesisUtterance(t),p=a?profileFor(a):{rate:.92,pitch:1};u.rate=p.rate;u.pitch=p.pitch;if(p.voice)u.voice=p.voice;u.volume=.88;speechSynthesis.speak(u);}
function pilot(a,t){log(a.call,t,true);speak(t,a);}
function select(id){selected=id;renderSide();}
let listSignature='';
function renderSide(){
 const a=getSel();$('selectedCard').innerHTML=`<div class="callsign">${a.call}</div><div class="meta">${a.kind} · ${a.type} · ${phaseText(a.phase)} · RWY ${a.runway}</div><div class="stats"><div class="stat"><b>${Math.round(a.alt).toLocaleString()}</b><small>ALT FT</small></div><div class="stat"><b>${Math.round(a.spd)}</b><small>KNOTS</small></div><div class="stat"><b>${a.hdg}°</b><small>HEADING</small></div></div>`;
 const signature=aircraft.map(x=>[x.id,x.phase,x.id===selected].join(':')).join('|');
 if(signature!==listSignature){listSignature=signature; $('aircraftList').innerHTML='';aircraft.forEach(x=>{if(x.phase==='departed')return;let b=document.createElement('button');b.className='aircraft'+(x.id===selected?' selected-row':'');b.innerHTML=`<span>${x.call}<small>${x.type} · ${phaseText(x.phase)}</small></span><span class="tag">${x.kind}</span>`;b.onclick=()=>select(x.id);$('aircraftList').appendChild(b)});}
 const valid={land:a.kind==='ARRIVAL'&&['approach','cleared'].includes(a.phase),approach:a.kind==='ARRIVAL'&&['approach','cleared'].includes(a.phase),taxi:a.kind==='ARRIVAL'&&a.phase==='landed',pushback:a.kind==='DEPARTURE'&&a.phase==='gate',taxiRunway:a.kind==='DEPARTURE'&&a.phase==='taxiReady',hold:a.kind==='DEPARTURE'&&a.phase==='taxiRunway',lineup:a.kind==='DEPARTURE'&&a.phase==='hold'&&a.heldProgress==null,takeoff:a.kind==='DEPARTURE'&&a.phase==='lineupReady',continueTaxi:a.kind==='DEPARTURE'&&a.phase==='hold'&&a.heldProgress!=null,exitRunway:a.kind==='ARRIVAL'&&a.phase==='rollout',goAround:a.kind==='ARRIVAL'&&['approach','cleared','landing'].includes(a.phase)};
 document.querySelectorAll('[data-action]').forEach(b=>{b.disabled=!valid[b.dataset.action]});
 $('runwayStatus').replaceChildren(...['04L / 22R','04R / 22L','11 / 29'].map(pair=>{let b=document.createElement('div'),active=aircraft.filter(a=>Pro.runwayPair(a.runway)===pair&&Pro.occupiedPhases.includes(a.phase));b.className='runway-chip'+(active.length?' occupied':'');b.textContent=pair+'  ·  '+(active.length?active.map(a=>a.call).join(', '):'AVAILABLE');return b}));
 $('trafficCount').textContent=aircraft.filter(a=>a.phase!=='departed').length.toString().padStart(2,'0')+' AC';
}
function action(name){
 const a=getSel();if(!a)return;
 if(name==='land'){
  if(a.kind!=='ARRIVAL'){log('SYSTEM','Landing clearance is only available for arrival traffic.');return}
  if(!['approach','cleared'].includes(a.phase)){log('SYSTEM',a.call+' is already landing or on the ground.');return}
  if(Pro.runwayOccupied(a,aircraft)){log('SYSTEM','Runway occupied — landing clearance blocked.');return}
  a.phase='cleared';pilot(a,`Cleared to land runway ${a.runway}, ${a.call}.`);
 }else if(name==='approach'){
  if(a.kind!=='ARRIVAL'||!['approach','cleared'].includes(a.phase)){log('SYSTEM','Continue approach is for arrival traffic.');return}
  a.phase='approach';pilot(a,`Continuing approach, ${a.call}.`);
 }else if(name==='taxi'){
  if(a.kind!=='ARRIVAL'||!['landed'].includes(a.phase)){log('SYSTEM','Aircraft must have vacated the runway before taxi-to-gate.');return}
  a.phase='taxi';a.progress=0;pilot(a,`Taxi to the gate via the assigned taxiway, ${a.call}.`);
 }else if(name==='pushback'){
  if(a.kind!=='DEPARTURE'||a.phase!=='gate'){log('SYSTEM',a.call+' must be at the gate before pushback.');return}
  a.phase='pushback';a.progress=0;pilot(a,`Pushback approved, ${a.call}.`);
 }else if(name==='taxiRunway'){
  if(a.kind!=='DEPARTURE'){log('SYSTEM','Taxi-to-runway is for departure aircraft.');return}
  if(!['taxiReady','taxiRunway','hold'].includes(a.phase)){log('SYSTEM','Complete pushback first, then taxi to the runway.');return}
  if(a.phase==='hold'){log('SYSTEM',a.call+' is already holding short.');return}
  a.phase='taxiRunway';a.progress=0;pilot(a,`Taxi to runway ${a.runway} via the assigned taxiway, ${a.call}.`);
 }else if(name==='hold'){
  if(a.kind!=='DEPARTURE'||a.phase!=='taxiRunway'){log('SYSTEM','Taxi to the holding point before holding short.');return}
  if(a.kind==='ARRIVAL'&&a.phase!=='approach'){log('SYSTEM','Hold position acknowledged.');}
  a.heldProgress=a.progress;a.phase='hold';a.spd=0;pilot(a,`Holding position, ${a.call}.`);
 }else if(name==='lineup'){
  if(a.kind!=='DEPARTURE'||a.phase!=='hold'||a.heldProgress!=null){log('SYSTEM','Aircraft must be at the holding point before line up and wait.');return}
  if(Pro.runwayOccupied(a,aircraft)){log('SYSTEM','RUNWAY OCCUPIED — cannot enter the runway yet.');return}
  a.phase='lineup';a.progress=0;pilot(a,`Runway ${a.runway}, line up and wait, ${a.call}.`);
 }else if(name==='takeoff'){
  if(a.kind!=='DEPARTURE'||a.phase!=='lineupReady'){log('SYSTEM','First taxi to the holding point, then line up and wait.');return}
  if(Pro.runwayOccupied(a,aircraft)){log('SYSTEM','RUNWAY OCCUPIED — takeoff clearance blocked by simulation.');return}
  a.phase='takeoff';a.progress=0;pilot(a,`Cleared for takeoff runway ${a.runway}, ${a.call}.`);
 }else if(name==='continueTaxi'){
  if(!['hold','taxiRunway','taxiReady','taxi'].includes(a.phase)){log('SYSTEM','No taxi movement to resume for this aircraft.');return}
  if(a.phase==='hold'&&a.heldProgress!=null){a.phase='taxiRunway';a.progress=a.heldProgress;delete a.heldProgress;pilot(a,`Continuing taxi to runway ${a.runway}, ${a.call}.`)}
  else if(a.phase==='hold'){log('SYSTEM','Already at runway holding point.');return}
  else if(a.phase==='taxi'){pilot(a,`Continuing taxi to the gate, ${a.call}.`)}
  else {a.phase='taxiRunway';pilot(a,`Continue taxi to the holding point, ${a.call}.`)}
 }else if(name==='exitRunway'){
  if(!['rollout'].includes(a.phase)||a.kind!=='ARRIVAL'){log('SYSTEM','Aircraft is not in a position to exit a runway.');return}
  a.phase='exitRunway';a.progress=0;a.spd=12;pilot(a,`Exiting runway when able, ${a.call}.`)
 }else if(name==='goAround'){
  if(a.kind!=='ARRIVAL'||!['approach','cleared','landing'].includes(a.phase)){log('SYSTEM','Go around is available to inbound aircraft on approach or landing.');return}
  a.phase='goAround';a.progress=0;a.pitch=12;a.alt=Math.max(a.alt,700);a.spd=Math.max(a.spd,145);pilot(a,`Going around, climbing, ${a.call}.`)
 }
 renderSide();
}
function normalizeSpeech(raw){
 let s=raw.toLowerCase().replace(/[.,!?]/g,' ').replace(/\b(oh|zero)\b/g,'0');
 const nums={one:'1',two:'2',three:'3',four:'4',five:'5',six:'6',seven:'7',eight:'8',nine:'9'};
 s=s.replace(/\b(one|two|three|four|five|six|seven|eight|nine)\b/g,w=>nums[w]);
 s=s.replace(/\b(left)\b/g,'l').replace(/\b(right)\b/g,'r');
 s=s.replace(/\b(runway)\s*(twenty 2|2 2|twenty two|two two)\s*(left|right|l|r)\b/g,'runway 22$3');
 s=s.replace(/\b(runway)\s*(0 4|zero four|oh four|four)\s*(left|right|l|r)\b/g,'runway 04$3');
 s=s.replace(/\b(runway)\s*(?:0?4)\s*([lr])\b/g,'runway 04$2');
 s=s.replace(/\b(runway)\s*(2)(2)\s*([lr])\b/g,'runway $2$3$4');
 return s.replace(/\s+/g,' ').trim();
}
function parseCommand(raw){
 const original=raw.trim();if(!original)return;
 const s=normalizeSpeech(original);
 if(/\b(not|cancel|negative|do not|don't|hold off)\b/.test(s)){log('SYSTEM','Ambiguous or negative instruction — no clearance issued.');return}
 log('YOU / TOWER',original);
 // Match callsign flexibly; if speech recognition omits it, use the selected target.
 let a=aircraft.find(x=>{
   const call=normalizeSpeech(x.call);
   const compact=s.replace(/[^a-z0-9]/g,'');
   const ccompact=call.replace(/[^a-z0-9]/g,'');
   return s.includes(call)||compact.includes(ccompact);
 });
 if(!a){log('SYSTEM','Callsign not recognized. Include the full callsign in your transmission.');return}
 if(!a){log('SYSTEM','Select an aircraft first.');return}
 const rm=s.match(/\brunway\s*(04[lr]|22[lr]|11|29)\b/);
 if(rm&&rm[1].toUpperCase()!==a.runway){log('SYSTEM','Runway reassignment is not supported by this scenario. Assigned runway '+a.runway+'.');return}
 select(a.id);
 // Broad, forgiving intent matching for natural spoken and typed ATC commands.
 const isPushback=/\b(push ?back|pushback|push and start|push start|clear(ed)? to push|approve(d)? push|push approved|push to the alley)\b/.test(s);
 const isTaxiRunway=/\b(taxi|proceed|continue)\b.*\b(runway|hold short|departure runway)\b/.test(s) || /\btaxi (to )?(04[lr]|22[lr]|11|29)\b/.test(s);
 const isContactGround=/\b(contact|switch to|monitor|call)\b.*\bground\b/.test(s);
 const isLand=/\b(clear(ed)? to land|land(ing)? clearance|land on|land runway|cleared land)\b/.test(s);
 const isTakeoff=/\b(clear(ed)? for take ?off|take ?off clearance|take ?off|depart now)\b/.test(s);
 const isLineup=/\b(line ?up( and wait)?|position and hold|enter runway)\b/.test(s);
 const isHold=/\b(hold short|hold position|hold your position|stop and hold|remain clear|stand by|wait there)\b/.test(s);
 const isTaxiGate=/\b(taxi to gate|taxi to the gate|proceed to gate|taxi to terminal|taxi to stand)\b/.test(s);
 const isContinue=/\b(continue approach|resume approach|continue inbound|keep coming|proceed inbound)\b/.test(s);
 const isGoAround=/\b(go around|go-around|abort landing|discontinue approach)\b/.test(s);
 const isExit=/\b(exit runway when able|vacate runway|exit runway|vacate when able)\b/.test(s);
 const isContinueTaxi=/\b(continue taxi|resume taxi|continue to taxi|proceed taxi)\b/.test(s);
 if(isGoAround)action('goAround');
 else if(isExit)action('exitRunway');
 else if(isContinueTaxi)action('continueTaxi');
 else if(isPushback)action('pushback');
 else if(isContactGround){pilot(a,`Contact Ground on the published ground frequency, ${a.call}.`);log('SYSTEM','Frequency handoff acknowledged in this simulation.');}
 else if(isTaxiRunway)action('taxiRunway');
 else if(isLand)action('land');
 else if(isLineup)action('lineup');
 else if(isTakeoff)action('takeoff');
 else if(isHold)action('hold');
 else if(isTaxiGate||(/\btaxi\b/.test(s)&&a.kind==='ARRIVAL'))action('taxi');
 else if(isContinue)action('approach');
 else if(/\b(radio check|how do you read|readability)\b/.test(s))pilot(a,`Read you five by five, ${a.call}.`);
 else if(/\b(hello|good morning|good afternoon|good evening|tower)\b/.test(s))pilot(a,`Go ahead, ${a.call}.`);
 else {
   log('SYSTEM',`I heard: "${original}". I couldn't identify the instruction. Try continue taxi, exit runway when able, go around, line up and wait, cleared for takeoff, or cleared to land.`);
   pilot(a,`Say again, ${a.call}.`);
 }
 $('command').value='';
}
function addTraffic(automatic=false){
 if(aircraft.filter(a=>a.phase!=='departed').length>=24){log('SYSTEM','Traffic limit reached (24 active aircraft).');return}
 const calls=['AMERICAN 173','UNITED 551','SOUTHWEST 921','AIR CANADA 804','SPIRIT 390','UPS 771'];
 const types=['A320','B738','E175','B752'];let n=aircraft.length+1,kind=Math.random()>.45?'ARRIVAL':'DEPARTURE';
 let a={id:n,call:calls[Math.floor(Math.random()*calls.length)]+'-'+n,type:types[Math.floor(Math.random()*types.length)],kind,x:kind==='ARRIVAL'?40:900,y:kind==='ARRIVAL'?150:480,alt:kind==='ARRIVAL'?4300:0,spd:kind==='ARRIVAL'?180:0,hdg:kind==='ARRIVAL'?220:40,phase:kind==='ARRIVAL'?'approach':'gate',runway:kind==='ARRIVAL'?'22L':'22R',color:['#76d5ff','#ffb17c','#b8e6a0'][n%3],progress:0};aircraft.push(a);if(!automatic)select(a.id);else renderSide();log('SYSTEM',a.call+' added to scenario.');
}
function commandPilotResponse(a,txt){pilot(a,txt)}
function setView(v){if(!Pro.views.includes(v))return;view=v;pan=0;$('controllerCamera').hidden=v!=='tower';document.querySelectorAll('.tab').forEach(b=>{b.classList.toggle('active',b.dataset.view===v);b.setAttribute('aria-pressed',String(b.dataset.view===v))});$('viewTitle').textContent=Pro.labels[v].toUpperCase();$('viewHint').textContent=['tower','runway','cockpit','chase'].includes(v)?'PROCEDURAL 3D · ILLUSTRATIVE':'SIMULATED · SELECT TRAFFIC';}
document.querySelectorAll('.tab').forEach(b=>b.onclick=()=>setView(b.dataset.view));
document.querySelectorAll('[data-action]').forEach(b=>b.onclick=()=>{log('YOU / TOWER',getSel().call+' — '+b.textContent);action(b.dataset.action)});
$('send').onclick=()=>parseCommand($('command').value);
$('command').addEventListener('keydown',e=>{if(e.key==='Enter')parseCommand(e.target.value)});
$('newTraffic').onclick=()=>addTraffic(false);
function setDrawer(name){const a=$(name),b=$(name+'Toggle');a.hidden=!a.hidden;b.setAttribute('aria-expanded',String(!a.hidden))}
$('weatherToggle').onclick=()=>setDrawer('weather');$('settingsToggle').onclick=()=>setDrawer('settings');
function refreshWeather(){
 for(const [id,txt] of Object.entries({windBadge:String(weather.windDir).padStart(3,'0')+'° / '+String(weather.wind).padStart(2,'0')+' KT',visBadge:weather.visibility+' SM',weatherBadge:weather.condition.toUpperCase(),hourOut:String(weather.hour).padStart(2,'0')+':00',dirOut:weather.windDir+'°',windOut:weather.wind+' kt',visOut:weather.visibility+' SM'}))$(id).textContent=txt;
 $('weatherNote').textContent=(Pro.braking(weather.condition)<1?'Reduced simulated braking; longer rollout. ':'Normal simulated braking. ')+(weather.visibility<=1?'Low visual visibility. ':'')+'Wind is informational. Weather does not change assigned runways.';
}
$('condition').onchange=e=>{weather.condition=e.target.value;weather.visibility=Pro.presets[weather.condition];$('visibility').value=weather.visibility;refreshWeather()};
for(const [id,field] of Object.entries({hour:'hour',windDir:'windDir',wind:'wind',visibility:'visibility',pace:'pace'}))$(id).oninput=e=>{weather[field]=Number(e.target.value);refreshWeather()};
function togglePause(){paused=!paused;$('pause').textContent=paused?'Resume':'Pause';$('simState').textContent=paused?'PAUSED':'RUNNING';}
$('pause').onclick=togglePause;$('panLeft').onclick=()=>{pan-=.16};$('panRight').onclick=()=>{pan+=.16};
let voiceStarting=false,voiceStopping=false,voiceFinal='',voiceInterim='',pttHeld=false,voiceCancelled=false,voiceError=false;
function updateKey(){let label=Pro.keyLabel(pttCode);$('bindKey').textContent=label+' · Change';$('pttKey').textContent=label==='Right Ctrl'?'R CTRL':label;$('micStatus').textContent='Hold '+label+' or the microphone button to transmit.';}
function setKey(code){pttCode=code;binding=false;saveSetting('ptt',code);updateKey()}
$('bindKey').onclick=()=>{binding=true;$('bindKey').textContent='Press new shortcut (Esc cancels)…'};
$('resetKey').onclick=()=>setKey('ControlRight');
$('pilotAudio').value=audioEnabled?'on':'off';$('pilotAudio').onchange=e=>{audioEnabled=e.target.value==='on';saveSetting('audio',e.target.value);if(!audioEnabled&&'speechSynthesis'in window)speechSynthesis.cancel()};
$('testAudio').onclick=()=>{if(!('speechSynthesis'in window)){ $('micStatus').textContent='Pilot voice unavailable. Readbacks remain visible.';return;}if(!audioEnabled){$('micStatus').textContent='Enable pilot voice in Settings first.';return}speechSynthesis.cancel();speak('Newark Tower, radio check, loud and clear.',getSel());$('micStatus').textContent='Audio test requested.'};
function pttVisual(active){$('ptt').classList.toggle('transmitting',active);$('ptt').setAttribute('aria-pressed',String(active));}
function beginVoice(){
 if(!sessionActive)return;
 if(binding||pttHeld||voiceStarting||listening||voiceStopping)return;
 const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
 if(!SR){$('micStatus').textContent='Speech recognition unavailable. Use typed or button clearances.';return}
 pttHeld=true;voiceStarting=true;voiceStopping=false;voiceCancelled=false;voiceError=false;voiceFinal='';voiceInterim='';
 if('speechSynthesis'in window)speechSynthesis.cancel();
 pttVisual(true);$('micStatus').textContent='Opening microphone…';
 try{recognition=new SR();recognition.lang='en-US';recognition.interimResults=true;recognition.continuous=!(/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1));
 recognition.onstart=()=>{voiceStarting=false;listening=true;if(voiceCancelled){recognition.abort();return}if(!pttHeld){voiceStopping=true;recognition.stop();return}$('micStatus').textContent='TRANSMITTING — release to finish.'};
 recognition.onresult=e=>{voiceFinal='';voiceInterim='';for(let i=0;i<e.results.length;i++){const v=e.results[i];if(v.isFinal)voiceFinal+=' '+v[0].transcript;else voiceInterim+=' '+v[0].transcript;}const preview=(voiceFinal+voiceInterim).trim();$('command').value=preview;$('micStatus').textContent='Hearing: '+preview};
 recognition.onerror=e=>{voiceError=true;$('micStatus').textContent='Microphone: '+e.error+'. Use typed or button clearances.'};
 recognition.onend=()=>{voiceStarting=false;listening=false;voiceStopping=false;pttHeld=false;pttVisual(false);const full=voiceFinal.trim();if(!voiceCancelled&&!voiceError&&full&&!voiceInterim.trim()){$('micStatus').textContent='Received: '+full;parseCommand(full)}else if(!voiceCancelled&&!voiceError){$('micStatus').textContent='No final speech received. Review text and press Send.'}voiceFinal='';voiceInterim='';recognition=null};
 recognition.start();
 }catch(e){pttHeld=false;voiceStarting=false;voiceStopping=false;listening=false;pttVisual(false);$('micStatus').textContent='Could not open microphone. Use typed clearances.';}
}
function finishVoice(cancel=false){if(!pttHeld&&!voiceStarting&&!listening)return;pttHeld=false;pttVisual(false);if(cancel){voiceCancelled=true;$('micStatus').textContent='Transmission cancelled.'}else{$('micStatus').textContent='Finishing transmission…'}if(listening&&recognition){voiceStopping=true;try{cancel?recognition.abort():recognition.stop()}catch{}}}
$('ptt').addEventListener('pointerdown',e=>{if(e.button!==0)return;e.preventDefault();try{$('ptt').setPointerCapture(e.pointerId)}catch{}beginVoice()});
$('ptt').addEventListener('pointerup',e=>{e.preventDefault();finishVoice()});
$('ptt').addEventListener('pointercancel',()=>finishVoice(true));
$('ptt').addEventListener('lostpointercapture',()=>{if(pttHeld)finishVoice(true)});
$('ptt').addEventListener('keydown',e=>{if(['Space','Enter'].includes(e.code)){e.preventDefault();if(!e.repeat)beginVoice()}});
$('ptt').addEventListener('keyup',e=>{if(['Space','Enter'].includes(e.code)){e.preventDefault();finishVoice()}});
window.addEventListener('blur',()=>finishVoice(true));document.addEventListener('visibilitychange',()=>{if(document.hidden)finishVoice(true)});
window.addEventListener('keydown',e=>{
 if(!sessionActive)return;
 if(binding){e.preventDefault();if(e.code==='Escape'){binding=false;updateKey()}else if(Pro.validKey(e.code))setKey(e.code);else $('bindKey').textContent='Choose a modifier, letter, Space, 0 or 9';return}
 if(e.repeat)return;const editing=['INPUT','TEXTAREA','SELECT'].includes(e.target.tagName);
 if(e.code===pttCode&&(!editing||pttCode==='ControlRight'||pttCode==='ControlLeft')){e.preventDefault();beginVoice();return}
 if(editing||e.target.tagName==='BUTTON'||e.ctrlKey||e.altKey||e.metaKey)return;
 const i=/^(?:Digit|F)([1-8])$/.exec(e.code);if(i){e.preventDefault();setView(Pro.views[Number(i[1])-1]);return}
 if(e.code==='ArrowLeft'){e.preventDefault();pan-=.16}if(e.code==='ArrowRight'){e.preventDefault();pan+=.16}
 if(e.key==='+'||e.key==='=')zoom=Math.min(5,zoom+.25);else if(e.key==='-')zoom=Math.max(1,zoom-.25);else return;
 $('zoom').value=zoom;$('zoomValue').textContent=zoom.toFixed(1)+'×';
});
window.addEventListener('keyup',e=>{if(e.code===pttCode){e.preventDefault();finishVoice()}});
refreshWeather();updateKey();setView('tower');
function fit(){let r=canvas.getBoundingClientRect();let dpr=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(r.width*dpr);canvas.height=Math.round(r.height*dpr);ctx.setTransform(dpr,0,0,dpr,0,0)}
new ResizeObserver(fit).observe(canvas);fit();
function canvasPoint(e){const r=canvas.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top,w:r.width,h:r.height}}
// Use the last drawn hit targets, not predicted future coordinates.
let hitTargets=[];
canvas.addEventListener('click',e=>{
 const p=canvasPoint(e);let best=null,dist=Infinity;
 for(const target of hitTargets){const d=Math.hypot(p.x-target.x,p.y-target.y);if(d<=target.radius&&d<dist){dist=d;best=target.id;}}
 if(best!==null)select(best);
});
$('zoom').addEventListener('input',e=>{zoom=Number(e.target.value);$('zoomValue').textContent=zoom.toFixed(1)+'×';});
function roundRect(x,y,w,h,r,fill,stroke){ctx.beginPath();ctx.roundRect(x,y,w,h,r);if(fill){ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.stroke()}}
function drawGrid(w,h){ctx.strokeStyle='#183044';ctx.lineWidth=1;for(let x=0;x<w;x+=40){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke()}for(let y=0;y<h;y+=40){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke()}}
function drawRunways(w,h){
 // Stylized airport diagram, runway geometry based on EWR's parallel 04L/22R and 04R/22L pair plus 11/29.
 ctx.save();ctx.translate(w*.5,h*.51);ctx.rotate(-.30);
 ctx.fillStyle='#152b2d';ctx.fillRect(-w*.46,-h*.40,w*.92,h*.80);
 for(let i=0;i<3;i++){let yy=-105+i*100;ctx.fillStyle='#343e45';ctx.fillRect(-w*.44,yy,w*.88,48);ctx.strokeStyle='#c7c8b5';ctx.setLineDash([18,14]);ctx.beginPath();ctx.moveTo(-w*.43,yy+24);ctx.lineTo(w*.43,yy+24);ctx.stroke();ctx.setLineDash([]);ctx.fillStyle='#f0f0df';ctx.font='bold 14px Segoe UI';ctx.fillText(i===0?'04L  /  22R':i===1?'04R  /  22L':'11  /  29',-w*.42,yy+17);ctx.fillText(i===0?'22R  /  04L':i===1?'22L  /  04R':'29  /  11',w*.34,yy+17)}
 ctx.restore();
 // Terminal blocks and taxiway texture
 ctx.fillStyle='#31444a';ctx.fillRect(w*.37,h*.36,w*.18,25);ctx.fillRect(w*.38,h*.64,w*.16,25);
 ctx.fillStyle='#a8b7b2';ctx.font='11px Segoe UI';ctx.fillText('TERMINAL C',w*.40,h*.34);ctx.fillText('TERMINAL A / B',w*.39,h*.70);
}
function drawPlane(x,y,angle,color,size=46,type='B738',call='',pitch=0){
 const t=(type||'B738').toUpperCase();
 const wide=t.includes('767')||t.includes('757')||t.includes('752')||t.includes('763')||t.includes('777')||t.includes('787')||t.includes('A330');
 const regional=t.includes('E1')||t.includes('CRJ')||t.includes('ERJ')||t.includes('E195');
 const length=size*(wide?1.13:regional?.82:1);
 const sprite=spriteFor(call);
 // The sprite is a detailed overhead airline aircraft, nose facing up.
 ctx.save();ctx.translate(x,y);ctx.rotate(angle);const pitchScale=1-Math.min(.16,Math.abs(pitch)*.006);ctx.scale(1,pitchScale);
 ctx.shadowColor='rgba(0,0,0,.55)';ctx.shadowBlur=Math.max(2,size*.08);ctx.shadowOffsetY=2;
 if(sprite&&sprite.complete&&sprite.naturalWidth){
   const aspect=sprite.naturalWidth/sprite.naturalHeight;
   const width=length*aspect;
   ctx.drawImage(sprite,-width/2,-length/2,width,length);
 } else {
   ctx.fillStyle='#f3f6f8';ctx.strokeStyle='#33434c';ctx.lineWidth=1.2;
   ctx.beginPath();ctx.moveTo(0,-length*.5);ctx.lineTo(length*.43,-length*.02);ctx.lineTo(length*.40,length*.13);ctx.lineTo(length*.12,length*.08);ctx.lineTo(length*.16,length*.42);ctx.lineTo(0,length*.50);ctx.lineTo(-length*.16,length*.42);ctx.lineTo(-length*.12,length*.08);ctx.lineTo(-length*.40,length*.13);ctx.lineTo(-length*.43,-length*.02);ctx.closePath();ctx.fill();ctx.stroke();
 }
 ctx.restore();
}
// Simplified taxiway and runway centerline network over the satellite reference.
// Coordinates are normalized to the displayed aerial image; paths are illustrative, not chart data.
const GATES={3:[.405,.755],4:[.435,.695],6:[.375,.795]};
const ROUTES={
 arrivalFinal:[[.690,.075],[.655,.180],[.630,.300],[.615,.420],[.610,.535],[.610,.635]],
 arrivalRoll:[[.610,.635],[.610,.675],[.610,.715],[.595,.745],[.565,.755]],
 arrivalTaxi:[[.565,.755],[.530,.755],[.495,.735],[.465,.715],[.435,.695],[.405,.675]],
 departureTaxi:[[.405,.755],[.435,.735],[.470,.705],[.505,.675],[.535,.645],[.560,.615]],
 departureLineup:[[.560,.615],[.560,.635],[.560,.660]],
 departureTakeoff:[[.560,.660],[.560,.700],[.560,.745],[.560,.790]],
 runwayExit:[[.610,.715],[.590,.730],[.565,.755],[.530,.755],[.495,.735]]
};
function pointOnRoute(points,p){
 const lengths=[];let total=0;
 for(let i=0;i<points.length-1;i++){const dx=points[i+1][0]-points[i][0],dy=points[i+1][1]-points[i][1],d=Math.hypot(dx,dy);lengths.push(d);total+=d}
 let target=Math.max(0,Math.min(1,p))*total,acc=0;
 for(let i=0;i<lengths.length;i++){
  if(target<=acc+lengths[i]||i===lengths.length-1){
   const t=lengths[i]?(target-acc)/lengths[i]:0;
   const x=points[i][0]+(points[i+1][0]-points[i][0])*t;
   const y=points[i][1]+(points[i+1][1]-points[i][1])*t;
   const angle=Math.atan2(points[i+1][1]-points[i][1],points[i+1][0]-points[i][0])+Math.PI/2;
   return [x,y,angle];
  }acc+=lengths[i];
 }
 return [points[0][0],points[0][1],0];
}
function runwayOffset(a,base){return (a.runway==='22R'||a.runway==='04L')?base-.05:base}
function departureGate(a){return GATES[a.id]||[.405,.755]}
function departureTaxiRoute(a){const g=departureGate(a),rx=runwayOffset(a,.560);return [g,[g[0]+.025,g[1]-.018],[.470,.705],[.505,.675],[.535,.645],[rx,.615]]}
function mapPlanePosition(a){
 if(a.kind==='ARRIVAL'){
  const rx=runwayOffset(a,.610),dx=rx-.610;const shifted=pts=>pts.map(([x,y])=>[x+dx,y]);
  if(['approach','cleared','goAround'].includes(a.phase))return pointOnRoute(shifted(a.phase==='goAround'?[[.610,.635],[.650,.520],[.680,.380],[.700,.220],[.730,.080]]:ROUTES.arrivalFinal),a.progress||0);
  if(['landing','rollout'].includes(a.phase))return pointOnRoute(shifted(ROUTES.arrivalRoll),a.progress||0);
  if(a.phase==='landed')return shifted(ROUTES.arrivalRoll).slice(-1)[0];
  if(a.phase==='exitRunway')return pointOnRoute(shifted(ROUTES.runwayExit),a.progress||0);
  if(a.phase==='taxi')return pointOnRoute(ROUTES.arrivalTaxi,a.progress||0);
  if(a.phase==='gate')return [...ROUTES.arrivalTaxi.at(-1),0];
  return ROUTES.arrivalFinal[ROUTES.arrivalFinal.length-1];
 }
 const gate=departureGate(a),pushEnd=[gate[0]+.018,gate[1]-.015];
 if(a.phase==='gate')return [...gate,0];
 if(a.phase==='pushback')return pointOnRoute([gate,pushEnd],a.progress||0);
 if(a.phase==='taxiReady')return [...pushEnd,Math.PI/2];
 if(a.phase==='taxiRunway')return pointOnRoute(departureTaxiRoute(a),a.progress||0);
 const rx=runwayOffset(a,.560),shifted=pts=>pts.map(([x,y])=>[x+(rx-.560),y]);
 if(a.phase==='hold')return a.heldProgress!=null?pointOnRoute(departureTaxiRoute(a),a.heldProgress):[rx,.615,0];
 if(a.phase==='lineup')return pointOnRoute(shifted(ROUTES.departureLineup),a.progress||0);
 if(a.phase==='lineupReady')return [rx,.660,0];
 if(a.phase==='takeoff')return pointOnRoute(shifted(ROUTES.departureTakeoff),a.progress||0);
 if(a.phase==='airborne')return [rx,.790+(a.progress||0)*.12,-.12];
 return [...gate,0];
}
function mapXY(nx,ny,w,h){const iw=airportMap.naturalWidth||1536,ih=airportMap.naturalHeight||1024,scale=Math.min(w/iw,h/ih),dw=iw*scale,dh=ih*scale;return [(w-dw)/2+nx*dw,(h-dh)/2+ny*dh]}
function drawGroundNetwork(w,h){
 const line=(pts,color,width,dash=[])=>{ctx.beginPath();pts.forEach((p,i)=>{const q=mapXY(p[0],p[1],w,h);i?ctx.lineTo(q[0],q[1]):ctx.moveTo(q[0],q[1])});ctx.strokeStyle=color;ctx.lineWidth=width;ctx.setLineDash(dash);ctx.lineCap='round';ctx.lineJoin='round';ctx.stroke();ctx.setLineDash([])};
 // Route centerlines are drawn on the same normalized satellite-map coordinate plane as aircraft.
 line([[.405,.755],[.435,.735],[.470,.705],[.505,.675],[.535,.645],[.560,.615]],'rgba(255,218,125,.9)',3,[8,6]);
 line([[.565,.755],[.530,.755],[.495,.735],[.465,.715],[.435,.695],[.405,.675]],'rgba(130,220,255,.82)',3,[8,6]);
 line([[.610,.635],[.610,.675],[.610,.715],[.595,.745],[.565,.755]],'rgba(130,220,255,.82)',3,[8,6]);
 // Runway 22R/04L and 22L/04R centerline guidance.
 line([[.560,.200],[.560,.790]],'rgba(255,255,255,.30)',2,[12,10]);
 line([[.610,.160],[.610,.720]],'rgba(255,255,255,.30)',2,[12,10]);
 ctx.save();ctx.strokeStyle='rgba(255,245,210,.95)';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(w*.545,h*.608);ctx.lineTo(w*.575,h*.608);ctx.stroke();ctx.restore();
}
function drawMapBase(w,h){
 ctx.fillStyle='#263238';ctx.fillRect(0,0,w,h);
 if(airportMap.complete&&airportMap.naturalWidth){
   const iw=airportMap.naturalWidth,ih=airportMap.naturalHeight;
   const scale=Math.min(w/iw,h/ih),dw=iw*scale,dh=ih*scale;
   ctx.drawImage(airportMap,(w-dw)/2,(h-dh)/2,dw,dh);
 } else {
   ctx.fillStyle='#182b36';ctx.fillRect(0,0,w,h);
   ctx.fillStyle='#fff';ctx.font='14px Segoe UI';ctx.fillText('Loading EWR aerial map…',20,30);
 }
}
function drawRadar(w,h){
 drawMapBase(w,h);drawGroundNetwork(w,h);
 // Subtle translucent tactical overlay while preserving the photographic airport detail.
 ctx.fillStyle='rgba(4,18,28,.12)';ctx.fillRect(0,0,w,h);
 ctx.fillStyle='rgba(4,15,24,.78)';roundRect(12,12,210,30,6,'rgba(4,15,24,.78)','rgba(255,255,255,.2)');
 ctx.fillStyle='#fff';ctx.font='bold 11px Segoe UI';ctx.fillText('EWR · OVERHEAD AIRFIELD VIEW',23,31);
 // Runway labels on the image are illustrative orientation labels, not operational markings.
 ctx.font='bold 10px Segoe UI';ctx.fillStyle='rgba(255,255,255,.9)';
 {const p1=mapXY(.56,.88,w,h),p2=mapXY(.61,.88,w,h),p3=mapXY(.47,.47,w,h);ctx.fillText('04L / 22R',p1[0],p1[1]);ctx.fillText('04R / 22L',p2[0],p2[1]);ctx.fillText('11 / 29',p3[0],p3[1]);}
 aircraft.forEach(a=>{
   if(a.phase==='departed')return;
   const [nx,ny,angle]=mapPlanePosition(a),[x,y]=mapXY(nx,ny,w,h);
   hitTargets.push({id:a.id,x,y,radius:36});
   drawPlane(x,y,a.angle??angle??((a.hdg||220)*Math.PI/180),a.color,46,a.type,a.call,a.pitch||0);
   if(a.id===selected){ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y,31,0,Math.PI*2);ctx.stroke()}
   const labelX=Math.max(8,Math.min(w-145,x+30)),labelY=Math.max(22,y-22);
   ctx.strokeStyle='rgba(235,245,255,.55)';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x+8,y-5);ctx.lineTo(labelX-4,labelY-5);ctx.stroke();
   roundRect(labelX-3,labelY-12,132,27,4,'rgba(4,14,20,.88)','rgba(255,255,255,.32)');
   ctx.fillStyle=a.color;ctx.font='bold 10px Consolas';ctx.fillText(a.call,labelX,labelY);
   ctx.fillStyle='#fff';ctx.font='9px Consolas';ctx.fillText(`${Math.round(a.alt)}ft  ${Math.round(a.spd)}kt`,labelX,labelY+10);
 });
 ctx.fillStyle='rgba(4,14,20,.8)';roundRect(12,h-31,215,20,4,'rgba(4,14,20,.8)','rgba(255,255,255,.15)');
 ctx.fillStyle='#eaf4f8';ctx.font='9px Segoe UI';ctx.fillText('SATELLITE MAP · SIMULATED TRAFFIC OVERLAY',20,h-17);
}
function drawRunwayView(w,h){
 // Ground-level runway camera: horizon, converging runway edges, centerline and live aircraft.
 const g=ctx.createLinearGradient(0,0,0,h);g.addColorStop(0,'#142638');g.addColorStop(.38,'#31434a');g.addColorStop(1,'#101a20');ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
 ctx.fillStyle='#23343a';ctx.fillRect(0,h*.36,w,h*.64);
 // distant airport silhouettes
 ctx.fillStyle='#53635e';for(let i=0;i<18;i++){const x=i*w/18;const bh=18+(i*17%35);ctx.fillRect(x,h*.36-bh,w/22,bh)}
 const cx=w*.53,hy=h*.36;ctx.fillStyle='#303a3e';ctx.beginPath();ctx.moveTo(cx-w*.08,hy);ctx.lineTo(cx+w*.08,hy);ctx.lineTo(w*.96,h);ctx.lineTo(w*.04,h);ctx.closePath();ctx.fill();
 ctx.strokeStyle='#e5e5d7';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(cx-w*.08,hy);ctx.lineTo(w*.04,h);ctx.moveTo(cx+w*.08,hy);ctx.lineTo(w*.96,h);ctx.stroke();
 ctx.strokeStyle='#f4f1d8';ctx.lineWidth=2;ctx.setLineDash([24,20]);ctx.beginPath();ctx.moveTo(cx,hy);ctx.lineTo(cx,h);ctx.stroke();ctx.setLineDash([]);
 ctx.fillStyle='#dce8e8';ctx.font='bold 12px Segoe UI';ctx.fillText('RUNWAY 22 · SIMULATED GROUND CAMERA',14,24);
 const active=aircraft.filter(a=>a.phase!=='departed');
 active.forEach(a=>{let pos=mapPlanePosition(a),onRunway=['landing','rollout','lineup','lineupReady','takeoff','exitRunway'].includes(a.phase);let depth=onRunway?Math.max(0,Math.min(1,(pos[1]-.60)/.20)):.08;let x=cx+(pos[0]-.56)*w*.45;let y=hy+depth*h*.60+20;let size=onRunway?18+depth*55:13;hitTargets.push({id:a.id,x,y,radius:Math.max(32,size*.65)});drawPlane(x,y,a.angle??(Math.PI+(pos[2]||0)),a.color,size,a.type,a.call,a.pitch||0);if(a.id===selected){ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y,size*.72,0,Math.PI*2);ctx.stroke()}ctx.fillStyle='#fff';ctx.font='bold 11px Consolas';ctx.fillText(a.call,Math.min(w-130,x+size),y-10)});
 ctx.fillStyle='rgba(2,10,16,.75)';roundRect(12,h-36,250,24,5,'rgba(2,10,16,.75)','rgba(255,255,255,.2)');ctx.fillStyle='#d9e9ef';ctx.font='10px Segoe UI';ctx.fillText('LOW-ANGLE CAMERA · SIMULATED RUNWAY ACTION',20,h-20);
}
function drawBinoculars(w,h){
 const a=getSel(),[nx,ny,angle]=mapPlanePosition(a);drawMapBase(w,h);
 if(airportMap.complete&&airportMap.naturalWidth){const iw=airportMap.naturalWidth,ih=airportMap.naturalHeight,cropW=iw/zoom,cropH=ih/zoom;const sx=Math.max(0,Math.min(iw-cropW,nx*iw-cropW/2)),sy=Math.max(0,Math.min(ih-cropH,ny*ih-cropH/2));ctx.drawImage(airportMap,sx,sy,cropW,cropH,0,0,w,h)}
 const px=w/2,py=h/2;hitTargets.push({id:a.id,x:px,y:py,radius:Math.min(115,50+zoom*12.5)});drawPlane(px,py,a.angle??angle??((a.hdg||220)*Math.PI/180),a.color,Math.min(230,100+zoom*25),a.type,a.call,a.pitch||0);
 ctx.strokeStyle='rgba(240,250,255,.8)';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(px,py,Math.min(w,h)*.27,0,Math.PI*2);ctx.moveTo(px-22,py);ctx.lineTo(px+22,py);ctx.moveTo(px,py-22);ctx.lineTo(px,py+22);ctx.stroke();
 ctx.fillStyle='rgba(3,12,18,.82)';roundRect(12,12,285,55,6,'rgba(3,12,18,.82)','rgba(255,255,255,.22)');ctx.fillStyle='#fff';ctx.font='bold 12px Segoe UI';ctx.fillText(a.call+' · '+a.type,22,31);ctx.fillStyle='#cfe0e8';ctx.font='10px Segoe UI';ctx.fillText(phaseText(a.phase)+' / RWY '+a.runway+' / '+zoom.toFixed(1)+'×',22,48);
}

function drawScope(w,h,mode){
 ctx.fillStyle='#091a20';ctx.fillRect(0,0,w,h);drawGrid(w,h);
 const ground=mode==='ground';
 if(ground){drawGroundNetwork(w,h);for(const x of [.56,.61]){const [x1,y1]=mapXY(x,.16,w,h),[x2,y2]=mapXY(x,.80,w,h);ctx.strokeStyle='#799c99';ctx.lineWidth=10;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke()}}
 else{ctx.strokeStyle='#3a5c58';for(let i=1;i<=4;i++){ctx.beginPath();ctx.arc(w/2,h/2,i*Math.min(w,h)/9,0,Math.PI*2);ctx.stroke()}ctx.fillStyle='#a5c2c1';ctx.fillText('KEWR',w/2+8,h/2)}
 for(const a of aircraft){if(a.phase==='departed'||(ground?a.alt>50:a.alt<50))continue;const [nx,ny]=mapPlanePosition(a),[x,y]=ground?mapXY(nx,ny,w,h):[w*.5+(nx-.59)*w*1.4,h*.5+(ny-.6)*h*.75];if(x<10||x>w-10||y<10||y>h-10)continue;hitTargets.push({id:a.id,x,y,radius:25});ctx.fillStyle=a.id===selected?'#fff':'#88e8ad';ctx.fillRect(x-3,y-3,6,6);ctx.strokeStyle=ctx.fillStyle;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+13,y-15);ctx.stroke();ctx.font='11px monospace';ctx.fillText(a.call,Math.min(x+16,w-115),Math.max(14,y-15));ctx.fillText(ground?phaseText(a.phase):Math.round(a.alt/100)+'   '+Math.round(a.spd),Math.min(x+16,w-115),Math.max(26,y-3));}
 ctx.fillStyle='#b9d0ce';ctx.font='bold 11px monospace';ctx.fillText(ground?'GROUND SURVEILLANCE · SIM':'APPROACH SURVEILLANCE · SIM',12,20);
}
function draw(t){
 const w=canvas.clientWidth||canvas.width,h=canvas.clientHeight||canvas.height;
 hitTargets=[];ctx.clearRect(0,0,w,h);
 if(view==='aerial')drawRadar(w,h);
 else if(view==='binoculars')drawBinoculars(w,h);
 else if(view==='ground'||view==='approach')drawScope(w,h,view);
 else {const targets=aircraft.filter(a=>a.phase!=='departed').map(a=>{const [x,z,angle]=mapPlanePosition(a);return {...a,x,z,y:Math.max(0,a.alt)/32000,angle:a.angle??angle??0}});Pro.renderPerspective(ctx,w,h,view,targets,selected,weather,pan,zoom,hitTargets);}
 Pro.weatherOverlay(ctx,w,h,weather,t,['ground','approach'].includes(view));
}

function lerpAngle(from,to,t){let d=((to-from+Math.PI*3)%(Math.PI*2))-Math.PI;return from+d*Math.min(1,t)}
function tick(t){let dt=Math.min((t-last)/1000||0,.05);last=t;if(!sessionActive||paused){raf=requestAnimationFrame(tick);if(sessionActive)draw(t);return}spawnElapsed+=dt;while(spawnElapsed>=spawnInterval){spawnElapsed-=spawnInterval;addTraffic(true)}dt*=weather.pace;
 aircraft.forEach(a=>{
  const old=mapPlanePosition(a);a.prevAngle=a.angle??old[2]??0;
  if(a.phase==='approach'){a.progress=Math.min(.94,(a.progress||0)+dt*.004);a.alt=Math.max(600,a.alt-dt*20);a.pitch=-2;}
  if(a.phase==='cleared'){a.progress=(a.progress||0)+dt*.025;a.alt=Math.max(0,a.alt-dt*480);a.pitch=-3;if(a.progress>=1){a.phase='landing';a.progress=0;a.spd=135;log('SYSTEM',a.call+' crossing threshold runway '+a.runway+'.');renderSide()}}
  if(a.phase==='landing'){a.progress=(a.progress||0)+dt*.045;a.alt=Math.max(0,(a.alt||0)-dt*450);a.pitch=3;if(a.progress>=1){a.phase='rollout';a.progress=0;a.alt=0;a.spd=95;a.pitch=0;pilot(a,`Landing runway ${a.runway}, slowing, ${a.call}.`);renderSide()}}
  if(a.phase==='rollout'){a.progress=(a.progress||0)+dt*.055*Pro.braking(weather.condition);a.spd=Math.max(18,Math.round(95-a.progress*75));if(a.progress>=1){a.phase='landed';a.progress=0;a.spd=0;pilot(a,`Runway vacated, ${a.call}.`);renderSide()}}
  if(a.phase==='exitRunway'){a.progress=(a.progress||0)+dt*.045;a.spd=10;if(a.progress>=1){a.phase='taxi';a.progress=0;pilot(a,`Runway vacated, continuing to the gate, ${a.call}.`);renderSide()}}
  if(a.phase==='pushback'){a.progress=(a.progress||0)+dt*.18;if(a.progress>=1){a.phase='taxiReady';a.progress=0;pilot(a,`Pushback complete, facing the taxiway, ${a.call}.`);renderSide()}}
  if(a.phase==='taxiRunway'){a.progress=(a.progress||0)+dt*.035;a.spd=12;if(a.progress>=1){a.phase='hold';a.progress=0;delete a.heldProgress;a.spd=0;pilot(a,`Holding short runway ${a.runway}, ${a.call}.`);renderSide()}}
  if(a.phase==='lineup'){a.progress=(a.progress||0)+dt*.20;if(a.progress>=1){a.phase='lineupReady';a.progress=0;pilot(a,`Runway ${a.runway}, lined up and waiting, ${a.call}.`);renderSide()}}
  if(a.phase==='takeoff'){a.progress=(a.progress||0)+dt*.13;a.spd=Math.min(165,a.spd+dt*30);a.pitch=Math.min(14,(a.pitch||0)+dt*9);if(a.progress>=1){a.phase='airborne';a.progress=0;a.alt=500;pilot(a,`Airborne runway ${a.runway}, ${a.call}.`);renderSide()}}
  if(a.phase==='airborne'){a.progress=(a.progress||0)+dt*.018;a.alt+=dt*600;a.pitch=10;if(a.progress>1){a.phase='departed';renderSide()}}
  if(a.phase==='goAround'){a.progress=(a.progress||0)+dt*.045;a.alt+=dt*650;a.pitch=12;a.spd=Math.min(175,a.spd+dt*12);if(a.progress>=1){a.phase='approach';a.progress=0;a.alt=3000;a.pitch=0;a.spd=170;pilot(a,`Rejoining the approach, ${a.call}.`);renderSide()}}
  if(a.phase==='taxi'){a.progress=(a.progress||0)+dt*.045;a.spd=10;if(a.progress>=1){a.phase='gate';a.progress=0;a.spd=0;pilot(a,`At the gate, ${a.call}.`);renderSide()}}
  const pos=mapPlanePosition(a);const target=pos[2]??a.hdg*Math.PI/180;a.angle=lerpAngle(a.angle??target,target,Math.min(1,dt*2.6));
 });
 draw(t);raf=requestAnimationFrame(tick);
}

if('speechSynthesis'in window)speechSynthesis.onvoiceschanged=()=>{voiceProfiles={}};
setInterval(renderSide,500);
function startShift(level){
 const cfg=scenarios[level];if(!cfg)return false;
 sessionLevel=level;spawnElapsed=0;spawnInterval=cfg.spawn;paused=false;last=performance.now();
 aircraft.splice(0,aircraft.length,...(level==='easy'?[initialAircraft[0],initialAircraft[1],initialAircraft[2]]:initialAircraft).map(a=>({...a})));
 selected=1;listSignature='';voiceProfiles={};$('comms').replaceChildren();$('command').value='';
 if(level==='hard'){while(aircraft.length<cfg.count)addTraffic(true)}
 weather.pace=cfg.pace;$('pace').value=String(cfg.pace);$('pause').textContent='Pause';$('simState').textContent='RUNNING';
 sessionActive=true;setView('tower');renderSide();fit();log('SYSTEM',level.toUpperCase()+' shift started · '+cfg.count+' initial aircraft.');return true;
}
function stopShift(){sessionActive=false;finishVoice(true);if('speechSynthesis'in window)speechSynthesis.cancel();}
globalThis.EWRSession={start:startShift,stop:stopShift,status:()=>({active:sessionActive,level:sessionLevel,count:aircraft.length,pace:weather.pace,spawnInterval})};
renderSide();raf=requestAnimationFrame(tick);
setInterval(()=>{let d=new Date();$('clock').textContent='LOCAL '+d.toLocaleTimeString('en-US',{hour12:false})},1000);
})();

