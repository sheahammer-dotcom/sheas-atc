/* Approximate image-registered EWR geometry. Runway dimensions based on FAA airport
   diagram AL-285, not for navigation. Taxi paths and terminal volumes illustrative. */
(function(root){
const IW=1806,IH=1166,S=3.82;
const N=(x,z)=>[x/IW,z/IH], World=(x,z)=>[(x-.5)*IW*S,(z-.5)*IH*S];
const runways=[
 {name:'04L / 22R',from:N(857,1035),to:N(1008,170),length:3352.8,width:45.72,low:'04L',high:'22R'},
 {name:'04R / 22L',from:N(946,980),to:N(1096,195),length:3048,width:45.72,low:'04R',high:'22L'},
 {name:'11 / 29',from:N(585,308),to:N(1111,183),length:2049.78,width:45.72,low:'11',high:'29'}
];
const gates=[N(737,756),N(772,810),N(819,595),N(830,662),N(807,864),N(815,491),N(686,432),N(692,897)];
const taxiSpine=[N(914,236),N(902,335),N(887,430),N(869,530),N(851,630),N(834,730),N(817,830),N(799,930)];
const lerp=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
function rwy(name){return runways.find(r=>r.low===name||r.high===name)||runways[0]}
function direction(name){const r=rwy(name);return r.high===name?[r.to,r.from]:[r.from,r.to]}
function at(name,t){const [a,b]=direction(name);return lerp(a,b,t)}
function side(name,t,meters){const r=rwy(name),[a,b]=direction(name),p=lerp(a,b,t),d=World(b[0]-a[0]+.5,b[1]-a[1]+.5),l=Math.hypot(...d);return [p[0]+d[1]/l*meters/(IW*S),p[1]-d[0]/l*meters/(IH*S)]}
const gate=a=>gates[(Math.max(0,a.id-1))%gates.length];
function point(pts,p=0){const lens=[];let sum=0;for(let i=1;i<pts.length;i++){const d=Math.hypot((pts[i][0]-pts[i-1][0])*IW,(pts[i][1]-pts[i-1][1])*IH);lens.push(d);sum+=d}let pos=Math.max(0,Math.min(1,p))*sum;for(let i=0;i<lens.length;i++){if(pos<=lens[i]||i===lens.length-1){const a=pts[i],b=pts[i+1],q=lerp(a,b,lens[i]?pos/lens[i]:0);return [...q,Math.atan2((b[0]-a[0])*IW,-(b[1]-a[1])*IH)]}pos-=lens[i]}return [...pts[0],0]}
function gateTaxi(a){const g=gate(a),out=[g[0]+.012,g[1]-.008];return [g,out]}
function taxi(a){const g=gate(a),out=gateTaxi(a)[1],h=side(a.runway,.025,-95);const mid=side(a.runway,.45,-175);return [out,lerp(out,mid,.7),mid,side(a.runway,.14,-175),h]}
function position(a){const p=a.progress||0,r=a.runway||'22R',g=gate(a),h=side(r,.025,-95);
 if(a.kind==='ARRIVAL'){
  if(['approach','cleared'].includes(a.phase))return point([at(r,-1.25),at(r,-.5),at(r,0)],p);
  if(a.phase==='landing')return point([at(r,0),at(r,.37)],p);
  if(a.phase==='rollout')return point([at(r,.37),at(r,.82)],p);
  if(a.phase==='exitRunway')return point([at(r,.37),at(r,.82),side(r,.82,-95)],p);
  if(a.phase==='landed')return [...side(r,.82,-95),point([at(r,.82),side(r,.82,-95)],1)[2]];
  if(a.phase==='taxi')return point([side(r,.82,-95),side(r,.70,-175),g],p);
  if(a.phase==='goAround')return point([at(r,0),at(r,.5),at(r,1.7)],p);
  return [...g,0];
 }
 if(a.phase==='gate')return [...g,0];
 if(a.phase==='pushback')return point(gateTaxi(a),p);
 if(a.phase==='taxiReady')return point(gateTaxi(a),1);
 if(a.phase==='taxiRunway')return point(taxi(a),p);
 if(a.phase==='hold')return a.heldProgress!=null?point(taxi(a),a.heldProgress):[...h,point(taxi(a),1)[2]];
 if(a.phase==='lineup')return point([h,at(r,.025),at(r,.055)],p);
 if(a.phase==='lineupReady')return point([at(r,.025),at(r,.055)],1);
 if(a.phase==='takeoff')return point([at(r,.055),at(r,.68)],p);
 if(a.phase==='airborne')return point([at(r,.68),at(r,2.3)],p);
 return [...g,0]
}
root.EWRLayout={IW,IH,S,N,World,runways,gates,taxiSpine,rwy,direction,at,side,position,point,taxi,gate};
})(globalThis);
