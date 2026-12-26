/* La Marseillaise — Rouget de Lisle. Upper line transcribed from the 1901
   Ditson print, plate 4-73-63116-4, pp. 2–4. Concert pitch, G major.
   The chamber orchestra parts are new. See 谱源.md for editorial details. */
(() => {
  'use strict';
  const notes = [], time = m => 1 + 4*(m-1);
  const sections = [[0,'弱起与主题'],[time(9),'主题回应'],[time(14),'木管接奏'],
    [time(18),'号角推进'],[time(26),'副歌'],[time(29),'副歌回应'],
    [time(32),'全奏'],[time(38),'器乐收束']].map(([beat,name])=>({beat,name}));
  // Each duration is an integer number of 32nd notes. A bare note is a
  // quarter. Lowercase denotes the octave starting at middle C. '-' ties.
  const music = [
    'd4 d3 d1',
    'g4 g4 a4 a4 D12 b2 g2', 'g6 b2 g6 e2 C16',
    'a6 f2 g16 _4 g4', 'a6 a2 a b b3 b1 b3 a1',
    'b6 g2 d16 b4 g3 b1', 'D D D6 E2 b4 b4',
    'b6 a2 _4 a2 b2 C16', '-8 _16 b4 C3 b1',
    'a6 a2 a b b3 b1 b3 a1', 'b6 g2 d16 b4 g3 b1',
    'D D D6 E2 b4 b4', 'b6 a2 _4 a2 b2 C16',
    '-8 _16 C4 C3 C1',
    'b6 D2 b6 g2 b16', 'a6 e2 C _ a3 a1 a3 a1',
    'b6 a2 a6 g2 g f4 f4', 'e6 f2 g _ b',
    'b b C16', '_4 C4 D g16',
    '_ D C16', '_4 b4 a6 g2 a16',
    '_ d g16', '_4 a4 b C16',
    '_ e a16', '_4 b4 X6 a2 D _4 D4',
    'D6 D2 b4 g4 d16', 'C6 b2 _ b16', 'a6 b2 _ a _4 D4',
    'D6 D2 b6 g2 d16', 'C6 b2 _ b16', 'a6 b2 _ a _4 d4',
    'g16 a _4 a4', 'b16 b16',
    'D12 b4 g D', 'b6 g2 d E16',
    'C _4 a4 C6 b2 a6 g2', 'g _4 f4 g _4 D4',
    'D6 D2 b4 g4 d16', 'C6 b2 a16 a',
    'a a b16', 'b g16 _'
  ];
  const midi = {d:62,e:64,f:66,g:67,a:69,b:71,C:72,X:73,D:74,E:76};
  function add(r,t,d,n,v,a='long',role='back'){
    const e={t,d,n,r,v:Math.round(v*100)/100,a,role};
    notes.push(e);
    return e;
  }
  const lead=[];
  let t=0;
  music.forEach((line,m)=>{
    const leader = m>=38?9:m>=32?0:m>=26?9:m>=18?0:m>=14?6:0;
    for(const token of line.split(' ')){
      const k=token[0],d=Number(token.slice(1)||8)/8;
      if(k==='-')lead.at(-1).d+=d;
      else if(k!=='_'){
        const r=(m===25&&t-time(m)>=3.5)?9:leader;
        const forte=(m<9?.78:m<14?.82:m<18?.76:m<26?.79:m<32?.86:.91);
        const v=forte+(d<.5?-.06:(t-1)%4===0?.05:0);
        lead.push(add(r,t,d,midi[k],v,d>=1&&m>=26?'accent':'long','lead'));
      }
      t+=d;
    }
    if(t!==time(m+1))throw Error('Measure length '+m);
  });
  for(const e of lead){
    const {r,t,d,n,a}=e;
    const m=1+Math.floor((t-1)/4);
    function double(track,oct=0,v=.43){
      if(track!==r)add(track,t,d,n+oct*12,v,a,'double');
    }
    if(m>=9&&m<=13)double(6);
    if(m>=14&&m<=17&&d>=1)double(5,1,.32);
    if(m>=18&&m<25&&d>=1)double(9,0,.37);
    if(m>=25&&r===9)double(0,0,.54);
    if(m>=32&&m<=37)double(9,0,.54);
    if(m>=29&&m<=37&&d>=.5)double(5,1,.34);
  }
  // Each pair names the harmony on beats 1 and 3. Voicings are in
  // sounding pitch: bass, cello, viola, violin II, horn, trombone.
  const voicings={
    G:[31,43,59,62,55,47], B:[35,47,55,62,59,55], D:[38,50,57,66,54,45],
    S:[38,48,57,66,54,50], C:[36,48,55,64,60,52], A:[33,45,60,64,57,52],
    F:[30,42,57,62,54,50], E:[28,40,59,67,55,47], H:[33,45,55,64,61,49],
    K:[38,50,59,67,55,47], M:[35,47,57,66,63,51]
  };
  const plan=('GG BC DG SG GG GG DS SS SG GG GG DS SS GG AA BM EE EC CB SS SD GG BC AA HD GG GG DD GG GG DD GD GG GG GC CS KG GG CD DG GG').split(' ');
  // A smooth middle voice, an active cello and independent bass pillars.
  plan.forEach((pair,index)=>{
    const m=index+1, start=time(m), tutti=m>=26, build=m>=18&&m<26;
    const soft=m>=14&&m<18, gain=soft?.80:build?.95:tutti?1.08:1;
    for(let j=0;j<2;j++){
      const at=start+j*2, [bass,vc,va,v2,horn,tbn]=voicings[pair[j]];
      const hit=(track,offset,dur,pitch,vel,art)=>add(track,at+offset,dur,pitch,vel*gain,art);
      const finish=m===41, pedal=finish||m===8||m===13||m===37;
      if(finish&&j)continue;
      const span=finish?3:2;
      if(j===0||pair[0]!==pair[1]||tutti||build)
        hit(4,0,pedal?span:tutti?1.1:.79,bass,.47,soft||m<9?'pizz':'long');
      if(pedal||soft||build&&j){
        hit(3,0,span,vc,.49);
      }else{
        hit(3,0,.88,vc,.49,'accent');
        hit(3,1,.78,(j?va:horn)>59?va-12:horn,.39);
      }
      if(!j||pair[0]!==pair[1]||tutti)
        hit(2,0,finish?3:!tutti&&pair[0]===pair[1]?4:2,va,.39);
      if(soft||pedal||j&&build)hit(1,0,span,v2,.36);
      else{
        hit(1,.5,.42,v2,.35,'short');
        hit(1,1.5,.42,v2,.32,'short');
      }
      if(soft||build||m===8||m===13||tutti&&j===0)hit(7,0,span,vc,.31);
      if(m>=6&&!soft&&(build||tutti||j===1))
        hit(8,0,span,horn,build?.27+(m-18)*.017:.35);
      if(tutti||build&&j===1)hit(10,0,finish?3:build?1.5:1.04,tbn,.32,'accent');
      if(tutti&&!j&&(m>=32||m===26||m===29))hit(11,0,finish?3:1.4,bass,.33);
      if(!soft&&!pedal&&(tutti||m>=5)&&!(m===25&&j)){
        hit(12,0,.2,38,tutti?.46:.3,'short');
        hit(12,1,.17,38,tutti?.36:.24,'short');
        if(j&&(tutti||m%2===0))for(const off of [1.5,1.75])hit(12,off,.14,38,.27,'short');
      }
      if(!j&&[1,9,18,22,26,29,32,34,36,38,40,41].includes(m))
        hit(13,0,.8,36,.51,'accent');
      if((m>=26||m===25)&&(!j||[32,36,40].includes(m)))
        hit(14,0,finish?2:1.04,pair[j]==='D'||pair[j]==='S'?50:43,.43,'accent');
      if(!j&&[26,32,41].includes(m))hit(15,0,2.6,49,m===41?.48:.35,'accent');
    }
  });
  for(const m of [8,13,25,37]){
    const start=time(m)+2;
    for(let i=0;i<12;i++)add(12,start+i/6,.12,38,.15+i*.022,'short');
  }
  notes.sort((a,b)=>a.t-b.t||a.r-b.r);
  window.SCORE={title:'马赛曲',bpm:112,beats:4,pickup:1,end:t,sections,notes};
})();
