'use strict';
let page=0,follow=true,drawDrag=null,selection=[],clipboard=[],loopDrag=null;
const pitch=n=>['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'][n%12]+(Math.floor(n/12)-1);
function surface(id){
 const el=$(id),w=el.clientWidth,h=el.clientHeight,d=devicePixelRatio||1;
 if(el.width!==Math.round(w*d)||el.height!==Math.round(h*d)){el.width=Math.round(w*d);el.height=Math.round(h*d)}
 const g=el.getContext('2d');g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,w,h);
 return [g,w,h]
}
function drawMap(){
 const [g,w,h]=surface('map'),x=t=>9+t/project.end*(w-18),dy=(h-29)/16;
 g.font='11px Consolas, Microsoft YaHei';
 let end=-1;
 for(const s of project.sections){
  g.fillStyle='#3d454a';g.fillRect(x(s.beat),20,1,h-22);
  if(x(s.beat)>end&&x(s.beat)<w-30){g.fillStyle='#a9b8c3';g.fillText(s.name,x(s.beat)+1,15);end=x(s.beat)+g.measureText(s.name).width+12}
 }
 for(const q of project.notes){
  g.globalAlpha=(enabled(project,q.r)?.45:.12)+.3*q.v;g.fillStyle=color(q.r);
  g.fillRect(x(q.t),22+q.r*dy,Math.max(1,x(q.d)-9-.5),dy-1.4)
 }
 g.globalAlpha=1;
 let loop=loopDrag||project.loop;
 if(loop){g.fillStyle='#fbd88d22';g.fillRect(x(loop[0]),0,x(loop[1])-x(loop[0]),h);g.strokeStyle='#ffd282';g.strokeRect(x(loop[0]),1,x(loop[1])-x(loop[0]),h-2)}
 g.fillStyle='#fff';g.fillRect(x(pos),0,2,h);g.beginPath();g.moveTo(x(pos)-5,0);g.lineTo(x(pos)+7,0);g.lineTo(x(pos)+1,7);g.fill()
}
const timeAt=e=>cap((e.offsetX-9)/($('map').clientWidth-18)*project.end,0,project.end);
let startAt=null;
$('map').onpointerdown=e=>{startAt=timeAt(e);$('map').setPointerCapture(e.pointerId)};
$('map').onpointermove=e=>{
 if(startAt===null)return;let t=timeAt(e);
 loopDrag=Math.abs(t-startAt)>1?[Math.floor(Math.min(startAt,t)),Math.ceil(Math.max(startAt,t))]:null
};
$('map').onpointercancel=()=>{loopDrag=null;startAt=null};
$('map').onpointerup=e=>{
 const dest=loopDrag?loopDrag[0]:timeAt(e);
 if(loopDrag){project.loop=loopDrag;commit()}else if(project.loop&&(dest<project.loop[0]||dest>=project.loop[1])){project.loop=null;commit()}
 startAt=null;loopDrag=null;Engine.seek(dest);page=pageAt(dest);if(editing)drawRoll(true)
};
const lineH=15,topN=108,bottomN=20,keyW=40;
const span=()=>+$('bars').value*project.beats;
const pageAt=t=>t<project.pickup+span()?0:project.pickup+Math.floor((Math.min(project.end-.001,t)-project.pickup)/span())*span();
function view(editor){
 editing=editor;$('editor').hidden=!editor;$('stage').hidden=editor;
 $('viewStage').classList.toggle('on',!editor);$('viewRoll').classList.toggle('on',editor);
 if(editor){pos=Engine.position();page=pageAt(pos);drawRoll(true)}
}
$('viewStage').onclick=()=>view(false);$('viewRoll').onclick=()=>view(true);
function setFollow(v){follow=v;$('follow').classList.toggle('on',v)}
$('follow').onclick=()=>setFollow(!follow);
function skip(d){
 setFollow(false);const dest=page===0&&d===1?project.pickup+span():page+span()*d;
 if(dest<project.end)page=Math.max(0,dest<=project.pickup?0:dest);drawRoll(true)
}
$('prev').onclick=()=>skip(-1);$('next').onclick=()=>skip(1);
$('bars').onchange=()=>{page=pageAt(pos);drawRoll(true)};$('snap').onchange=()=>drawRoll();
const extent=()=>span()+(page===0?project.pickup:0);
function drawRoll(center=false){
 if(!editing)return;
 if(follow&&Engine.playing()&&(pos<page||pos>=page+extent())){page=pageAt(pos);center=true}
 const el=$('roll');el.style.height=lineH*(topN-bottomN+1)+'px';
 const [g,w,h]=surface('roll'),dx=(w-keyW)/extent(),x=t=>keyW+(t-page)*dx,y=n=>(topN-n)*lineH;
 g.font='11px Consolas';g.fillStyle='#131a21';g.fillRect(0,0,w,h);
 for(let i=bottomN;i<=topN;i++){
  const black=[1,3,6,8,10].includes(i%12);
  g.fillStyle=black?'#19232b':'#212e36';g.fillRect(keyW,y(i),w,lineH-1);
  g.fillStyle=black?'#10151c':'#b7c6cb';g.fillRect(0,y(i),keyW-1,lineH-1);
  g.fillStyle=black?'#ccd3db':'#162028';g.fillText(pitch(i),6,y(i)+11)
 }
 const grid=+$('snap').value||1;
 for(let i=page;i<page+extent();i+=grid){
  const bar=Math.abs((i-project.pickup)/project.beats-Math.round((i-project.pickup)/project.beats))<.001;
  g.fillStyle=bar?'#acb4bb88':Math.abs(i-Math.round(i))<.01?'#ffffff30':'#ffffff0c';g.fillRect(x(i),0,1,h)
 }
 const visible=project.notes.filter(q=>q.r===track&&q.t<page+extent()&&q.t+q.d>page);
 for(const q of visible){
  const a=Math.max(keyW,x(q.t)),b=Math.min(x(q.t+q.d),w);
  g.fillStyle=color(track);g.globalAlpha=.4+.6*q.v;g.fillRect(a,y(q.n)+1,Math.max(2,b-a-1),lineH-2);g.globalAlpha=1;
  if(selected===q||selection.includes(q)){g.strokeStyle='white';g.lineWidth=2;g.strokeRect(a,y(q.n)+1,b-a,lineH-2)}
  if(b-a>29){g.fillStyle='#141d24';g.fillText(pitch(q.n),a+3,y(q.n)+11)}
 }
 if(drawDrag?.box){let {startX,startY,endX,endY}=drawDrag;g.fillStyle='#fff3';g.fillRect(startX,startY,endX-startX,endY-startY)}
 if(pos>=page){g.fillStyle='#fff';g.fillRect(x(pos),0,2,h)}
 if(center){
  const nn=(visible.length?visible:project.notes.filter(q=>q.r===track)).map(q=>q.n);
  const v=nn.length?(Math.min(...nn)+Math.max(...nn))/2:60;
  $('notes').scrollTop=y(v)-$('notes').clientHeight/2
 }
 $('range').textContent=(page===0&&project.pickup?'弱起 + ':'')+Math.max(1,measure(page))+' – '+measure(Math.min(project.end,page+extent())-.01)+' 小节';
 if(!selected||!project.notes.includes(selected)||selected.r!==track){selected=null;selection=[]}
 $('noteLabel').textContent=selected?pitch(selected.n)+' · '+(+selected.d.toFixed(3))+' 拍':'点格添加音符';
 for(const k of ['vel','art','role','remove'])$(k).disabled=!selected;
 if(selected){$('vel').value=selected.v*100;$('art').value=selected.a;$('role').value=selected.role}
}
function cursor(e){
 const dx=($('roll').clientWidth-keyW)/extent(),t=page+(e.offsetX-keyW)/dx,n=topN-Math.floor(e.offsetY/lineH);
 return {t,n,dx}
}
function snap(n){const g=+$('snap').value||1/960;return Math.round(Math.round(n/g)*g*960)/960}
const hit=(t,n)=>project.notes.find(q=>q.r===track&&q.n===n&&q.t<=t&&q.t+q.d>t);
$('roll').onpointerdown=e=>{
 if(e.button)return;const {t,n,dx}=cursor(e);
 if(e.offsetX<keyW){Engine.preview(track,n);return}
 if(t>=project.end)return;setFollow(false);$('roll').setPointerCapture(e.pointerId);
 if(e.shiftKey){drawDrag={box:true,startX:e.offsetX,startY:e.offsetY,endX:e.offsetX,endY:e.offsetY,t,n};return}
 let q=hit(t,n),add=!q;
 checkpoint();
 if(add){const begin=cap(snap(t),0,project.end-.125);q={r:track,t:begin,n,d:Math.min(+$('snap').value||.5,project.end-begin),a:'long',v:.75,role:'back'};project.notes.push(q)}
 selected=q;selection=[q];drawDrag={t,n,orig:{...q},resize:add||((q.t+q.d-t)*dx<Math.min(8,q.d*dx*.33))};
 drawRoll()
};
$('roll').onpointermove=e=>{
 const {t,n,dx}=cursor(e),d=drawDrag;
 if(!d){const a=hit(t,n);$('roll').style.cursor=a?(a.t+a.d-t)*dx<Math.min(8,a.d*dx*.33)?'ew-resize':'move':'crosshair';return}
 if(d.box){d.endX=e.offsetX;d.endY=e.offsetY;selection=project.notes.filter(q=>q.r===track&&q.t<Math.max(t,d.t)&&q.t+q.d>Math.min(t,d.t)&&q.n>=Math.min(n,d.n)&&q.n<=Math.max(n,d.n));selected=selection[0];drawRoll();return}
 if(d.resize)selected.d=cap(d.orig.d+snap(t-d.t),1/32,project.end-selected.t);
 else{selected.t=cap(d.orig.t+snap(t-d.t),0,project.end-selected.d);selected.n=cap(d.orig.n+n-d.n,bottomN,topN)}
 drawRoll()
};
$('roll').onpointerup=$('roll').onpointercancel=()=>{
 if(!drawDrag)return;
 if(!drawDrag.box&&selected&&!Engine.playing())Engine.preview(track,selected.n,selected.a);
 drawDrag=null;commit()
};
$('roll').oncontextmenu=e=>{e.preventDefault();const {t,n}=cursor(e);const q=hit(t,n);if(q){selected=q;selection=[q];removeNotes()}};
function removeNotes(){if(!selected)return;checkpoint();project.notes=project.notes.filter(q=>!selection.includes(q));selected=null;selection=[];commit()}
$('remove').onclick=removeNotes;
for(const [k,attr] of [['vel','v'],['art','a'],['role','role']])$(k).onchange=e=>{
 if(!selected)return;checkpoint();selection.forEach(q=>q[attr]=k==='vel'?e.target.value/100:e.target.value);commit()
};
document.onkeydown=e=>{
 if($('modal').open||e.target.matches('input,select,textarea'))return;
 if(e.code==='Space'){e.preventDefault();if(!e.repeat)$('play').click()}
 if(e.code==='Escape')$('home').click();
 const ctrl=e.ctrlKey||e.metaKey;
 if(ctrl&&e.code==='KeyZ'){e.preventDefault();$(e.shiftKey?'redo':'undo').click()}
 if(ctrl&&e.code==='KeyY')$('redo').click();
 if(!editing)return;
 if(e.code==='Delete')removeNotes();
 if(ctrl&&e.code==='KeyC'&&selected){clipboard=structuredClone(selection);notify('已复制 '+clipboard.length+' 个音符')}
 if(ctrl&&e.code==='KeyV'&&clipboard.length){
  checkpoint();const start=Math.min(...clipboard.map(q=>q.t));
  selection=clipboard.map(q=>({...q,t:q.t-start+snap(pos),r:track})).filter(q=>q.t+q.d<=project.end);
  project.notes.push(...selection);selected=selection[0];page=pageAt(pos);commit();drawRoll(true)
 }
};
