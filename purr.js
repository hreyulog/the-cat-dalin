/* A little procedural breath / purr instrument. Starts only on request. */
(() => {
  let ctx, bus, timer, warmth = 0, last = 0, enabled = false, strokeAt = -1;
  function voice() {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    bus = ctx.createGain();
    bus.gain.value = 0;
    bus.connect(ctx.destination);
    const seconds = 9.6, rate = ctx.sampleRate, count = Math.floor(seconds * rate);
    const samples = ctx.createBuffer(1, count, rate);
    const a = samples.getChannelData(0);
    let t = 0, s = 0, low = 0, mid = 0, high = 0;
    for (let i = 0; i < count; i++) {
      const dt = 1/rate, u = i * dt, breath = Math.sin(u*2*Math.PI*4/seconds);
      const n = Math.random() * 2-1;
      t += dt*(25.25 + 1.25*breath + .39*Math.sin(16*u) + .25*Math.sin(3*u));
      s += dt*(.8+breath*.14);
      const pulse = .5+.5*Math.cos(t*2*Math.PI);
      const amp = .3+.7*Math.pow(Math.abs(breath),.48);
      const hum = .057*Math.sin(4*Math.PI*t) + .085*Math.sin(6*Math.PI*t + .3*Math.sin(s)) + .065*Math.sin(8*Math.PI*t+.24) + .028*Math.sin(10*Math.PI*t+.9);
      low += (n-low)*Math.min(.8,880*dt);
      mid += (n-mid)*Math.min(.8,2900*dt);
      high += (n-high)*Math.min(.85,7020*dt);
      a[i] = Math.min(1,u*19,(seconds-u)*19) * amp *
        (hum + (mid-low)*(.35+1.6*pulse**4) + (high-mid)*(.06+.12*pulse) + low*.35);
    }
    const source=ctx.createBufferSource();
    source.buffer=samples; source.loop=true;
    const eq=ctx.createBiquadFilter();eq.type='lowpass';eq.frequency.value=880;
    source.connect(eq).connect(bus);source.start();
  }
  function update(){
    if(!ctx)return;
    const dt=Math.max(0,ctx.currentTime-last);last=ctx.currentTime;
    warmth*=Math.exp(-dt*.48);
    const level=enabled&&!document.hidden ? (.018+warmth*.54) : 0;
    bus.gain.setTargetAtTime(level,ctx.currentTime,.12);
    if(!enabled) { clearInterval(timer); timer=null; }
  }
  window.purr={
    enable(on){
      if(on && !ctx)voice();
      enabled=!!on;
      if(on){ctx.resume().catch(()=>{});last=ctx.currentTime;warmth=.48;if(!timer)timer=setInterval(update,80);}
      update();
    },
    stroke(kind,intensity=1){
      if(!enabled||!ctx)return;
      const t=ctx.currentTime;if(t-strokeAt<.042)return;strokeAt=t;
      warmth=Math.min(1,warmth+.09+.19*Math.min(1,Math.max(0,Number(intensity)||0))+(kind==='chin'?.04:0));update();
    }
  };
  document.addEventListener('visibilitychange',update);
})();
