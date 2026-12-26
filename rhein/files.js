'use strict';
function modal(title,body){
 $('body').innerHTML='<h2>'+title+'</h2>'+body;$('modal').showModal()
}
function download(blob,name){
 const url=URL.createObjectURL(blob),a=document.createElement('a');a.download=name;a.href=url;a.click();setTimeout(()=>URL.revokeObjectURL(url),60000)
}
function json(p){return new Blob([JSON.stringify(p,null,2)],{type:'application/json'})}
function midi(p){
 const bytes=[],num=(n,k)=>Array.from({length:k},(_,i)=>(n>>>(8*(k-i-1)))&255);
 const vl=n=>{let out=[n&127];while(n>>=7)out.unshift(128|(n&127));return out};
 const ascii=s=>[...new TextEncoder().encode(s)];
 function chunk(name,arr){bytes.push(...ascii(name),...num(arr.length,4));for(let x of arr)bytes.push(x)}
 const from=p.loop?.[0]??0,to=p.loop?.[1]??p.end,all=performanceNotes(p),tick=t=>Math.round((t-from)*960);
 chunk('MThd',[0,1,0,17,3,192]);
 function write(events){
  const list=[];let prev=0;
  for(const [t,...data] of events.sort((a,b)=>a[0]-b[0])){list.push(...vl(t-prev),...data);prev=t}
  list.push(...vl(Math.max(0,tick(to)-prev)),255,47,0);chunk('MTrk',list)
 }
 write([[0,255,81,3,...num(Math.round(60000000/p.bpm),3)],[0,255,88,4,p.beats,2,24,8],...p.sections.filter(s=>s.beat>=from&&s.beat<to).map(s=>{let a=ascii(s.name);return [tick(s.beat),255,6,...vl(a.length),...a]})]);
 const programs=[71,71,71,68,72,73,70,60,60,56,56,57,58,0,0,0];
 names.forEach((name,r)=>{
  const ch=r>=13?9:r>=9?r+1:r;
  const title=ascii(name),events=[[0,255,3,...vl(title.length),...title]];
  if(ch!==9)events.push([0,192+ch,programs[r]],[0,176+ch,10,Math.round(63.5*(1+p.rows[r].pan))]);
  for(const q of all){
   if(q.r!==r||q.t>=to||q.t+q.d<=from)continue;
   const count=q.a==='roll'?Math.max(1,Math.round(q.d*7)):1;
   for(let i=0;i<count;i++){
    const t=q.t+i*q.d/count,d=q.d/count*(q.a==='short'?.51:q.a==='pizz'?.66:.98);
    if(t+d<=from||t>=to)continue;
    const a=tick(Math.max(t,from)),b=tick(Math.min(t+d,to));
    const v=cap(Math.round(q.v*127*p.rows[r].vol*p.master*1.4),0,127);
    if(v&&b>a)events.push([a,144+ch,q.n,v],[b,128+ch,q.n,0])
   }
  }
  write(events)
 });
 return new Blob([new Uint8Array(bytes)],{type:'audio/midi'})
}
function validate(p){
 const inRange=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b;
 const valid=p&&typeof p.title==='string'&&p.title.length<=64&&inRange(p.bpm,60,160)&&inRange(p.end,.5,2048)&&inRange(p.pickup,0,8)&&Number.isInteger(p.beats)&&inRange(p.beats,1,12)&&inRange(p.master,0,1)&&inRange(p.transpose,-12,12)&&Number.isInteger(p.transpose)&&['all','melody','brass','wood','back'].includes(p.mode)&&Number.isInteger(p.lead)&&inRange(p.lead,0,12)&&(!p.loop||(Array.isArray(p.loop)&&inRange(p.loop[0],0,p.end)&&inRange(p.loop[1],p.loop[0]+.125,p.end)))&&p.rows.length===16&&p.rows.every(x=>inRange(x.vol,0,1)&&inRange(x.pan,-1,1)&&inRange(x.send,0,1)&&inRange(x.x,0,100)&&inRange(x.y,0,100))&&p.sections.every(s=>inRange(s.beat,0,p.end)&&typeof s.name==='string')&&p.notes.length<40000&&p.notes.every(q=>inRange(q.r,0,15)&&Number.isInteger(q.r)&&inRange(q.n,0,127)&&Number.isInteger(q.n)&&inRange(q.v,0,1)&&inRange(q.t,0,p.end)&&inRange(q.d,.001,p.end-q.t+.0001)&&['back','lead','double'].includes(q.role));
 if(!valid)throw Error('工程数据格式不正确');return p
}
function loadProject(p){
 checkpoint();Engine.pause();window.project=p;Engine.seek(0);selected=null;page=0;commit();$('modal').close()
}
$('input').onchange=async e=>{
 try{if(e.target.files[0])loadProject(validate(JSON.parse(await e.target.files[0].text())))}
 catch{$('modal').close();notify('无法读取此工程，请选择本软件保存的 JSON 文件')}
 e.target.value=''
};
$('files').onclick=()=>{
 modal('工程与演奏','<p>修改会保留在此浏览器中。另存工程可保留乐谱、舞台位置与监听设置。恢复示范后可撤销。</p><button id="save">另存工程</button><button id="open">打开工程</button><button id="restore">恢复示范</button><p><label><input type="checkbox" id="metro">实时节拍器（不导出）</label></p><button id="new">新建空白工程</button><input id="length" type="number" min="1" max="128" value="16" style="width:56px"> 小节');
 $('metro').checked=project.metro;$('metro').onchange=e=>{project.metro=e.target.checked;commit()};
 $('save').onclick=()=>download(json(project),project.title+'.json');$('open').onclick=()=>$('input').click();
 $('restore').onclick=()=>loadProject(defaults());
 $('new').onclick=()=>{const p=defaults();Object.assign(p,{notes:[],title:'未命名乐曲',pickup:0,end:4*cap(Math.floor(+$('length').value),1,128),sections:[{beat:0,name:'开始'}]});loadProject(p);view(true)}
};
$('help').onclick=()=>modal('使用说明','<p>按空格播放或暂停，Esc 回到起点。点击舞台上的乐器试听，左右拖动调整声像，向后拖动增加混响。</p><p>M 静音，S 独听，可叠加选择。只听旋律时可换独奏乐器。切换监听模式会清除临时静音和独听。</p><p>在全曲总览中点击定位，拖动选区循环。音符编辑中点击空白新增伴奏音符，拖动移调或移动，拖动右端改变时值，右键删除。按住 Shift 拖选，再用 Ctrl+C、Ctrl+V 复制到播放头。Ctrl+Z 撤销，Ctrl+Y 重做。</p><p>乐谱底本为 约 1870 年 Johann André 版。使用 VSCO 2 CE 单音采样与独立编配，详见随附说明。</p>');
$('exp').onclick=()=>{
 modal('导出演奏','<label>监听<select id="mix"><option value="now">当前监听</option><option value="all">军乐全奏</option><option value="melody">只听旋律</option></select></label><label>范围<select id="scope"><option value="all">全曲</option>'+(project.loop?'<option value="loop">循环选区</option>':'')+'</select></label><p id="summary"></p><p>WAV 为 48 kHz / 24 位立体声，含自然尾音。MIDI 使用通用乐器映射，音色由播放器决定。</p><button class="primary" id="wav">导出 WAV</button><button id="midi">多轨 MIDI</button><span id="progress"></span>');
 const snap=()=>{
  const p=structuredClone(project);
  if($('mix').value!=='now'){p.mode=$('mix').value;p.rows.forEach(x=>x.mute=x.solo=false)}
  if($('scope').value==='all')p.loop=null;return p
 };
 function summary(){
  const p=snap(),rs=new Set(performanceNotes(p).filter(q=>p.rows[q.r].vol>0&&(!p.loop||q.t<p.loop[1]&&q.t+q.d>p.loop[0])).map(q=>q.r));
  $('summary').textContent=[...rs].sort((a,b)=>a-b).map(r=>names[r]).join('、')||'没有可导出的声部';
  $('wav').disabled=$('midi').disabled=!rs.size||!p.master
 }
 $('mix').onchange=$('scope').onchange=summary;summary();
 $('midi').onclick=()=>download(midi(snap()),project.title+'.mid');
 $('wav').onclick=async()=>{
  const p=snap(),button=$('wav'),progress=$('progress');button.disabled=true;
  try{const blob=await Engine.wav(v=>progress.textContent=Math.round(v*100)+'%',p);download(blob,p.title+'-'+p.mode+'.wav')}
  catch(e){progress.textContent='导出失败';console.error(e)}finally{button.disabled=false}
 }
};
try{const raw=localStorage.getItem(storeKey);if(raw)window.project=validate(JSON.parse(raw))}catch{}
build();commit(false);update();setInterval(update,50);
Engine.init(v=>$('status').textContent='载入音色 '+Math.floor(v*100)+'%').then(()=>{
 ready=true;$('play').disabled=false;const missing=Engine.missing();
 $('status').textContent=missing.length?missing.length+' 轨使用合成音色':'●  音色就绪';$('status').title=missing.map(i=>names[i]).join('、')
}).catch(e=>{$('status').textContent='音色加载异常';console.error(e)});

$('history').onclick=()=>modal('守望莱茵 · 军乐改编','<p>旋律取自 Karl Wilhelm 1854 年的歌曲。依据约 1870 年 Johann André 出版的 C 大调声乐与钢琴谱（版号 10645）录入，保留谱内旋律与收束，去除人声。</p><p>参照 1860 年普鲁士军乐编制及同时代步兵团的管乐配置，缩为 16 轨。单簧管分三声部，圆号与小号各两部。巴松管、长号与大号分担低音，军鼓、大鼓、对镲标记步点。</p><p>本次配器为新编，未使用历史军乐录音。音色来自 VSCO 2 CE 现代乐器单音采样。可用上方的“只听旋律”听清原曲。</p>');
