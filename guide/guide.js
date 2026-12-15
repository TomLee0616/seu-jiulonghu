const PRELOAD='../media/jiulonghu.mp4';
'use strict';
const el=id=>document.getElementById(id);
const locs=[...document.querySelectorAll('.loc')];
const shot=el('shot'), film=el('film'), scrub=el('scrub'), list=el('list');
const places=DATA.cues; const trace=DATA.trace;
const zero=n=>String(n).padStart(2,'0');
const fmt=s=>zero(Math.floor(s/60))+':'+zero(Math.floor(s%60));
const clamp=(x,a,b)=>Math.min(Math.max(x,a),b);
const start=i=>i===0?0:places[i].in/24;
let t=0, live=false, run=false, prev=performance.now(),speed=1, at=-1, blob='',employ=false;
let zoom=1,cx=960,cy=780,drag=null,didDrag=false,manualUntil=0,token=0;
const plan=el('plan'), frame=el('map');
function moveBounds(){
 const w=1920/zoom,h=1560/zoom;
 cx=clamp(cx,w/2,1920-w/2);cy=clamp(cy,h/2,1560-h/2);
 plan.setAttribute('viewBox',[cx-w/2,cy-h/2,w,h].join(' '));
 plan.classList.toggle('zoom',zoom>1);plan.classList.remove('drag');
}
function scale(f,x,y){
 let z=clamp(zoom*f,1,5);
 if(x!==undefined){cx=x+(cx-x)*zoom/z;cy=y+(cy-y)*zoom/z}
 zoom=z;moveBounds();
}
function coords(e){return new DOMPoint(e.clientX,e.clientY).matrixTransform(plan.getScreenCTM().inverse())}
el('plusBtn').onclick=()=>scale(1.48);
el('minusBtn').onclick=()=>scale(1/1.48);
el('scaleBtn').onclick=()=>{zoom=1;moveBounds()};
plan.addEventListener('wheel',e=>{
 if(!e.ctrlKey&&!e.metaKey)return;
 e.preventDefault();let p=coords(e);scale(Math.exp(-e.deltaY*.003),p.x,p.y);
},{passive:false});
plan.addEventListener('pointerdown',e=>{
 didDrag=false;if(e.button!==0||zoom<=1)return;
 drag={x:e.clientX,y:e.clientY,cx,cy,ratio:1/plan.getScreenCTM().a,id:e.pointerId};
});
plan.addEventListener('pointermove',e=>{
 if(!drag||e.pointerId!==drag.id)return;
 let dx=e.clientX-drag.x,dy=e.clientY-drag.y;
 if(!didDrag&&Math.hypot(dx,dy)<4)return;
 if(!didDrag)plan.setPointerCapture(e.pointerId);
 didDrag=true;cx=drag.cx-dx*drag.ratio;cy=drag.cy-dy*drag.ratio;moveBounds();plan.classList.add('drag');
});
function endDrag(){drag=null;plan.classList.remove('drag')}
window.addEventListener('pointerup',endDrag);
window.addEventListener('pointercancel',endDrag);
plan.addEventListener('pointerover',e=>{
 const block=e.target.closest('.block');
 if(block&&!didDrag&&e.pointerType!=='touch'){
  el('info').textContent=block.querySelector('title').textContent;el('info').classList.add('visible')
 }else el('info').classList.remove('visible')
});
plan.addEventListener('pointerleave',()=>el('info').classList.remove('visible'));
const cards=places.map((q,i)=>{
 const a=document.createElement('button');a.className='row'+(i>=45?' arrival':'');
 const n=document.createElement('em'),text=document.createElement('span'),en=document.createElement('small'),clock=document.createElement('time');
 n.textContent=i<45?zero(i+1):'◇';text.textContent=q.cn;en.textContent=q.en;clock.textContent=fmt(start(i));
 text.append(en);a.append(n,text,clock);
 a.onclick=()=>go(i);list.appendChild(a);return a;
});
for(let i=0;i<locs.length;i++){
 const node=locs[i];
 node.addEventListener('click',()=>{if(!didDrag)go(i)});
 node.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();go(i)}});
}
list.addEventListener('wheel',()=>manualUntil=performance.now()+3600,{passive:true});
list.addEventListener('touchmove',()=>manualUntil=performance.now()+3600,{passive:true});
const empty=document.createElement('p');empty.textContent='未找到地点，请尝试地名中的一个词。';empty.style='font-size:13px;margin:15px 0';empty.hidden=true;list.append(empty);
function filter(){
 const v=el('query').value.trim().toLowerCase();let count=0;
 cards.forEach((a,i)=>{
  let q=places[i],ok=(!v||(q.cn+' '+q.en+' '+(i<45?zero(q.id):'')).toLowerCase().includes(v));
  a.style.display=ok?'grid':'none';if(ok)++count;
 });empty.hidden=!!count;list.scrollTop=0;
}
el('query').oninput=filter;
function centerOn(ix,force){
 if(!force&&(performance.now()<manualUntil||el('query').value))return;
 const bar=cards[ix];if(!bar||bar.style.display==='none')return;
 const r=bar.getBoundingClientRect(),p=list.getBoundingClientRect();
 if(r.bottom>p.bottom-1||r.top<p.top+1)list.scrollTop+=r.top-p.top-(p.height-r.height)/2;
}
function active(ix){
 if(at===ix)return;
 if(at>=0){cards[at].classList.remove('active');cards[at].removeAttribute('aria-current');locs[Math.min(at,44)].classList.remove('now')}
 at=ix;const q=places[at];
 el('title').textContent=q.cn;el('en').textContent=q.en;
 el('num').textContent=at<45?zero(at+1):'◇';cards[at].classList.add('active');cards[at].setAttribute('aria-current','step');
 locs[Math.min(at,44)].classList.add('now');
 if(!live){shot.src=IMAGES[ix];shot.alt=q.cn}
 if(el('large').open)setBig();
 centerOn(ix,false);
}
function redraw(){
 let i=places.length-1;while(i>0&&t<start(i))--i;
 active(i);
 let f=Math.min(trace.length-1,Math.max(0,Math.round(24*t)));
 let [x,y,z,h,m]=trace[f];
 const n=Math.min(i,44),p=places[n];
 el('rider').setAttribute('transform','translate('+x+' '+y+') rotate('+h+')');
 el('eyelink').setAttribute('d','M'+x+' '+y+'L'+(p.x+790)+' '+(689-p.y));
 el('km').textContent=(m/1000).toFixed(2);
 el('height').textContent=z.toFixed(1);el('nowtime').textContent=fmt(t);
 el('needle').style.left='calc('+t/168*100+'% - 1px)';scrub.value=t;
 scrub.setAttribute('aria-valuetext',fmt(t)+' '+places[i].cn);
}
function setT(v){
 t=clamp(v,0,168);if(live&&Math.abs(film.currentTime-t)>.013){film.currentTime=Math.min(film.duration,t)}
 redraw();prev=performance.now();
}
function go(i){
 i=clamp(i,0,cards.length-1);let q=places[i];
 setT(start(i)+(i===0?0:i<45?.35:.18));
 if(zoom>1){cx=790+q.x;cy=689-q.y;moveBounds()}
 centerOn(i,true);
}
function state(v){
 if(v===run)return;run=v;prev=performance.now();
 el('playIcon').setAttribute('href',run?'#pausei':'#playi');
 el('play').setAttribute('aria-label',run?'暂停':'播放');
 if(token)cancelAnimationFrame(token);token=run?requestAnimationFrame(tick):0;
}
function tick(now){
 if(!run)return;
 if(live)t=clamp(film.currentTime,0,168);
 else t=clamp(t+(now-prev)*.001*speed,0,168);
 redraw();prev=now;
 if(t>=167.999){state(false);return}
 token=requestAnimationFrame(tick);
}
async function toggle(){
 if(!run&&t>=167.93)setT(0);
 if(live){
  if(film.paused){try{await film.play()}catch{state(false);say('请点选影片中的播放按钮。')}}else film.pause()
 }else state(!run)
}
el('play').onclick=toggle;el('back').onclick=()=>go(at<=0?0:at-1);el('ahead').onclick=()=>go(at+1);
scrub.oninput=()=>setT(+scrub.value);
el('rate').onclick=()=>{
 speed=({1:1.5,1.5:2,2:.5,.5:1})[speed];
 el('rate').textContent=speed+'×';film.playbackRate=speed;
};
function say(message){el('status').textContent=message;el('status').classList.toggle('on',!!message)}
function standalone(message=''){
 el('switchMedia').textContent='在线影片';
 live=false;state(false);el('hero').classList.remove('live');document.querySelector('.sidebar').classList.remove('attached');
 el('fileName').textContent='载入本地影片';say(message);shot.src=IMAGES[Math.max(0,at)];shot.alt=places[Math.max(0,at)].cn;
 el('help').textContent='播放路线导览，或载入本地 MP4 同步观看。视频留在本机。';
}
function attach(url,local){
 state(false);if(live)film.pause();live=false;employ=local;
 if(blob){URL.revokeObjectURL(blob);blob=''}
 if(local)blob=url;film.src=url;film.load();
}
film.addEventListener('loadedmetadata',()=>{
 if(!Number.isFinite(film.duration)||Math.abs(film.duration-168)>.27){
  film.pause();standalone('请选择本片 2 分 48 秒的 MP4 文件。');film.removeAttribute('src');film.load();return
 }
 el('switchMedia').textContent='切换选帧';live=true;say('');film.playbackRate=speed;
 el('hero').classList.add('live');document.querySelector('.sidebar').classList.add('attached');
 el('fileName').textContent=employ?'更换本地影片':'载入本地影片';el('help').textContent=(employ?'本地影片已同步。':'影片已同步。')+'点选地标跳转，或拖动高度曲线定位。';
 setT(t);
});
film.addEventListener('play',()=>{if(live)state(true)});
film.addEventListener('pause',()=>{if(live){state(false);t=film.currentTime;redraw()}});
film.addEventListener('ended',()=>{if(live){t=168;redraw();state(false)}});
film.addEventListener('seeked',()=>{if(live&&!run){t=clamp(film.currentTime,0,168);redraw()}});
film.addEventListener('error',()=>{if(film.hasAttribute('src'))standalone('未能打开影片。仍可使用地图与选帧导览。')});
el('switchMedia').onclick=()=>{
 if(!live){attach(PRELOAD,false);return}
 film.pause();
 standalone();
 film.removeAttribute('src');
 film.load();
 if(blob){URL.revokeObjectURL(blob);blob=''}
};
el('fileBtn').onclick=()=>el('fileInput').click();
el('fileInput').onchange=e=>{
 const file=e.target.files[0];if(file)attach(URL.createObjectURL(file),true);e.target.value='';
};
document.addEventListener('dragover',e=>{e.preventDefault()});
document.addEventListener('drop',e=>{e.preventDefault();const f=e.dataTransfer.files[0];if(f&&/\.mp4$/i.test(f.name))attach(URL.createObjectURL(f),true)});
function setBig(){
 el('big').src=IMAGES[at];el('big').alt=places[at].cn;el('biglabel').textContent=places[at].cn;
}
el('expand').onclick=()=>{state(false);setBig();el('large').showModal()};
el('photoBack').onclick=()=>go(at-1);el('photoNext').onclick=()=>go(at+1);
el('openNotes').onclick=()=>{if(live)film.pause();else state(false);el('notes').showModal()};
document.querySelectorAll('dialog').forEach(d=>{
 d.querySelector('.close').onclick=()=>d.close();
 d.addEventListener('click',e=>{if(e.target!==d)return;let r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()});
});
document.addEventListener('keydown',e=>{
 if(el('notes').open||e.altKey||e.ctrlKey||e.metaKey||['INPUT','VIDEO'].includes(e.target.tagName))return;
 if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();go(at+(e.key==='ArrowRight'?1:-1))}
 else if(e.key===' '&&!el('large').open&&e.target.tagName!=='BUTTON'){e.preventDefault();toggle()}
});
window.addEventListener('beforeunload',()=>{if(blob)URL.revokeObjectURL(blob)});
film.poster=IMAGES[0];redraw();if(PRELOAD&&location.protocol.startsWith('http'))attach(PRELOAD,false);
