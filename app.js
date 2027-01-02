'use strict';
const $=q=>document.querySelector(q), canvas=$('canvas'), hud=$('#hud'), msg=$('#msg');
let opt,H,targets,floorY,initial,presets,view;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let pick, pickFB, pickTex, pickDepth, pickMap, pickW, pickH, updated=-Infinity;
let shadows, occData, active=0, lastStroke=-1e9;
const partCodes=[];
const startup=window.dalinLoader;
const lowLoad=startup.lite;
const mobile=matchMedia('(pointer:coarse)').matches;
function createContext(){
 const attrs={powerPreference:lowLoad?'low-power':'default',alpha:true,premultipliedAlpha:true,antialias:!lowLoad,preserveDrawingBuffer:false};
 try{return canvas.getContext('webgl2',attrs)||canvas.getContext('webgl2');}
 catch(e){try{return canvas.getContext('webgl2')}catch{return null}}
}
const gl=createContext();
const aniso=gl?.getExtension('EXT_texture_filter_anisotropic');
function un64(str){
 if(Uint8Array.fromBase64)return Uint8Array.fromBase64(str);
 const bin=atob(str), bytes=new Uint8Array(bin.length);
 for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
 return bytes;
}
function makeProgram(v,f){
 const p=gl.createProgram();
 function attach(type,src){
  const s=gl.createShader(type);gl.shaderSource(s,'#version 300 es\nprecision highp float;\n'+src);gl.compileShader(s);
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
  gl.attachShader(p,s);gl.deleteShader(s)
 }
 attach(gl.VERTEX_SHADER,v);attach(gl.FRAGMENT_SHADER,f);gl.linkProgram(p);
 if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
 let loc={};for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){
  let n=gl.getActiveUniform(p,i).name;loc[n]=gl.getUniformLocation(p,n);
 }return {p,...loc};
}
const camera=`
uniform vec3 eye;
uniform mat3 basis;
uniform vec2 focal, shift, nf;
vec4 project(vec3 v){
 float w=-v.z;
 return vec4(v.xy*focal+w*shift,((nf.y+nf.x)*w-2.*nf.x*nf.y)/(nf.y-nf.x),w);
}`;
const vertex=camera+catMotion.glsl+`
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec4 color;
layout(location=3) in vec2 uv;
layout(location=4) in float occlusion;
out float shadowing;
out vec3 hitPos;
uniform mat4 model;
uniform mat3 norm;
out vec3 v,n;
out vec2 st;
out vec4 col;
void main(){
 vec3 point=(model*vec4(position,1.)).xyz;
 hitPos=point;
 vec3 N=norm*normal;
 deform(point,N);
 v=basis*(point-eye); n=basis*N;
 col=color;shadowing=occlusion;st=uv; gl_Position=project(v);
}`;
const fragment=`
in vec3 v,n;
in float shadowing;
in vec2 st;
in vec4 col;
uniform vec4 factor;
uniform float rough,cut;
uniform sampler2D tex;
uniform bool unlit;
out vec4 result;
vec3 encode(vec3 x){return mix(12.92*x, 1.055*pow(max(x,vec3(0.)),vec3(1./2.4))-.055,greaterThan(x,vec3(.0031308)));}
void main(){
 vec4 albedo=texture(tex,st,-.20)*factor*col;
 if(albedo.a<cut)discard;
 vec3 N=normalize(n),V=normalize(-v);
 if(!gl_FrontFacing)N=-N;
 vec3 L=normalize(vec3(-.72,.92,.89)),F=normalize(vec3(.82,.22,.52)),B=normalize(vec3(.36,.67,-.68));
 float key=clamp(dot(N,L)*.82+.18,0.,1.);
 float fill=max(0.,dot(N,F));
 float rim=max(0.,dot(N,B));
 float edge=pow(1.-clamp(dot(N,V),0.,1.),3.);

 vec3 light=vec3(.416,.422,.439)+N.y*.12+
   key*vec3(.693,.67,.637)+fill*vec3(.173,.193,.215)+rim*vec3(.53,.51,.49);
 float shine=pow(1.-rough,2.);
 float power=mix(14.,390.,pow(1.-rough,2.));
 float spec=pow(max(0.,dot(N,normalize(L+V))),power);
 vec3 c=albedo.rgb*light+(spec*(.009+shine*.57)+edge*(.023+.085*shine))+
     rim*rim*vec3(.08,.071,.061);
 c*=1.-.29*shadowing;
 c=mix(c,.8+.2*(1.-exp(-5.*max(c-.8,vec3(0.)))),greaterThan(c,vec3(.8)));
 if(unlit)c=albedo.rgb;
 result=vec4(encode(c),1.);
}`;
const floorVS=camera+`
out vec2 st;
uniform vec3 center;
uniform float span;
void main(){
 st=vec2(gl_VertexID%2,gl_VertexID/2);
 vec2 p=span*(st*2.-1.);
 gl_Position=project(basis*(center+vec3(p.x,0.,p.y)-eye));
}`;
const floorFS=`
in vec2 st;
out vec4 result;
uniform sampler2D shadow;
uniform float visibility;
void main(){
 float a=texture(shadow,st).r;
 a=.78*visibility*a;
 result=vec4(a*vec3(.185,.135,.093),a);
}`;
const pickFS=`
 in vec3 hitPos;
 uniform float part;
 out vec4 result;
 void main(){
   result=vec4((hitPos+vec3(.2,.01,.2))/.43,part/255.);
 }`;

