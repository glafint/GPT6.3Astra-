// Karl Wilhelm, Die Wacht am Rhein. Johann André, plate 10645, ca. 1870,
// p. 2, C major. Concert pitch, quarter-note units. New military band setting.
(()=>{
 const notes=[],bpm=108,at=m=>1+4*(m-1);
 const sections=[[0,'弱起 · 号召'],[at(5),'强奏'],[at(8)+3,'转静'],[at(13),'渐强'],[at(17),'全队重奏'],[at(20),'终止']].map(([beat,name])=>({beat,name}));
 const add=(r,t,d,n,v,a='long',role='back')=>{
   notes.push({r,t,d,n,v:+Math.min(1,v).toFixed(3),a,role});
 };
 // One unit in this melody table = one sixteenth. 0 = printed rest.
 // Capital letters here are the upper octave. X = C#5, z = G#4.
 const pitch={c:60,e:64,g:67,a:69,b:71,C:72,X:73,D:74,E:76,F:77,G:79,z:68};
 const melody=[
 'g4',
 'c6 e2 g4 g4','e6 g2 C4 C4','D4 E4 F4 C4','C6 b2 b4 g4',
 'E6 E2 D3 D1 X3 X1','D8 _4 b4','a3 a1 b3 C1 b4 a4','g8 _4 g4',
 'D6 C2 b4 b4','C6 g2 g4 g4','F6 E2 D4 D4','E6 D2 C4 _4','g8 g4 z4',
 'a6 b2 C4 C4','C8 D8','E8 _8','C8 C4 C4','C6 E2 G4 F4','E8 D8','C8 _8'
 ];
 const level=[.78,.80,.82,.88,.86,.95,.91,.78,.70,.62,.63,.69,.69,.78,.82,.86,.88,.93,.94,.94,.96];
 let t=0;
 melody.forEach((line,m)=>{
  for(const token of line.split(' ')){
   const k=token[0],d=Number(token.slice(1))/4,n=pitch[k],b=t-(m?at(m):0);
   if(k!=='_'){
    const lead=m>=13||m===5||m===6&&b===0?9:0;
    const mark=[4,5,6,15,16,17,19,20].includes(m)&&b===0 || (m===17||m===15||m===19)&&b>=2;
    const v=(m===8&&b===3?.57:level[m])+(m===3||m===13||m===14?b*.022:0)-(d<.5?.08:0);
    const duration=m===20?3.16:d;
    const play=(r,oct,amp)=>add(r,t,duration,n+oct*12,amp,mark?'accent':'long',r===lead?'lead':'double');
    play(lead,0,v);
    if(lead!==0)play(0,0,v*.71);
    if((m<=4||m===12)&&d>=.5&&lead!==9)play(9,0,m===12?.32:v*.59);
    if((m>=2&&m<=7)||(m>=9&&m<=11)||m>=14)play(3,0,v*(m>=9&&m<=11?.58:.45));
    if(m>=3&&m<=6&&b<3||m===11||m>=14)play(5,0,v*.60);
    if(m===5||m===6&&b===0||m>=17)play(4,1,v*.37);
   }
   t+=d;
  }
  if(t!==at(m+1))throw Error('时值错误 '+m);
 });
 // Harmonic pivots following the printed bass and inner voices.
 // bass, bassoon, lower horn, upper horn, third and second clarinets
 const chords={
  C:[36,48,52,55,60,64],E:[40,52,55,60,64,67],G:[43,50,55,59,62,67],
  G7:[43,53,55,59,62,65],B:[35,50,55,59,62,67],GF:[41,50,55,59,62,67],
  D7:[38,48,54,57,60,66],A7:[33,49,55,57,61,67],Am:[33,52,57,60,64,69],
  Dm:[38,50,53,57,62,65],CA:[36,52,56,60,64,68],CG:[43,48,52,55,60,64],
  Gs:[43,50,55,60,62,67],CC:[36,48,55,60,64,67],BF:[35,50,55,59,62,65],
  DG:[38,50,55,59,62,67],EF:[40,48,52,55,60,64],
  Es:[40,47,52,56,59,64],AG:[43,52,55,60,64,67]
 };
 // Durations sum to four quarter notes per bar. Dashes are scored silences.
 const changes=[
  'C:2 G:2','E:2 Am:1 Am:1','GF:1 EF:1 Dm:1 GF:1','Gs:1.5 G:0.5 G:1 G:1',
  'C:2 B:1 A7:1','DG:2 -:1 DG:1','Dm:1 G7:1 DG:1 D7:1','G:2 -:1 G:1',
  'BF:1.5 C:0.5 DG:2','C:2 C:2','BF:1.5 C:0.5 G:2','C:1.5 G:0.5 C:1 -:1',
  'C:2 C:1 CA:1','Am:2 E:1 C:1','CG:2 G:2','Es:2 -:2',
  'Am:2 AG:1 GF:1','D7:2 G7:2','CG:2 G7:2','CC:3.16 -:0.84'
 ];
 // The low pickup is doubled at the octave as in the source.
 add(6,0,.93,55,.62);add(11,0,.95,43,.55);add(12,0,.84,43,.54);
 changes.forEach((line,index)=>{
  const m=index+1;
  let offset=0;
  for(const block of line.split(' ')){
   const [symbol,value]=block.split(':'),len=+value,begin=at(m)+offset;
   if(symbol!=='-'){
    const [bass,bassoon,h2,h1,c3,c2]=chords[symbol];
    const gentle=(m>=9&&m<=11)||(m===8&&offset===3);
    const close=m===20,full=m>=17||m===5||m===6&&offset===0;
    const scale=(gentle?.71:full?1.07:m===13?.86:.92);
    const strong=offset===0||offset===2;
    const put=(r,n,v,d=len,a='long',delay=0)=>add(r,begin+delay,d,n,v*scale,a);
    // The first two bars start in a lean octave texture.
    if(m===1){
     const p=offset===0?[48,52]:[55,55];
     p.forEach((x,i)=>put(6,x,.62,i===0&&offset===0?1.49:i===1&&!offset?.49:.93,'long',!offset&&i===1?1.5:i));
     put(12,p[0]-12,.47,.84);if(offset===2)put(2,60,.45);
    }else{
     if(m!==2||offset>=2)put(1,c2,.59,len*.99);
     if(m>2||offset>=2)put(2,c3,.54,len*.98);
     if(m===2&&offset===0){put(6,52,.56,1.5);put(6,48,.53,.5,'long',1.5)}
     else put(6,bassoon,.60,close?len:len*.94);
     if(m>2||offset>0){
      put(7,h1,.49,close?len:len*.99);
      if(!gentle&&m!==7||m===11)put(8,h2,.47,len*.99);
     }
     if(!gentle&&(strong||full||m===3||m===14)){
      const hold=close||[6,8,15,16,19].includes(m);
      put(12,bass,.59,hold?len:Math.min(len*.87,1.22),strong?'accent':'long');
      if(m>=3&&m!==7&&m!==13||m===13&&offset===3)put(11,h2,.54,hold?len:len*.9,full?'accent':'long');
     }
     if(full||m===3||m===4||m===14||m===15||m===16){
       put(10,c2,.55,close?len:len*.95,full?'accent':'long');
     }
    }
   }
   offset+=len
  }
  if(Math.abs(offset-4)>1e-6)throw Error('和声时值错误 '+m);
 });
 // Small drum and bass drum alternate marching steps and short rolls.
 for(let m=1;m<=20;m++){
  const start=at(m),bold=m>=17||m===5;
  const drum=(b,v,d=.18)=>add(13,start+b,d,38,v,d>.3?'roll':'short');
  const bass=b=>add(14,start+b,.7,36,bold?.50:.39,'accent');
  if(m>=9&&m<=11||m===8)continue;
  if([5,17,20].includes(m))add(15,start,1.6,49,m===20?.50:.35,'accent');
  if([6,12,16,20].includes(m)){bass(0);drum(0,.51);if(m===12)drum(2,.31);continue}
  if(m!==7)bass(0);
  if(![4,7,13,19].includes(m))bass(2);
  if(m===7){drum(0,.31);drum(2,.32);continue}
  if(m===13){drum(2,.24);drum(3,.30,.85);continue}
  if(m===19){drum(0,.50);drum(1,.34,.92);drum(2,.55);drum(3,.44,.94);continue}
  const v=bold?.55:.39;
  drum(0,v);drum(1,v*.76);drum(2,v*.94);
  if([4,15,18].includes(m))drum(3,v*.84,.93);
  else{drum(3,v*.72);drum(3.5,v*.58)}
 }
 notes.sort((a,b)=>a.t-b.t||a.r-b.r);
 window.SCORE={title:'守望莱茵',bpm,beats:4,pickup:1,end:t,sections,notes,edition:'Andre-10645-band'};
})();
