const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const ids=new Map(),store=new Map(),windowEvents={},documentEvents={};
class El{
 constructor(id=''){this.id=id;this.tagName='DIV';this.value='';this.textContent='';this.innerHTML='';this.children=[];this.dataset={};this.style={};this.handlers={};this.hidden=false;this.attributes={};this.classList={toggle(){}};}
 addEventListener(type,fn){this.handlers[type]=fn} setAttribute(k,v){this.attributes[k]=v}
 querySelector(){return this.words??=new El()} appendChild(c){this.children.push(c)} replaceChildren(...c){this.children=c}
 getBoundingClientRect(){return {left:0,top:0,width:1000,height:650}} setPointerCapture(){}
}
const get=id=>{if(!ids.has(id))ids.set(id,new El(id));return ids.get(id)};
const ctx2d=new Proxy({createLinearGradient:()=>({addColorStop(){}})},{get:(o,k)=>o[k]??(()=>{})});
Object.assign(get('scene'),{clientWidth:1000,clientHeight:650,getContext:()=>ctx2d});
const viewNames=['tower','aerial','ground','approach','runway','cockpit','chase','binoculars'];
const tabs=viewNames.map(view=>Object.assign(new El(),{dataset:{view},textContent:view}));
const actions=['land','goAround','pushback','taxiRunway','lineup','takeoff','hold','continueTaxi','exitRunway','approach','taxi'].map(action=>Object.assign(new El(),{dataset:{action},textContent:action}));
const document={getElementById:get,createElement:()=>new El(),querySelectorAll:s=>s==='.tab'?tabs:actions,currentScript:{src:'https://example.com/professional/assets/build/app.js'},addEventListener:(k,f)=>documentEvents[k]=f};
let frame,rec;
class SR{constructor(){rec=this;}start(){this.onstart()}stop(){this.onend()}abort(){this.onend()}}
const win={addEventListener:(k,f)=>windowEvents[k]=f,SpeechRecognition:SR};
const sandbox={document,window:win,Image:class{},URL,ResizeObserver:class{observe(){}},devicePixelRatio:1,performance:{now:()=>0},requestAnimationFrame:cb=>{frame=cb;return 1},setInterval(){},navigator:{userAgent:'Desktop'},localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)}};
vm.createContext(sandbox);
for(const f of ['airport-layout.js','environment.js','app.js'])vm.runInContext(fs.readFileSync(path.join(root,'professional',f),'utf8'),sandbox);
const Pro=sandbox.EWRPro,session=sandbox.EWRSession;const layout=sandbox.EWRLayout;assert.equal(layout.runways.length,3);assert.equal(layout.rwy('22R').length,3352.8);assert.equal(layout.rwy('22L').width,45.72);const pos=layout.position({kind:'ARRIVAL',phase:'landing',runway:'22L',progress:0,id:1});assert(Math.abs(pos[0]-layout.at('22L',0)[0])<1e-8);
assert.equal(session.status().active,false);
for(const [level,count,pace,spawnInterval] of [['easy',3,.65,90],['hard',10,1.3,24],['medium',6,1,50]]){
 assert.equal(session.start(level),true);const status=session.status();
 assert.equal(status.count,count);assert.equal(status.pace,pace);assert.equal(status.spawnInterval,spawnInterval);assert(status.active);
 session.stop();assert.equal(session.status().active,false);
}
session.start('medium');
assert.equal(Pro.braking('snow'),.55);assert.equal(Pro.runwayPair('04R'),Pro.runwayPair('22L'));assert(Pro.runwayOccupied({id:1,runway:'04R'},[{id:2,runway:'22L',phase:'landing'}]));
assert.match(get('selectedCard').innerHTML,/UNITED 2147/);
for(const [i,tab] of tabs.entries()){tab.onclick();frame(1000+i*16);assert.equal(get('viewTitle').textContent,Pro.labels[viewNames[i]].toUpperCase());assert.equal(get('controllerCamera').hidden,viewNames[i]!=='tower');}
const send=t=>{get('command').value=t;get('send').onclick()};
send('JetBlue 602, runway 22L, cleared to land');assert.match(get('selectedCard').innerHTML,/JETBLUE 602.*CLEARED TO LAND/);
send('United 2147, runway 22L, cleared to land');assert.match(get('selectedCard').innerHTML,/UNITED 2147.*ON APPROACH/);
assert.match(get('comms').children.at(-1).words.textContent,/Runway occupied/);
send('Unknown 999, cleared to land');assert.match(get('comms').children.at(-1).words.textContent,/Callsign not recognized/);
send('United 2147, runway 22R, cleared to land');assert.match(get('comms').children.at(-1).words.textContent,/reassignment/);
get('condition').onchange({target:{value:'snow'}});assert.equal(get('visBadge').textContent,'2 SM');assert.match(get('weatherNote').textContent,/Reduced simulated braking/);
get('pause').onclick();assert.equal(get('simState').textContent,'PAUSED');
const key=code=>({code,key:code,target:{tagName:'BODY'},preventDefault(){}});
windowEvents.keydown(key('ControlRight'));assert.equal(get('ptt').attributes['aria-pressed'],'true');
rec.onresult({results:[Object.assign([{transcript:'United 2147, go around'}],{isFinal:true})]});
windowEvents.keyup(key('ControlRight'));assert.equal(get('ptt').attributes['aria-pressed'],'false');assert.match(get('selectedCard').innerHTML,/GO-AROUND/);
windowEvents.keydown(key('ControlRight'));rec.onresult({results:[Object.assign([{transcript:'Delta 451, go around'}],{isFinal:true})]});windowEvents.blur();assert.match(get('selectedCard').innerHTML,/UNITED 2147/);
get('bindKey').onclick();windowEvents.keydown(key('KeyV'));assert.equal(store.get('ewr.pro.ptt'),'KeyV');
get('resetKey').onclick();assert.equal(store.get('ewr.pro.ptt'),'ControlRight');
get('ptt').handlers.pointerdown({button:0,pointerId:1,preventDefault(){}});assert.equal(get('ptt').attributes['aria-pressed'],'true');get('ptt').handlers.pointerup({preventDefault(){}});assert.equal(get('ptt').attributes['aria-pressed'],'false');
console.log('PASS: eight views render, Tower-only controller portrait, runway conflict and callsign checks, weather, pause, key binding, hold/release, touch PTT and lost-focus cancellation (mocked browser).');
