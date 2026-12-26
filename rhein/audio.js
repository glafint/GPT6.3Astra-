/* Local sample player. All time values in the score are quarter-note beats.
   AudioContext time is the transport clock, independent of repaint timing. */
(() => {
  'use strict';
  const rate = 48000, tail = 1.8, clamp = (x, a, b) => Math.max(a, Math.min(b,x));
  const bank = Array.from({length:16},()=>[]), waves = new WeakMap();
  const hz = n => 440 * 2 ** ((n-69)/12);
  let context, loading, progress=0, running, cursor=0, ticket=0, previewBus, hall;
  const callbacks = new Set();
  function rand(seed){
    return () => ((seed = Math.imul(1664525,seed)+1013904223>>>0)/2147483648-1);
  }
  function gain(c, level, dest) {
    const node=c.createGain(); node.gain.value=level;
    if(dest)node.connect(dest);
    return node;
  }
  // Deterministic stereo early reflections and a diffused, damped tail.
  function impulse(c){
    const reverb=c.createBuffer(2,Math.round(1.32*rate),rate);
    for(let ch=0;ch<2;ch++){
      const x=reverb.getChannelData(ch), noise=rand(ch+517);
      let prev=0;
      for(let i=0;i<x.length;i++){
        const t=i/rate-.022;
        if(t<0)continue;
        prev=prev*.68+noise()*.32;
        x[i]=prev*Math.min(1,55*t)*Math.exp(-5.3*t);
      }
      for(const ms of [17,24,31,43,55,69])x[Math.floor((ms+noise()*1.2)*48)]+=4*noise();
    }
    return reverb;
  }

  // Convert one-shot instrument recordings to attack + seamless sustain.
  // Keep the original sample pitch: the crossfade replaces the last part of
  // each loop and jumps over the already mixed beginning on the next pass.
  function prepare(c,b,drum){
    const N=b.length,sr=b.sampleRate;
    const x=new Float32Array(N);
    for(let ch=0;ch<b.numberOfChannels;ch++){
      const y=b.getChannelData(ch);
      for(let i=0;i<N;i++)x[i]+=y[i]/b.numberOfChannels;
    }
    let peak=0;
    for(const v of x)peak=Math.max(peak,Math.abs(v));
    if(peak<.0001)throw Error('空音色');
    let start=0, end=N;
    while(Math.abs(x[start])<peak*.035)start++;
    while(Math.abs(x[end-1])<peak*.03)end--;
    start=Math.max(0,start-Math.floor(sr*.002));
    if(drum)end=N;
    // Soft string recordings can take half a second to reach a useful
    // dynamic. Trim the slow bow preparation so 16ths still speak clearly.
    const block=Math.floor(.05*sr);
    function rms(i,n){
      let sum=0;
      for(let j=i;j<Math.min(i+n,end);j++)sum+=x[j]*x[j];
      return Math.sqrt(sum/n);
    }
    if(!drum){
      const target=.69*rms(start,Math.min(sr,end-start));
      const limit=Math.min(end-3*block,start+sr*.53);
      const onset=start;
      while(start<limit&&rms(start,block)<target)start+=Math.round(block*.4);
      start=Math.max(onset,start-Math.floor(.011*sr));
    }
    const len=end-start;
    if(len<.02*sr)throw Error('采样过短');
    const buffer=c.createBuffer(1,len,sr),a=buffer.getChannelData(0);
    let maxRms=0;
    for(let i=start;i<end;i+=block){
      maxRms=Math.max(maxRms,rms(i,block));
    }
    const scale=drum?Math.min(.99/peak,.26/maxRms):.167/rms(start,len);
    let prevScale=scale;
    for(let i=0;i<len;i+=block){
      const localScale=drum?scale:clamp(.167/rms(start+Math.max(0,i-block),2*block),scale*.65,scale*1.7);
      for(let j=i;j<Math.min(len,i+block);j++){
        const amplified=x[start+j]*(prevScale+(localScale-prevScale)*(j-i)/block);
        a[j]=clamp(amplified,-1,1);
      }
      prevScale=localScale;
    }
    if(drum)return {buffer};
    const lo=Math.floor(Math.min(len*.33,sr*.34));
    const hi=Math.floor(Math.min(len*.78,sr*1.88));
    const fade=Math.floor(Math.min((hi-lo)*.36,sr*.11));
    for(let i=0;i<fade;i++){
      const t=i/fade*Math.PI*.5;
      a[hi-fade+i]=a[hi-fade+i]*Math.cos(t)+a[lo+i]*Math.sin(t);
    }
    return {buffer,start:(lo+fade)/sr,end:hi/sr};
  }
  function report(x){progress=x;for(const cb of callbacks)cb(x)}
  async function load(){
    const c=new OfflineAudioContext(1,1,rate);
    hall=impulse(c);
    const list=Object.entries(window.SAMPLES||{}).flatMap(([k,arr])=>Array.isArray(arr)?arr.map(o=>[+k,o]):[]);
    const decoded=new Map();
    async function read(data,drum){
      const bytes=Uint8Array.from(atob(data.slice(data.indexOf(',')+1)),x=>x.charCodeAt(0));
      return prepare(c,await c.decodeAudioData(bytes.buffer),drum);
    }
    let ix=0,count=0;
    async function worker(){
      while(ix<list.length){
        const [r,item]=list[ix++];
        try{
          if(!decoded.has(item.data))decoded.set(item.data,read(item.data,r>=13||item.a==='pizz'));
          const sample=await decoded.get(item.data);
          bank[r].push({...sample,n:item.n,a:item.a||'long'});
        }catch(err){console.warn('音色载入失败',r,item.n,err)}
        report(++count/(list.length+1));
      }
    }
    await Promise.all([worker(),worker(),worker()]);
    if(!bank[1].length)bank[1]=bank[0];
    bank.forEach(b=>b.sort((a,b)=>a.n-b.n));
    report(1);
  }
  async function init(cb){
    if(typeof cb==='function'){callbacks.add(cb);cb(progress)}
    try{await (loading ||= load())}finally{callbacks.delete(cb)}
  }
  async function unlock(){
    context ||= new AudioContext({sampleRate:rate,latencyHint:'interactive'});
    await Promise.all([context.resume(),init()]);
    return context;
  }

  // Missing percussion is modelled as tuned shells over filtered noise.
  const percussion=new Map();
  function drum(c,r,n,variant){
    const key=[r,r===14?n:0,variant].join('_');
    if(percussion.has(key))return percussion.get(key);
    const b=c.createBuffer(1,Math.floor([.32,.87,1.21,1.55][r-12]*rate),rate);
    const x=b.getChannelData(0),noise=rand(r*519+variant),sin=p=>Math.sin(2*Math.PI*p);
    let last=0,lp=0, hp=0;
    for(let i=0;i<x.length;i++){
      const t=i/rate,w=noise(),diff=w-last;last=w;lp=lp*.92+w*.08;hp=hp*.58+w*.42;
      let y;
      if(r===12)y=.47*(w-hp)*Math.exp(-19*t)+(.39*sin(185*t)+.14*sin(331*t))*Math.exp(-31*t);
      if(r===13)y=.65*sin(46*t+.92*(1-Math.exp(-47*t)))*Math.exp(-6*t)+.27*lp*Math.exp(-13*t)+.09*w*Math.exp(-106*t);
      if(r===14){
        const f=hz(n)*t;
        y=.44*sin(f+.064*(1-Math.exp(-37*t)))*Math.exp(-3.4*t)+(.2*sin(f*1.5)+.14*sin(f*1.99)+.1*sin(f*2.44))*Math.exp(-5.8*t)+.38*lp*Math.exp(-27*t);
      }
      if(r===15)y=(diff*.15+(w-hp)*.17)*Math.exp(-3.5*t)+.08*hp*Math.exp(-5*t);
      x[i]=y*Math.min(1,i/40,(x.length-i)/600);
    }
    percussion.set(key,b);return b;
  }
  const spectra=[
    [1,.71,.48,.37,.33,.20,.28,.25,.08,.13,.07,.05],
    [1,.8,.44,.4,.3,.22,.23,.17,.1,.1,.08,.04],
    [1,.61,.49,.43,.24,.14,.19,.12,.08,.07,.03],
    [.81,1,.57,.48,.25,.16,.1,.16,.11,.08],
    [.87,1,.67,.4,.3,.26,.15,.18,.11,.09,.11,.07],
    [1,.21,.12,.05,.013],[1,.07,.69,.053,.32,.05,.1,.02,.06],
    [.6,.85,1,.74,.18,.3,.18,.07],[1,.67,.33,.18,.12,.09,.05],
    [.7,.9,1,.77,.56,.52,.44,.28,.15,.09,.07],
    [.91,1,.7,.53,.41,.24,.15,.12,.06],[1,.88,.51,.32,.25,.18,.09,.06,.04]
  ];
  function synth(c,dest,r,n,start,stop,a){
    if(!waves.has(c))waves.set(c,[]);
    const ws=waves.get(c);r=[6,6,6,3,5,5,7,8,8,9,9,10,11][r];
    ws[r] ||= c.createPeriodicWave(new Float32Array(spectra[r].length+1),Float32Array.from([0,...spectra[r]]));
    const layers=r<5&&a!=='pizz'?[-6,2,7]:[0];
    const out=gain(c,.36/Math.sqrt(layers.length),dest);
    for(const cents of layers){
      const osc=c.createOscillator();osc.setPeriodicWave(ws[r]);
      osc.frequency.value=hz(n);osc.detune.value=cents;
      osc.connect(out);osc.start(start);osc.stop(stop);
    }
  }

  function mix(bus,p,instant=false){
    const set=(param,value)=>instant?param.value=value:param.setTargetAtTime(value,bus.c.currentTime,.012);
    set(bus.master.gain,p.master);
    bus.rows.forEach(({volume,pan,wet},r)=>{
      const row=p.rows[r];
      set(volume.gain,row.vol);
      set(pan.pan,p.mode==='melody'&&p.lead===r?(p.soloPan??0):row.pan);
      set(wet.gain,row.send*1.25);
    });
  }
  function mixer(c,p){
    const master=gain(c,1,c.destination);
    const comp=c.createDynamicsCompressor();
    comp.threshold.value=-11;comp.knee.value=8;comp.ratio.value=8;comp.attack.value=.003;comp.release.value=.22;
    comp.connect(master);
    const convolver=c.createConvolver();
    convolver.buffer=hall;
    const filter=c.createBiquadFilter();filter.type='lowpass';filter.frequency.value=6500;
    convolver.connect(filter).connect(comp);
    const rows=p.rows.map(()=>{
      const pan=c.createStereoPanner();pan.connect(comp);
      const wet=gain(c,0,convolver);pan.connect(wet);
      return {volume:gain(c,1,pan),pan,wet};
    });
    const bus={c,master,rows,comp};
    mix(bus,p,true);return bus;
  }
  function fadeOut(bus){
    if(!bus)return;
    const now=bus.c.currentTime;
    bus.master.gain.cancelScheduledValues(now);
    bus.master.gain.setTargetAtTime(0,now,.004);
    setTimeout(()=>bus.master.disconnect(),40);
  }

  const weights=[1,.95,.97,.73,.49,.78,1.02,1,.98,.94,.84,.95,1.13,.77,1.03,.72];
  function voice(bus,e,time,dur,offset,variant){
    const {r,n,a}=e, c=bus.c, isDrum=r>=13, pizz=a==='pizz',short=a==='short';
    const sample=bank[r].reduce((best,o)=>{
      const distance=x=>Math.abs(x.n-n)+((x.a==='pizz')!==pizz?40:0);
      return !best||distance(o)<distance(best)?o:best;
    },null);
    if(!isDrum&&dur<.003)return;
    const v=clamp(e.v,0,1);
    const role=e.role==='lead'?1.53:e.role==='double'?.84:1;
    const level=weights[r]*role*v**1.18*(a==='accent'?1.15:1)*.56;
    const env=gain(c,0,bus.rows[r].volume),g=env.gain;
    const start=time, attack=offset?.007:Math.min(dur*.24,isDrum?.0013:pizz?.003:short?.009:a==='accent'?.011:r===4?.012:.019);
    const hold=dur*(short?.47:pizz?.68:a==='accent'?.87:.98);
    const release=short?.046:pizz?.055:r<7?.068:.084;
    let stop=start+hold+release;
    g.setValueAtTime(0,start);
    g.linearRampToValueAtTime(level,start+attack);
    if(isDrum){
      const buffer=sample?.buffer||drum(c,r===15?15:r-1,n,variant);
      const speed=2**((0)/12+(variant-1)*.009);
      const remaining=buffer.duration/speed-offset;
      if(remaining<.005)return;
      stop=start+remaining;
      g.setValueAtTime(level,stop-Math.min(.04,remaining*.3));
      g.linearRampToValueAtTime(0,stop);
      const src=c.createBufferSource();src.buffer=buffer;src.playbackRate.value=speed;
      src.connect(env);src.start(start,offset*speed);src.stop(stop);
      return;
    }
    let dest=env;
    const sampledPluck=sample?.a==='pizz';
    if(pizz&&!sampledPluck||v<.68||r>=7){
      const f=c.createBiquadFilter();f.type='lowpass';f.Q.value=-1;
      f.frequency.value=pizz&&!sampledPluck?Math.max(840,hz(n)*5):Math.max(hz(n)*3,1400+8000*v*v);
      f.connect(env);dest=f;
    }
    if(pizz&&!sampledPluck){
      g.exponentialRampToValueAtTime(Math.max(.00001,level*.014),start+Math.min(.5,hold));
    }else{
      if(hold>.24){
        g.linearRampToValueAtTime(level*(a==='accent'?.72:.89),start+hold*.31);
        g.linearRampToValueAtTime(level*1.04,start+hold*.73);
      }
      g.linearRampToValueAtTime(level*(short?.83:.91),start+hold);
    }
    g.linearRampToValueAtTime(0,stop);
    if(!sample){synth(c,dest,r,n,start,stop,a);return}
    const src=c.createBufferSource(),speed=2**((n-sample.n+[0,.018,-.022,0,0,0,0,0,-.025,0,.022,0,0][r])/12);
    if(sampledPluck){
      src.buffer=sample.buffer;src.playbackRate.value=speed;
      src.connect(dest);src.start(start);src.stop(stop);return;
    }
    src.buffer=sample.buffer;src.loop=true;src.loopStart=sample.start;src.loopEnd=sample.end;
    src.playbackRate.value=speed;
    let pos=offset*speed+(r===1?.043:0)+(r<5?variant*.006:0);
    if(pos>=sample.end)pos=sample.start+(pos-sample.start)%(sample.end-sample.start);
    src.connect(dest);src.start(start,pos);src.stop(stop);
  }

  function click(bus,at,strong){
    const osc=bus.c.createOscillator(),env=gain(bus.c,.09,bus.comp);
    env.gain.setValueAtTime(.09,at);env.gain.exponentialRampToValueAtTime(.0001,at+.05);
    osc.frequency.value=strong?1550:1020;osc.connect(env);osc.start(at);osc.stop(at+.05);
  }
  function plan(p,offline=false){
    const step=60/p.bpm;
    const loop=p.loop&&p.loop[1]>p.loop[0]+.001;
    const from=loop?p.loop[0]:0, to=loop?p.loop[1]:p.end;
    const events=[];
    for(const e of window.performanceNotes(p)){
      if(e.t>=to||e.t+e.d<=from||e.v<=0)continue;
      const reps=e.a==='roll'?Math.max(1,Math.round(e.d*step*(e.r===14?10:16))):1;
      for(let i=0;i<reps;i++){
        const v=reps===1?e.v:e.v*(.67+.14*(i%2)+.12*i/reps);
        events.push({...e,t:e.t+e.d*i/reps,d:e.d/reps,v,variant:(i+Math.round(e.t*13))%3});
      }
    }
    if(!offline&&p.metro){
      for(let t=p.pickup-Math.floor(p.pickup);t<to;t++){
        events.push({t,click:true,strong:(t-p.pickup)%p.beats===0});
      }
    }
    events.sort((a,b)=>a.t-b.t);
    return {events,from,to,step,loop};
  }
  // Chase sustained notes at a seek or loop start. Windows are half-open so
  // an event exactly on a boundary is triggered by only one scheduler pass.
  function schedule(bus,score,start,end,time,chase){
    const {step,events,to}=score;
    for(const e of events){
      if(e.t>=end)break;
      const offset=Math.max(0,(start-e.t)*step);
      if(e.t<start&&(!chase||e.click||e.r>=13||e.a==='short'||e.a==='pizz'||e.t+e.d<=start))continue;
      const at=time+Math.max(0,e.t-start)*step;
      if(e.click)click(bus,at,e.strong);
      else voice(bus,e,at,(Math.min(to,e.t+e.d)-Math.max(start,e.t))*step,offset,e.variant);
    }
  }
  function beatAt(t,now){
    const {step,from,to,loop}=t.score;
    const b=t.startBeat+Math.max(0,now-t.epoch)/step;
    return b<to?b:loop?from+(b-from)%(to-from):to;
  }
  function position(){
    return running?beatAt(running,context.currentTime):cursor;
  }
  function retire(t,immediate){
    clearInterval(t.timer);
    if(immediate)fadeOut(t.bus);
    else setTimeout(()=>t.bus.master.disconnect(),(tail+1)*1000);
    running=null;
  }
  function pump(t){
    if(t!==running)return;
    const now=context.currentTime,s=t.score;
    if(!s.loop&&beatAt(t,now)>=s.to){
      cursor=s.to;retire(t,false);return;
    }
    if(t.nextTime<now-.01){
      t.nextTime=now+.006;t.nextBeat=beatAt(t,t.nextTime);t.chase=true;
    }
    const horizon=now+1.35;
    while(t.nextTime<horizon){
      if(t.nextBeat>=s.to){
        if(!s.loop)break;
        t.nextBeat=s.from;t.chase=true;
      }
      const end=Math.min(s.to,t.nextBeat+(horizon-t.nextTime)/s.step);
      if(end<=t.nextBeat)break;
      schedule(t.bus,s,t.nextBeat,end,t.nextTime,t.chase);
      t.nextTime+=(end-t.nextBeat)*s.step;
      t.nextBeat=end;t.chase=false;
    }
  }
  function begin(beat){
    if(running)retire(running,true);
    const p=window.project;
    const score=plan(p),bus=mixer(context,p);
    const startBeat=beat<score.from||beat>=score.to?score.from:beat;
    const epoch=context.currentTime+.015;
    const t=running={bus,score,epoch,startBeat,nextTime:epoch,nextBeat:startBeat,chase:true};
    t.timer=setInterval(()=>pump(t),100);pump(t);
  }
  async function play(beat=position()){
    const serial=++ticket;
    await unlock();
    if(serial===ticket)begin(beat);
  }
  function pause(){
    ticket++;
    cursor=position();
    if(running)retire(running,true);
    fadeOut(previewBus);previewBus=null;
  }
  function seek(beat){
    cursor=clamp(beat,0,window.project.end);
    if(running){
      if(cursor===window.project.end&&!window.project.loop)retire(running,true);
      else begin(cursor);
    }
  }
  function refresh(mixOnly=false){
    if(!running)return;
    if(mixOnly===true)mix(running.bus,window.project);
    else begin(position());
  }
  async function preview(r,n,art='long'){
    await unlock();fadeOut(previewBus);
    previewBus=mixer(context,window.project);
    voice(previewBus,{r,n,a:art,v:.83,role:'lead'},context.currentTime+.015,.79,0,1);
  }

  // Interleaved stereo PCM with 24-bit precision. Compensate the Web Audio
  // compressor's six-millisecond look-ahead before writing the first frame.
  function encode(buffer,frames,latency){
    const bytes=new ArrayBuffer(44+frames*6);
    const dv=new DataView(bytes),dst=new Uint8Array(bytes);
    const str=(at,s)=>{for(let i=0;i<s.length;i++)dst[at+i]=s.charCodeAt(i)};
    const u16=(at,x)=>dv.setUint16(at,x,true),u32=(at,x)=>dv.setUint32(at,x,true);
    str(0,'RIFF');u32(4,bytes.byteLength-8);str(8,'WAVEfmt ');u32(16,16);u16(20,1);
    u16(22,2);u32(24,rate);u32(28,6*rate);u16(32,6);u16(34,24);
    str(36,'data');u32(40,6*frames);
    const left=buffer.getChannelData(0), right=buffer.getChannelData(1);
    let peak=.99;
    for(let i=latency;i<frames+latency;i++)peak=Math.max(peak,Math.abs(left[i]),Math.abs(right[i]));
    let pos=44;
    for(let i=0;i<frames;i++){
      const scale=8304721/peak*Math.min(1,(frames-i)/2400);
      const a=Math.round(scale*left[i+latency]),b=Math.round(scale*right[i+latency]);
      dst[pos++]=a;dst[pos++]=a>>8;dst[pos++]=a>>16;
      dst[pos++]=b;dst[pos++]=b>>8;dst[pos++]=b>>16;
    }
    return new Blob([bytes],{type:'audio/wav'});
  }
  async function wav(cb,p=window.project){
    const update=typeof cb==='function'?cb:()=>{};
    const snap=structuredClone(p);
    update(0);await init();
    const score=plan(snap,true);
    const latency=Math.round(rate*.006);
    const frames=Math.ceil(((score.to-score.from)*score.step+tail)*rate);
    const c=new OfflineAudioContext(2,frames+latency,rate);
    const bus=mixer(c,snap);
    schedule(bus,score,score.from,score.to,0,true);
    update(.08);
    const timer=setInterval(()=>update(.08+.82*c.currentTime*rate/frames),120);
    try{
      const buffer=await c.startRendering();update(.92);
      const blob=encode(buffer,frames,latency);update(1);return blob;
    }finally{clearInterval(timer)}
  }
  window.Engine={init,play,pause,seek,position,playing:()=>!!running,refresh,preview,wav,
    mixNow:()=>{refresh(true);if(previewBus)mix(previewBus,window.project)},
    missing:()=>bank.flatMap((b,r)=>b.length?[]:[r])};
})();
