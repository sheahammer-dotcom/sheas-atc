/* Original real-time 3D scenery and aircraft geometry for Shea's ATC.
   Three.js (MIT). All locations and aircraft appearances are illustrative. */
(function(root){
'use strict';
const T=root.THREE,L=root.EWRLayout;if(!T||!L)return;
const v=(x,y,z)=>new T.Vector3(x,y,z),W=(p,y=0)=>{const [x,z]=L.World(...p);return v(x,y,z)};
const color=c=>new T.Color(c);
let renderer,scene,camera,sun,hemi,sky,canvas,models=new Map(),groundTex,lights=[],clouds,initialized=false,failed=false,lastSize='',lastWeather='',lastDraw=0,lastCamera='';
const material=(c,rough=.8,metal=0)=>new T.MeshStandardMaterial({color:c,roughness:rough,metalness:metal});
const mesh=(g,m,x=0,y=0,z=0)=>{let o=new T.Mesh(g,m);o.position.set(x,y,z);return o};
function box(parent,x,y,z,w,h,d,mat){const o=mesh(new T.BoxGeometry(w,h,d),mat,x,y,z);parent.add(o);return o}
const planeMat=material(0xe9edf1,.36,.07),wingMat=material(0xbfc9d0,.58,.12),darkMat=material(0x17212a,.38),tireMat=material(0x222426),steelMat=material(0x9aa4ad,.38,.55),glassMat=material(0x142d40,.22,.28);
function canvasTexture(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;let t=c.getContext('2d');draw(t,w,h);const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;return tex}
function asphaltTexture(base){return canvasTexture(256,256,(c,w,h)=>{c.fillStyle=base;c.fillRect(0,0,w,h);let seed=19;for(let i=0;i<25000;i++){seed=(seed*1664525+1013904223)>>>0;const x=seed%w;seed=(seed*1664525+1013904223)>>>0;const y=seed%h;c.fillStyle=i%3?'rgba(255,255,255,.034)':'rgba(0,0,0,.055)';c.fillRect(x,y,1+(i%3),1)}c.strokeStyle='rgba(30,30,30,.1)';c.strokeRect(1,1,w-2,h-2)})}
function surfaceBetween(a,b,width,mat,y=.08){const A=W(a),B=W(b),d=B.clone().sub(A),len=d.length();const o=mesh(new T.PlaneGeometry(width,len),mat,(A.x+B.x)/2,y,(A.z+B.z)/2);o.rotation.x=-Math.PI/2;o.rotation.z=Math.atan2(d.x,d.z);scene.add(o);return o}
function flatRect(x,z,w,h,mat,y=.12,rotation=0){const o=mesh(new T.PlaneGeometry(w,h),mat,x,y,z);o.rotation.x=-Math.PI/2;o.rotation.z=rotation;scene.add(o);return o}
function buildRunway(r){const A=W(r.from),B=W(r.to),dir=B.clone().sub(A).normalize(),side=v(-dir.z,0,dir.x),mid=A.clone().add(B).multiplyScalar(.5);
 const length=A.distanceTo(B),wid=r.width;const tex=canvasTexture(128,2048,(c,w,h)=>{c.fillStyle='#4e5050';c.fillRect(0,0,w,h);let seed=94;for(let i=0;i<30000;i++){seed=(1664525*seed+1013904223)>>>0;const x=seed%w;seed=(1664525*seed+1013904223)>>>0;let y=seed%h;c.fillStyle=i%2?'#ffffff06':'#0000000c';c.fillRect(x,y,1,2)}
 for(let k=0;k<16;k++){c.fillStyle='rgba(12,15,15,.12)';let x=w/2+(k%8-4)*3;c.fillRect(x,h*.06,2+(k%3),h*.88)}
 c.fillStyle='#e7e6da';c.fillRect(6,0,2,h);c.fillRect(w-8,0,2,h);for(let i=42;i<h-42;i+=44)c.fillRect(w/2-1,i,2,24);
 for(const flip of [false,true]){c.save();if(flip){c.translate(w,h);c.rotate(Math.PI)}for(let i=0;i<8;i++)c.fillRect(13+i*13,12,7,44);
 const label=flip?r.high:r.low;c.font='bold 37px Arial';c.textAlign='center';c.fillText(label.slice(0,2),w/2,95);if(label.length>2){c.font='bold 27px Arial';c.fillText(label[2],w/2,120)}for(let j=0;j<3;j++){c.fillRect(22,150+j*94,13,18);c.fillRect(w-35,150+j*94,13,18)}c.restore()}
 }); const mat=new T.MeshStandardMaterial({map:tex,roughness:.87});surfaceBetween(r.from,r.to,wid+9,material(0x555c57),.16);surfaceBetween(r.from,r.to,wid,mat,.24);
 // Edge lights: small in-ground fixtures and threshold lamps, emissive at dawn/night.
 const lightMat=new T.MeshStandardMaterial({color:0xe0e3dc,emissive:0xffeeaa,emissiveIntensity:.12,roughness:.8});lights.push(lightMat);
 const n=Math.floor(length/58),inst=new T.InstancedMesh(new T.SphereGeometry(.7,6,4),lightMat,(n+1)*2),m=new T.Matrix4();let i=0;for(let j=0;j<=n;j++){const p=A.clone().lerp(B,j/n);for(const sign of [-1,1]){const q=p.clone().addScaledVector(side,sign*(wid/2+1));m.makeTranslation(q.x,.8,q.z);inst.setMatrixAt(i++,m)}}scene.add(inst);
}
function path(pts,width,mat,y=.3,marking=true){for(let i=1;i<pts.length;i++){surfaceBetween(pts[i-1],pts[i],width,mat,y);if(marking)surfaceBetween(pts[i-1],pts[i],.65,material(0xf4c23c),y+.03)}}
function mergeParts(group){
 const buckets=new Map();group.updateMatrixWorld(true);for(const o of [...group.children]){if(!o.isMesh||o.isInstancedMesh||Array.isArray(o.material)||!o.geometry)continue;let list=buckets.get(o.material);if(!list)buckets.set(o.material,list=[]);list.push(o)}
 for(const [mat,list] of buckets){if(list.length<2)continue;const pos=[],normal=[],uv=[];for(const o of list){o.updateMatrix();const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();g.applyMatrix4(o.matrix);let p=g.attributes.position,n=g.attributes.normal,u=g.attributes.uv;for(let j=0;j<p.count;j++){pos.push(p.getX(j),p.getY(j),p.getZ(j));normal.push(n?n.getX(j):0,n?n.getY(j):1,n?n.getZ(j):0);uv.push(u?u.getX(j):0,u?u.getY(j):0)}g.dispose();group.remove(o);o.geometry.dispose()}const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('normal',new T.Float32BufferAttribute(normal,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));group.add(mesh(geo,mat))}
 return group;
}
function terminalAt(p,wid,depth,height,rot=0){const p3=W(p),g=new T.Group();g.position.copy(p3);g.rotation.y=rot;scene.add(g);
 const wall=material(0x9ba7a7,.65),roof=material(0xd3d4cc,.87),window=material(0x344f60,.28,.12),metal=material(0x737b7d,.55,.2);
 box(g,0,height/2,0,wid,height,depth,wall);box(g,0,height+.7,0,wid+1.8,1.4,depth+1.8,roof);
 for(let x=-wid/2+6;x<wid/2;x+=14){box(g,x,height+1.65,-depth*.18,8,.55,depth*.13,window);box(g,x,height+1.65,depth*.18,8,.55,depth*.13,window)}
 for(const sign of [-1,1])box(g,0,height*.28,sign*(depth/2+.3),wid*.96,2.9,.3,window);
 for(const sign of [-1,1]){box(g,0,height*.68,sign*(depth/2+.2),wid*.98,height*.37,.44,window);for(let i=-wid/2+3;i<wid/2;i+=7)box(g,i,height*.68,sign*(depth/2+.5),.5,height*.39,.5,metal)}
 for(let i=-wid/2+10;i<wid/2;i+=35){box(g,i,height+1.85,0,9,2,7,metal);box(g,i,4,depth/2+12,3.8,4.5,24,wall);box(g,i+4,4,depth/2+24,12,4,4.5,wall);box(g,i+8,1.6,depth/2+23,1.3,3.2,1.3,metal)}
 return mergeParts(g);
}
function buildAirport(assetRoot){let skirtTex,skirtMaterial;const tex=new T.TextureLoader().load(new URL('ewr_satellite.webp',assetRoot).href,()=>{if(skirtTex){skirtTex.needsUpdate=true;skirtMaterial.map=skirtTex;skirtMaterial.needsUpdate=true}});tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;groundTex=tex;
 const ground=mesh(new T.PlaneGeometry(22000,22000),material(0x737c65),0,-.45,0);ground.rotation.x=-Math.PI/2;scene.add(ground);
 const mapMat=new T.MeshStandardMaterial({map:tex,roughness:1});
 const map=mesh(new T.PlaneGeometry(L.IW*L.S,L.IH*L.S),mapMat,0,-.2,0);map.rotation.x=-Math.PI/2;scene.add(map);
 // Extend the horizon with stylized surrounding terrain; the center tile is the actual airport image.
 skirtTex=tex.clone();skirtTex.wrapS=skirtTex.wrapT=T.MirroredRepeatWrapping;skirtTex.repeat.set(3,3);
 tex.repeat.set(.991,.991);tex.offset.set(.0045,.0045);
 skirtMaterial=new T.MeshStandardMaterial({color:0xd9dfd5,roughness:1});const skirt=mesh(new T.PlaneGeometry(L.IW*L.S*3,L.IH*L.S*3),skirtMaterial,0,-.35,0);skirt.rotation.x=-Math.PI/2;scene.add(skirt);
 const apronTex=asphaltTexture('#a0a5a4');apronTex.wrapS=apronTex.wrapT=T.RepeatWrapping;apronTex.repeat.set(10,10);
 const concrete=new T.MeshStandardMaterial({map:apronTex,roughness:.9}),taxi=new T.MeshStandardMaterial({map:asphaltTexture('#707572'),roughness:.93});
 const grassTex=canvasTexture(256,256,(c,w,h)=>{c.fillStyle='#6f7952';c.fillRect(0,0,w,h);let seed=441;for(let i=0;i<35000;i++){seed=(seed*1664525+1013904223)>>>0;let x=seed%w;seed=(seed*1664525+1013904223)>>>0;let y=seed%h;c.fillStyle=i%3===0?'rgba(205,191,116,.13)':'rgba(37,65,29,.12)';c.fillRect(x,y,1+(i%3),2+(i%4))}});grassTex.wrapS=grassTex.wrapT=T.RepeatWrapping;grassTex.repeat.set(12,180);
 const grass=new T.MeshStandardMaterial({map:grassTex,roughness:1});
 for(const r of L.runways){surfaceBetween(r.from,r.to,r.width+105,grass,.015);buildRunway(r)}
 // A recognizable parallel taxiway network on the terminal side of the runway pair.
 path(L.taxiSpine,26,taxi,.29);for(const r of L.runways.slice(0,2)){for(const t of [.035,.19,.37,.55,.73,.87,.97]){const [a,b]=[r.low,r.high];path([L.side(b,t,0),L.side(b,t,-95),L.side(b,t,-175)],22,taxi,.3)}}
 for(const p of L.gates){const q=W(p);flatRect(q.x,q.z,137,114,concrete,.12,.0);const yellow=material(0xe4c454),white=material(0xd4d2c9);
 for(const j of [-1,1])flatRect(q.x+j*44,q.z,0.30,99,white,.19);
 flatRect(q.x,q.z+5,.45,56,yellow,.20);flatRect(q.x,q.z+12,11,.45,yellow,.20);flatRect(q.x,q.z-34,17,.3,white,.20);
 path([p,[p[0]+.012,p[1]-.008]],9,taxi,.33)}
 // Terminal C: radial concourses; lower terminal complex and cargo sheds.
 for(const [p,w,d,h,rot] of [[L.N(722,500),165,42,18,-.25],[L.N(676,454),130,33,15,.67],[L.N(739,440),130,34,15,-.4],[L.N(800,487),105,33,15,-.75],[L.N(783,588),107,37,16,.78],[L.N(777,677),100,37,16,-.6],[L.N(676,815),175,39,17,.35],[L.N(650,884),150,39,16,1.2],[L.N(737,917),156,38,16,-.1],[L.N(667,291),130,48,14,.19],[L.N(809,257),135,54,12,.2]])terminalAt(p,w,d,h,rot);
 // Cargo and surrounding warehouse blocks add depth beyond the airport.
 for(let i=0;i<26;i++){const p=L.N(1220+(i%5)*98,70+Math.floor(i/5)*160),q=W(p),mat=material(i%3===0?0xb7b7af:0x8c9697);box(scene,q.x,6+(i%4),q.z,125+(i%3)*22,12+(i%4)*2,62+(i%2)*20,mat)}
 // Tower structure; model is illustrative rather than a survey-grade replica.
 const tower=W(L.N(718,655));const t=new T.Group();t.position.copy(tower);scene.add(t);let shaft=mesh(new T.CylinderGeometry(6.5,8,87,10),material(0xaab3b0),0,43.5,0);t.add(shaft);t.add(mesh(new T.CylinderGeometry(15,10,13,8),material(0x263f50,.35),0,91,0));t.add(mesh(new T.CylinderGeometry(16,16,2.2,8),material(0xb9c3c6),0,98,0));
 const fenceMat=material(0x85928c);for(let i=0;i<20;i++){const p=W(L.N(1150,200+i*43));box(scene,p.x,1,p.z,.5,2,.5,fenceMat)}
}
const types={B738:[39.5,35.8,3.76],A320:[37.6,34.1,3.95],A321:[44.5,35.8,3.95],B752:[47.3,38.1,3.76],B763:[54.9,47.6,5.03],E195:[38.7,28.7,3.01],E175:[31.7,26,3.01]};
function livery(call){let s=call.toUpperCase();return s.includes('FEDEX')?[0x4b2467,0xf27b22]:s.includes('DELTA')?[0x223c6f,0xbd2332]:s.includes('JETBLUE')?[0x1e5187,0x35a5be]:s.includes('PORTER')?[0x183949,0x4fa5b3]:s.includes('SOUTHWEST')?[0x304fa0,0xf4b92c]:s.includes('AMERICAN')?[0x3e587f,0xc62c40]:[0x1c477d,0xdda94b]}
function geometryFromRings(rings,segments=18){const p=[],idx=[];for(const [z,ry,rx,cy] of rings)for(let i=0;i<segments;i++){const t=i/segments*Math.PI*2;p.push(Math.cos(t)*rx,cy+Math.sin(t)*ry,z)}for(let j=0;j<rings.length-1;j++)for(let i=0;i<segments;i++){const a=j*segments+i,b=j*segments+(i+1)%segments,c=a+segments,d=b+segments;idx.push(a,b,c,b,d,c)}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(idx);g.computeVertexNormals();return g}
function polygonMesh(points,mat,thickness=.12){const shape=new T.Shape();points.forEach(([x,z],i)=>i?shape.lineTo(x,-z):shape.moveTo(x,-z));shape.closePath();const g=new T.ExtrudeGeometry(shape,{depth:thickness,bevelEnabled:false});g.rotateX(-Math.PI/2);return mesh(g,mat)}
function planeModel(a){const [len,span,diam]=types[a.type]||types.B738, R=diam/2,center=R+.8,tailZ=len*.39,[base,accent]=livery(a.call),tailMat=material(base,.42),stripe=material(accent,.42),group=new T.Group();
 // Longitudinal fuselage with smoothly varying nose and tapered tail sections.
 const rings=[[-len*.5,.01,.01,center],[-len*.48,R*.46,R*.46,center+.17],[-len*.43,R*.88,R*.88,center],[-len*.35,R,R,center],[-len*.19,R,R,center],[len*.25,R,R,center],[len*.36,R*.87,R*.87,center+.12],[len*.44,R*.48,R*.46,center+.42],[len*.5,.03,.03,center+.72]];
 group.add(mesh(geometryFromRings(rings),planeMat));
 const airline=a.call.split(' ').slice(0,-1).join(' '),wordTex=canvasTexture(512,96,(c,w,h)=>{c.clearRect(0,0,w,h);c.fillStyle='#'+base.toString(16).padStart(6,'0');c.font='bold 61px Arial';c.textBaseline='middle';c.textAlign='center';c.fillText(airline,w/2,h/2,w-16)}),wordMat=new T.MeshBasicMaterial({map:wordTex,transparent:true,depthWrite:false});
 for(const sign of [-1,1]){const word=mesh(new T.PlaneGeometry(len*.25,diam*.46),wordMat,sign*(R+.025),center-.32,-len*.19);word.rotation.y=sign*Math.PI/2;group.add(word)}
 // Cockpit windscreen panels, cabin windows and dark cabin stripe accent.
 for(const sign of [-1,1]){for(let i=0;i<Math.floor(len*.63/.92);i++){let z=-len*.32+i*.92;const win=mesh(new T.BoxGeometry(.055,.28,.38),glassMat,sign*R*.963,center+R*.24,z);win.rotation.z=-sign*.23;group.add(win)}
 for(let i=0;i<3;i++){const z=-len*.458+i*.68,wx=R*(.55+i*.15);const win=mesh(new T.BoxGeometry(.10,.62,.58),glassMat,sign*wx,center+R*.49,z);win.rotation.z=-sign*.55;win.rotation.y=sign*(.55-i*.13);group.add(win)}
 // Swept main wings, fairings, flaps, winglets and painted navigation lights.
 const b=span*.5;let wing=polygonMesh([[sign*R,-len*.10],[sign*b*.97,len*.22],[sign*b,len*.28],[sign*b*.91,len*.32],[sign*R,len*.15]],wingMat,.34);wing.position.y=center-.57;group.add(wing);
 let flap=polygonMesh([[sign*R,len*.105],[sign*b*.90,len*.267],[sign*b*.91,len*.302],[sign*R,len*.153]],material(0x8f9da5),.10);flap.position.y=center-.23;group.add(flap);
 const tip=box(group,sign*b*.978,center+.49,len*.282,.16,1.85,.95,tailMat);tip.rotation.z=-sign*.22;
 const nav=new T.MeshStandardMaterial({color:sign<0?0xe71321:0x55ef91,emissive:sign<0?0xff0000:0x00ff52,emissiveIntensity:1.5});group.add(mesh(new T.SphereGeometry(.19,8,6),nav,sign*b,center+.13,len*.285));
 // Engine nacelle with hollow forward opening, metallic lip, fan disk and pylon.
 const ex=sign*b*.37,ez=-len*.032,er=R*.60,el=len*.099,ey=center-.77;
 const engine=mesh(new T.CylinderGeometry(er,er*.83,el,20,1,true),planeMat,ex,ey,ez);engine.rotation.x=Math.PI/2;group.add(engine);
 let rim=mesh(new T.TorusGeometry(er*.94,.105,7,22),steelMat,ex,ey,ez-el/2);group.add(rim);
 let fan=mesh(new T.CircleGeometry(er*.86,20),darkMat,ex,ey,ez-el*.43);fan.rotation.y=Math.PI;group.add(fan);
 for(let j=0;j<10;j++){let blade=mesh(new T.BoxGeometry(.09,er*.82,.04),steelMat,ex,ey,ez-el*.43-.015);blade.rotation.z=j*Math.PI/5;group.add(blade)}
 let hub=mesh(new T.SphereGeometry(er*.23,10,8),steelMat,ex,ey,ez-el*.42-.08);group.add(hub);
 box(group,ex,ey+er*.9,ez+.35,.5,1.2,el*.75,wingMat);
 let ht=polygonMesh([[sign*R*.6,len*.32],[sign*b*.32,len*.46],[sign*b*.32,len*.50],[sign*R*.4,len*.45]],wingMat,.18);ht.position.y=center+.16;group.add(ht);
 // Main wheels and struts.
 for(const z of [len*.10,len*.14]){const wheel=mesh(new T.CylinderGeometry(.47,.47,.29,12),tireMat,sign*R*.7,.48,z);wheel.rotation.z=Math.PI/2;group.add(wheel)}
 box(group,sign*R*.7,1.05,len*.12,.19,1.1,.19,steelMat);
 }
 // Swept vertical stabilizer, color band, nose wheels.
 const sh=new T.Shape();sh.moveTo(len*.26,0);sh.lineTo(len*.366,len*.18);sh.lineTo(len*.45,len*.18);sh.lineTo(len*.486,0);sh.closePath();const vg=new T.ExtrudeGeometry(sh,{depth:.26,bevelEnabled:false});vg.rotateY(-Math.PI/2);let tail=mesh(vg,tailMat,.13,center+R*.82,0);group.add(tail);
 const logo=box(group,.16,center+R*.82+len*.12,len*.408,.3,len*.023,len*.057,stripe);logo.rotation.x=-.3;
 for(const sign of [-1,1]){let wheel=mesh(new T.CylinderGeometry(.34,.34,.19,12),tireMat,sign*.17,.35,-len*.32);wheel.rotation.z=Math.PI/2;group.add(wheel)}
 box(group,0,.88,-len*.32,.16,1.2,.16,steelMat);
 // Small red beacon and tail accent.
 group.add(mesh(new T.SphereGeometry(.16,8,6),new T.MeshStandardMaterial({color:0xff3434,emissive:0xff1010,emissiveIntensity:.8}),0,center+R+.08,0));
 group.userData={len,span,center};return mergeParts(group);
}
function init(assetRoot){if(initialized)return true;if(failed)return false;
 try{canvas=document.getElementById('world3d');if(!canvas)return false;renderer=new T.WebGLRenderer({canvas,alpha:false,antialias:true,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.65));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
 scene=new T.Scene();scene.background=color(0xb1cbd8);scene.fog=new T.FogExp2(0xb1cbd8,.00012);camera=new T.PerspectiveCamera(52,1,.5,45000);
 hemi=new T.HemisphereLight(0xcfe8ff,0x55584a,1.75);scene.add(hemi);sun=new T.DirectionalLight(0xfff0dc,2.1);sun.position.set(-3500,4500,-2600);scene.add(sun);
 const skyMat=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{top:{value:color(0x4787ba)},bottom:{value:color(0xd6dbce)}},vertexShader:'varying vec3 p; void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',fragmentShader:'varying vec3 p;uniform vec3 top;uniform vec3 bottom;float hsh(vec2 n){return fract(sin(dot(n,vec2(127.1,311.7)))*43758.5453);}float noise(vec2 n){vec2 i=floor(n),f=fract(n);vec2 u=f*f*(3.-2.*f);return mix(mix(hsh(i),hsh(i+vec2(1,0)),u.x),mix(hsh(i+vec2(0,1)),hsh(i+vec2(1,1)),u.x),u.y);}void main(){vec3 dir=normalize(p);float h=pow(max(dir.y,0.),.52);vec3 c=mix(bottom,top,h);if(dir.y>.025){vec2 q=dir.xz/(dir.y+.25)*4.4;float n=noise(q)*.55+noise(q*2.1)*.27+noise(q*4.4)*.13+noise(q*9.2)*.05;float cloud=smoothstep(.58,.75,n)*smoothstep(.025,.15,dir.y)*.70;c=mix(c,mix(bottom,vec3(.96,.96,.94),.65),cloud);}gl_FragColor=vec4(c,1.); #include <colorspace_fragment> }'.replace(' #include','\n#include').replace('fragment> }','fragment>\n}')});
 sky=mesh(new T.SphereGeometry(20000,32,16),skyMat);scene.add(sky);
 buildAirport(assetRoot);canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();failed=true;canvas.hidden=true});initialized=true;return true
 }catch(e){console.warn('3D renderer unavailable; using compatibility view.',e);failed=true;if(canvas)canvas.hidden=true;return false}}
