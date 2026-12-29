/* Fighter animation engine: motion-capture clips, inertial blending, foot locking and IK.
   Motion data: mocap.cs.cmu.edu (created with funding from NSF EIA-0196217). */
(function(){
"use strict";
if(typeof THREE==='undefined'||!window.TT_MESH||!window.TT_ANIM) return;
const V3=THREE.Vector3,Q4=THREE.Quaternion;
const BN=['hips','spine','chest','neck','head','clavL','armL','foreL','handL','clavR','armR','foreR','handR','thighL','shinL','footL','toeL','thighR','shinR','footR','toeR'];
const PAR=[-1,0,1,2,3,2,5,6,7,2,9,10,11,0,13,14,15,0,17,18,19],N=BN.length,I={};BN.forEach((b,i)=>I[b]=i);
const MIR=BN.map(b=>/[LR]$/.test(b)&&b!=='hips'?I[b.slice(0,-1)+(b.endsWith('L')?'R':'L')]:I[b]);
const clamp=(v,a,b)=>v<a?a:v>b?b:v, ss=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x);};
function b64(s){const b=atob(s),n=b.length,u=new Uint8Array(n);for(let i=0;i<n;i++)u[i]=b.charCodeAt(i);return u.buffer;}
const CL={};
for(const k in TT_ANIM){const a=TT_ANIM[k];CL[k]={n:a.n,fps:a.fps,c:a.c,loop:a.loop,dur:(a.n-(a.loop?0:1))/a.fps,q:new Int16Array(b64(a.q)),p:new Int16Array(b64(a.p))};}
const _a=new Q4(),_b=new Q4(),_c=new Q4(),_v=new V3(),_w=new V3(),_x=new V3(),_y=new V3(),_z=new V3();
function sample(c,t,mir,Q,P){
  let f=t*c.fps,i0,i1;
  if(c.loop){f=((f%c.n)+c.n)%c.n;i0=Math.floor(f);i1=(i0+1)%c.n;}else{f=clamp(f,0,c.n-1);i0=Math.floor(f);i1=Math.min(c.n-1,i0+1);}
  const k=f-i0;
  for(let j=0;j<N;j++){
    const s=mir?MIR[j]:j,o0=(i0*N+s)*4,o1=(i1*N+s)*4,q=c.q;
    _a.set(q[o0],q[o0+1],q[o0+2],q[o0+3]).normalize();_b.set(q[o1],q[o1+1],q[o1+2],q[o1+3]).normalize();
    _a.slerp(_b,k);if(mir){_a.x=-_a.x;_a.y=-_a.y;}Q[j].copy(_a);
  }
  const p=c.p;P.set((p[i0*3]*(1-k)+p[i1*3]*k)/8000,(p[i0*3+1]*(1-k)+p[i1*3+1]*k)/8000,(p[i0*3+2]*(1-k)+p[i1*3+2]*k)/8000*(mir?-1:1));
}
function logQ(q,o){let w=q.w,x=q.x,y=q.y,z=q.z;if(w<0){w=-w;x=-x;y=-y;z=-z;}const s=Math.hypot(x,y,z);if(s<1e-6)return o.set(2*x,2*y,2*z);const a=2*Math.atan2(s,w)/s;return o.set(x*a,y*a,z*a);}
function expQ(v,q){const a=v.length();if(a<1e-6)return q.set(v.x/2,v.y/2,v.z/2,1).normalize();const s=Math.sin(a/2)/a;return q.set(v.x*s,v.y*s,v.z*s,Math.cos(a/2));}
const GEO={};
function geometry(key){
  if(GEO[key]) return GEO[key];
  const d=TT_MESH[key],g=new THREE.BufferGeometry(),n=d.n,p=new Uint16Array(b64(d.p)),P=new Float32Array(n*3);
  for(let i=0;i<n;i++)for(let k=0;k<3;k++)P[i*3+k]=d.lo[k]+p[i*3+k]/65535*d.sc[k];
  g.setAttribute('position',new THREE.BufferAttribute(P,3));
  g.setAttribute('normal',new THREE.BufferAttribute(new Int8Array(b64(d.nm)),3,true));
  g.setAttribute('uv',new THREE.BufferAttribute(new Uint16Array(b64(d.uv)),2,true));
  const si=new Uint8Array(b64(d.si)),sw=new Uint8Array(b64(d.sw));
  g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(new Uint16Array(si),4));
  const W=new Float32Array(n*4);for(let i=0;i<n*4;i++)W[i]=sw[i]/255;
  g.setAttribute('aMat',new THREE.BufferAttribute(new Uint8Array(b64(d.mt)),2,true)); // x = glove leather, y = cloth
  g.setAttribute('skinWeight',new THREE.Float32BufferAttribute(W,4));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(b64(d.f)),1));
  return GEO[key]=g;
}
/* wound sites in rest-pose space: x, y, z, radius. Order is shared with the game (window.TTE.SITES). */
const SITES=['browL','browR','cheekL','cheekR','nose','lip','ribL','ribR','thighL','thighR'];
const SITEP=[[14.5,205,-4.6,4.6],[14.5,205,4.6,4.6],[13,197,-6.8,5],[13,197,6.8,5],[18,197,0,3.4],[15.5,190.5,1.2,3.6],[8,136,-15,11],[8,136,15,11],[3,92,-22,13],[3,92,22,13]];
const WOUND_GLSL=`
uniform vec4 uS[10];uniform vec2 uSv[10];uniform vec2 uBl;uniform vec3 uSw;uniform vec4 uTint;varying vec3 vRest;
float wSweat=0.;
float wBlood=0.;
vec3 wound(vec3 c){
 vec3 p=vRest;float br=0.,cut=0.,bl=0.;
 float n1=tN(p.zy*vec2(1.1,.55)+3.),n2=tN(p.zy*3.1+p.x);
 for(int i=0;i<10;i++){
  vec3 d=p-uS[i].xyz;float r=uS[i].w,q=dot(d,d)/(r*r);vec2 v=uSv[i];
  br+=v.y*exp(-q*1.15)*(.62+.6*n1);
  if(i<6&&v.x>.02){
   float w=d.y+d.z*.22*sign(uS[i].z+.01)+(n2-.5)*.9,len=1.5+min(v.x,3.)*.75;
   float front=smoothstep(-6.,-2.,d.x);
   cut+=front*(1.-smoothstep(.10+.13*v.x,.32+.20*v.x,abs(w)))*(1.-smoothstep(len*.65,len,abs(d.z)));
   float dy=-d.y,L=3.+v.x*9.;                                   // runs of blood under the cut
   for(int k=0;k<2;k++){float fk=float(k),wob=(tN(vec2(dy*.32+fk*9.,float(i)*3.1+fk))-.5)*3.4,wd=(.34+.24*v.x)*(1.-.45*fk);
    bl+=front*smoothstep(-.3,.6,dy)*(1.-smoothstep(L*(.6-.22*fk),L*(1.-.3*fk),dy))*(1.-smoothstep(wd*.6,wd,abs(d.z-wob-(fk*2.-.6)*.8)));}
   bl+=front*.55*min(v.x,2.)*exp(-q*2.2)*smoothstep(.45,.75,n2);
  }
 }
 if(uBl.x>.01){float ch=smoothstep(140.,176.,p.y)*(1.-smoothstep(183.,189.,p.y))*smoothstep(-2.,6.,p.x);   // splashed down the chest
  bl+=ch*smoothstep(1.-uBl.x*.42,1.12-uBl.x*.42,tN(vec2(p.z*.62,p.y*.17))*.72+tN(p.zy*1.7)*.34);}
 if(uBl.y>.01)bl+=vMat.x*smoothstep(1.-uBl.y*.5,1.15-uBl.y*.5,tN(p.zy*.7+p.x*.5)*.7+tN(p.zy*2.6)*.35);          // the other man's blood on the gloves
 br=clamp(br,0.,1.)*(1.-vMat.x)*(1.-vMat.y);cut=clamp(cut,0.,1.)*(1.-vMat.x);bl=clamp(bl,0.,1.);
 if(uTint.w>0.){float mx=max(c.r,max(c.g,c.b)),mn=min(c.r,min(c.g,c.b)),st=smoothstep(.25,.6,(mx-mn)/(mx+.001));c=mix(c,uTint.rgb*mx*1.7,st*max(vMat.x,vMat.y)*uTint.w);}
 {float sk=(1.-vMat.x)*(1.-vMat.y),up=smoothstep(95.,150.,p.y);wSweat=sk*uSw.x*smoothstep(.62-.30*uSw.x,.82-.22*uSw.x,tN(p.zy*2.3+p.x*1.1)*.65+tN(p.zy*.8-p.x*.7)*.45)*(.45+.55*up);
  c=mix(c,c*vec3(1.10,.86,.84),sk*uSw.y*smoothstep(150.,200.,p.y)*.8);c*=1.-.10*sk*uSw.x;}
 float l=dot(c,vec3(.3,.59,.11));
 c=mix(c,vec3(l*1.15+.03,l*.42,l*.46),min(br*1.25,.62));                       // red flush first
 c=mix(c,vec3(l*.52,l*.24,l*.40),smoothstep(.45,1.,br)*.62);                    // then deep purple
 c=mix(c,vec3(.20,.008,.008),bl*.88);c=mix(c,vec3(.075,.002,.003),cut*.95);
 wBlood=max(bl,cut);return c;}`;
