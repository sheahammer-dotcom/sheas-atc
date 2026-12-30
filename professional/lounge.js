/* Launch screen and simulated ATC lounge. Original generated media are optional
   and only included in public builds after the owner approves them. */
(()=>{
'use strict';
const $=id=>document.getElementById(id),session=globalThis.EWRSession;
const launch=$('launchScreen'),lounge=$('lounge'),shell=$('gameShell'),canvas=$('loungeScene'),ctx=canvas.getContext('2d');
const assetBase=new URL('.',document.currentScript.src);
const media=globalThis.EWRLoungeMedia||{};
const background=new Image();let imageReady=false;
background.onload=()=>{imageReady=true};if(media.background)background.src=new URL(media.background,assetBase).href;
const startup=media.startup?new Audio(new URL(media.startup,assetBase).href):null;
if(startup){startup.volume=.45;startup.preload='auto'}
let screen='intro',sound=true,unlocked=false,introPlayed=false,radioTimer=null,radioIndex=0,frameId=0,noiseContext=null;
try{sound=localStorage.getItem('ewr.lounge.sound')!=='off'}catch{}
const reduced=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
const phrases=[
 ['tower','United two one four seven, wind two two zero at eight, runway two two left, cleared to land.'],
 ['pilot','Cleared to land, two two left, United two one four seven.'],
 ['pilot','Newark tower, JetBlue six zero two, established on final.'],
 ['tower','JetBlue six zero two, continue approach, traffic ahead.'],
 ['pilot','Continuing approach, JetBlue six zero two.'],
 ['tower','FedEx eighteen thirty two, hold short runway two two right.'],
 ['pilot','Hold short two two right, FedEx eighteen thirty two.'],
 ['tower','Delta four fifty one, contact ground when clear.'],
 ['pilot','Over to ground, Delta four fifty one.'],
 ['tower','Porter two zero eight, runway two two right, line up and wait.'],
 ['pilot','Line up and wait, Porter two zero eight.']
];
function updateSound(){const b=$('loungeSound');b.setAttribute('aria-pressed',String(sound&&unlocked));b.textContent=!sound?'Radio sound off':unlocked?'Radio sound on':'Enable sound';$('loungeAudioStatus').textContent=sound&&!unlocked?'Tap Enable sound if your browser blocks automatic audio.':sound?'Fictional tower and pilot radio chatter.':'Lounge audio muted.'}
function staticNoise(){
 try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;noiseContext??=new AC();if(noiseContext.state==='suspended')return;
 const len=Math.round(noiseContext.sampleRate*.095),buffer=noiseContext.createBuffer(1,len,noiseContext.sampleRate),samples=buffer.getChannelData(0);
 for(let i=0;i<len;i++)samples[i]=(Math.random()*2-1)*(1-i/len)*.035;
 const source=noiseContext.createBufferSource(),filter=noiseContext.createBiquadFilter();filter.type='bandpass';filter.frequency.value=1900;filter.Q.value=.8;source.buffer=buffer;source.connect(filter);filter.connect(noiseContext.destination);source.start()
 }catch{}
}
function stopRadio(){clearTimeout(radioTimer);radioTimer=null;if('speechSynthesis'in window)window.speechSynthesis.cancel()}
function radio(){
 if(screen!=='lounge'||!sound||!unlocked)return;
 if(!('speechSynthesis'in window)||!window.SpeechSynthesisUtterance){$('loungeAudioStatus').textContent='Radio voices unavailable in this browser.';return}
 const [role,line]=phrases[radioIndex++%phrases.length],speech=window.speechSynthesis;
 if(speech.speaking){radioTimer=setTimeout(radio,1000);return}
 const v=speech.getVoices().filter(v=>/^en/i.test(v.lang)),u=new window.SpeechSynthesisUtterance(line);
 if(v.length)u.voice=v[role==='tower'?0:Math.min(1,v.length-1)];u.lang='en-US';u.rate=role==='tower'?.95:1.06;u.pitch=role==='tower'?.83:1.12;u.volume=.31;
 staticNoise();let done=false;const next=()=>{if(done)return;done=true;if(screen==='lounge'&&sound&&unlocked){staticNoise();radioTimer=setTimeout(radio,1700+Math.random()*2300)}};
 u.onend=next;u.onerror=next;speech.speak(u)
}
async function enableSound(){
 sound=true;unlocked=true;try{localStorage.setItem('ewr.lounge.sound','on')}catch{}
 let resume;try{const AC=window.AudioContext||window.webkitAudioContext;if(AC){noiseContext??=new AC();resume=noiseContext.resume()}}catch{}
 if(startup&&!introPlayed){try{await startup.play();introPlayed=true}catch{unlocked=false}}
 try{await resume}catch{}
 updateSound();if(screen==='lounge'&&sound&&unlocked){clearTimeout(radioTimer);radioTimer=setTimeout(radio,introPlayed?3100:100)}
}
function mute(){sound=false;unlocked=false;try{localStorage.setItem('ewr.lounge.sound','off')}catch{};if(startup){startup.pause();startup.currentTime=0}stopRadio();updateSound()}
$('loungeSound').onclick=()=>{if(sound&&unlocked)mute();else enableSound()};
function showLounge(){
 if(screen==='lounge')return;
 screen='lounge';launch.hidden=true;shell.hidden=true;shell.inert=true;lounge.hidden=false;
 updateSound();$('playGame').focus({preventScroll:true});if(sound&&unlocked)radioTimer=setTimeout(radio,400);drawFrame(performance.now())
}
function openShift(){
 const chosen=document.querySelector('input[name="difficulty"]:checked')?.value||'medium';
 if(screen!=='lounge')return;stopRadio();if(startup)startup.pause();screen='game';cancelAnimationFrame(frameId);
 lounge.hidden=true;shell.hidden=false;shell.inert=false;session.start(chosen);window.scrollTo(0,0);$('returnLounge').focus()
}
$('playGame').onclick=openShift;
$('returnLounge').onclick=()=>{if(!confirm('Return to the lounge? Your current shift will end.'))return;session.stop();showLounge()};
$('skipIntro').onclick=showLounge;
$('loungeUpdate').onclick=async()=>{const b=$('loungeUpdate'),status=$('loungeUpdateStatus');b.disabled=true;try{const r=await fetch('version.json?ts='+Date.now(),{cache:'no-store'});if(!r.ok)throw Error();const v=await r.json(),current=document.querySelector('meta[name=ewr-build]').content;if(!v.build)throw Error();if(v.build===current){status.textContent='You are running the latest edition.'}else if(confirm('A new version is available. Reload now?')){location.reload()}else status.textContent='Update available.'}catch{status.textContent='Could not check for an update.'}finally{b.disabled=false}};
/* Artwork is cropped as cover, then aircraft are projected into open sky
   within the image coordinates so the movement tracks window position. */
function plane(x,y,scale,angle,t){ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(scale,scale);ctx.fillStyle='#bacad4';ctx.beginPath();ctx.moveTo(-18,0);ctx.lineTo(-12,-4);ctx.lineTo(13,-3);ctx.quadraticCurveTo(24,-1,15,2);ctx.lineTo(-16,3);ctx.closePath();ctx.fill();ctx.fillStyle='#829bad';ctx.beginPath();ctx.moveTo(-7,-1);ctx.lineTo(-17,9);ctx.lineTo(-10,9);ctx.lineTo(4,0);ctx.closePath();ctx.fill();ctx.beginPath();ctx.moveTo(-13,-2);ctx.lineTo(-20,-9);ctx.lineTo(-14,-9);ctx.lineTo(-7,0);ctx.closePath();ctx.fill();ctx.fillStyle='#e6faff';ctx.fillRect(13,-1,2,2);if(Math.floor(t*1.8)%2===0){ctx.fillStyle='#ff5556';ctx.fillRect(-2,-3,2,2)}ctx.restore()}
function fallback(w,h,t){const g=ctx.createLinearGradient(0,0,0,h);g.addColorStop(0,'#0d3661');g.addColorStop(.55,'#6f8ea3');g.addColorStop(.57,'#283d50');g.addColorStop(1,'#121b21');ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
 const horizon=h*.55;ctx.fillStyle='#202f3d';ctx.fillRect(0,horizon,w,h*.13);
 for(let i=0;i<80;i++){const x=(i*79)%w,y=horizon+15+(i*37)%(h*.1);ctx.fillStyle=i%4===0?'#77b6ef':'#f4cca3';ctx.fillRect(x,y,2,2)}
 for(let i=0;i<5;i++){const x=w*(.1+i*.21);ctx.fillStyle='#14222c';ctx.fillRect(x,0,10,h*.68)}
 for(let i=0;i<3;i++){const x=w*(.57+i*.15),y=h*(.72+i*.015),s=w*.10;ctx.fillStyle='#223440';ctx.fillRect(x-s*.61,y-50,s,60);ctx.fillStyle='#0d2128';ctx.fillRect(x-s*.55,y-46,s*.88,48);ctx.strokeStyle='#7cb6a2';ctx.beginPath();ctx.arc(x-s*.1,y-22,17,0,Math.PI*2);ctx.stroke();ctx.fillStyle='#0b141c';ctx.fillRect(x-s*.6,y+10,s*1.1,h*.22);ctx.fillStyle='#22303b';ctx.beginPath();ctx.ellipse(x+12,y+4,18,25,0,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.arc(x+12,y-30,12,0,Math.PI*2);ctx.fill()}
}
function drawFrame(t){
 if(screen!=='lounge')return;
 const w=canvas.clientWidth||window.innerWidth||1000,h=canvas.clientHeight||window.innerHeight||600,dpr=Math.min(window.devicePixelRatio||1,2);
 if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)}ctx.setTransform(dpr,0,0,dpr,0,0);
 const seconds=reduced?10:t/1000;let iw=w,ih=h,scale=1,dx=0,dy=0;
 if(imageReady){iw=background.naturalWidth;ih=background.naturalHeight;scale=Math.max(w/iw,h/ih);dx=(w-iw*scale)/2;dy=(h-ih*scale)/2;ctx.drawImage(background,dx,dy,iw*scale,ih*scale)}else fallback(w,h,seconds);
 const u=(seconds%22)/22,v=((seconds+9)%27)/27;
 const sky=(x,y,sz,angle)=>plane(dx+iw*scale*x,dy+ih*scale*y,Math.max(.35,iw*scale/1672*sz),angle,seconds);
 sky(.46+.31*u,.43-.16*u, .65+.14*u,-.12);sky(.88-.39*v,.24+.20*v,.42+.29*v,Math.PI-.12);
 frameId=requestAnimationFrame(drawFrame)
}
updateSound();setTimeout(showLounge,2800);
// Try automatic playback; iPad/Safari requires a user gesture on most visits.
if(sound&&startup)startup.play().then(()=>{introPlayed=true;unlocked=true;updateSound()}).catch(()=>updateSound());
})();