function texture(data,w=1,h=1,mono=false){
 const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);
 if(w===0)gl.texImage2D(gl.TEXTURE_2D,0,gl.SRGB8_ALPHA8,gl.RGBA,gl.UNSIGNED_BYTE,data)
 else gl.texImage2D(gl.TEXTURE_2D,0,mono?gl.R8:gl.SRGB8_ALPHA8,w,h,0,mono?gl.RED:gl.RGBA,gl.UNSIGNED_BYTE,data);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 if(w===0&&aniso)gl.texParameterf(gl.TEXTURE_2D,aniso.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(4,gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
 gl.generateMipmap(gl.TEXTURE_2D);
 return t;
}
async function load(data){
 const dv=new DataView(data.buffer),len=dv.getUint32(12,true),doc=JSON.parse(new TextDecoder().decode(data.subarray(20,20+len))),start=len+28;
 catMotion.setup(doc);
 const sections=doc.bufferViews.map(b=>data.subarray(start+(b.byteOffset||0),start+(b.byteOffset||0)+b.byteLength));
 gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);
 // Decode one texture at a time, keeping peak decoded image memory low.
 const images=[], sourceImages=doc.images||[];
 for(let i=0;i<sourceImages.length;i++){
   const im=sourceImages[i];
   startup.stage('texture',84+10*i/Math.max(1,sourceImages.length),'', (i+1)+' / '+sourceImages.length);
   await paintBreak();
   const img=new Image(),src=URL.createObjectURL(new Blob([sections[im.bufferView]],{type:im.mimeType}));
   try{
     await decodeImage(img,src);
     const limit=Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE),lowLoad?1536:Infinity);
     if(Math.max(img.width,img.height)>limit){
       const scaled=document.createElement('canvas'),k=limit/Math.max(img.width,img.height);
       scaled.width=Math.max(1,Math.floor(img.width*k));scaled.height=Math.max(1,Math.floor(img.height*k));
       const ctx=scaled.getContext('2d');if(!ctx)throw Error('texture conversion');
       ctx.drawImage(img,0,0,scaled.width,scaled.height);images.push(texture(scaled,0));
       scaled.width=scaled.height=1;
     }else images.push(texture(img,0));
     ensureGraphics();
   }finally{URL.revokeObjectURL(src)}
 }
 const white=texture(new Uint8Array([255,255,255,255]));
 const buffers=new Map();
 function bind(idx,target){
   let a=doc.accessors[idx],k=a.bufferView,b=doc.bufferViews[k];
   if(!buffers.has(k)){
     let gpu=gl.createBuffer();gl.bindBuffer(target,gpu);gl.bufferData(target,sections[k],gl.STATIC_DRAW);buffers.set(k,gpu)
   }else gl.bindBuffer(target,buffers.get(k));
   return {...a,stride:b.byteStride||0}
 }
 let occIndex=0;
 const occBuffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,occBuffer);gl.bufferData(gl.ARRAY_BUFFER,occData,gl.STATIC_DRAW);
 for(const [mi,model,norm] of opt.nodes){
   for(const p of doc.meshes[mi].primitives){
     const vao=gl.createVertexArray();gl.bindVertexArray(vao);
     for(const [j,key] of ['POSITION','NORMAL','COLOR_0','TEXCOORD_0'].entries()){
       if(p.attributes[key]==null)continue;
       const a=bind(p.attributes[key],gl.ARRAY_BUFFER);gl.enableVertexAttribArray(j);
       gl.vertexAttribPointer(j,+a.type.slice(-1),a.componentType,!!a.normalized,a.stride,a.byteOffset||0);
     }
     gl.bindBuffer(gl.ARRAY_BUFFER,occBuffer);gl.enableVertexAttribArray(4);gl.vertexAttribPointer(4,1,gl.UNSIGNED_BYTE,true,0,occIndex);
     occIndex+=doc.accessors[p.attributes.POSITION].count;
     const idx=p.indices==null?null:bind(p.indices,gl.ELEMENT_ARRAY_BUFFER);
     const m=doc.materials?.[p.material]||{},base=m.pbrMetallicRoughness||{},t=base.baseColorTexture;
     const name=doc.meshes[mi].name||'';
     partCodes[mi+1]=name;
     draws.push({model,mi,name,norm,vao,idx,count:doc.accessors[p.attributes.POSITION].count,mode:p.mode??4,
      double:!!m.doubleSided,texture:t?images[doc.textures[t.index].source]:white,factor:base.baseColorFactor||[1,1,1,1],
      rough:base.roughnessFactor??1,unlit:m.extensions?.KHR_materials_unlit!=null,cut:m.alphaMode==='MASK'?(m.alphaCutoff??.5):0});
   }
 }gl.bindVertexArray(null);gl.vertexAttrib4f(2,1,1,1,1);
}
const draws=[];
const clamp=(x,l,h)=>Math.max(l,Math.min(x,h)),mix=(a,b,t)=>a+(b-a)*t;
let selected='home',frameId=0,tween=null;
function setScene(){
 H=opt.height;
 initial={yaw:.237,pitch:.184,zoom:1,face:0,back:0,paws:0,pads:0,dx:0,dy:0};
presets={
 home:initial,
 face:{...initial,...opt.angles[0],pitch:opt.angles[0].pitch+.082,face:1},
 angle:{...initial,...opt.angles[1],face:1},
 side:{...initial,yaw:opt.angles[0].yaw+.91,pitch:.32,face:1},
 back:{...initial,yaw:2.72,pitch:.396,back:1},
 paws:{...initial,yaw:-.232,pitch:.578,paws:1},
 pads:{...initial,yaw:0,pitch:-1.42,pads:1}
};
floorY=opt.center[1]-H*.5;
targets=[
 opt.center,
 opt.head,
 opt.center,
 [H*.035,floorY+H*.082,H*.285],
 [0,0,.084]
];
view={...initial};
}
let stage,main,shade,focal,shift,freeW,freeH;
function resize(){
 const device=devicePixelRatio||1;
 const pixelBudget=lowLoad?7e5:mobile?1.4e6:2.15e6;
 let dpr=Math.min(Math.max(1,device),lowLoad?1.45:2.26,Math.sqrt(pixelBudget/(innerWidth*innerHeight)),gl.getParameter(gl.MAX_RENDERBUFFER_SIZE)/Math.max(innerWidth,innerHeight));
 canvas.width=Math.round(innerWidth*dpr);canvas.height=Math.round(innerHeight*dpr);
 let w=canvas.width,h=canvas.height;
 let scale=Math.min(1,418/Math.max(w,h));
 pickW=Math.round(w*scale);pickH=Math.round(h*scale);
 pickMap=new Uint8Array(pickW*pickH*4);
 gl.bindFramebuffer(gl.FRAMEBUFFER,pickFB);
 gl.bindTexture(gl.TEXTURE_2D,pickTex);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,pickW,pickH,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
 gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,pickTex,0);
 gl.bindRenderbuffer(gl.RENDERBUFFER,pickDepth);
 gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,pickW,pickH);
 gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,pickDepth);
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);
 let top=$('#mood').getBoundingClientRect().bottom+3;
 updated=-Infinity;nextFrame=0;
 let bottom=hud.getBoundingClientRect().top;
 let f=4.8*Math.max(1,w/h*.60);
 focal=[f*h/w,f];shift=[0,1-(bottom+top)/innerHeight];
 freeH=.955*(bottom-top)/innerHeight;freeW=.936;
 request()
}
function rotateBasis(y,p){let c=Math.cos(y),s=Math.sin(y),u=Math.cos(p),v=Math.sin(p);return [c,-s*v,s*u,0,u,v,-s,-c*v,c*u]}
function frame(b,target){
 let d=.5*H,front=.05*H;
 const points=opt.bounds;
 const ux=focal[0]/freeW,uy=focal[1]/freeH;
 for(const p of points){
   const x=p[0]-target[0],y=p[1]-target[1],z=p[2]-target[2];
   const u=b[0]*x+b[3]*y+b[6]*z,v=b[1]*x+b[4]*y+b[7]*z,w=b[2]*x+b[5]*y+b[8]*z;
   d=Math.max(d,w+Math.max(Math.abs(u)*ux,Math.abs(v)*uy));
   if(Math.abs(u)<.27*H&&Math.abs(v)<.27*H)front=Math.max(w,front);
 }
 return [d,front];
}
function offsetY(){
 // Lift the portrait slightly on tall phones, keeping the chest visible below.
 const lift=.148*clamp((.88-canvas.width/canvas.height)/.40,0,1);
 return shift[1]*(1.-.34*view.face-.12*view.back-.22*view.paws-.23*view.pads)+lift*view.face
}
function render(hitPass=false){
 const b=rotateBasis(view.yaw,view.pitch);
 const ws=[1-view.face-view.back-view.paws-view.pads,view.face,view.back,view.paws,view.pads];
 const target=[0,1,2].map(i=>ws.reduce((a,w,k)=>a+w*targets[k][i],0));
 const [body,front0]=frame(b,opt.center);
 const front=ws[0]===1?front0:frame(b,target)[1];
 const distance=(rh,rw,depth)=>Math.max(rh*H*focal[1]/freeH,rw*H*focal[0]/freeW)+depth*H;
 const desired=(ws[0]*body+view.face*distance(opt.rh,opt.rw,.032)+view.back*body+view.paws*distance(.128,.186,.047)+view.pads*distance(.176,.235,.004))/view.zoom;
 // Keep the lens outside the mesh even when the paws are close to the camera.
 const dist=Math.max(desired,front+.23*H);
 const eye=target.map((c,i)=>c+dist*b[i*3+2]);
 const near=Math.max(H*.009,dist-H*1.35),far=dist+H*2;
 const yOffset=view.dy+offsetY(),xOffset=view.dx;
 const lens=focal.map(f=>f*Math.min(2.4,dist/desired));
 let configure=(p)=>{
   gl.useProgram(p.p);gl.uniform3fv(p.eye,eye);gl.uniformMatrix3fv(p.basis,false,b);
   gl.uniform2fv(p.focal,lens);gl.uniform2f(p.nf,near,far);gl.uniform2f(p.shift,xOffset,yOffset);
 };
 const w=canvas.width,h=canvas.height;
 function draw(p){
   gl.activeTexture(gl.TEXTURE0);
   for(const a of draws){
    if(p===pick && /guard coat|whisker|ear furnish/i.test(a.name))continue;
    if(a.double)gl.disable(gl.CULL_FACE);else gl.enable(gl.CULL_FACE);
    gl.uniformMatrix4fv(p.model,false,a.model);
    catMotion.uniforms(gl,p.p,a.mi);
    if(p===pick)gl.uniform1f(p.part,a.mi+1);
    if(p===main){
      gl.uniformMatrix3fv(p.norm,false,a.norm);gl.uniform1i(p.unlit,a.unlit);gl.uniform1f(p.cut,a.cut);gl.uniform1f(p.rough,a.rough);
      gl.uniform4fv(p.factor,a.factor);gl.bindTexture(gl.TEXTURE_2D,a.texture);
    }
    gl.bindVertexArray(a.vao);
    if(a.idx)gl.drawElements(a.mode,a.idx.count,a.idx.componentType,a.idx.byteOffset||0);
    else gl.drawArrays(a.mode,0,a.count);
   }
   gl.bindVertexArray(null);gl.disable(gl.CULL_FACE);
 }
 if(hitPass){
   gl.bindFramebuffer(gl.FRAMEBUFFER,pickFB);gl.viewport(0,0,pickW,pickH);
   gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);
   gl.disable(gl.DITHER);configure(pick);draw(pick);
   gl.readPixels(0,0,pickW,pickH,gl.RGBA,gl.UNSIGNED_BYTE,pickMap);
   gl.enable(gl.DITHER);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,w,h);
   updated=performance.now();return
 }
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,w,h);
 gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.disable(gl.DEPTH_TEST);
 if(eye[1]>opt.center[1]-H*.5){
    gl.activeTexture(gl.TEXTURE0);configure(stage);gl.uniform3f(stage.center,opt.center[0],opt.center[1]-H*.5,opt.center[2]);
    gl.uniform1f(stage.span,opt.span);gl.uniform1f(stage.visibility,clamp((eye[1]-opt.center[1]+H*.5)/H/.18,0,1));
    gl.bindTexture(gl.TEXTURE_2D,shade);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)
 }
 gl.enable(gl.DEPTH_TEST);configure(main);
 draw(main);
}
let nextFrame=0, fence=null;
function tick(t){
 frameId=0;
 if(document.hidden||gl.isContextLost()||startup.failed)return;
 if(tween){
   let u=clamp((t-tween.t)/tween.duration,0,1);u=u*u*(3-2*u);
   for(let k in initial)view[k]=mix(tween.v[k],tween.d[k],u);
   if(u===1)tween=null;
   updated=-Infinity;
 }
 const moving=tween||active||t-lastStroke<1580||catMotion.playing(t)||t<actionUntil+220;
 if(t>=nextFrame){
    // Avoid queuing animation frames faster than a mobile GPU can draw them.
    if(fence && gl.clientWaitSync(fence,0,0)===gl.TIMEOUT_EXPIRED){
      request();return;
    }
    if(fence)gl.deleteSync(fence);
    catMotion.frame(t,reduced.matches);
    render();
    fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
    nextFrame=t+(reduced.matches?86:lowLoad?(moving?40:65):moving?21:43);
 }
 if(moving||!reduced.matches)request()
}
function request(){if(!frameId)frameId=requestAnimationFrame(tick)}
const pts=new Map();
function changePose(key='home'){
 const d={...presets[key]};
 if(key==='side'){
   // Turn through both cheeks and both true profiles with repeated taps.
   sideIndex=selected==='side'?(sideIndex+1)%4:0;
   d.yaw=opt.angles[0].yaw+[.91,Math.PI/2,-.91,-Math.PI/2][sideIndex];
   d.pitch=sideIndex%2?opt.angles[2].pitch:.32;
 }
 let cycle=2*Math.PI;
 d.yaw+=cycle*Math.round((view.yaw-d.yaw)/cycle);
 selected=key;updated=-Infinity;nextFrame=0;
 document.body.classList.remove('zoomed');
 $('#tip').style.opacity=key==='home'?1:0;
 for(const id of Object.keys(presets))$('#'+id)?.setAttribute('aria-pressed',String(key===id));
 if(reduced.matches){view=d;tween=null}
 else tween={v:{...view},d,t:performance.now(),duration:clamp(460+85*Math.abs(d.yaw-view.yaw),460,730)};
 request()
}
function orbit(x,y){
 tween=null;updated=-Infinity;nextFrame=0;
 view.yaw-=x*4.4/Math.min(innerWidth,innerHeight);
 view.pitch=clamp(view.pitch+y*4.4/Math.min(innerWidth,innerHeight),-1.544,1.544);request();
}
function zoom(f,x,y){
 tween=null;updated=-Infinity;nextFrame=0;
 const old=view.zoom;
 view.zoom=clamp(old*f,.58,4.1-1.8*view.face-1.2*view.back-2.0*view.paws-1.6*view.pads);
 if(x!=null&&y!=null){
    const ratio=view.zoom/old;
    const px=x*2/innerWidth-1,py=1-y*2/innerHeight-offsetY();
    const back=ratio<1&&view.zoom<1?Math.max(.15,ratio*ratio):1;
    view.dx=clamp(back*(px+(view.dx-px)*ratio),-1.7,1.7);
    view.dy=clamp(back*(py+(view.dy-py)*ratio),-1.7,1.7);
 }
 $('#tip').style.opacity=selected!=='home'||view.zoom>1.08?0:1;
 document.body.classList.toggle('zoomed',view.zoom>1.08);request();
}
function pan(x,y){
 view.dx=clamp(view.dx+x*2/innerWidth,-1.7,1.7);
 view.dy=clamp(view.dy-y*2/innerHeight,-1.7,1.7);
 updated=-Infinity;nextFrame=0;request();
}
function touchAt(x,y,refresh=true){
 if(refresh && performance.now()-updated>(active?340:930))render(true);
 const px=Math.floor(x*pickW/innerWidth),py=pickH-1-Math.floor(y*pickH/innerHeight);
 if(px<0||py<0||px>=pickW||py>=pickH)return null;
 const i=(py*pickW+px)*4, part=pickMap[i+3];
 if(!part)return null;
 const name=partCodes[part],a=pickMap[i]*.43/255-.2,b=pickMap[i+1]*.43/255-.01,c=pickMap[i+2]*.43/255-.2;
 let kind='body';
 if(/tail/i.test(name))kind='tail';
 else if(/pinna|ear furnish/i.test(name))kind='ear';
 else if(b<.055||/pad|toe/i.test(name))kind='paw';
 else if(b>.259 && b<.307 && c>.103 && Math.abs(a)<.043)kind='chin';
 else if(b>.283 && b<.335 && c>.083 && Math.abs(a)>.023)kind='cheek';
 else if(b>.28)kind='head';
 else if(c<.046&&b>.08)kind='back';
 return {kind,point:[a,b,c]};
}
let affection=19, lastHeart=-Infinity, lastLine=-Infinity, lastZone='',lineTimer;
function score(){
 const v=Math.round(affection);
 $('#likes').style.setProperty('--pct',v+'%');
 $('#likes').setAttribute('aria-valuenow',v)
}
function releaseHeart(x,y,large=false){
 if(reduced.matches)return;
 const e=document.createElementNS('http://www.w3.org/2000/svg','svg');
 e.setAttribute('viewBox','0 0 24 24');e.innerHTML='<use href="#heart"/>';
 const size=large?31:15+Math.random()*10;
 Object.assign(e.style,{left:(x-size*.5)+'px',top:(y-size-4)+'px',width:size+'px',height:size+'px',color:['#ee7469','#e34c58','#ff9683'][Math.floor(Math.random()*3)]});
 e.style.setProperty('--dx',(Math.random()*82-41)+'px');e.style.setProperty('--dy',(-64-Math.random()*66)+'px');e.style.setProperty('--r',(Math.random()*52-26)+'deg');
 $('#particles').append(e);setTimeout(()=>e.remove(),1360);
}
function pet(hit,x,y,dist=0){
 const t=performance.now(), {kind,point}=hit;
 if(t-lastStroke<23&&dist>0)return;
 const k=clamp(.52+dist*.02,.4,1);
 catMotion.stroke(kind,k,point);window.purr?.stroke(kind,k);
 const old=affection;
 affection=Math.min(100,affection+(dist===0?2.45:Math.min(1.5,dist*.046+.13)));
 score();
 if(t-lastLine>1700||(lastZone!==kind&&(dist===0||t-lastLine>370))){
   Dalin.react(kind);
   lastZone=kind;lastLine=t;
 }
 if(t-lastHeart>205){
   const milestone=Math.floor(old/20)<Math.floor(affection/20);
   releaseHeart(x,y,milestone);
   if(milestone&&!reduced.matches){
     $('#likes').animate([{transform:'scale(1)'},{transform:'scale(1.155)'},{transform:'scale(1)'}],{duration:420});
     releaseHeart(x-24,y-5);releaseHeart(x+27,y+4);
   }
   lastHeart=t;
 }
 clearTimeout(lineTimer);
 lineTimer=setTimeout(()=>Dalin.rest(affection),2100);
 lastStroke=t;request()
}
let mode='', hasAudio=false;
let actionUntil=0, sideIndex=0;
function playControls(){
 const menu=$('#playMenu'), choices=$('#playChoices');
 function openMenu(on,focus=false){
   menu.setAttribute('aria-expanded',String(on));
   choices.hidden=!on;
   if(focus)menu.focus({preventScroll:true});
 }
 menu.onclick=()=>openMenu(choices.hidden);
 document.addEventListener('pointerdown',e=>{
   if(!choices.hidden&&!menu.contains(e.target)&&!choices.contains(e.target))openMenu(false);
 },true);
 document.addEventListener('focusin',e=>{
   if(!choices.hidden&&!menu.contains(e.target)&&!choices.contains(e.target))openMenu(false);
 });
 document.addEventListener('keydown',e=>{
   if(e.key==='Escape'&&!choices.hidden){
     e.stopImmediatePropagation();e.preventDefault();openMenu(false,true)
   }
 },true);
 for(const btn of choices.querySelectorAll('button')){
   btn.onclick=()=>{
     openMenu(false,true);
     const action=btn.dataset.action;
     if(action==='sway' && selected!=='paws')changePose('paws');
     else if(action==='greet' || !['face','side','home'].includes(selected) || view.zoom>1.45)changePose('home');
     const now=performance.now();
     actionUntil=now+catMotion.perform(action);
     clearTimeout(lineTimer);
     Dalin.react(action);
     lineTimer=setTimeout(()=>Dalin.rest(affection),actionUntil-now+180);
     lastStroke=now;nextFrame=0;request();
   }
 }
}

