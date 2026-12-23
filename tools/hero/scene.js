import * as T from 'three';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import logos from './logos.js';
const S=440,C=4,R=3;
const r=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});
r.setSize(S*C,S*R);r.setPixelRatio(1);document.body.appendChild(r.domElement);
r.toneMapping=T.NoToneMapping;r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap;r.setScissorTest(true);r.setClearColor(0,0);
const env=new T.PMREMGenerator(r).fromScene(new RoomEnvironment(),.04).texture;
// Every colour is a two-stop gradient: light at the top left, deep at the bottom right.
const PAL={'#c9151b':['#ff5a4d','#7d0008'],'#2b9dff':['#a5ecff','#0b5fe0'],'#0a62ee':['#6fb0ff','#0630a8'],'#069a50':['#63eb9a','#00592f'],
'#eaf4ff':['#f4faff','#0f5cf0'],'#ffd23f':['#ffe679','#ff9500'],'#ff8cc4':['#ffb3da','#ff3d98'],'#ffa3d0':['#ffe0f0','#ff62ac'],'#f0308a':['#ff5fae','#c4005f'],'#ff7dbd':['#ffb5dc','#ff2f92'],
'#58c4ff':['#b4f0ff','#1277ff'],'#1d3cff':['#5a86ff','#2a0fc4'],'#ffffff':['#ffffff','#a3c4ff'],'#8fe3ff':['#c9f6ff','#35b6ff'],'#ff8fc6':['#ffc0e0','#ff3f9c'],
'#ff5a2a':['#ffab5e','#ea2208'],'#ffd3bd':['#fff0e2','#ff9d6b'],'#7fd4ff':['#d5f6ff','#3aa8ff'],'#cfe9ff':['#f2f8ff','#5e9dff'],'#3f8dff':['#6db2ff','#1546d8'],'#9fd2ff':['#dff2ff','#6cb0ff'],'#5fe8c8':['#a4ffe2','#00b388']};
const mat=(c,o={})=>{const m=new T.MeshPhysicalMaterial({roughness:.26,metalness:0,clearcoat:1,clearcoatRoughness:.12,envMapIntensity:.3,vertexColors:true,...o,color:'#ffffff'});m.userData.g=PAL[o.color||c];return m};
const paint=o=>{o.updateMatrixWorld(true);const bx=new T.Box3().setFromObject(o),v=new T.Vector3(),sz=bx.getSize(new T.Vector3());
 o.traverse(h=>{if(!h.isMesh)return;h.castShadow=h.receiveShadow=true;const m=h.material;if(!m.userData.g)return;const A=new T.Color(m.userData.g[0]),B=new T.Color(m.userData.g[1]),q=new T.Color();
  // small parts blend across themselves, big parts across the whole object
  const mb=new T.Box3().setFromObject(h),ms=mb.getSize(new T.Vector3()),p=h.geometry.attributes.position,out=new Float32Array(p.count*3);
  for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(h.matrixWorld);let k=((v.x-mb.min.x)/ms.x*.4+(mb.max.y-v.y)/ms.y*.6);k=Math.min(1,Math.max(0,k+(v.z<mb.max.z-.12*ms.z?.12:0)));q.copy(A).lerp(B,k);q.toArray(out,i*3)}
  h.geometry.setAttribute('color',new T.BufferAttribute(out,3))})};
