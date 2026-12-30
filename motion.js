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
  let turn=rot(0,0,0), lift=[0,0,0], breath=[0,0], flick=[0,0], tail=[0,0,0], eyes=[0,.18,1.12,.74];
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
    const pitch=.113*head-.266*chin-.071*cheek+.053*back-.091*body+.088*paw+.057*tailPet-.028*face*rub;
    const yaw=side*(.167*head-.11*cheek+.1*ear+.119*body+.278*paw+.31*tailPet+.21*back);
    const roll=side*(-.106*head-.19*cheek-.133*ear-.051*chin-.079*body)+.033*face*rub;
    turn=rot(pitch*scale+idle*(.014*pulse+.013*sin(.74*t)),yaw*scale+idle*look*(1-total),roll*scale+idle*.025*sin(1.03*t));
    lift=[scale*side*(.6*cheek+.3*head),scale*(.47*chin-.27*head+.21*cheek),scale*(.48*face+.22*body)];
    breath=[idle*pulse,.106*idle*pulse];
    hit[3]=(.14*head+.22*body+.29*back)*scale;
    // Periodic asymmetrical slow blinks, plus the contented response to touch.
    const blink=(time,period,down,hold,up)=>{
      const x=time%period;
      return smooth(x,0,down)*(1-smooth(x,down+hold,down+hold+up));
    };
    const close=max(blink(t+2.35,5.84,.126,.055,.22),blink(t+4,15.1,.22,.11,.44))*idle;
    const petted=clamp((face*1.35+.91*body+1.04*back+.35*paw+.16*tailPet)*(.978+.061*sin(t*3.88)));
    eyes=[max(close,petted),old ? .096 : .18,old ? 1.056 : 1.125,old ? .85 : .736];
    const twitch=blink(t+2.3,8.1,.084,.013,.142)-.24*blink(t+2.11,8.1,.092,.01,.139);
    const twitchR=blink(t+4.1,10.43,.107,.041,.19);
    const relaxed=.073*head+.025*cheek+.035*back;
    flick=[scale*(relaxed+.2*ear*clamp(.5-side))+.159*twitch*idle,scale*(relaxed+.2*ear*clamp(.5+side))+.186*twitchR*idle];
    const curl=.5+.5*sin(t*1.7+.51*sin(t*2.7));
    tail=[idle*(.025+.085*curl)+scale*total*(.12+.114*sin(t*4.5)),
          idle*(.004+.081*curl*curl)+scale*(total*(.089+.069*sin(4.53*t-1.6))+.197*tailPet),scale*paw*(.88+.12*rub)];
  }
  const bindings=new WeakMap();
  function uniforms(gl,program,meshIndex){
    let u=bindings.get(program);
    if(!u){
      u={frame:-1};
      for(const field of ['Part','Turn','Rest','Lift','Breath','Touch','Flick','Eyes','Tail'])u[field]=gl.getUniformLocation(program,'uCat'+field);
      bindings.set(program,u);
    }
    if(u.frame!==version){
      gl.uniformMatrix3fv(u.Rest,false,rest);gl.uniformMatrix3fv(u.Turn,false,turn);
      gl.uniform3fv(u.Lift,lift);gl.uniform2fv(u.Breath,breath);gl.uniform2fv(u.Flick,flick);
      gl.uniform4fv(u.Touch,hit);gl.uniform4fv(u.Eyes,eyes);gl.uniform3fv(u.Tail,tail);
      u.frame=version;
    }
    gl.uniform1i(u.Part,parts[meshIndex]||0);
  }
  window.catMotion={setup,frame,stroke,uniforms,glsl};
})();