function skinMaterial(texURL,env){
  const map=new THREE.TextureLoader().load(texURL);map.encoding=THREE.sRGBEncoding;map.anisotropy=8;
  const m=new THREE.MeshPhysicalMaterial({map,roughness:.56,metalness:0,clearcoat:.12,clearcoatRoughness:.36,envMapIntensity:env===undefined?.5:env,skinning:true});
  // pore-level breakup of highlights, and warm light bleeding round the shadow edge as real skin does
  const wu=m.userData.w={uS:{value:SITEP.map(a=>new THREE.Vector4(a[0],a[1],a[2],a[3]))},uSv:{value:SITEP.map(()=>new THREE.Vector2())},uBl:{value:new THREE.Vector2()},uSw:{value:new THREE.Vector3()},uTint:{value:new THREE.Vector4()}};
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,wu);
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 aMat;varying vec2 vMat;varying vec3 vRest;uniform vec4 uS[10];uniform vec2 uSv[10];').replace('#include <uv_vertex>','#include <uv_vertex>\nvMat=aMat;vRest=position;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nfor(int i=0;i<10;i++){vec3 d=position-uS[i].xyz;transformed+=normal*(uSv[i].y*(i<6?1.35:.9)*exp(-dot(d,d)/(uS[i].w*uS[i].w)*1.3)*(1.-aMat.x)*(1.-aMat.y));}');
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying vec2 vMat;
float tH(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float tN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(tH(i),tH(i+vec2(1,0)),f.x),mix(tH(i+vec2(0,1)),tH(i+vec2(1,1)),f.x),f.y);}`+WOUND_GLSL)
    .replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.rgb=wound(diffuseColor.rgb);')
    .replace('#include <roughnessmap_fragment>',`float roughnessFactor=roughness;{float a=tN(vUv*700.),b=tN(vUv*190.+7.);roughnessFactor=clamp(roughness*(.72+.38*a+.26*b),.2,1.);
 roughnessFactor=mix(roughnessFactor,.30+.16*b,vMat.x);   // gloves: polished leather
 roughnessFactor=mix(roughnessFactor,.80+.14*a,vMat.y);  // shorts, tape: matte cloth
 roughnessFactor=mix(roughnessFactor,.16,wSweat*.85);roughnessFactor=mix(roughnessFactor,.24,wBlood*.9);}`)
    .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
{float e=.0011;float n0=tN(vUv*620.),nx=tN((vUv+vec2(e,0))*620.),ny=tN((vUv+vec2(0,e))*620.);normal=normalize(normal+vec3(n0-nx,n0-ny,0.)*mix(mix(.13,.05,vMat.x),.24,vMat.y));}`)
    .replace('#include <metalnessmap_fragment>','float metalnessFactor=mix(metalness,.10,vMat.x);')
    .replace('#include <lights_physical_fragment>',`#include <lights_physical_fragment>
#ifdef CLEARCOAT
 material.clearcoat=mix(mix(material.clearcoat,.55,vMat.x),0.,vMat.y);
#endif`)
    .replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );',`{float fr=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),3.);outgoingLight+=diffuseColor.rgb*vec3(1.,.55,.42)*fr*.16*(1.-vMat.x)*(1.-vMat.y);}