const shine=(()=>{const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');const g=x.createLinearGradient(0,0,190,256);g.addColorStop(0,'rgba(255,255,255,.55)');g.addColorStop(.42,'rgba(255,255,255,.12)');g.addColorStop(.43,'rgba(255,255,255,0)');g.addColorStop(1,'rgba(0,0,40,.22)');x.fillStyle=g;x.fillRect(0,0,256,256);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t})();
const ext=(s,d,b,m)=>{const g=new T.ExtrudeGeometry(s,{depth:d,bevelEnabled:true,bevelSize:b,bevelThickness:b,bevelSegments:10,curveSegments:40});g.center();return new T.Mesh(g,m)};
const poly=p=>{const s=new T.Shape();p.forEach(([x,y],i)=>i?s.lineTo(x,y):s.moveTo(x,y));s.closePath();return s};
const rr=(w,h,q)=>{const s=new T.Shape(),x=-w/2,y=-h/2;s.moveTo(x+q,y);s.lineTo(x+w-q,y);s.absarc(x+w-q,y+q,q,-Math.PI/2,0);s.lineTo(x+w,y+h-q);s.absarc(x+w-q,y+h-q,q,0,Math.PI/2);s.lineTo(x+q,y+h);s.absarc(x+q,y+h-q,q,Math.PI/2,Math.PI);s.lineTo(x,y+q);s.absarc(x+q,y+q,q,Math.PI,Math.PI*1.5);return s};
const bar=(x,y,z,len,rot,m,rad=.13)=>{const c=new T.Mesh(new T.CapsuleGeometry(rad,len,12,24),m);c.position.set(x,y,z);c.rotation.z=rot;return c};
const tex=async(k)=>{const t=await new T.TextureLoader().loadAsync(logos[k]);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t};
const tile=async(k,c,circle,zoom=1)=>{const g=new T.Group();
  const face=circle?new T.CircleGeometry(1.06,64):new T.ShapeGeometry(rr(2.1,2.1,.5),40);
  if(!circle){const p=face.attributes.position,u=face.attributes.uv;for(let i=0;i<p.count;i++)u.setXY(i,p.getX(i)/2.1*zoom+.5,p.getY(i)/2.1*zoom+.5)}
  const sh=circle?new T.Shape().absarc(0,0,1.02,0,Math.PI*2):rr(2.02,2.02,.48);
  const b=ext(sh,.34,.1,mat(c));g.add(b);
  const f=new T.Mesh(face,new T.MeshBasicMaterial({map:await tex(k),transparent:true}));f.position.z=.274;g.add(f);const gl=face.clone(),gp=gl.attributes.position,gu=gl.attributes.uv;for(let i=0;i<gp.count;i++)gu.setXY(i,gp.getX(i)/2.1+.5,gp.getY(i)/2.1+.5);const w=new T.Mesh(gl,new T.MeshBasicMaterial({map:shine,transparent:true}));w.position.z=.28;g.add(w);
  return g};
const objs=[
 [()=>tile('veron','#c9151b',true),[.12,.42,-.12]],
 [()=>tile('homedex','#2b9dff',false,.94),[.14,-.42,.14]],
 [()=>tile('flox','#0a62ee',false,.86),[.16,.44,.16]],
 [()=>tile('ecora','#069a50',false,.9),[.12,-.4,-.14]],
 // cursor arrow, chrome-blue sides like glass
 [()=>ext(poly([[0,0],[0,-2],[.5,-1.56],[.84,-2.3],[1.2,-2.13],[.87,-1.42],[1.5,-1.38]]),.46,.15,mat('#eaf4ff',{roughness:.1})),[.2,.5,.1]],
 // code coin
 [()=>{const g=new T.Group();g.add(ext(new T.Shape().absarc(0,0,1.1,0,Math.PI*2),.3,.1,mat('#ff8cc4')));const ring=new T.Mesh(new T.TorusGeometry(1.02,.09,16,80),mat('#ffa3d0'));ring.position.z=.25;g.add(ring);
   const m=mat('#f0308a');g.add(bar(-.5,.15,.33,.36,-.75,m,.1),bar(-.5,-.15,.33,.36,.75,m,.1),bar(.5,.15,.33,.36,.75,m,.1),bar(.5,-.15,.33,.36,-.75,m,.1),bar(0,0,.33,.75,-.3,m,.1));return g},[.1,.35,.08]],
 // growth arrow
 [()=>ext(poly([[1,1],[-.55,1],[-.05,.5],[-1.05,-.5],[-.5,-1.05],[.5,-.05],[1,-.55]]),.5,.16,mat('#ff7dbd')),[.25,-.5,.05]],
 // phone
 [()=>{const g=new T.Group();g.add(new T.Mesh(new RoundedBoxGeometry(1.35,2.5,.26,10,.13),mat('#58c4ff')));const s=new T.Mesh(new T.ShapeGeometry(rr(1.16,2.3,.14),20),mat('#1d3cff',{roughness:.2}));s.position.z=.135;g.add(s);
   [['#ffffff',.72],['#8fe3ff',.2],['#ff8fc6',-.32]].forEach(([c,y])=>{const b=new T.Mesh(new RoundedBoxGeometry(.9,.36,.14,6,.07),mat(c));b.position.set(0,y,.22);g.add(b)});
   const h=new T.Mesh(new T.SphereGeometry(.13,32,32),mat('#ffffff'));h.position.set(0,-.86,.2);g.add(h);return g},[.2,-.5,-.22]],
 // rocket-pencil (orange)
 [()=>{const g=new T.Group();const o=mat('#ff5a2a'),l=mat('#ffd3bd');g.add(new T.Mesh(new T.CylinderGeometry(.42,.42,1.2,48),o));
   const a=new T.Mesh(new T.CylinderGeometry(.14,.42,.62,48),l);a.position.y=-.91;g.add(a);const t=new T.Mesh(new T.SphereGeometry(.16,32,32),o);t.position.y=-1.25;g.add(t);
   const c=new T.Mesh(new T.CylinderGeometry(.45,.45,.2,48),mat('#ffffff'));c.position.y=.68;g.add(c);const e=new T.Mesh(new T.SphereGeometry(.42,48,32,0,7,0,Math.PI/2),mat('#ff8fc6'));e.position.y=.78;g.add(e);const wr=new T.Mesh(new T.TorusGeometry(.2,.06,20,48),mat('#ffffff'));wr.position.set(0,.2,.4);g.add(wr);const wg=new T.Mesh(new T.SphereGeometry(.2,32,32),mat('#3f8dff'));wg.scale.z=.35;wg.position.set(0,.2,.39);g.add(wg);
   for(const a of [-1,1]){const f=ext(poly([[0,.3],[0,-.35],[a*.38,-.6],[a*.38,-.2]]),.06,.05,mat('#ff8fc6'));f.position.set(a*.55,-.4,0);g.add(f)}return g},[.35,0,.6]],
 // magnifier
 [()=>{const g=new T.Group();const m=mat('#ffd23f');g.add(new T.Mesh(new T.TorusGeometry(.72,.17,24,80),m));const q=new T.Mesh(new T.SphereGeometry(.66,48,48),mat('#7fd4ff',{transparent:true,opacity:.55,roughness:.05}));q.scale.z=.22;g.add(q);
   const h=bar(.93,-.93,0,.75,Math.PI/4,mat('#ff5a2a'),.2);g.add(h);g.position.set(-.3,.3,0);const w=new T.Group();w.add(g);return w},[.15,-.45,.05]],
 // laptop
 [()=>{const g=new T.Group();const b=new T.Mesh(new RoundedBoxGeometry(2.5,.16,1.6,8,.07),mat('#cfe9ff'));g.add(b);
   const k=new T.Mesh(new RoundedBoxGeometry(2.1,.06,.8,6,.03),mat('#3f8dff'));k.position.set(0,.08,-.2);g.add(k);for(let a=0;a<9;a++)for(let e=0;e<3;e++){const y=new T.Mesh(new RoundedBoxGeometry(.17,.06,.18,4,.02),mat('#ffffff'));y.position.set(-.88+a*.22,.13,-.45+e*.25);g.add(y)}const t=new T.Mesh(new RoundedBoxGeometry(.7,.05,.38,6,.02),mat('#9fd2ff'));t.position.set(0,.08,.5);g.add(t);
   const l=new T.Group();l.position.set(0,.06,-.8);l.rotation.x=-.28;const p=new T.Mesh(new RoundedBoxGeometry(2.5,1.62,.14,8,.07),mat('#cfe9ff'));p.position.y=.8;l.add(p);const s=new T.Mesh(new T.ShapeGeometry(rr(2.25,1.38,.1),20),mat('#1d3cff'));s.position.set(0,.8,.075);l.add(s);
   const w=mat('#ffffff');[[-.5,1.15,.7,'#ffffff'],[-.35,.87,1,'#8fe3ff'],[-.55,.59,.6,'#ff8fc6']].forEach(([x,y,n,c])=>{l.add(bar(x,y,.12,n-.1,Math.PI/2,mat(c),.07))});g.add(l);g.position.y=-.5;const o=new T.Group();o.add(g);return o},[.42,-.55,.1]],
 [()=>new T.Mesh(new T.SphereGeometry(1,64,64),mat('#5fe8c8')),[0,0,0]],
];
(async()=>{for(let i=0;i<objs.length;i++){const s=new T.Scene();s.environment=env;
 s.add(new T.HemisphereLight('#ffffff','#4a63d8',.72));
 const d=new T.DirectionalLight('#ffffff',1.3);d.position.set(-3.5,5,4.5);d.castShadow=true;d.shadow.mapSize.set(2048,2048);d.shadow.radius=7;d.shadow.bias=-.0006;d.shadow.normalBias=.03;Object.assign(d.shadow.camera,{left:-2.5,right:2.5,top:2.5,bottom:-2.5});s.add(d);
 const q=new T.DirectionalLight('#ffc0e4',.45);q.position.set(5,-1,1);s.add(q);
 const o=await objs[i][0]();paint(o);const g=new T.Group();g.add(o);g.rotation.set(...objs[i][1]);s.add(g);
 const cam=new T.PerspectiveCamera(26,1,.1,50);
 const box=new T.Box3().setFromObject(g,true),c=box.getCenter(new T.Vector3()),z=box.getSize(new T.Vector3());g.position.sub(c);cam.position.z=Math.max(z.x,z.y)/2/Math.tan(13*Math.PI/180)*1.12+z.z/2;
 const x=(i%C)*S,y=(R-1-Math.floor(i/C))*S;r.setViewport(x,y,S,S);r.setScissor(x,y,S,S);r.render(s,cam)}
 document.title='done'})();