function setup(){
 playControls();
 $('#audio').disabled=false;
 $('#audio').onclick=()=>{
   try{window.purr.enable(!hasAudio);hasAudio=!hasAudio}
   catch(e){Dalin.notice('audioError');return}
   Dalin.purr(hasAudio);
 };
 for(const id of ['home','face','side','back','paws','pads'])$('#'+id).onclick=()=>changePose(id);
 $('#reset').onclick=()=>changePose();
 $('#hearts').innerHTML=$('#warm').innerHTML='<svg viewBox="0 0 24 24"><use href="#heart"/></svg>'.repeat(5);
 score();
 canvas.oncontextmenu=e=>e.preventDefault();
 canvas.onpointerdown=e=>{
   canvas.setPointerCapture(e.pointerId);pts.set(e.pointerId,e);tween=null;active=pts.size;
   if(pts.size>1){mode='pinch';return}
   const hit=touchAt(e.clientX,e.clientY);
   mode=e.shiftKey||e.button===2?'pan':hit?'pet':'rotate';
   if(mode==='pet'){pet(hit,e.clientX,e.clientY);canvas.style.cursor='pointer'}
   else canvas.style.cursor='grabbing';
 };
 canvas.onpointermove=e=>{
   const last=pts.get(e.pointerId);
   if(!last){
      if(e.pointerType==='mouse'&&!tween)canvas.style.cursor=touchAt(e.clientX,e.clientY)?'pointer':'grab';
      return
   }
   let dx=e.clientX-last.clientX,dy=e.clientY-last.clientY;
   if(pts.size===1){
     if(mode==='pan')pan(dx,dy);
     if(mode==='rotate')orbit(dx,dy);
     if(mode==='pet'&&(dx||dy)){
       const hit=touchAt(e.clientX,e.clientY);
       if(hit)pet(hit,e.clientX,e.clientY,Math.hypot(dx,dy))
     }
   }else if(pts.size===2){
    let other=[...pts.values()].find(x=>x.pointerId!==e.pointerId);
    let len=x=>Math.hypot(x.clientX-other.clientX,x.clientY-other.clientY);
    zoom(len(e)/Math.max(1,len(last)),.5*(last.clientX+other.clientX),.5*(last.clientY+other.clientY));pan(.5*dx,.5*dy)
   }
   pts.set(e.pointerId,e);
 };
 canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{
   if(pts.delete(e.pointerId)){active=pts.size;if(!active)mode='';canvas.style.cursor='';request()}
 };
 canvas.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*(e.deltaMode ? .04 : .00145)),e.clientX,e.clientY)},{passive:false});
 addEventListener('keydown',e=>{
   if($('#story').open||e.altKey||e.ctrlKey||e.metaKey||e.target.tagName==='INPUT')return;
   if(e.target.tagName==='BUTTON'&&(e.key===' '||e.key==='Enter'))return;
   const fn={ArrowRight:()=>orbit(-18,0),ArrowLeft:()=>orbit(18,0),ArrowUp:()=>orbit(0,16),ArrowDown:()=>orbit(0,-16),' ':()=>{
      const x=innerWidth*.5,y=innerHeight*(selected==='home'?.29:.46);
      pet(touchAt(x,y)||{kind:'head',point:null},x,y);
    },'+':()=>zoom(1.12),'=':()=>zoom(1.12),'-':()=>zoom(.88),'0':()=>changePose(),'1':()=>changePose('home'),'2':()=>changePose('face'),'3':()=>changePose('side'),'4':()=>changePose('back'),'5':()=>changePose('paws'),'6':()=>changePose('pads'),Escape:()=>changePose(),f:()=>changePose('face'),m:()=>$('#audio').click(),b:()=>$('#music').click(),l:()=>$('#lang').click(),i:()=>$('#about').click()}[e.key];
   if(fn){e.preventDefault();fn()}
 });
 addEventListener('resize',resize);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)request()});
 reduced.addEventListener?.('change',request);

}
function paintBreak(){return new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)))}
function decodeImage(img,src){
 return new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>finish(new Error('texture decode timeout')),25000);
   let done=false;
   const finish=err=>{if(done)return;done=true;clearTimeout(timer);img.onload=img.onerror=null;err?reject(err):resolve()};
   img.onload=()=>finish();img.onerror=()=>finish(new Error('texture decode failed'));img.src=src;
   if(img.decode)img.decode().then(()=>finish()).catch(()=>{/* onload remains a fallback */});
 });
}
function ensureGraphics(){
 if(startup.failed)throw Error('startup cancelled');
 if(gl.isContextLost())throw Error('WebGL context lost');
 // Don't clear a long list of errors; explicitly detect graphics memory exhaustion.
 for(let i=0;i<8;i++){
   const e=gl.getError();if(e===gl.NO_ERROR)break;
   if(e===gl.OUT_OF_MEMORY||e===gl.CONTEXT_LOST_WEBGL)throw Error('WebGL memory/context');
 }
}
class DownloadError extends Error{}
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function fetchBytes(url,expected,report=()=>{}){
 let error;
 for(let attempt=0;attempt<3;attempt++){
   if(startup.failed)throw new DownloadError('startup cancelled');
   const ctrl=new AbortController();
   let idle,hard;const pulse=()=>{clearTimeout(idle);idle=setTimeout(()=>ctrl.abort(),22000)};
   if(attempt)startup.retry(true);
   try{
     pulse();hard=setTimeout(()=>ctrl.abort(),150000);
     report(0);
     const response=await fetch(url,{signal:ctrl.signal,cache:attempt?'reload':'default',credentials:'same-origin'});
     if(!response.ok)throw Error('HTTP '+response.status);
     if(response.body?.getReader){
       const output=new Uint8Array(expected);let pos=0;
       const reader=response.body.getReader();
       while(true){
         const {done,value}=await reader.read();if(done)break;
         pulse();if(pos+value.byteLength>expected)throw Error('response length');
         output.set(value,pos);pos+=value.byteLength;report(pos);
       }
       if(pos!==expected)throw Error('incomplete response '+pos+'/'+expected);
       return output;
     }
     const bytes=new Uint8Array(await response.arrayBuffer());
     if(bytes.byteLength!==expected)throw Error('response length');
     report(bytes.byteLength);return bytes;
   }catch(e){error=e;ctrl.abort();report(0);}
   finally{clearTimeout(idle);clearTimeout(hard);if(attempt)startup.retry(false)}
   if(attempt<2)await wait(450*(attempt+1));
 }
 throw new DownloadError(url.split('/').pop()+': '+(error?.name==='AbortError'?'connection timeout':error?.message||'failed'));
}
async function resource(name,file,expected,report){
 const node=$('#'+name);
 if(node){const data=un64(node.textContent.trim());node.remove();report?.(data.byteLength);return data}
 return fetchBytes(file,expected,report);
}
async function assets(){
 const m=window.dalinModelManifest;
 if(!m)throw Error('model manifest unavailable');
 const packed=!startup.direct && typeof DecompressionStream==='function' && !$('#cat');
 const parts=packed?m.parts:[{url:'cat.glb?v=6.1',bytes:m.rawBytes}];
 const sizes=Array(parts.length+1).fill(0);
 const total=(packed?m.packedBytes:m.rawBytes)+m.studioBytes;
 const report=(i,n)=>{sizes[i]=n;startup.download(sizes.reduce((a,b)=>a+b,0),total,packed)};
 startup.download(0,total,packed);
 let index=0,all=[];
 const worker=async()=>{
   while(index<parts.length){
     const i=index++;const part=parts[i];
     all[i]=await resource('cat',part.url,part.bytes,n=>report(i,n));
   }
 };
 const [bundle]=await Promise.all([
   resource('studio','studio.bin?v=6.1',m.studioBytes,n=>report(parts.length,n)),
   ...Array.from({length:Math.min(3,parts.length)},worker)
 ]);
 let raw=all[0];
 if(packed){
   startup.stage('unpack',79,'decompression');
   await paintBreak();
   const stream=new Blob(all,{type:'application/octet-stream'}).stream().pipeThrough(new DecompressionStream('gzip'));
   raw=new Uint8Array(await new Response(stream).arrayBuffer());
   all=[];
 }
 if(raw.length!==m.rawBytes||new DataView(raw.buffer).getUint32(0,true)!==0x46546c67)throw new DownloadError('GLB integrity');
 if(bundle.length!==m.studioBytes)throw new DownloadError('studio integrity');
 return [raw,bundle];
}
async function start(){
 if(startup.failed)return;
 if(!gl){startup.fail('webgl');return}
 let [raw,bundle]=await assets();
 if(startup.failed)return;
 startup.stage('shader',81,'rendering');await paintBreak();
 const n=new DataView(bundle.buffer).getUint32(0,true);
 opt=JSON.parse(new TextDecoder().decode(bundle.subarray(4,n+4)));
 const cut=n+4+opt.shadowSize*opt.shadowSize;
 shadows=bundle.subarray(n+4,cut);occData=bundle.subarray(cut);
 setScene();
 main=makeProgram(vertex,fragment);stage=makeProgram(floorVS,floorFS);
 pick=makeProgram(vertex,pickFS);pickFB=gl.createFramebuffer();pickTex=gl.createTexture();pickDepth=gl.createRenderbuffer();
 ensureGraphics();
 shade=texture(shadows,opt.shadowSize,opt.shadowSize,true);
 await load(raw);
 raw=null;bundle=null;
 if(startup.failed)return;
 startup.stage('first',96,'rendering');await paintBreak();
 hud.hidden=false;$('#mood').hidden=false;
 hud.style.visibility='hidden';$('#mood').style.visibility='hidden';
 setup();resize();
 // Confirm one render before making the pet controls visible.
 catMotion.frame(performance.now(),reduced.matches);
 render();ensureGraphics();
 if(!startup.complete())return;
 hud.style.visibility='';$('#mood').style.visibility='';
}
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();startup.fail('restore')});
addEventListener('DOMContentLoaded',()=>start().catch(e=>{
 console.error(e);
 if(!startup.failed)startup.fail(e instanceof DownloadError?'network':'gpu',e?.message||e);
}));
