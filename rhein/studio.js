'use strict';
const $=id=>document.getElementById(id),cap=(n,a,b)=>Math.min(b,Math.max(a,n));
const names=['第一单簧管','第二单簧管','第三单簧管','双簧管','短笛','长笛','巴松管','第一圆号','第二圆号','第一小号','第二小号','长号','大号','小军鼓','大鼓','对镲'];
const groups=[[0,3,'单簧管组','CLARINETS','#ecc087'],[3,7,'其他木管','WINDS','#78cfca'],[7,13,'铜管','BRASS','#e99b87'],[13,16,'打击乐','PERCUSSION','#a2b5e9']];
const group=r=>groups.find(([s,e])=>r>=s&&r<e),color=r=>group(r)[4];
const places=[[31,77],[50,72],[69,77],[40,52],[11,62],[24,51],[86,60],[13,33],[29,30],[46,32],[61,32],[76,32],[90,34],[33,11],[51,10],[69,11]];
const icons=[
'M24 4l4 4m-2-2L9 23m2-9Q9 11 14 8l5 2 2 4q1 6-4 5c2 5-2 11-7 9L4 22q-2-6 6-6zM6 25l19-11',
'M6 26L25 4l3 3L9 29ZM20 10l3 3M9 22l3 3m1-7 2 2m2-7 2 2',
'M23 4l3 2-13 17-1 5-9-7 5-1 12-14zm-10 12 3 2m1-7 3 2',
'M11 5l-4 19q0 5 5 5t6-6l3-13q0-4 5-4v-3m-13 18 2-10m-8-4 8 2',
'M25 5q-2 8-14 8C1 13 3 28 14 28s13-14 2-14c-9 0-9 10-2 10s6-7 0-7M22 10l7 2-3 7-6-3',
'M3 14h18l7-6v16l-7-6H8q-5 0-2 5h12v-5m-7-7v8m4-8v8m4-8v8',
'M3 11h15l8-6v15l-8-5H6v7h18q6 2 0 5H6q-5 0-2-8M10 10v13',
'M6 4h15l-4 8v11q-4 4-6 0V12Zm3 11Q1 18 6 25t15 1q4-2 4-11h-4v8m-2-5H9',
'M4 12q12-6 24 0v12q-12 6-24 0Zm0 0q12 7 24 0M5 13l6 13 5-10 5 10 6-12M8 3l14 9M25 3L9 12',
'M27 16a11 11 0 1 1-22 0 11 11 0 1 1 22 0m-17 0a6 6 0 1 0 12 0 6 6 0 1 0-12 0M7 23l-3 6m20-6 3 6',
'M3 12h26Q26 25 16 25T3 12m6 11-3 6m16-6 3 6M7 3l8 8m10-8-8 8',
'M3 21l23-9M6 16q4-6 11-5m-2 6v12m-7 0 7-4 7 4M8 6l17 2'
];
const storeKey='rhein.1870.v1';
function defaults(){
 const p=structuredClone(SCORE);
 return Object.assign(p,{rows:places.map(([x,y])=>({x,y,vol:.82,pan:(x-50)/115,send:.13+(90-y)/550,mute:false,solo:false})),master:.85,mode:'all',lead:0,soloPan:0,loop:null,transpose:0,metro:false})
}
window.project=defaults();
const undoList=[],redoList=[];
let track=0,selected=null,editing=false,msgTimer,ready=false,cache=[],lit=[],pos=0;
function notify(s){$('msg').textContent=s;clearTimeout(msgTimer);msgTimer=setTimeout(()=>$('msg').textContent='',3000)}
function checkpoint(){undoList.push(structuredClone(project));if(undoList.length>35)undoList.shift();redoList.length=0}
function enabled(p,r){
 const x=p.rows[r];
 return !x.mute&&(!p.rows.some(row=>row.solo)||x.solo)&&(p.mode!=='wood'||r<7)&&(p.mode!=='brass'||(r>=7&&r<13))
}
window.performanceNotes=p=>p.notes.filter(q=>p.mode==='melody'?q.role==='lead'&&enabled(p,p.lead):enabled(p,q.r)&&(p.mode!=='back'||q.role==='back')).map(q=>({...q,r:p.mode==='melody'?p.lead:q.r,n:cap(q.n+(q.r>=13?0:p.transpose),0,127)})).sort((a,b)=>a.t-b.t);
const fmt=t=>[Math.floor(t/60),Math.floor(t%60)].map(n=>String(n).padStart(2,'0')).join(':');
const seconds=t=>fmt(t*60/project.bpm);
const measure=t=>1+Math.floor((t-project.pickup+1e-6)/project.beats);
function mLabel(t){const m=measure(t);return m>0?'第 '+m+' 小节':'弱起'}
function build(){
 groups.forEach(([s,e,label,en,c],i)=>{
  let html='<div style="--c:'+c+'"><div class="group">'+label+'<small>'+en+'</small><div class="space"></div><button id="g'+i+'">独听</button></div>';
  for(let r=s;r<e;r++){
   html+='<div class="row" id="row'+r+'"><i></i><button class="name">'+names[r]+'</button><span class="meter">'+'<b></b>'.repeat(8)+'</span><button class="mute" title="静音">M</button><button class="solo" title="独听">S</button></div>';
   $('players').insertAdjacentHTML('beforeend','<button class="seat" id="s'+r+'" style="--c:'+c+'" title="点击试听 · 拖动改变声像和混响"><div><svg viewBox="0 0 32 32" stroke="currentColor" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[[2,2,2,2,1,1,3,4,4,5,5,6,7,8,9,11][r]]+'"/></svg></div><span>'+names[r]+'</span></button>')
  }
  $('rack').insertAdjacentHTML('beforeend',html+'</div>');
  $('g'+i).onclick=()=>{const on=!project.rows.slice(s,e).every(x=>x.solo);checkpoint();project.mode='all';project.rows.forEach((x,j)=>{x.solo=on&&j>=s&&j<e;if(x.solo)x.mute=false});commit()}
 });
 names.forEach((n,r)=>{
  const row=$('row'+r),seat=$('s'+r);
  row.querySelector('.name').onclick=()=>choose(r,true);
  for(const k of ['mute','solo'])row.querySelector('.'+k).onclick=()=>{
   checkpoint();const x=project.rows[r];x[k]=!x[k];if(x[k])x[k==='mute'?'solo':'mute']=false;
   if(k==='solo')project.mode='all';commit()
  };
  let drag;
  seat.onpointerdown=e=>{drag=[e.clientX,e.clientY,false];seat.setPointerCapture(e.pointerId)};
  seat.onpointermove=e=>{
   if(!drag)return;
   if(!drag[2]){if(Math.hypot(e.clientX-drag[0],e.clientY-drag[1])<6)return;checkpoint();drag[2]=true;choose(r)}
   const box=$('players').getBoundingClientRect(),a=project.rows[r];
   a.x=cap((e.clientX-box.left)*100/box.width,7,93);a.y=cap((e.clientY-box.top)*100/box.height,10,90);
   a.pan=(a.x-50)/50;if(project.mode==='melody'&&r===project.lead)project.soloPan=a.pan;a.send=(100-a.y)/120;place(r);inspect()
  };
  seat.onpointerup=()=>{if(drag?.[2])commit();else choose(r,true);drag=null};
  seat.onpointercancel=()=>{drag=null;commit()};
  seat.onclick=e=>{if(!e.detail)choose(r,true)}
 });
 $('hall').innerHTML=[0,1,2,3,4].map((j)=>'<ellipse cx="480" cy="413" rx="'+(142+j*130)+'" ry="'+(36+j*86)+'" fill="none" stroke="#c4bd94" stroke-opacity=".13" stroke-width="1.4"/>').join('')+Array.from({length:33},(_,i)=>'<path d="M480 420L'+(480+Math.tan((i-16)*.085)*460)+' -40" stroke="#c1cbbf" stroke-opacity=".034"/>').join('');
 $('lead').innerHTML=names.slice(0,13).map((n,i)=>'<option value="'+i+'">'+n+'</option>').join('');
 for(let i=-12;i<=12;i++)$('transpose').add(new Option(i?(i>0?'+':'')+i+' 半音':'原调',i))
}
function place(r){const a=project.rows[r];Object.assign($('s'+r).style,{left:a.x+'%',top:a.y+'%'})}
function choose(r,sound=false){
 const changed=track!==r;track=r;if(changed)selected=null;
 if(sound&&ready)Engine.preview(r,project.notes.find(q=>q.r===r)?.n??60);
 inspect();if(editing)drawRoll(changed)
}
function inspect(){
 names.forEach((n,r)=>{for(const id of ['s','row'])$(id+r).classList.toggle('active',r===track)});
 $('listen').textContent='▷ '+names[track];$('listen').style.color=color(track);
 for(const k of ['vol','pan','send']){const el=$(k);const solo=k==='pan'&&project.mode==='melody'&&track===project.lead;el.value=Math.round((solo?(project.soloPan??0):project.rows[track][k])*100);el.nextElementSibling.value=el.value}
}
function commit(refresh=true){
 cache=performanceNotes(project);
 names.forEach((_,r)=>{
  const x=project.rows[r],dim=!enabled(project,r)||project.mode==='melody'&&project.lead!==r;
  place(r);$('s'+r).classList.toggle('dim',dim);$('row'+r).classList.toggle('dim',dim);
  for(const k of ['mute','solo'])$('row'+r).querySelector('.'+k).classList.toggle('on',x[k])
 });
 groups.forEach(([s,e],i)=>$('g'+i).classList.toggle('on',project.rows.slice(s,e).every(x=>x.solo)));
 $('mode').value=project.mode;$('lead').hidden=project.mode!=='melody';$('lead').value=project.lead;
 $('tempo').value=project.bpm;$('transpose').value=project.transpose;$('volume').value=100*project.master;
 $('duration').textContent=seconds(project.end);$('loop').classList.toggle('on',!!project.loop);$('cancelLoop').hidden=!project.loop;
 $('undo').disabled=!undoList.length;$('redo').disabled=!redoList.length;
 document.querySelector('.title').firstChild.textContent=project.title+' ';document.querySelector('em').hidden=project.title!==SCORE.title;
 inspect();if(editing)drawRoll();if(ready&&refresh)Engine.refresh();
 try{localStorage.setItem(storeKey,JSON.stringify(project))}catch{notify('无法自动保存，请用工程菜单另存')}
}
function undo(src,dst){if(!src.length)return;dst.push(project);window.project=src.pop();selected=null;page=0;commit()}
$('undo').onclick=()=>undo(undoList,redoList);$('redo').onclick=()=>undo(redoList,undoList);
function resetMix(){project.rows.forEach(x=>x.mute=x.solo=false);project.mode='all'}
$('unmute').onclick=()=>{checkpoint();resetMix();commit()};
$('listen').onclick=()=>choose(track,true);
$('mode').onchange=e=>{checkpoint();resetMix();project.mode=e.target.value;commit()};
for(const k of ['lead','transpose','tempo'])$(k).onchange=e=>{
 checkpoint();project[k==='tempo'?'bpm':k]=k==='tempo'?cap(+e.target.value,60,160):+e.target.value;commit()
};
for(const k of ['vol','pan','send','volume']){
 const el=$(k);el.onpointerdown=checkpoint;el.oninput=()=>{
  const v=el.value/100;
  if(k==='volume')project.master=v;
  else if(k==='pan'&&project.mode==='melody'&&track===project.lead){project.soloPan=v;inspect()}
  else{const a=project.rows[track];a[k]=v;if(k==='pan')a.x=cap(50+v*50,7,93);inspect();place(track)}
  if(Engine.mixNow)Engine.mixNow()
 };el.onchange=()=>commit(false)
}
$('loop').onclick=()=>{project.loop=project.loop?null:[0,project.end];commit()};
$('cancelLoop').onclick=$('loop').onclick;
$('play').onclick=async()=>{if(!ready)return;if(Engine.playing())Engine.pause();else await Engine.play(Engine.position()>=project.end?0:Engine.position())};
$('home').onclick=()=>{Engine.pause();Engine.seek(0);pos=page=0;if(editing)drawRoll(true)};
function update(){
 const active=ready&&Engine.playing();pos=ready?Engine.position():0;
 $('play').textContent=active?'Ⅱ':'▶';$('play').setAttribute('aria-label',active?'暂停':'播放');
 $('now').textContent=seconds(pos);$('bar').textContent=mLabel(pos)+'  ·  '+project.beats+'/4';
 $('part').textContent=project.sections.filter(s=>s.beat<=pos).at(-1)?.name||'';
 const energy=names.map(()=>0);
 if(active)for(const q of cache){if(q.t>pos)break;if(q.t+q.d>pos)energy[q.r]=Math.max(energy[q.r],q.v*project.rows[q.r].vol)}
 energy.forEach((v,r)=>{
  const l=Math.ceil(v*9);if(l===lit[r])return;lit[r]=l;
  $('s'+r).classList.toggle('sounding',l>0);$('row'+r).querySelectorAll('b').forEach((b,i)=>b.classList.toggle('lit',i<l))
 });
 drawMap();if(editing&&(active||update.lastPos!==pos))drawRoll();update.lastPos=pos
}
