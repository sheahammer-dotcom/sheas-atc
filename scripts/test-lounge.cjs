const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const els=new Map(),timeouts=[],calls=[],audioInstances=[];
class MockAudio {constructor(src){this.src=src;this.paused=true;this.currentTime=0;audioInstances.push(this)} play(){this.paused=false;return Promise.resolve()} pause(){this.paused=true} addEventListener(){}}
const ctx=new Proxy({createLinearGradient:()=>({addColorStop(){}})},{get:(o,k)=>o[k]??(()=>{})});
const el=id=>{if(!els.has(id))els.set(id,{id,hidden:id!=='launchScreen',attributes:{},setAttribute(k,v){this.attributes[k]=v},focus(){},getContext:()=>ctx,clientWidth:1000,clientHeight:650});return els.get(id)};
const win={innerWidth:1000,innerHeight:650,devicePixelRatio:1,scrollTo(){}};
let choice='hard';
const sandbox={document:{getElementById:el,currentScript:{src:'https://example.com/lounge.js'},querySelector:()=>({value:choice})},window:win,Image:class{},Audio:MockAudio,EWRLoungeMedia:{startup:'startup.mp3',radio:'lounge-radio.mp3'},URL,localStorage:{getItem:()=>null,setItem(){}},EWRSession:{start:s=>calls.push(s),stop:()=>calls.push('stop')},setTimeout:(fn,ms)=>{timeouts.push({fn,ms});return timeouts.length},clearTimeout(){},requestAnimationFrame:()=>1,cancelAnimationFrame(){},performance:{now:()=>100},confirm:()=>true};
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(__dirname,'../professional/lounge.js'),'utf8'),sandbox);
assert(!el('launchScreen').hidden);assert(el('lounge').hidden);assert(el('gameShell').hidden);assert.equal(calls.length,0);
assert.equal(timeouts[0].ms,2800);
assert.equal(audioInstances.length,2);const [cue,radio]=audioInstances;assert.equal(radio.loop,true);assert(!cue.paused);
timeouts[0].fn();assert(el('launchScreen').hidden);assert(!el('lounge').hidden);assert(el('gameShell').hidden);assert(!radio.paused);assert(cue.paused);
el('playGame').onclick();assert.equal(calls[0],'hard');assert(!el('gameShell').hidden);assert(el('lounge').hidden);assert(radio.paused);
el('returnLounge').onclick();assert.equal(calls[1],'stop');assert(el('gameShell').hidden);assert(!el('lounge').hidden);assert(!radio.paused);
choice='easy';el('playGame').onclick();assert.equal(calls[2],'easy');
console.log('PASS: branded splash duration, lounge lifecycle, difficulty selection, recorded radio lifecycle and return to lounge (mocked browser).');