gl_FragColor = vec4( outgoingLight, diffuseColor.a );`);
  };
  return m;
}
class Rig{
  constructor(scene,key,texURL,o){
    o=o||{};this.key=key;this.mir=!!o.mir;this.ref=!!o.ref;this.scale=o.scale||1;
    const d=TT_MESH[key],J=d.j;this.J=J;const V=k=>new V3(J[k][0],J[k][1],J[k][2]);this.V=V;
    this.rest=BN.map(b=>V(b));this.off=BN.map((b,i)=>PAR[i]<0?this.rest[i].clone():this.rest[i].clone().sub(this.rest[PAR[i]]));
    this.mid=V('thighL').add(V('thighR')).multiplyScalar(.5);this.hipOff=this.rest[0].clone().sub(this.mid);
    this.thighL=V('thighL').distanceTo(V('shinL'));this.shinL=V('shinL').distanceTo(V('footL'));this.leg=this.thighL+this.shinL;
    const A=this.A=BN.map(()=>new Q4()),dir=(a,b)=>V(b).sub(V(a)).normalize(),dn=new V3(0,-1,0);
    for(const s of 'LR'){
      const T=new V3(0,0,s==='L'?-1:1);
      A[I['arm'+s]].setFromUnitVectors(dir('arm'+s,'fore'+s),T);A[I['fore'+s]].setFromUnitVectors(dir('fore'+s,'hand'+s),T);A[I['hand'+s]].copy(A[I['fore'+s]]);
      A[I['thigh'+s]].setFromUnitVectors(dir('thigh'+s,'shin'+s),dn);A[I['shin'+s]].setFromUnitVectors(dir('shin'+s,'foot'+s),dn);
    }
    this.Dd={L:new Q4().setFromUnitVectors(new V3(0,0,-1),dn),R:new Q4().setFromUnitVectors(new V3(0,0,1),dn)};
    this.fist={L:V('fistL').sub(V('handL')),R:V('fistR').sub(V('handR'))};
    this.ankY={L:J.footL[1],R:J.footR[1]};this.toeOff={L:V('toeEndL').sub(V('footL')),R:V('toeEndR').sub(V('footR'))};
    this.group=new THREE.Group();this.group.scale.setScalar(this.scale);scene.add(this.group);
    const bones=this.bones=BN.map((b,i)=>{const x=new THREE.Bone();x.position.copy(this.off[i]);return x;});
    PAR.forEach((p,i)=>{if(p>=0)bones[p].add(bones[i]);});this.group.add(bones[0]);this.group.updateMatrixWorld(true);
    const inv=this.rest.map(r=>new THREE.Matrix4().makeTranslation(-r.x,-r.y,-r.z));
    this.mat=skinMaterial(texURL,o.env);
    const mesh=this.mesh=new THREE.SkinnedMesh(geometry(key),this.mat);mesh.castShadow=true;mesh.receiveShadow=true;mesh.frustumCulled=false;
    this.group.add(mesh);mesh.bind(new THREE.Skeleton(bones,inv),new THREE.Matrix4());
    this.Q=BN.map(()=>new Q4());this.G=BN.map(()=>new Q4());this.P=BN.map(()=>new V3());this.pel=new V3();
    this.out=BN.map(()=>new Q4());this.out2=BN.map(()=>new Q4());this.outP=new V3();this.outP2=new V3();
    this.oq=BN.map(()=>new V3());this.ov=BN.map(()=>new V3());this.op=new V3();this.opv=new V3();this.w=16;this.src='';this.has=false;
    this.foot={L:{p:new V3(),st:-1,a:new V3(),free:0},R:{p:new V3(),st:-1,a:new V3(),free:0}};this.fInit=false;
    this.add={hp:[0,0],hy:[0,0],hr:[0,0],sp:[0,0],sy:[0,0],sr:[0,0],cr:[0,0]};
    this.hd={L:new V3(),R:new V3()};this.idleT=Math.random()*2;this.handW={L:0,R:0};this.world={head:new V3(),chest:new V3(),belly:new V3(),fistL:new V3(),fistR:new V3(),footL:new V3(),footR:new V3(),shinL:new V3(),shinR:new V3()};
    this.pos=new V3();this.last=new V3();this.vel=new V3();this.guard=0;this.up=0;this.look=0;this.yaw=0;
  }
  impulse(k,v){if(this.add[k])this.add[k][1]+=v;}
  /* source pose -> this.Q / this.pel ; key change triggers an inertial transition */
  source(key,fn,w,dt){
    if(this.has&&key!==this.src){
      for(let j=0;j<N;j++){_c.copy(this.out2[j]).conjugate();_c.premultiply(this.out[j]);logQ(_c,this.ov[j]).multiplyScalar(1/Math.max(this.pdt||.016,.004)).clampLength(0,14);}
      this.opv.copy(this.outP).sub(this.outP2).multiplyScalar(1/Math.max(this.pdt||.016,.004)).clampLength(0,400);
      fn();
      for(let j=0;j<N;j++){_c.copy(this.Q[j]).conjugate();_c.premultiply(this.out[j]);logQ(_c,this.oq[j]);}
      this.op.copy(this.outP).sub(this.pel);
      // remove the new clip's own velocity so only the difference decays
      this.w=w||16;
    }else fn();
    this.src=key;
    const W=this.w,e=Math.exp(-W*dt);
    for(let j=0;j<N;j++){
      const x=this.oq[j],v=this.ov[j];
      _v.copy(v).addScaledVector(x,W);v.addScaledVector(_v,-W*dt).multiplyScalar(e);x.addScaledVector(_v,dt).multiplyScalar(e);
      this.Q[j].premultiply(expQ(x,_c));
    }
    _v.copy(this.opv).addScaledVector(this.op,W);this.opv.addScaledVector(_v,-W*dt).multiplyScalar(e);this.op.addScaledVector(_v,dt).multiplyScalar(e);this.pel.add(this.op);
    if(dt>0){for(let j=0;j<N;j++){this.out2[j].copy(this.has?this.out[j]:this.Q[j]);this.out[j].copy(this.Q[j]);}this.outP2.copy(this.has?this.outP:this.pel);this.outP.copy(this.pel);this.pdt=dt;}
    this.has=true;
  }
  fromClip(c,t,keep){
    sample(c,t,this.mir,this.Q,this.pel);const L=this.leg;
    this.pel.set(this.pel.x*L*keep,this.pel.y*L+4,this.pel.z*L*keep);
    for(const s of 'LR')this.Q[I['hand'+s]].slerp(_c.set(0,0,0,1),.72);
  }
  /* convert the game's joint-angle rig (ground work, takedown entry, referee) to this skeleton */
  fromProc(r){
    const Q=this.Q,m=this.mir,S=m?{F:'R',B:'L'}:{F:'L',B:'R'},half=(q,k,o)=>o.set(0,0,0,1).slerp(q,k);
    const put=(b,q)=>{const o=Q[I[b]].copy(q);if(m){o.x=-o.x;o.y=-o.y;}};
    for(const q of Q)q.set(0,0,0,1);
    put('hips',r.body.quaternion);half(r.torso.quaternion,.5,_c);put('spine',_c);put('chest',_c);half(r.head.quaternion,.5,_c);put('neck',_c);put('head',_c);
    for(const k of 'FB'){
      const s=S[k],D=this.Dd[k==='F'?'L':'R'];
      put('arm'+s,_c.copy(r['arm'+k].quaternion).multiply(D));
      put('fore'+s,_c.copy(D).conjugate().multiply(r['elb'+k].quaternion).multiply(D));
      put('thigh'+s,r['leg'+k].quaternion);put('shin'+s,r['knee'+k].quaternion);put('foot'+s,r['ank'+k].quaternion);
    }
    this.pel.set(0,r.body.position.y/106*this.mid.y,0);
  }
  fk(){
    const G=this.G,P=this.P,A=this.A,ad=this.add;
    for(let j=0;j<N;j++){
      const p=PAR[j];
      if(p<0){G[j].copy(this.Q[j]);P[j].copy(this.hipOff).applyQuaternion(G[j]).add(this.pel);}
      else{G[j].copy(G[p]).multiply(this.Q[j]);_c.copy(G[p]).multiply(A[p]);P[j].copy(this.off[j]).applyQuaternion(_c).add(P[p]);}
      if(j===1||j===2){_a.setFromEuler(_e.set(ad.sr[0]*.5,ad.sy[0]*.5,-ad.sp[0]*.5,'YZX'));if(j===2){_b.setFromAxisAngle(ZAX,this.bA*.011);_a.multiply(_b);}G[j].premultiply(_a);}
      else if(j===5||j===9){_a.setFromAxisAngle(XAX,(j===5?1:-1)*this.bA*.034);G[j].premultiply(_a);} // shoulders rise with each breath
      else if(j===3||j===4){_a.setFromEuler(_e.set(ad.hr[0]*.5,ad.hy[0]*.5,-ad.hp[0]*.5,'YZX'));G[j].premultiply(_a);}
    }
  }
  child(j){for(let k=j+1;k<N;k++){let p=PAR[k],d=false;while(p>=0){if(p===j){d=true;break;}p=PAR[p];}if(!d)continue;const q=PAR[k];_c.copy(this.G[q]).multiply(this.A[q]);this.P[k].copy(this.off[k]).applyQuaternion(_c).add(this.P[q]);}}
  rot(j,q){this.G[j].premultiply(q);for(let k=j+1;k<N;k++){let p=PAR[k];while(p>j)p=PAR[p];if(p===j)this.G[k].premultiply(q);}}
  /* two-bone IK: joints a-b-c reach target t, keeping the current bend plane */
  ik(a,b,c,t,hint,force,fk){
    const P=this.P,A=P[a],B=P[b],C=P[c],l1=A.distanceTo(B),l2=B.distanceTo(C);
    _x.copy(t).sub(A);let d=_x.length();const mx=(l1+l2)*.992;if(d<1)return;_x.multiplyScalar(1/d);d=clamp(d,Math.abs(l1-l2)+2,mx);
    _y.copy(B).sub(A);_y.addScaledVector(_x,-_y.dot(_x));if(hint){_z.copy(hint).addScaledVector(_x,-hint.dot(_x));const k=1-ss(1,7,_y.length());_y.addScaledVector(_z,k*8);}
    if(_y.length()<.01)_y.set(0,-1,0);_y.normalize();if(force){_z.copy(force).addScaledVector(_x,-force.dot(_x)).normalize();_y.lerp(_z,fk).normalize();}
    const co=clamp((l1*l1+d*d-l2*l2)/(2*l1*d),-1,1),si=Math.sqrt(1-co*co);
    const nb=new V3().copy(A).addScaledVector(_x,l1*co).addScaledVector(_y,l1*si),nc=new V3().copy(A).addScaledVector(_x,d);
    _v.copy(B).sub(A).normalize();_w.copy(nb).sub(A).normalize();_a.setFromUnitVectors(_v,_w);this.rot(a,_a);this.child(a);
    _v.copy(P[c]).sub(P[b]).normalize();_w.copy(nc).sub(P[b]).normalize();_a.setFromUnitVectors(_v,_w);this.rot(b,_a);this.child(b);
  }
  toLocal(v,o){return o.copy(v).sub(this.pos).multiplyScalar(1/this.scale).applyAxisAngle(UP,-this.yaw);}
  toWorld(v,o){return o.copy(v).applyAxisAngle(UP,this.yaw).multiplyScalar(this.scale).add(this.pos);}
  /* active ragdoll: Verlet bodies on the joints, bone-length and body-shape constraints, floor contact and friction.
     It starts from the live pose and velocity plus the blow, and is only loosely steered by the captured fall. */
  ragInit(imp){
    const r=this.rag={p:[],q:[],len:[],t:0},dt=Math.max(this.pdt||.016,.008);
    for(let j=0;j<N;j++){const c=this.lastP?this.lastP[j]:this.P[j];r.p.push(c.clone());_v.copy(c).sub(this.lastP2?this.lastP2[j]:c).multiplyScalar(1/dt).clampLength(0,260);r.q.push(_v.clone());}
    const add=(a,b,k,mn)=>r.len.push([a,b,this.rest[a].distanceTo(this.rest[b]),k,mn||0]);
    for(let j=1;j<N;j++)add(j,PAR[j],1);
    const X=(a,b,k)=>add(I[a],I[b],k);
    X('thighL','thighR',1);X('hips','chest',.8);X('thighL','spine',.9);X('thighR','spine',.9);X('thighL','chest',.5);X('thighR','chest',.5);
    X('clavL','clavR',1);X('armL','armR',.9);X('armL','chest',.9);X('armR','chest',.9);X('armL','neck',.8);X('armR','neck',.8);X('armL','thighL',.25);X('armR','thighR',.25);X('chest','neck',1);X('head','chest',.6);X('toeL','shinL',.6);X('toeR','shinR',.6);
    for(const s of 'LR'){r.len.push([I['thigh'+s],I['foot'+s],38,.8,1]);r.len.push([I['arm'+s],I['hand'+s],22,.8,1]);}   // knees and elbows cannot fold through themselves
    r.len.push([I.shinL,I.shinR,17,.7,1]);r.len.push([I.footL,I.footR,14,.7,1]);
    if(imp){const k=imp.pow;for(const [b,w] of [['head',1],['neck',.75],['chest',.42],['armL',.4],['armR',.4],['clavL',.4],['clavR',.4],['spine',.16]]){
      this.toLocalDir(imp.x,imp.z,_w);r.q[I[b]].addScaledVector(_w,k*27*w);r.q[I[b]].y+=k*7*w*(imp.up||1);r.q[I[b]].z+=(imp.side||0)*k*6*w;}}
  }
  toLocalDir(x,z,o){return o.set(x,0,z).applyAxisAngle(UP,-this.yaw);}
  ragStep(dt){
    const r=this.rag,P=this.P,n=Math.max(1,Math.ceil(dt/.006)),h=dt/n;r.t+=dt;
    const lead=ss(0,.35,r.t),hold=lead*(1-ss(1.6,2.8,r.t)*.75),K=70*hold+6,sleep=ss(1.7,3.0,r.t);
    for(let i=0;i<n;i++){
      for(let j=0;j<N;j++){
        const p=r.p[j],v=r.q[j],o=r.o||(r.o=r.p.map(x=>x.clone()));o[j].copy(p);
        v.y-=560*h;_v.copy(P[j]).sub(p);v.x+=_v.x*K*h;v.z+=_v.z*K*h;v.y+=_v.y*K*(j===4||j===3?.5:1)*h+(_v.y>0?0:_v.y*K*.3*h);
        v.multiplyScalar(Math.exp(-h*(1.7+9*sleep)));p.addScaledVector(v,h);
      }
      for(let it=0;it<5;it++){
        for(const c of r.len){const A=r.p[c[0]],B=r.p[c[1]];_v.copy(B).sub(A);const d=_v.length()||1e-3;if(c[4]&&d>=c[2])continue;_v.multiplyScalar((d-c[2])/d*.5*c[3]);A.add(_v);B.sub(_v);}
        for(let j=0;j<N;j++)if(r.p[j].y<RAD[j])r.p[j].y=RAD[j];
      }
      for(let j=0;j<N;j++){const p=r.p[j],v=r.q[j],o=r.o[j];v.copy(p).sub(o).multiplyScalar(1/h).clampLength(0,620);
        if(p.y<=RAD[j]+.05){const f=Math.exp(-h*13);v.x*=f;v.z*=f;if(v.y<0)v.y*=-.12;}}
    }
    // joint positions back to bone rotations
    const G=this.G,old=P.map(x=>x.clone()),d=BN.map(()=>new Q4());
    const basis=(p,u0,u1,l0,l1,q)=>{_y.copy(p[u1]).sub(p[u0]).normalize();_z.copy(p[l1]).sub(p[l0]);_z.addScaledVector(_y,-_z.dot(_y)).normalize();_x.crossVectors(_y,_z);return q.setFromRotationMatrix(_m.makeBasis(_x,_y,_z));};
    const fr=(j,u0,u1,l0,l1)=>{basis(old,u0,u1,l0,l1,_a);basis(r.p,u0,u1,l0,l1,_b);d[j].copy(_b).multiply(_a.conjugate());};
    fr(0,0,1,I.thighL,I.thighR);fr(1,1,2,I.armL,I.armR);fr(2,2,3,I.armL,I.armR);
    const lim=(j,c)=>{const p=PAR[j];d[j].copy(d[p]);_v.copy(old[c]).sub(old[j]).applyQuaternion(d[p]).normalize();_w.copy(r.p[c]).sub(r.p[j]).normalize();d[j].premultiply(_a.setFromUnitVectors(_v,_w));};
    lim(3,4);d[4].copy(d[3]);for(const s of 'LR'){lim(I['clav'+s],I['arm'+s]);lim(I['arm'+s],I['fore'+s]);lim(I['fore'+s],I['hand'+s]);d[I['hand'+s]].copy(d[I['fore'+s]]);lim(I['thigh'+s],I['shin'+s]);lim(I['shin'+s],I['foot'+s]);lim(I['foot'+s],I['toe'+s]);d[I['toe'+s]].copy(d[I['foot'+s]]);}
    for(let j=0;j<N;j++){G[j].premultiply(d[j]);P[j].copy(r.p[j]);}
  }
  /* pose recorder for replays */
  snap(a,o){a[o]=this.pos.x;a[o+1]=this.pos.z;a[o+2]=this.yaw;const b=this.bones[0].position;a[o+3]=b.x;a[o+4]=b.y;a[o+5]=b.z;let k=o+6;for(const x of this.bones){const q=x.quaternion;a[k++]=q.x;a[k++]=q.y;a[k++]=q.z;a[k++]=q.w;}for(const w of ['head','belly','footL','footR']){const p=this.world[w];a[k++]=p.x;a[k++]=p.y;a[k++]=p.z;}}
  unsnap(a,o,b,q,k){const L=i=>a[o+i]+(b[q+i]-a[o+i])*k;let dy=b[q+2]-a[o+2];while(dy>Math.PI)dy-=2*Math.PI;while(dy<-Math.PI)dy+=2*Math.PI;
    this.group.position.set(L(0),0,L(1));this.group.rotation.y=a[o+2]+dy*k;this.bones[0].position.set(L(3),L(4),L(5));
    for(let j=0;j<N;j++){const i=6+j*4;_a.set(a[o+i],a[o+i+1],a[o+i+2],a[o+i+3]);_b.set(b[q+i],b[q+i+1],b[q+i+2],b[q+i+3]);this.bones[j].quaternion.copy(_a.slerp(_b,k));}
    let i=6+N*4;for(const w of ['head','belly','footL','footR']){this.world[w].set(L(i),L(i+1),L(i+2));i+=3;}}
  update(o,dt){
    this.wdt=dt;const F=this.foot,P=this.P;
    this.last.copy(this.pos);this.pos.set(o.x,0,o.z);this.yaw=o.yaw;
    if(dt>0){_v.copy(this.pos).sub(this.last).multiplyScalar(1/dt);if(_v.length()<900)this.vel.lerp(_v,1-Math.exp(-dt*14));}
    // additive springs: hits, slips, guard
    for(const k in this.add){const a=this.add[k],tg=(o.lean&&o.lean[k])||0,w=k[0]==='h'?17:13,z=k[0]==='h'?.5:.62,n=Math.max(1,Math.ceil(dt/.008)),h=dt/n;for(let i=0;i<n;i++){a[1]+=(-w*w*(a[0]-tg)-2*z*w*a[1])*h;a[0]+=a[1]*h;}
      const m=k==='cr'?34:k[0]==='h'?.75:.8;if(Math.abs(a[0])>m){a[0]=Math.sign(a[0])*m;a[1]*=-.2;}}
    this.br=(this.br||Math.random()*6)+dt*(o.breathRate||1.7);this.bA=Math.sin(this.br)*(o.breath===undefined?.8:o.breath);
    this.source(o.key,()=>o.pose(this),o.w,dt);
    this.pel.y-=Math.max(-3,this.add.cr[0])*(o.stand?1:.2);
    this.fk();
    if(!o.rag)this.rag=null;
    if(o.rag){if(!this.rag)this.ragInit(o.rag);if(dt>0)this.ragStep(dt);else if(this.lastG){for(let j=0;j<N;j++){this.G[j].copy(this.lastG[j]);P[j].copy(this.lastP[j]);}}
      for(const s of 'LR'){this.toWorld(P[I['foot'+s]],F[s].p);F[s].st=-1;F[s].free=1;this.hd[s].set(0,0,0);}this.write();return;}
    if(o.look&&o.stand){ // eyes on the opponent
      this.toLocal(o.look,_v).sub(P[4]).normalize();_w.set(1,0,0).applyQuaternion(this.G[4]);_a.setFromUnitVectors(_w,_v);_b.set(0,0,0,1).slerp(_a,o.lookW===undefined?.5:o.lookW);this.G[4].premultiply(_b);_b.set(0,0,0,1).slerp(_a,.2);this.G[3].premultiply(_b);this.child(3);
    }
    // ---- feet
    if(!this.fInit||this.pos.distanceTo(this.last)>60){for(const s of 'LR'){this.toWorld(P[I['foot'+s]],F[s].p);F[s].st=-1;}this.fInit=true;}
    const sp=Math.hypot(this.vel.x,this.vel.z);let drop=0;const tg={};
    for(const s of 'LR'){
      const f=F[s],O=F[s==='L'?'R':'L'],j=I['foot'+s],kick=o.kick===s,want=(!o.stand||kick)?1:0;
      f.free+=(want-f.free)*(1-Math.exp(-dt*(want?22:12)));if(want&&f.free>.98)f.free=1;if(!want&&f.free<.02)f.free=0;
      const des=this.toWorld(P[j],new V3()),dy=des.y/this.scale,pred=new V3().copy(des).addScaledVector(this.vel,.10);
      if(f.free>.6){f.p.copy(des);f.st=-1;}
      else if(f.st<0){
        const e=Math.hypot(pred.x-f.p.x,pred.z-f.p.z),th=(sp>25?13:11)*(O.free>.5?1.8:1);
        if(e>th&&(O.st<0||O.st>(sp>120?.74:.92))&&O.free<.6){f.st=0;f.a.copy(f.p);f.h=3.2+Math.min(6,e*.13);f.d=clamp(.24-sp*.00055,.13,.24);}
      }
      let lift=0;
      if(f.st>=0){
        f.st+=dt/f.d;const k=clamp(f.st,0,1),u=k*k*(3-2*k),t=new V3().copy(des).addScaledVector(this.vel,(1-k)*f.d+.05);
        f.p.x=f.a.x+(t.x-f.a.x)*u;f.p.z=f.a.z+(t.z-f.a.z)*u;lift=Math.sin(Math.PI*k)*f.h;if(k>=1)f.st=-1;
      }
      const g=this.toLocal(new V3(f.p.x,0,f.p.z),new V3());
      const heel=clamp(dy-this.ankY[s],0,9)*.8,q=P[j],y0=this.ankY[s]+heel+lift;
      const t=tg[s]=new V3(g.x+(q.x-g.x)*f.free,y0+(Math.max(q.y,this.ankY[s]*(o.lying?.45:1))-y0)*f.free,g.z+(q.z-g.z)*f.free);
      {const kw=kick&&o.footT&&o.footW>0,d=f.kd||(f.kd=new V3());if(kw)this.toLocal(o.footT,_v).sub(t).multiplyScalar(o.footW);else _v.set(0,0,0);
       d.lerp(_v,1-Math.exp(-dt*(kw?70:16)));if(d.lengthSq()>.05)t.add(d);t.y=Math.max(t.y,this.ankY[s]*.45);}
      const hp=P[I['thigh'+s]],dx=Math.hypot(t.x-hp.x,t.z-hp.z),R=this.leg*.985,my=Math.sqrt(Math.max(0,R*R-dx*dx));
      if(!kick&&o.stand)drop=Math.max(drop,hp.y-t.y-my);
    }
    this.drop=(this.drop||0)+(Math.min(drop,40)-(this.drop||0))*(1-Math.exp(-dt*24));
    if(this.drop>.05)for(const p of P)p.y-=this.drop;
    if(o.stand||o.footIK!==false)for(const s of 'LR'){
      const j=I['foot'+s],gf=new Q4().copy(this.G[j]);
      this.ik(I['thigh'+s],I['shin'+s],j,tg[s],_h.set(1,0,0).applyQuaternion(this.G[0]).clone(),o.kick===s&&o.knee>0?KUP:null,o.knee);
      this.G[j].copy(gf); // sole keeps the captured angle, but never digs into the canvas
      if(F[s].free<.6||o.lying){const T=_v.copy(this.toeOff[s]).applyQuaternion(gf),low=P[j].y+T.y;if(low<1.2&&!o.lying){const a=clamp((1.2-low)/Math.max(8,Math.hypot(T.x,T.z)),0,.9);_w.crossVectors(T,UP).normalize();_a.setFromAxisAngle(_w,a);this.G[j].premultiply(_a);}}
      this.child(j);
    }
    // ---- hands: guard, strike contact, celebration
    this.guard+=((o.guard||0)-this.guard)*(1-Math.exp(-dt*16));this.up+=((o.armsUp||0)-this.up)*(1-Math.exp(-dt*5));
    for(const s of 'LR'){
      const sd=s==='L'?-1:1,h=I['hand'+s],hq=this.G[4],B=P[h].clone(),t=P[h].clone(),d=this.hd[s];let hint=[0,-.7,sd*.5],fast=false;
      if(this.guard>.01){_h.set(14.5,-1.5,sd*8.5).applyQuaternion(_a.copy(this.G[2]).slerp(hq,.5)).add(P[4]);_h.y+=4;t.lerp(_h,this.guard*.92);}
      if(this.up>.01){_h.set(4,58,sd*30).add(P[4]);_h.y+=Math.sin(o.time*6+sd)*3;t.lerp(_h,this.up);if(this.up>.3)hint=[0,0,sd];}
      if(o.hands)for(const H of o.hands)if(H.s===s){this.toLocal(H.t,_h);t.lerp(_h,H.w);hint=[-.5,-.3,sd];}
      if(o.hand===s&&o.handW>0){this.toLocal(o.handT,_h);_v.copy(this.fist[s]).applyQuaternion(_a.copy(this.G[h]).multiply(this.A[h]));_h.sub(_v);t.lerp(_h,o.handW);fast=true;}
      if(o.drop){t.y-=o.drop*13;t.x-=o.drop*3;}
      if(o.lying)t.y=Math.max(t.y,6.5);
      // the correction itself is eased, so an interrupted strike never snaps back
      const want=t.sub(B),k=fast?1-Math.exp(-dt*70):1-Math.exp(-dt*15);if(fast||o.quick)d.lerp(want,k);else{_v.copy(want).sub(d).multiplyScalar(k).clampLength(0,1300*dt);d.add(_v);}
      if(d.lengthSq()>.05)this.ik(I['arm'+s],I['fore'+s],h,B.add(d),new V3(hint[0],hint[1],hint[2]));
    }
    this.settle(o,dt);
    this.write();
  }
  /* floor contact. FLR is how high each joint centre sits when that part of the body touches the mat. */
  settle(o,dt){
    const P=this.P;
    if(o.lying)for(const s of 'LR'){ // toes and elbows bend instead of going through the canvas
      const j=I['foot'+s],T=_v.copy(P[I['toe'+s]]).sub(P[j]),low=P[I['toe'+s]].y-2;
      if(low<0){const h=Math.hypot(T.x,T.z),L=T.length()||1,a0=Math.atan2(T.y,h),a1=Math.asin(clamp((2-P[j].y)/L,-1,1));if(h<.6){T.x=Math.abs(P[j].x-P[I['shin'+s]].x)>.5?Math.sign(P[j].x-P[I['shin'+s]].x):1;T.z=0;}_w.crossVectors(T,UP).normalize();_a.setFromAxisAngle(_w,clamp(a1-a0,0,1.7));this.G[j].premultiply(_a);this.child(j);}
      const e=I['fore'+s],h=I['hand'+s];if(P[e].y<4.5){const d=P[h].clone();this.ik(I['arm'+s],e,h,d,_h.set(0,1,(s==='L'?-1:1)*.7).clone(),KEL,1);}
    }
    let m=1e9;for(let j=0;j<N;j++)if(o.lying||j>12)m=Math.min(m,P[j].y-FLR[j]);
    const L=this.lift||0,want=o.lying?clamp(-m,-46,40):Math.max(0,Math.min(12,-m)),r=want>L?34:(o.lying?11:16);
    this.lift=L+(want-L)*(1-Math.exp(-dt*r));
    if(m+this.lift<-1.2)this.lift=Math.min(40,-m-1.2);          // hard stop
    if(Math.abs(this.lift)>.01)for(const p of P)p.y+=this.lift;
  }
  write(){
    const P=this.P;
    if(!this.lastP){this.lastP=P.map(p=>p.clone());this.lastP2=P.map(p=>p.clone());this.lastG=this.G.map(q=>q.clone());}
    if(this.wdt>0)for(let j=0;j<N;j++){this.lastP2[j].copy(this.lastP[j]);this.lastP[j].copy(P[j]);this.lastG[j].copy(this.G[j]);}
    // ---- write bones
    this.group.position.copy(this.pos);this.group.rotation.y=this.yaw;
    this.bones[0].position.copy(P[0]);
    for(let j=0;j<N;j++){const p=PAR[j];_a.copy(this.G[j]).multiply(this.A[j]);if(p>=0){_b.copy(this.G[p]).multiply(this.A[p]).conjugate();_a.premultiply(_b);}this.bones[j].quaternion.copy(_a);}
    const W=this.world;this.toWorld(_v.set(2,9,0).applyQuaternion(this.G[4]).add(P[4]),W.head);this.toWorld(P[2],W.chest);this.toWorld(P[1],W.belly);
    for(const s of 'LR'){const h=I['hand'+s];this.toWorld(_v.copy(this.fist[s]).applyQuaternion(_a.copy(this.G[h]).multiply(this.A[h])).add(P[h]),W['fist'+s]);this.toWorld(P[I['foot'+s]],W['foot'+s]);this.toWorld(P[I['shin'+s]],W['shin'+s]);}
  }
}
const KEL=new V3(0,1,0),FLR=[11,10,11,9,8,8,6,4,4,8,6,4,4,8,4.5,3.5,1.6,8,4.5,3.5,1.6];
const KUP=new V3(.62,.78,0),_m=new THREE.Matrix4(),RAD=[12,12,14,10,10,12,9,5.5,5.5,12,9,5.5,5.5,10,7,5.5,3,10,7,5.5,3];
const ZAX=new V3(0,0,1),XAX=new V3(1,0,0),UP=new V3(0,1,0),_e=new THREE.Euler(),_h=new V3();
window.TTE={Rig,CL,ss,clamp,SITES,SNAP:6+N*4+12};
})();
