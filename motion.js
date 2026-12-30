/* A little procedural skeleton for this portrait. Coordinates in the GLB and
   the hit buffer are metres. The anatomical landmarks below use centimetres. */
(() => {
  'use strict';
  const glsl = `
uniform int uCatPart;
uniform mat3 uCatTurn, uCatRest;
uniform vec3 uCatLift;
uniform vec4 uCatTouch, uCatEyes;
uniform vec2 uCatBreath, uCatFlick;
uniform vec3 uCatTail;
uniform vec3 uGesture;
mat2 catRot(float a){
  float s=sin(a), c=cos(a);
  return mat2(c,s,-s,c);
}
void deform(inout vec3 pos,inout vec3 normIn) {
  vec3 p=pos*100., n=normIn, rest=p;
  int k=uCatPart;

  // The distal portion of the tail lies in front of both feet. Paint its
  // weights spatially as well, so the loose guard hairs follow the curl.
  if(k==1 || (k==9 && p.y<3.6 && (p.z>12.48 || (p.x>3.2 && p.z>8.)))){
    float weight=smoothstep(8.7,14.,p.z)*smoothstep(0.,8.3,9.3-p.x);
    if(k==9)weight*=smoothstep(12.48,13.23,p.z)+smoothstep(3.2,5.1,p.x)*(1.-smoothstep(12.48,13.23,p.z));
    mat2 swing=catRot(-weight*uCatTail.x);
    p.xz=swing*(p.xz-vec2(6.7,11.8))+vec2(6.7,11.8);
    n.xz=swing*n.xz;
    mat2 lift=catRot(-weight*uCatTail.y);
    p.xy=lift*(p.xy-vec2(6.7,1.1))+vec2(6.7,1.1);
    n.xy=lift*n.xy;
  } else if(p.y<6. && uCatTail.z>.0001){
    // Curl only the paw under the fingertip. Pads, toes and short hairs use
    // the same weights, right through the plantar surface.
    float left=sign(uCatTouch.x);
    float fore=1.-smoothstep(3.1,4.7,abs(uCatTouch.x));
    float side=smoothstep(-.2,.82,p.x*left);
    float atToe=mix(smoothstep(-1.6,4.3,p.z),smoothstep(8.7,11.8,p.z),fore);
    float limb=mix(smoothstep(3.5,4.5,abs(p.x)),1.-smoothstep(3.,4.35,abs(p.x)),fore);
    float weight=side*limb*atToe*(1.-smoothstep(2.4,6.,p.y))*uCatTail.z;
    p.y+=weight*(.28-.11*p.y);
    p.z-=weight*.32;
    p.x+=left*.086*weight;
  }
  // A greeting is a small reach from the elbow. This includes the white
  // toes and pads. Move the paw outward first to clear the resting tail tip.
  if(uGesture.x>.0001 && k!=1 && rest.y<12. && rest.x<.18 && rest.z>5.5) {
    float leg=smoothstep(.0,.93,-rest.x)*(1.-smoothstep(3.21,4.52,-rest.x));
    leg*=smoothstep(5.5,7.28,rest.z)*(1.-smoothstep(6.6,12.,rest.y));
    if(k==9)leg*=1.-smoothstep(12.58,13.21,rest.z);
    float reach=uGesture.x*leg;
    mat2 outwards=catRot(-.043*reach);
    mat2 elbow=catRot(-.156*reach);
    mat2 wrist=catRot(-.118*reach*(1.-smoothstep(1.7,4.6,rest.y)));
    vec3 socket=vec3(-2.01,8.94,7.9);
    p.yz=wrist*(p.yz-vec2(2.4,9.12))+vec2(2.4,9.12);
    n.yz=wrist*n.yz;
    p-=socket; p.xy=outwards*p.xy; p.yz=elbow*p.yz; p+=socket;
    p.y+=reach*.43;
    n.xy=outwards*n.xy; n.yz=elbow*n.yz;
  }
  if(rest.y>6.) {
    // Smooth overlapping neck weights keep the back, chin and chest joined.
    float neck=smoothstep(20.3,29.-1.6*smoothstep(7.,13.,p.z),p.y);
    if(k==8) neck=1.;
    if(p.y>30.8 && (k==2 || k==3 || k==4 || k==5 || k==9)) {
      vec3 origin=vec3(.02,32.32,8.52), pivot=vec3(0.,32.6,7.8);
      vec3 q=transpose(uCatRest)*(p-origin)+pivot;
      float side=sign(q.x);

      // Upper and lower lids slide over a stationary cornea. Retract the eye
      // very slightly under the lids, leaving the pupils round as they close.
      float u=abs(q.x)-2.51;
      float h=q.y-(33.84+uCatEyes.y*u);
      if(q.z>10.2 && abs(u)<2.05 && abs(h)<2.1 && uCatEyes.x>.0002){
        float blink=uCatEyes.x;
        float xx=u/uCatEyes.z;
        if(k==4){
          q.z-=blink*(.092+.604*blink*blink);
        } else {
          float hh=h/(uCatEyes.w+(h>0. ? .05 : -.05));
          // Match the sculpt's shorter tear-duct side as the lids close.
          float l=clamp(xx,-1.,1.);
          float arch=1.+.17*l*l+.53*pow(max(-l,0.),4.)+.24*pow(max(l,0.),6.);
          float height=h>0. ? .858+.085*l : .758-.026*l;
          if(uCatEyes.z>1.10)hh=h*sqrt(arch)/height;
          float r=length(vec2(xx,hh));
          float pad=(1.-smoothstep(1.12,1.82,r))*smoothstep(10.2,11.25,q.z);
          float seam=-.126*max(0.,1.-xx*xx);
          float t=blink*(k==5?1.:pad);
          float ease=t*(1.998-t);
          q.y+=(seam-h)*t*(k==5 ? .946 : .995);
          q.z+=(.302*max(0.,1.-xx*xx)+.065*h+(k==5 ? .055 : 0.))*ease;
          vec3 localN=transpose(uCatRest)*n;
          vec3 softN=normalize(vec3(side*(.39+.65*u),.6*h,.96));
          n=uCatRest*normalize(mix(localN,softN,t*.82));
        }
      }
      // The cartilaginous ear bends from the root, never the tip alone.
      if(k==3 || (k==9 && abs(q.x)>2. && q.y>35. && q.z<11.)){
        float a=(side<0.?uCatFlick.x:uCatFlick.y)*smoothstep(34.85,38.2,q.y);
        vec3 localN=transpose(uCatRest)*n;
        mat2 flatten=catRot(-side*a);
        mat2 swivel=catRot(-.76*a);
        vec3 base=vec3(side*3.6,35.22,8.52);
        q-=base;
        q.xy=flatten*q.xy; q.yz=swivel*q.yz;
        localN.xy=flatten*localN.xy;localN.yz=swivel*localN.yz;
        q+=base;
        n=uCatRest*localN;
      }
      p=origin+uCatRest*(q-pivot);
    }
    float thorax=smoothstep(6.,17.,rest.y)*(1.-neck);
    p+=thorax*vec3(p.x*.018,.14,(p.z-3.1)*.025)*uCatBreath.x;
    p.y+=neck*uCatBreath.y;
    // Shoulder weight shift and a small rise under a stroking hand.
    p.x+=uGesture.y*smoothstep(7.,22.,rest.y)*(1.-neck);
    p.y+=uGesture.z*thorax*(1.-smoothstep(-2.,7.,rest.z));
    // A compact-support indentation, away from rigid eyes and mouth.
    if(uCatTouch.w>.0001 && (k==0 || k==2 || k==9)){
      vec3 delta=(rest-uCatTouch.xyz)*.277;
      float envelope=max(0.,1.-dot(delta,delta));
      envelope*=envelope;
      float bone=smoothstep(28.,31.,rest.y)*smoothstep(9.8,12.,rest.z);
      float depth=uCatTouch.w*envelope*(1.-bone);
      vec3 radial=normalize(uCatTouch.xyz-vec3(0.,clamp(uCatTouch.y,13.,32.),clamp(.43*(uCatTouch.y-14.),-.7,8.)) + vec3(0.,.0001,0.));
      p-=radial*depth;
      n-=delta*(depth*.46);
    }
    const vec3 joint=vec3(0.,28.4,6.42);
    p=mix(p,uCatTurn*(p-joint)+joint+uCatLift,neck);
    n=mix(n,uCatTurn*n,neck);
  }
  normIn=n;
  pos=p*.01;
}`;
  const {sin,cos,exp,min,max}=Math;
  const clamp=x=>max(0,min(1,x));
  const ease=x=>(x=clamp(x),x*x*(3-2*x));
  const smooth=(x,a,b)=>ease((x-a)/(b-a));
  function rot(x,y,z){
    const c=cos(x),s=sin(x),u=cos(y),v=sin(y),f=cos(z),g=sin(z);
    return [f*u,g*u,-v, f*v*s-g*c,g*v*s+f*c,u*s, f*v*c+g*s,g*v*c-f*s,u*c];
  }
  const media=window.matchMedia('(prefers-reduced-motion: reduce)');
  let parts=[], old=false, rest, start=-1, prev=-1, version=0;
  let turn=rot(0,0,0), lift=[0,0,0], breath=[0,0], flick=[0,0], tail=[0,0,0], eyes=[0,.125,1.125,.808];
  let gesture=[0,0,0];
  const durations={tilt:2520,greet:2250,nuzzle:2570,sway:2440};
  let action='', since=-1e9, hand=1, nextIdle=0, idleChoice=0;
  let touchBegan=-1e9, peakPending=false;
  const idleNames=['listen','sniff','watch','doze','swish'];
  const pose=Array(10).fill(0);
  // One short action at a time. A new gesture takes over smoothly, and
  // touching the cat always gets priority over the next idle behaviour.
  function perform(name){
    if(!Object.hasOwn(durations,name))return 0;
    action=name; since=performance.now(); hand=-hand; peakPending=true;
    nextIdle=since+durations[name]+3800;
    return durations[name];
  }
  function playing(now=performance.now()){
    return !!durations[action] && (peakPending || now-since<durations[action]);
  }
  function act(now,dt,reduced,total){
    // A long wait for the GPU (or a background tab) must not consume
    // the whole gesture. Preserve its most expressive pose for one draw.
    if(peakPending && durations[action] && now-since>=710){
      since=Math.max(since,now-910);
      nextIdle=since+durations[action]+3800;
      peakPending=false;
    }
    if(!nextIdle)nextIdle=now+2450;
    if(!reduced && now>nextIdle && !playing(now)){
      action=idleNames[idleChoice++%idleNames.length]; since=now;
      hand=-hand; nextIdle=now+5400+Math.random()*2200;
    }
    const a=Math.max(0,(now-since)*.001);
    const cue=(in0,in1,out0,out1)=>smooth(a,in0,in1)*(1-smooth(a,out0,out1));
    let pitch=0,yaw=0,roll=0,reach=0,advance=0,blink=0,swish=0,look=0,sway=0,rise=0;
    const planned=Object.hasOwn(durations,action);
    if(planned && now-since>=durations[action])pose.fill(0);
    const w=planned?(reduced?.37:1):(reduced?0:1);
    const h=hand;
    if(action==='tilt'||action==='listen'){
      const b=cue(.12,.59,1.32,2.13)*(planned?1:.75);
      look=cue(0,.14,.49,1.07);
      roll=h*(.296*b-.078*cue(1.67,1.99,2.02,2.3));
      yaw=-h*(.125*b+.073*look);pitch=-.065*b;
      rise=.26*b; advance=.29*b;
    }else if(action==='greet'){
      reach=cue(.23,.71,1.23,1.84)*(1-.095*cue(.77,.92,.99,1.16));
      sway=.57*cue(0,.36,1.41,1.99);
      pitch=.131*cue(.02,.35,.42,.71)-.087*reach;
      roll=.096*reach; yaw=-.135*reach; blink=.75*cue(.05,.29,.35,.66);
      swish=.26*cue(.46,.93,1.3,1.99);
    }else if(action==='nuzzle'){
      const b=cue(.03,.54,1.53,2.18);
      const slide=cue(.12,.74,.91,1.67)-.65*cue(1.1,1.63,1.71,2.17);
      pitch=-.149*b+.058*slide;
      yaw=-h*.171*slide;roll=-h*.214*slide;
      blink=cue(.05,.41,1.69,2.12);
      advance=.946*b;sway=h*1.03*slide;rise=.34*b;
    }else if(action==='sway'||action==='swish'){
      const b=cue(.03,.41,1.77,2.21)*(planned?1:.63);
      swish=b*(.71+.29*sin(7.5*a-1.95));
      look=.8*cue(.11,.35,.55,.88);
      yaw=-.21*b; pitch=.127*b;roll=-.067*b;
    }else if(action==='sniff'){
      const b=cue(.07,.6,1.41,2.06);
      pitch=-b*(.174+.029*sin(12.2*a));advance=b*(.646+.14*sin(12.2*a));
      yaw=h*.12*b;rise=.42*b;look=-.49*b;
    }else if(action==='watch'){
      const b=cue(.15,.83,1.88,2.67);
      look=cue(.03,.26,.8,1.2);
      yaw=h*(.392*b+.081*cue(1.24,1.42,1.59,1.86));
      roll=-h*.065*b;pitch=-.064*b;swish=.55*cue(1.1,1.64,1.82,2.46);
    }else if(action==='doze'){
      const b=cue(0,1.04,1.94,2.68);
      blink=cue(.06,.68,2.11,2.56);
      pitch=.157*b;roll=h*.062*b;rise=-.61*b;advance=.35*b;
      look=.33*b;
    }
    const goals=[pitch,yaw,roll,reach,advance,blink,swish,look,sway,rise];
    for(let i=0;i<goals.length;i++){
      const target=goals[i]*w*(1-total);
      pose[i]+=(target-pose[i])*(1-exp(-dt*(i===5?22:14)));
    }
    return pose;
  }
  let hit=[0,0,0,0], target=[0,0,0], kind='', last=-1e9, strength=0;
  const vectors={head:[0,36,9],ear:[4,38,8],cheek:[4,32,12],chin:[0,29,14],back:[0,20,-5],body:[0,21,11],tail:[5,1.6,14],paw:[2,1.4,11]};
  const weights=Object.fromEntries(Object.keys(vectors).map(k=>[k,0]));
  function setup(doc){
    parts=doc.meshes.map(m=>{
      let n=m.name||'';
      if(/tail/i.test(n))return 1;
      if(/pinna|ear furnish/i.test(n))return 3;
      if(/iris/i.test(n))return 4;
      if(/lid/i.test(n))return 5;
      if(/whisker/i.test(n))return 8;
      if(/guard coat/i.test(n))return 9;
      if(/blaze|cheeks|head/i.test(n)){
        old=doc.accessors[m.primitives[0].attributes.POSITION].min[1]>.266;
        return 2;
      }
      return 0;
    });
    const rad=Math.PI/180;
    rest=rot((old?6.1:-1.25)*rad,-3*rad,-2.2*rad);
  }
  function stroke(zone,intensity=1,point){
    const now=performance.now();
    if(zone!==kind || now-last>460)touchBegan=now;
    action='';peakPending=false;nextIdle=now+4400;
    kind=Object.hasOwn(vectors,zone)?zone:'body';
    target=point && point.length>=3 ? [point[0]*100,point[1]*100,point[2]*100] : vectors[kind];
    if(now-last>440)hit=target.concat(0);
    strength=max(.72+.28*clamp(intensity),strength*exp((last-now)/420));
    last=now;
  }
  function frame(now=performance.now(),reduced=media.matches){
    if(start<0) start=now;
    const dt=prev<0 ? .016 : max(.001,min(.09,(now-prev)*.001));
    prev=now; version++;
    const t=(now-start)*.001, age=max(0,(now-last)*.001);
    const idle=reduced?0:1, scale=reduced ? .42 : 1;
    const active=strength*(1-smooth(age,.19,.92));
    for(const key in weights){
      const desired=kind===key?active:0;
      weights[key]+=(desired-weights[key])*(1-exp(-dt*(desired>weights[key]?12:6.4)));
    }
    // Keep rubbing across multiple zones from overextending a joint.
    const accumulated=Object.values(weights).reduce((a,b)=>a+b,0);
    if(accumulated>1)for(const key in weights)weights[key]/=accumulated;
    for(let i=0;i<3;i++)hit[i]+=(target[i]-hit[i])*(1-exp(-dt*17));
    const {head,ear,cheek,chin,back,body,tail:tailPet,paw}=weights;
    const face=head+ear+cheek+chin, total=clamp(face+back+body+tailPet+paw), side=hit[0]/max(3.6,Math.abs(hit[0]));
    const pulse=sin(2.16*t+.16*sin(.54*t)), rub=sin(4.76*t);
    const look=sin(.91*t)*.049+sin(1.62*t+.2)*.018;
    const [dip,scan,lean,reach,advance,shut,swish,listen,shift,rise]=act(now,dt,reduced,total);
    const contact=max(0,(now-touchBegan)*.001);
    const strokeWave=sin(contact*5.2);
    const tilt=.14*head-(.31+.041*strokeWave)*chin-.103*cheek+.104*back-.081*body+.109*paw+.086*tailPet-.027*face*rub;
    const pitch=tilt+.052*ear;
    const yaw=side*(.147*head-.159*cheek+.197*ear+.119*body+.302*paw+.324*tailPet+.361*back);
    const roll=side*(-.106*head-(.237+.063*strokeWave)*cheek+.112*ear-.067*chin-.095*body)+.033*face*rub;
    turn=rot(pitch*scale+idle*(.014*pulse+.013*sin(.74*t))+dip,yaw*scale+idle*look*(1-total)+scan,roll*scale+idle*.025*sin(1.03*t)+lean);
    const shoulder=scale*side*(.81*cheek+.29*head+.18*ear)+shift;
    lift=[shoulder,scale*(.52*chin-.31*head+.21*cheek)+rise,scale*(.49*face+.22*body)+advance];
    gesture=[reach,shoulder*.61,scale*.54*back];
    breath=[idle*pulse,.106*idle*pulse];
    hit[3]=(.14*head+.22*body+.29*back)*scale;
    // Periodic asymmetrical slow blinks, plus the contented response to touch.
    const blink=(time,period,down,hold,up)=>{
      const x=time%period;
      return smooth(x,0,down)*(1-smooth(x,down+hold,down+hold+up));
    };
    const close=max(blink(t+2.35,5.84,.126,.055,.22),blink(t+4,15.1,.22,.11,.44))*idle;
    const petted=clamp((1.29*(head+cheek+chin)+.58*ear+.91*body+.68*back+.35*paw+.16*tailPet)*(.978+.061*sin(t*3.88)));
    eyes=[max(close,petted,shut),old ? .096 : .125,old ? 1.056 : 1.125,old ? .85 : .808];
    const twitch=blink(t+2.3,8.1,.084,.013,.142)-.24*blink(t+2.11,8.1,.092,.01,.139);
    const twitchR=blink(t+4.1,10.43,.107,.041,.19);
    const relaxed=.073*head+.041*cheek+.039*back;
    const earReflex=ear*(.229+.102*sin(19*contact)*exp(-contact*2.7));
    const flickAt=(s,twitch)=>scale*(relaxed+earReflex*clamp(.5+s*side))+.169*twitch*idle+listen*(hand===s?.154:-.051);
    flick=[flickAt(-1,twitch),flickAt(1,twitchR)];
    const curl=.5+.5*sin(t*1.7+.51*sin(t*2.7));
    const swing=idle*(.025+.085*curl)+scale*total*(.12+.114*sin(t*4.5));
    const height=idle*(.004+.081*curl*curl)+scale*(total*(.089+.069*sin(4.53*t-1.6))+.197*tailPet);
    tail=[min(.503,swing+.441*swish+.1*scale*back),min(.573,height+.523*swish+.1*scale*back),scale*paw*(.95+.19*rub)];
  }
  const bindings=new WeakMap();
  function uniforms(gl,program,meshIndex){
    let u=bindings.get(program);
    if(!u){
      u={frame:-1};
      for(const field of ['Part','Turn','Rest','Lift','Breath','Touch','Flick','Eyes','Tail','Gesture'])u[field]=gl.getUniformLocation(program,field==='Gesture'?'uGesture':'uCat'+field);
      bindings.set(program,u);
    }
    if(u.frame!==version){
      gl.uniformMatrix3fv(u.Rest,false,rest);gl.uniformMatrix3fv(u.Turn,false,turn);
      gl.uniform3fv(u.Lift,lift);gl.uniform2fv(u.Breath,breath);gl.uniform2fv(u.Flick,flick);
      gl.uniform4fv(u.Touch,hit);gl.uniform4fv(u.Eyes,eyes);gl.uniform3fv(u.Tail,tail);gl.uniform3fv(u.Gesture,gesture);
      u.frame=version;
    }
    gl.uniform1i(u.Part,parts[meshIndex]||0);
  }
  window.catMotion={setup,frame,stroke,perform,playing,uniforms,glsl};
})();