function setWeather(w){const key=[w.condition,w.hour,w.visibility].join('/');if(key===lastWeather)return;lastWeather=key;
 const night=w.hour<6||w.hour>=20,twilight=w.hour===6||w.hour===19,cloudy=w.condition!=='clear';
 let top=night?0x0d1e3d:twilight?0x596a9b:cloudy?0x8392a1:0x4689c5,bottom=night?0x374355:twilight?0xffc18c:cloudy?0xc5c9c7:0xd7e0d9;
 sky.material.uniforms.top.value.setHex(top);sky.material.uniforms.bottom.value.setHex(bottom);scene.fog.color.setHex(bottom);scene.fog.density=night?.00019:.00019+Math.max(0,10-w.visibility)*.000105;hemi.intensity=night?.36:cloudy?1.25:1.7;sun.intensity=night?.20:cloudy?.5:2.0;sun.color.setHex(twilight?0xffb879:0xfff2e0);sun.position.set(Math.cos((w.hour-6)/14*Math.PI)*5000,night?120:Math.max(450,Math.sin((w.hour-6)/14*Math.PI)*6000),-3200);for(const m of lights)m.emissiveIntensity=night?2.2:twilight?1.2:.08;
}
function makeShadow(a){const tex=canvasTexture(96,96,(c,w,h)=>{const g=c.createRadialGradient(w/2,h/2,1,w/2,h/2,w/2);g.addColorStop(0,'rgba(0,0,0,.35)');g.addColorStop(.5,'rgba(0,0,0,.22)');g.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=g;c.fillRect(0,0,w,h)});const m=new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false});const o=mesh(new T.PlaneGeometry(a.userData.span*1.3,a.userData.len*1.3),m);o.rotation.x=-Math.PI/2;scene.add(o);return o}
function render(ctx,w,h,mode,targets,selected,weather,pan,zoom,hit,assetRoot){
 if(!init(assetRoot))return false;canvas.hidden=false;const size=w+'x'+h;if(lastSize!==size){renderer.setSize(w,h,false);camera.aspect=w/h;lastSize=size}setWeather(weather);
 let active=new Set();for(const a of targets){active.add(a.id);let item=models.get(a.id);if(!item||item.call!==a.call||item.type!==a.type){if(item){scene.remove(item.model,item.shadow)}const model=planeModel(a);scene.add(model);item={model,shadow:makeShadow(model),call:a.call,type:a.type};models.set(a.id,item)}
 const p=W([a.x,a.z],Math.max(.47,a.alt*.3048+.47));item.model.position.copy(p);item.model.rotation.set((a.pitch||0)*Math.PI/180,-(a.angle||0),0,'YXZ');item.model.visible=mode!=='cockpit'||a.id!==selected;item.shadow.position.set(p.x,.43,p.z);item.shadow.rotation.z=a.angle||0;item.shadow.material.opacity=Math.max(0,1-a.alt/600);item.shadow.visible=a.alt<650;}
 for(const [id,item] of models){if(!active.has(id)){scene.remove(item.model,item.shadow);models.delete(id)}}
 const target=targets.find(a=>a.id===selected)||targets[0],p=target?W([target.x,target.z],Math.max(.2,target.alt*.3048)):W(L.N(810,560),0),a=target?.angle||0;
 let eye=W(L.N(745,650),96),look=W(L.N(892,590),2),fov=51;
 if(mode==='runway'){const r=target?.runway||'22R';eye=W(L.side(r,.06,-41),7.5);look=W(L.at(r,.32),3);fov=49}
 if(mode==='chase'||mode==='binoculars'){const close=mode==='binoculars',back=close?60:77,side=close?68:82;eye=p.clone().add(v(-Math.sin(a)*back+Math.cos(a)*side,close?17:34,Math.cos(a)*back+Math.sin(a)*side));look=p.clone().add(v(0,2.7,0));fov=close?35:49;}
 if(mode==='cockpit'){const dir=v(Math.sin(a),0,-Math.cos(a));eye=p.clone().addScaledVector(dir,13).add(v(0,4.2,0));look=eye.clone().addScaledVector(dir,350).add(v(0,-7,0));fov=62}
 const d=look.clone().sub(eye),c=Math.cos(pan),s=Math.sin(pan);look=eye.clone().add(v(d.x*c-d.z*s,d.y,d.x*s+d.z*c));camera.position.copy(eye);camera.fov=Math.max(17,Math.min(86,fov*2.5/zoom));camera.updateProjectionMatrix();camera.lookAt(look);sky.position.copy(camera.position);const now=performance.now(),cameraKey=[mode,selected,pan,zoom,size,lastWeather].join('/');if(now-lastDraw>=34||cameraKey!==lastCamera){renderer.render(scene,camera);lastDraw=now;lastCamera=cameraKey;}
 // Transparent HUD stays clickable and does not obscure the scene.
 const labels=[];ctx.font='11px system-ui';for(const t of targets){if(t.id===selected&&mode==='cockpit')continue;const o=models.get(t.id)?.model;if(!o)continue;let q=o.position.clone().add(v(0,o.userData.center+6,0)).project(camera);if(q.z<-1||q.z>1||Math.abs(q.x)>1.06||Math.abs(q.y)>1.06)continue;const x=(q.x+1)*w/2,y=(1-q.y)*h/2,dist=o.position.distanceTo(camera.position);if(dist<12)continue;hit.push({id:t.id,x,y,radius:Math.max(18,Math.min(80,15000/dist))});labels.push({t,x,y,dist})}
 labels.sort((a,b)=>b.dist-a.dist);for(const {t,x,y,dist} of labels){if(dist>3600&&selected!==t.id)continue;const name=t.call,sel=t.id===selected,tw=Math.min(140,Math.max(68,ctx.measureText(name).width+16));ctx.fillStyle=sel?'rgba(10,44,55,.92)':'rgba(11,22,28,.72)';ctx.fillRect(x-tw/2,y-26,tw,18);ctx.strokeStyle=sel?'#66e5f6':'rgba(221,237,240,.35)';ctx.strokeRect(x-tw/2,y-26,tw,18);ctx.fillStyle='#f2f6f8';ctx.textAlign='center';ctx.fillText(name,x,y-13);ctx.beginPath();ctx.moveTo(x,y-8);ctx.lineTo(x,y-2);ctx.stroke();ctx.textAlign='left'}
 if(mode==='tower'){ctx.fillStyle='rgba(20,30,37,.88)';ctx.fillRect(0,0,w,5);ctx.fillRect(0,h-7,w,7);}return true;
}
root.EWR3D={render,hide(){if(canvas)canvas.hidden=true},available:()=>initialized&&!failed};
})(globalThis);
