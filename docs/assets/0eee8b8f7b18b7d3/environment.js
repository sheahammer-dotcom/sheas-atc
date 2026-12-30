/* Original procedural geometry, no external models. Coordinates are illustrative.
   Renderer contract: camera + world objects in normalized airfield coordinates. */
(function(root){
const views=['tower','aerial','ground','approach','runway','cockpit','chase','binoculars'];
const labels={tower:'Tower perspective',aerial:'Aerial satellite',ground:'Ground surveillance',approach:'Approach surveillance',runway:'Runway camera',cockpit:'Cockpit perspective',chase:'Aircraft chase',binoculars:'Binocular tracking'};
const presets={clear:10,cloudy:8,rain:4,fog:.5,snow:2,storm:1};
const keyLabel=code=>({ControlRight:'Right Ctrl',ControlLeft:'Left Ctrl',AltRight:'Right Alt',AltLeft:'Left Alt',Space:'Space',ShiftLeft:'Left Shift',ShiftRight:'Right Shift'}[code]||code.replace(/^Key|^Digit/,''));
const validKey=code=>/^(Control(Right|Left)|Alt(Right|Left)|Shift(Right|Left)|Key[A-Z]|Digit[09]|F(9|10|11|12)|Space|Backquote)$/.test(code||'');
const braking=condition=>({clear:1,cloudy:1,fog:1,rain:.75,snow:.55,storm:.65}[condition]||1);
const runwayPair=r=>({'22L':'04R / 22L','04R':'04R / 22L','22R':'04L / 22R','04L':'04L / 22R','11':'11 / 29','29':'11 / 29'}[r]||r);
const occupiedPhases=['cleared','landing','rollout','lineup','lineupReady','takeoff','exitRunway'];
function runwayOccupied(a,aircraft){return aircraft.some(o=>o.id!==a.id&&runwayPair(o.runway)===runwayPair(a.runway)&&occupiedPhases.includes(o.phase));}
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
function weatherOverlay(ctx,w,h,weather,t,radar=false){
 if(radar)return;
 const night=weather.hour<6||weather.hour>=20,dusk=weather.hour===6||weather.hour===19;
 if(night||dusk){ctx.fillStyle=night?'rgba(4,12,35,.46)':'rgba(149,72,25,.16)';ctx.fillRect(0,0,w,h);}
 const fog=clamp((10-weather.visibility)/13,0,.72);
 if(fog){ctx.fillStyle='rgba(183,198,209,'+fog+')';ctx.fillRect(0,0,w,h)}
 if(weather.condition==='cloudy'||weather.condition==='storm'){ctx.fillStyle='rgba(40,54,69,.17)';ctx.fillRect(0,0,w,h)}
 if(['rain','snow','storm'].includes(weather.condition)){
  ctx.save();ctx.strokeStyle=weather.condition==='snow'?'rgba(245,250,255,.75)':'rgba(190,222,244,.44)';ctx.fillStyle=ctx.strokeStyle;ctx.lineWidth=1.2;ctx.beginPath();
  for(let i=0;i<95;i++){let x=((i*83+t*.07+weather.wind*2)%w+w)%w,y=(i*59+t*(weather.condition==='snow'?.028:.34))%h;
   if(weather.condition==='snow'){ctx.moveTo(x+1.5,y);ctx.arc(x,y,1.5,0,Math.PI*2)}else{ctx.moveTo(x,y);ctx.lineTo(x-5,y+15)}}
  weather.condition==='snow'?ctx.fill():ctx.stroke();ctx.restore();
 }
}
function renderPerspective(ctx,w,h,mode,targets,selected,weather,pan,zoom,hit){
 const target=targets.find(a=>a.id===selected)||targets[0];
 const p=target||{x:.57,z:.6,y:0,angle:0};const dir=p.angle||0;
 let camera={x:.40,y:.14,z:.91,tx:.59,ty:0,tz:.42};
 if(mode==='runway')camera={x:.61,y:.012,z:.84,tx:.61,ty:.006,tz:.22};
 if(mode==='chase')camera={x:p.x-Math.sin(dir)*.08,y:p.y+.035,z:p.z+Math.cos(dir)*.08,tx:p.x,ty:p.y,tz:p.z};
 if(mode==='cockpit')camera={x:p.x,y:p.y+.009,z:p.z,tx:p.x+Math.sin(dir)*.16,ty:p.y,tz:p.z-Math.cos(dir)*.16};
 let yaw=Math.atan2(camera.tx-camera.x,-(camera.tz-camera.z))+pan;
 const f=[Math.sin(yaw),-Math.cos(yaw)],r=[Math.cos(yaw),Math.sin(yaw)];
 const pitch=Math.atan2(camera.ty-camera.y,Math.hypot(camera.tx-camera.x,camera.tz-camera.z));
 const c=Math.cos(pitch),s=Math.sin(pitch),focal=w*(.55+zoom*.09);
 function cam(q){const dx=q[0]-camera.x,dy=q[1]-camera.y,dz=q[2]-camera.z,dep=dx*f[0]+dz*f[1];return [dx*r[0]+dz*r[1],dy*c-dep*s,dep*c+dy*s]}
 function screen(q){return [w/2+q[0]/q[2]*focal,h*.46-q[1]/q[2]*focal,q[2]]}
 const sky=ctx.createLinearGradient(0,0,0,h);sky.addColorStop(0,weather.condition==='clear'?'#709cb9':'#788993');sky.addColorStop(.65,'#d4d9ce');sky.addColorStop(1,'#8c9789');ctx.fillStyle=sky;ctx.fillRect(0,0,w,h);
 const horizon=clamp(h*.46+Math.tan(pitch)*focal,0,h);ctx.fillStyle='#526454';ctx.fillRect(0,horizon,w,h-horizon);
 const surfaces=[];
 function poly(points,color,stroke=null){let q=points.map(cam),clip=[];for(let i=0;i<q.length;i++){let a=q[i],b=q[(i+1)%q.length],inside=a[2]>=.008,next=b[2]>=.008;if(inside)clip.push(a);if(inside!==next){const n=(.008-a[2])/(b[2]-a[2]);clip.push(a.map((v,j)=>v+(b[j]-v)*n))}}if(clip.length<3)return;surfaces.push({pts:clip.map(screen),color,stroke,depth:clip.reduce((n,x)=>n+x[2],0)/clip.length})}
 function rect(x,z,ww,dd,color,y=0){poly([[x,y,z],[x+ww,y,z],[x+ww,y,z+dd],[x,y,z+dd]],color)}
 function building(x,z,ww,dd,hh){rect(x,z,ww,dd,'#b0b7b5',hh);poly([[x,0,z],[x+ww,0,z],[x+ww,hh,z],[x,hh,z]],'#777e7c');poly([[x,0,z+dd],[x+ww,0,z+dd],[x+ww,hh,z+dd],[x,hh,z+dd]],'#999f9b');poly([[x,0,z],[x,0,z+dd],[x,hh,z+dd],[x,hh,z]],'#878f8c');poly([[x+ww,0,z],[x+ww,0,z+dd],[x+ww,hh,z+dd],[x+ww,hh,z]],'#676f6d')}
 for(const x of [.56,.61]){rect(x-.016,.14,.032,.68,'#454b4b');for(let z=.16;z<.8;z+=.045)rect(x-.001,z,.002,.021,'#e8e8db',.001);for(let z=.16;z<.8;z+=.028){rect(x-.016,z,.002,.003,'#fff2b2',.001);rect(x+.014,z,.002,.003,'#fff2b2',.001)}}
 rect(.34,.65,.20,.135,'#8b9291');rect(.49,.2,.014,.60,'#747b77');rect(.49,.62,.125,.014,'#747b77');rect(.49,.74,.125,.014,'#747b77');rect(.32,.43,.23,.018,'#4f5756');
 for(const [x,z,ww,dd,hh] of [[.36,.68,.11,.025,.018],[.41,.72,.075,.029,.021],[.32,.77,.12,.025,.019],[.40,.83,.04,.025,.035],[.29,.57,.08,.042,.025]])building(x,z,ww,dd,hh);
 function paint(){surfaces.sort((a,b)=>b.depth-a.depth);for(const o of surfaces){ctx.beginPath();o.pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fillStyle=o.color;ctx.fill();if(o.stroke){ctx.strokeStyle=o.stroke;ctx.stroke()}}surfaces.length=0}
 paint();
 for(const a of targets){if(mode==='cockpit'&&a.id===selected)continue;const q=cam([a.x,a.y+.008,a.z]);if(q[2]<.015)continue;const [px,py,dep]=screen(q);if(px<0||px>w||py<0||py>h)continue;
 const angle=a.angle||0,len=a.type==='B763'?.03:.023;const local=(l,b,y)=>[a.x+Math.sin(angle)*l+Math.cos(angle)*b,a.y+y,a.z-Math.cos(angle)*l+Math.sin(angle)*b];
 const points=[[len*.62,0],[-len*.40,len*.07],[-len*.15,len*.65],[-len*.36,len*.65],[-len*.48,len*.13],[-len*.62,len*.25],[-len*.70,0],[-len*.62,-len*.25],[-len*.48,-len*.13],[-len*.36,-len*.65],[-len*.15,-len*.65],[-len*.40,-len*.07]].map(([l,b])=>local(l,b,.006));
 poly(points,'#e6e9e8','#66757b'); poly([local(-len*.49,0,.006),local(-len*.60,0,.016),local(-len*.69,0,.006)],a.color);
 hit.push({id:a.id,x:px,y:py,radius:25});a._screen=[px,py,dep];
 }
 paint();ctx.font='11px ui-monospace,monospace';for(const a of targets){if(!a._screen)continue;const [x,y,dep]=a._screen;delete a._screen;if(dep>1.1)continue;ctx.fillStyle='rgba(6,21,30,.86)';ctx.fillRect(x-4,y-24,104,15);ctx.fillStyle=a.id===selected?'#a2f3bb':'#e7f3f8';ctx.fillText(a.call,x,y-13);if(a.id===selected){ctx.strokeStyle='#a2f3bb';ctx.beginPath();ctx.arc(x,y,14,0,Math.PI*2);ctx.stroke()}}
 if(mode==='tower'||mode==='cockpit'){ctx.fillStyle='#15232b';ctx.fillRect(0,h*.89,w,h*.11);ctx.fillRect(0,0,9,h);ctx.fillRect(w-9,0,9,h);ctx.fillStyle='#364b55';ctx.fillRect(0,h*.89,w,4);if(mode==='tower'){ctx.fillRect(w*.33,0,5,h*.89);ctx.fillRect(w*.67,0,5,h*.89)}else{ctx.strokeStyle='#a0b7b9';ctx.strokeRect(w*.42,h*.91,w*.16,h*.07);ctx.fillStyle='#7ee3a2';ctx.fillText('SIM  '+Math.round(p.alt||0)+' FT',w*.43,h*.955)}}
 ctx.fillStyle='#d7e8ee';ctx.font='bold 11px ui-monospace,monospace';ctx.fillText(labels[mode].toUpperCase()+' · PROCEDURAL 3D',14,21);
}
root.EWRPro={views,labels,presets,keyLabel,validKey,braking,runwayPair,runwayOccupied,occupiedPhases,weatherOverlay,renderPerspective};
})(globalThis);
