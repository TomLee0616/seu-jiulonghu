'use strict';
const plus=(a,b)=>a.map((x,i)=>x+b[i]);
const minus=(a,b)=>a.map((x,i)=>x-b[i]);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const times=(a,k)=>a.map(x=>x*k);
const length3=v=>Math.sqrt(dot(v,v));
const unit=a=>times(a,1/(length3(a)||1));
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const mix3=(a,b,t)=>plus(times(a,1-t),times(b,t));
const limit=(x,a,b)=>Math.max(a,Math.min(x,b));
const rad=Math.PI/180,upV=[0,0,1];
const ident=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
function basis(x,y,z,p){return new Float32Array([...x,0,...y,0,...z,0,...p,1])}
function matrixRows(a,b,c,d){return new Float32Array([0,1,2,3].flatMap(i=>[a[i],b[i],c[i],d[i]]))}
function row(v,origin,offset=0){return [...v,offset-dot(v,origin)]}
function viewProjection(o,aspect){
 const {eye:E,forward:F,right:R,up:U,field}=o;
 const x=Math.tan(rad*field*.5),y=x/aspect;
 const n=o.near||.23,f=7600;
 const M=matrixRows(row(times(R,1/x),E),row(times(U,1/y),E),row(times(F,(f+n)/(f-n)),E,-2*f*n/(f-n)),row(F,E));
 return {...o,M,x,y,xa:Math.sqrt(1+x*x),ya:Math.sqrt(1+y*y)};
}
function diagonal(eye,target,angle=63,bank=0,near=.2){
 let dv=unit(minus(target,eye)),axis=unit(cross(dv,upV));
 let up=unit(cross(axis,dv)),co=Math.cos(bank),si=Math.sin(bank);
 return {eye,forward:dv,right:plus(times(axis,co),times(up,-si)),up:plus(times(up,co),times(axis,si)),field:angle,near};
}
function solarVP(dir,point,rad0,deep){
 const x=unit(cross(dir,upV)),y=cross(x,dir);
 return matrixRows(row(times(x,1/rad0),point),row(times(y,1/rad0),point),row(times(dir,-1/deep),point),[0,0,0,1])
}
function encLight(v){return v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4)}
async function decodeBatch(bytes){
 const ds=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'));
 return await new Response(ds).arrayBuffer();
}
function makeShader(gl,type,code){
 const sh=gl.createShader(type);gl.shaderSource(sh,code);gl.compileShader(sh);
 if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(sh));return sh;
}
function shaderPair(gl,v,f){
 const pg=gl.createProgram(),vs=makeShader(gl,gl.VERTEX_SHADER,SH[v]),fs=makeShader(gl,gl.FRAGMENT_SHADER,SH[f]);
 gl.attachShader(pg,vs);gl.attachShader(pg,fs);gl.linkProgram(pg);gl.deleteShader(vs);gl.deleteShader(fs);
 if(!gl.getProgramParameter(pg,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(pg));
 const u={},n=gl.getProgramParameter(pg,gl.ACTIVE_UNIFORMS);
 for(let i=0;i<n;i++){
  const name=gl.getActiveUniform(pg,i).name;u[name]=gl.getUniformLocation(pg,name);
 }
 gl.useProgram(pg);
 ['palette','radiance','occlusion','shadow','detail','planar','atlas'].forEach((s,i)=>{if(u[s])gl.uniform1i(u[s],i)});
 return {pg,u};
}
const models=[
  [[.857,-.459,.324],[2.83,2.22,1.76],1.043],
  [[.22,-.521,.882],[2.32,2.21,2.08],.954],
  [[-.605,-.704,.372],[3.19,2.39,1.53],1.006],
];
class TwinGL{
 constructor(canvas){
  const gl=this.gl=canvas.getContext('webgl2',{alpha:false,antialias:true,desynchronized:false,preserveDrawingBuffer:true,powerPreference:'high-performance'});
  if(!gl)throw new Error('需要支持 WebGL 2 的浏览器。');
  this.canvas=canvas;this.settings={sun:2,rail:true,trees:true,shadow:true,car:false,focus:-1};
  this.geom=[];this.woods=[];this.inst={};this.empty=gl.createVertexArray();
  this.renderProgram=shaderPair(gl,'main.vert','main.frag');
  this.leafProgram=shaderPair(gl,'leaf.vert','leaf.frag');
  this.rushProgram=shaderPair(gl,'main.vert','rush.frag');
  this.depthProgram=shaderPair(gl,'main.vert','shadow.frag');
  this.skyProgram=shaderPair(gl,'sky.vert','sky.frag');
  const badge=gl.getExtension('WEBGL_debug_renderer_info');
  const gpu=badge?gl.getParameter(badge.UNMASKED_RENDERER_WEBGL):'';
  this.software=/swiftshader|llvmpipe|software/i.test(gpu);
  this.mobile=(navigator.maxTouchPoints>0&&Math.min(innerHeight,innerWidth)<850);
  const safe=(this.software||this.mobile);
  this.worldDepth=this.depthTarget(safe?2048:3072);
  this.localDepth=this.depthTarget(safe?1024:2048);
  this.mirror=this.mirrorTarget(safe?480:1024,safe?288:576);
  this.shadowId='';this.nearRecord=null;this.ntri=0;this.seconds=0;this.time=0;
  this.palTex=this.materialTable();
  this.sunset();
 }
 bind(i,t,target=this.gl.TEXTURE_2D){
  const g=this.gl;g.activeTexture(g.TEXTURE0+i);g.bindTexture(target,t);
 }
 sampler(target,linear=true){
  const g=this.gl;let f=linear?g.LINEAR:g.NEAREST;
  g.texParameteri(target,g.TEXTURE_MIN_FILTER,f);g.texParameteri(target,g.TEXTURE_MAG_FILTER,f);
  g.texParameteri(target,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);g.texParameteri(target,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);
 }
 materialTable(){
  let g=this.gl,p=g.createTexture(),np=CFG.mats.length,table=new Float32Array(np*8);
  CFG.mats.forEach((m,i)=>{table.set([...m.slice(0,3).map(encLight),1],4*i);table.set(m.slice(3,7),4*np+4*i)});
  this.bind(0,p);this.sampler(g.TEXTURE_2D,false);
  g.texImage2D(g.TEXTURE_2D,0,g.RGBA32F,np,2,0,g.RGBA,g.FLOAT,table);return p;
 }
 depthTarget(n){
  const g=this.gl,tex=g.createTexture(),frame=g.createFramebuffer();
  this.bind(3,tex);this.sampler(g.TEXTURE_2D);
  g.texParameteri(g.TEXTURE_2D,g.TEXTURE_COMPARE_MODE,g.COMPARE_REF_TO_TEXTURE);
  g.texParameteri(g.TEXTURE_2D,g.TEXTURE_COMPARE_FUNC,g.LEQUAL);
  g.texImage2D(g.TEXTURE_2D,0,g.DEPTH_COMPONENT24,n,n,0,g.DEPTH_COMPONENT,g.UNSIGNED_INT,null);
  g.bindFramebuffer(g.FRAMEBUFFER,frame);g.framebufferTexture2D(g.FRAMEBUFFER,g.DEPTH_ATTACHMENT,g.TEXTURE_2D,tex,0);
  g.drawBuffers([g.NONE]);g.readBuffer(g.NONE);
  if(g.checkFramebufferStatus(g.FRAMEBUFFER)!==g.FRAMEBUFFER_COMPLETE)throw new Error('无法创建日照贴图');
  g.clearDepth(1);g.clear(g.DEPTH_BUFFER_BIT);
  g.bindFramebuffer(g.FRAMEBUFFER,null);
  return {frame,tex,n};
 }
 mirrorTarget(w,h){
  const g=this.gl,tex=g.createTexture(),frame=g.createFramebuffer(),z=g.createRenderbuffer();
  this.bind(5,tex);this.sampler(g.TEXTURE_2D);g.texImage2D(g.TEXTURE_2D,0,g.RGBA8,w,h,0,g.RGBA,g.UNSIGNED_BYTE,null);
  g.bindRenderbuffer(g.RENDERBUFFER,z);g.renderbufferStorage(g.RENDERBUFFER,g.DEPTH_COMPONENT24,w,h);
  g.bindFramebuffer(g.FRAMEBUFFER,frame);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,tex,0);
  g.framebufferRenderbuffer(g.FRAMEBUFFER,g.DEPTH_ATTACHMENT,g.RENDERBUFFER,z);
  if(g.checkFramebufferStatus(g.FRAMEBUFFER)!==g.FRAMEBUFFER_COMPLETE)throw new Error('无法创建水面反射贴图');
  g.bindFramebuffer(g.FRAMEBUFFER,null);return {frame,tex,z,w,h};
 }
 async open(progress){
  const gl=this.gl;
  gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
  // Each batch is independently compressed with zlib and listed in scene.js.
  const response=await fetch('./campus.bin');
  if(!response.ok)throw new Error('无法载入三维数据');
  const packed=await response.arrayBuffer();
  let offset=0;
  for(let i=0;i<CFG.batches.length;i++){
   const b=CFG.batches[i];
   const raw=await decodeBatch(new Uint8Array(packed,offset,b.compressed));
   offset+=b.compressed;
   if(raw.byteLength!==b.n)throw new Error('三维数据不完整');
   for(let a of b.draw){
    if(a.type==='sky'){
     this.sunU=a.sunU;this.sky=gl.createTexture();this.bind(1,this.sky);this.sampler(gl.TEXTURE_2D);
     gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);
     gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB8,a.width,a.height,0,gl.RGB,gl.UNSIGNED_BYTE,new Uint8Array(raw,a.o,a.width*a.height*3));
    }else if(a.type==='atlas'){
     this.botany=a.trees;this.atlas=gl.createTexture();
     this.bind(6,this.atlas,gl.TEXTURE_2D_ARRAY);this.sampler(gl.TEXTURE_2D_ARRAY);
     gl.texImage3D(gl.TEXTURE_2D_ARRAY,0,gl.RGBA8,a.width,a.height,a.layers,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(raw,a.o,a.width*a.height*a.layers*4));
     gl.generateMipmap(gl.TEXTURE_2D_ARRAY);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    }else if(a.type==='ao'){
     this.ao=gl.createTexture();this.bind(2,this.ao,gl.TEXTURE_3D);this.sampler(gl.TEXTURE_3D);
     gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_WRAP_R,gl.CLAMP_TO_EDGE);
     gl.texImage3D(gl.TEXTURE_3D,0,gl.R8,a.width,a.height,a.depth,0,gl.RED,gl.UNSIGNED_BYTE,new Uint8Array(raw,a.o,a.width*a.height*a.depth));
    }else if(a.type==='trees')this.inst[a.i]=new Float32Array(raw,a.o,a.n*6).slice();
    else if(a.type==='pov')this.cams=new Float32Array(raw,a.o,a.n*18).slice();
    else if(a.type==='pose')this.poses=new Float32Array(raw,a.o,a.n*12).slice();
    else this.mesh(a,raw);
   }
   if(progress)progress(i+1,CFG.batches.length);
   if(i%4===0)await new Promise(r=>requestAnimationFrame(r));
  }
  this.geom.sort((a,b)=>a.c-b.c);
  this.woods.sort((a,b)=>Number(a.t==='i')-Number(b.t==='i'));
  const reference=new Map(this.geom.filter(a=>a.t==='x'||a.t==='q').map(a=>[a.i,a]));
  for(const obj of this.geom){obj.shared=reference.get(obj.i)||obj;}
  this.proxySet=new Set(this.geom.filter(a=>a.t==='x').map(a=>a.i));
  this.setTime(.75);gl.bindVertexArray(null);
 }
 mesh(a,raw){
  const g=this.gl;
  const lanes=new Uint8Array(raw,a.o,a.v*12),v=new Uint8Array(a.v*12);
  for(let j=0;j<12;j++){
   let total=0;
   for(let k=0;k<a.v;k++){
    const t=lanes[j*a.v+k];total=(j<6?total+t:t)&255;v[12*k+j]=total;
   }
  }
  const small=a.v<65535,idx=small?new Uint16Array(raw,a.f,a.n):new Uint32Array(raw,a.f,a.n);
  for(let j=1;j<idx.length;j++)idx[j]+=idx[j-1];
  if((a.t==='b'||a.t==='x')&&(a.c>=4&&a.c<=13||a.i===2)){
   a.pickIndex=idx.slice();
   const q=new Uint16Array(v.buffer);
   let xyz=a.pickPos=new Float32Array(a.v*3);
   for(let n=0;n<a.v;n++){
    for(let k=0;k<3;k++)xyz[3*n+k]=a.x[k]+q[n*6+k]*(a.w[k]/65535);
   }
  }
  a.indexType=small?g.UNSIGNED_SHORT:g.UNSIGNED_INT;
  a.vao=g.createVertexArray();g.bindVertexArray(a.vao);
  g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer());g.bufferData(g.ARRAY_BUFFER,v,g.STATIC_DRAW);
  g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,g.createBuffer());g.bufferData(g.ELEMENT_ARRAY_BUFFER,idx,g.STATIC_DRAW);
  for(let j=0;j<3;j++)g.enableVertexAttribArray(j);
  g.vertexAttribPointer(0,3,g.UNSIGNED_SHORT,true,12,0);
  g.vertexAttribPointer(1,1,g.UNSIGNED_BYTE,false,12,6);g.vertexAttribPointer(2,3,g.BYTE,true,12,8);
  a.center=plus(a.x,times(a.w,.5));a.radius=length3(a.w)*.5;
  if(a.t==='t'||a.t==='l'||a.t==='z'||a.t==='i'){
   a.clones=this.inst[a.i];a.buf=g.createBuffer();g.bindBuffer(g.ARRAY_BUFFER,a.buf);
   a.stream=new Float32Array(a.clones.length);g.bufferData(g.ARRAY_BUFFER,a.stream.byteLength,g.DYNAMIC_DRAW);
   g.enableVertexAttribArray(3);g.vertexAttribPointer(3,4,g.FLOAT,false,24,0);g.vertexAttribDivisor(3,1);
   g.enableVertexAttribArray(4);g.vertexAttribPointer(4,2,g.FLOAT,false,24,16);g.vertexAttribDivisor(4,1);this.woods.push(a);
  }else this.geom.push(a);
 }
 setTime(seconds){
  this.time=limit(seconds,0,167.9583);const at=this.time*24;
  let i=Math.floor(at),j=Math.min(4031,i+1);
  const d=at-i,q=this.cams,m=this.poses;
  let sample=(a,step,o)=>a[step*i+o]*(1-d)+a[step*j+o]*d;
  const pos=(a,step,o)=>[sample(a,step,o),sample(a,step,o+1),sample(a,step,o+2)];
  let cam=n=>pos(q,18,n),car=n=>pos(m,12,n);
  this.pov={eye:cam(0),forward:unit(cam(3)),right:unit(cam(6)),up:unit(cam(9)),field:sample(q,18,12),near:.127};
  this.station=sample(q,18,15);
  this.body={o:car(0),x:unit(car(6)),y:unit(car(3)),z:unit(car(9))};
 }
 cartModel(a){
  const p=this.body,ang=(a.t==='a'?1.14*limit((this.time-154.9)/1.59,0,1):a.t==='w'?-(this.station-1021)/.124:0);
  if(!ang)return basis(p.x,p.y,p.z,p.o);
  let c=Math.cos(ang),s=Math.sin(ang);
  const y=plus(times(p.y,c),times(p.z,s)),z=plus(times(p.y,-s),times(p.z,c));
  let o=plus(plus(p.o,times(minus(p.y,y),a.p[1])),times(minus(p.z,z),a.p[2]));
  return basis(p.x,y,z,o)
 }
 carPoint(u,v,h){
  const p=this.body;
  return plus(plus(p.o,times(p.x,u)),plus(times(p.y,v),times(p.z,h)));
 }
 chase(front=false){
  const p=front?this.carPoint(2.81,4.148,2.31):this.carPoint(2.48,-4.46,2.839);
  const dest=front?this.carPoint(0,.049,.86):this.carPoint(0,.719,.818);
  let f=unit(minus(dest,p)),r=unit(cross(f,this.body.z));
  return {eye:p,forward:f,right:r,up:cross(r,f),field:front?58:68,near:.088};
 }
 sunset(){
  const [source,c,ev]=models[this.settings.sun];
  this.sun=unit(source);this.tint=c;this.exp=ev;
  this.sunVP=solarVP(this.sun,[171,-92,23],1280,1800);
 }
 filters(u,width,height,cam,mirror){
  const g=this.gl;
  g.uniform3fv(u.sun,this.sun);g.uniform3fv(u.lightTint,this.tint);g.uniform1f(u.exposure,this.exp);
  g.uniform1i(u.reflected,mirror);g.uniform2f(u.viewport,width,height);
  g.uniform1f(u.seconds,this.seconds);g.uniform1f(u.sunU,this.sunU);
 }
 render(cam,fast=false,seconds=0){
  this.seconds=seconds;this.ntri=0;this.sunset();
  let w=this.canvas.width,h=this.canvas.height;
  let view=viewProjection(cam,w/h);
  this.lite=this.settings.compact===undefined?this.software:this.settings.compact;
  this.rushing=!!(fast&&this.lite);
  const sh=this.settings.shadow;
  const key=[this.lite,this.settings.sun,this.settings.rail,this.settings.trees].join('_');
  if(sh&&key!==this.shadowId){
   this.depth(this.worldDepth,this.sunVP,null,true);
   this.shadowId=key;this.nearRecord=null
  }
  this.close=sh&&cam.eye[2]<210&&!this.rushing;
  if(this.close){
   let center=plus(cam.eye,times(cam.forward,Math.min(85,26+cam.eye[2]*.68)));
   center[2]=limit(center[2],3,53);
   const r=cam.eye[2]<35?77:180;
   if(!this.nearRecord||this.nearRecord.r!==r||length3(minus(this.nearRecord.center,center))>r*.48||this.nearRecord.key!==key){
    this.nearVP=solarVP(this.sun,center,r,240);
    this.depth(this.localDepth,this.nearVP,center,false,r);this.nearRecord={center,r,key}
   }
  }
  const lake=(cam.eye[0]<98&&cam.eye[1]>-346&&cam.eye[2]<215);
  const mirror=lake&&!fast&&cam.eye[0]>-840&&cam.eye[1]<740;
  this.mirrored=mirror;
  if(mirror){
   const flip=p=>[p[0],p[1],-p[2]];
   let e=flip(view.eye);e[2]+=.111;
   const r=viewProjection({...view,eye:e,right:flip(view.right),up:flip(view.up),forward:flip(view.forward)},w/h);
   this.pass(r,this.mirror.w,this.mirror.h,true,true);
  }
  this.pass(view,w,h,false,fast);
  this.lastView=view;
  return this.ntri;
 }
 depth(target,M,center,far,r=1400){
  const g=this.gl;
  g.bindFramebuffer(g.FRAMEBUFFER,target.frame);g.viewport(0,0,target.n,target.n);
  g.clear(g.DEPTH_BUFFER_BIT);g.enable(g.DEPTH_TEST);g.depthFunc(g.LEQUAL);
  g.enable(g.POLYGON_OFFSET_FILL);g.polygonOffset(1.21,1.91);
  g.useProgram(this.depthProgram.pg);const u=this.depthProgram.u;
  g.uniformMatrix4fv(u.camera,false,M);g.uniform1f(u.seconds,this.seconds);
  this.drawObjects(u,null,true,{center,far,r});
  g.disable(g.POLYGON_OFFSET_FILL);g.bindFramebuffer(g.FRAMEBUFFER,null);
 }
 pass(cam,w,h,mirror,fast){
  let g=this.gl;
  g.bindFramebuffer(g.FRAMEBUFFER,mirror?this.mirror.frame:null);
  g.viewport(0,0,w,h);g.clearColor(.45,.58,.62,1);g.clearDepth(1);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);
  g.enable(g.DEPTH_TEST);g.depthFunc(g.LEQUAL);
  this.bind(0,this.palTex);this.bind(1,this.sky);this.bind(2,this.ao,g.TEXTURE_3D);
  this.bind(3,this.worldDepth.tex);this.bind(4,this.localDepth.tex);this.bind(5,mirror?this.sky:this.mirror.tex);
  const prg=this.rushing?this.rushProgram:this.renderProgram;
  g.useProgram(prg.pg);
  let u=prg.u;
  this.filters(u,w,h,cam,mirror);
  g.uniform1i(u.shaded,this.settings.shadow);
  g.uniform1i(u.closeShadows,this.close);
  g.uniform1i(u.hasMirror,this.mirrored&&!mirror);
  g.uniform1f(u.fogFactor,limit(109/(.1+Math.abs(cam.eye[2])),.079,1));
  g.uniformMatrix4fv(u.camera,false,cam.M);
  g.uniformMatrix4fv(u.sunVP,false,this.sunVP);g.uniformMatrix4fv(u.nearVP,false,this.nearVP||ident);
  g.uniform3fv(u.eye,cam.eye);g.uniform2f(u.depthScale,1/this.worldDepth.n,1/this.localDepth.n);
  this.drawObjects(u,cam,fast,null,mirror);
  g.useProgram(this.skyProgram.pg);u=this.skyProgram.u;
  this.filters(u,w,h,cam,mirror);
  g.uniform3fv(u.aim,cam.forward);g.uniform3fv(u.rightAxis,times(cam.right,cam.x));g.uniform3fv(u.upAxis,times(cam.up,cam.y));
  g.bindVertexArray(this.empty);g.drawArrays(g.TRIANGLES,0,3);
  g.bindFramebuffer(g.FRAMEBUFFER,null);
 }
 drawObjects(u,cam,fast,dp,mirror=false){
  const g=this.gl,s=this.settings;if(!dp&&!mirror)this.visible=[];
  const lite=this.lite,film=this.rushing&&!dp,far=dp&&dp.far;
  const inside=!dp&&Math.abs(cam.eye[0]-409.9)<6.21&&cam.eye[1]<352.6&&cam.eye[1]>337.42&&cam.eye[2]<6.3&&cam.forward[1]<-.55;
  let limit0=film?4.6:lite?(fast?2.35:1.59):fast?1.33:1.;
  const enter=(obj,mode)=>{
   g.uniform3fv(u.origin,obj.x);g.uniform3fv(u.span,obj.w);g.uniform1i(u.mode,mode);
   if(!dp){g.uniform1i(u.highlight,s.focus===obj.i||(s.focus===12&&(obj.i===13||obj.i===14)));g.uniform1i(u.proxy,obj.t==='x');}
   g.bindVertexArray(obj.vao);
  };
  function cull(x,y,z,r){
   if(dp){
    if(dp.far)return false;
    const p=dp.center,h=dp.r*1.34+r+(lite?32:83);
    return Math.abs(x-p[0])>h||Math.abs(y-p[1])>h
   }
   const E=cam.eye,F=cam.forward,R=cam.right,U=cam.up;
   let a=x-E[0],b=y-E[1],c=z-E[2],d=a*F[0]+b*F[1]+c*F[2];
   if(d+r<cam.near||d-r>7150)return true;
   if(Math.abs(a*R[0]+b*R[1]+c*R[2])>d*cam.x+r*cam.xa)return true;
   return Math.abs(a*U[0]+b*U[1]+c*U[2])>d*cam.y+r*cam.ya
  }
  for(const o of this.geom){
   const k=o.i,c=o.c;
   if(!s.rail&&(c===15||c===16||c===23))continue;
   if(c===23){
    if(!s.car||dp||mirror)continue;
    enter(o,2);g.uniformMatrix4fv(u.transform,false,this.cartModel(o));g.drawElements(g.TRIANGLES,o.n,o.indexType,0);this.ntri+=o.n;continue
   }
   if(inside&&![209,213,214,215,252].includes(k))continue;
   if(dp&&(c===0||c===1||k===3||k===4||k===7||k===254||k===214||k===8800))continue;
   if((far||film||mirror)&&[236,237,238,255,254,235,4].includes(k))continue;
   const q=o.center;
   if(cull(q[0],q[1],q[2],o.radius))continue;
   let dis=far?770:Math.max(0,length3(minus(o.shared.center,dp?dp.center:cam.eye))-o.shared.radius);
   const dist=dis*limit0;
   if(o.t==='y'&&!film)continue;
   if(film&&[3,5,207,208,234].includes(k))continue;
   if(this.proxySet.has(k)){
    let threshold=lite?(film||far?0:mirror?108:221):(fast?375:563);
    if(film&&(k===9||k===12))threshold=24;
    if(far&&lite)threshold=0;
    let proxy=(o.t==='x');
    if((dis>=threshold)!==proxy)continue;
   }
   if(c===15){
    const level=film||far?(dis<63?'q':'u'):mirror?(dis<121?'q':'u'):dist<(lite?108:204)?'r':dist<(lite?566:1040)?'q':'u';
    if(o.t!==level||dis>2820)continue
   }
   if(k===214&&(mirror||dist>105))continue;
   if((k===215||k===213)&&dist>252)continue;
   if(k===251&&dist>194)continue;
   if((k===13||k===14)&&dis>(film?62:lite?222:464))continue;
   if((k===236||k===237||k===238||k===254||k===255)&&dist>(lite?194:310))continue;
   if((k===232||k===233)&&film&&dis>446)continue;
   if(k===4&&dist>650)continue;
   if(k===235&&lite&&dis>2468&&cam.eye[2]<400)continue;
   let num=dist>595?o.m[0]:dist>226?o.m[1]:dist>82?o.m[2]:dist>32?o.m[3]:o.n;
   if(c===15||k===235||k===213||k===214||k===215||k===251||(k===9&&dis<68))num=o.n;
   if(k===232||k===233)num=film||far||dist>457?o.m[0]:o.m[1];
   if(film&&(k===13||k===14||k===203||k===202)&&dis>45)num=o.m[0];
   if(k===232&&dis<74&&!far)num=o.n;
   if((k===13||k===14)&&dis<201&&!film)num=o.n;
   if(!num)continue;
   if(!dp&&!mirror&&o.pickPos)this.visible.push([o,num]);
   enter(o,k===6?3:0);g.drawElements(g.TRIANGLES,num,o.indexType,0);
   this.ntri+=num;
  }
  if(s.trees&&!inside){
   const E=dp?(dp.far?null:dp.center):cam.eye;
   const detail=dp||mirror?0:(lite?(fast?0:13):(fast?13:24));
   const medium=dp?(far?0:142):0;
   let impostor=false;
   const cutoff=dp?1e9:Math.max(1310,Math.abs(cam.eye[2])*2.7);
   for(const o of this.woods){
    if(o.t==='t'&&!detail||o.t==='l'&&!medium||o.t==='i'&&dp||o.t==='z'&&!dp)continue;
    const tr=o.clones,pt=o.stream;let n=0;
    for(let j=0;j<tr.length;j+=6){
     let x=tr[j],y=tr[j+1],z=tr[j+2];
     if(cull(x,y,z+5,11))continue;
     const len=E?(x-E[0])**2+(y-E[1])**2+(z+5-E[2])**2:1e12;
     if(len>cutoff*cutoff||o.t!==(dp?(len<medium*medium?'l':'z'):(len<detail*detail?'t':'i')))continue;
     if(film&&j%12&&len>540000)continue;
     for(let l=0;l<6;l++)pt[n++]=tr[j+l];
    }
    if(!n)continue;
    if(o.t==='i'){
     const program=this.leafProgram;
     let h=program.u;
     if(!impostor){
      g.useProgram(program.pg);impostor=true;
      this.bind(6,this.atlas,g.TEXTURE_2D_ARRAY);
      this.filters(h,mirror?this.mirror.w:this.canvas.width,mirror?this.mirror.h:this.canvas.height,cam,mirror);
      g.uniformMatrix4fv(h.camera,false,cam.M);g.uniformMatrix4fv(h.sunVP,false,this.sunVP);
      g.uniform3fv(h.eye,cam.eye);g.uniform1i(h.shaded,this.settings.shadow);
      g.uniform1f(h.fogFactor,limit(109/(.1+Math.abs(cam.eye[2])),.079,1));
     }
     let idx=o.i-239,base=this.botany[idx];
     g.uniform3f(h.atlasShape,base[0],base[1],idx*13);g.bindVertexArray(o.vao);
    }else enter(o,1);
    g.bindBuffer(g.ARRAY_BUFFER,o.buf);g.bufferSubData(g.ARRAY_BUFFER,0,pt,0,n);
    g.drawElementsInstanced(g.TRIANGLES,o.n,o.indexType,0,n/6);this.ntri+=o.n*(n/6);
   }
  }
  g.bindVertexArray(null);
 }
}

// Hit-test the visible roof and façade triangles in local campus coordinates.
TwinGL.prototype.pick=function(x,y){
 if(!this.lastView||!this.visible)return null;
 const v=this.lastView,E=v.eye;
 const D=unit(plus(plus(v.forward,times(v.right,x*v.x)),times(v.up,y*v.y)));
 let nearest=5000,ret=null;
 let [dx,dy,dz]=D;
 for(const [o,count] of this.visible){
  const rel=minus(o.center,E),u=dot(rel,D);
  if(u+o.radius<v.near||u-o.radius>nearest||dot(rel,rel)-u*u>o.radius*o.radius)continue;
  const a=o.pickPos,t=o.pickIndex;
  for(let i=0;i<count;i+=3){
   let A=t[i]*3,B=t[i+1]*3,C=t[i+2]*3;
   let x0=a[A],y0=a[A+1],z0=a[A+2];
   let ux=a[B]-x0,uy=a[B+1]-y0,uz=a[B+2]-z0;
   let vx=a[C]-x0,vy=a[C+1]-y0,vz=a[C+2]-z0;
   let sx=dy*vz-dz*vy,sy=dz*vx-dx*vz,sz=dx*vy-dy*vx;
   let det=sx*ux+sy*uy+sz*uz;if(Math.abs(det)<1e-10)continue;
   let tx=E[0]-x0,ty=E[1]-y0,tz=E[2]-z0;
   let g=(tx*sx+ty*sy+tz*sz)/det;if(g<0||g>1)continue;
   let qx=ty*uz-tz*uy,qy=tz*ux-tx*uz,qz=tx*uy-ty*ux;
   let b=(qx*dx+qy*dy+qz*dz)/det;if(b<0||b+g>1.)continue;
   let dist=(vx*qx+vy*qy+vz*qz)/det;
   if(dist<v.near||dist>nearest)continue;
   nearest=dist;ret={key:o.i,p:plus(E,times(D,dist)),dist};
  }
 }
 return ret;
};

