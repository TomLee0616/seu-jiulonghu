'use strict';
const $=id=>document.getElementById(id);
const many=s=>Array.from(document.querySelectorAll(s));
const icons={
 orbit:'<ellipse cx="12" cy="12" rx="10" ry="5" transform="rotate(-33 12 12)"/><circle cx="12" cy="12" r="3.2"/><path d="M17 18l1.5-4 3.4 1.5"/>',
 ride:'<path d="M2 3v5m0-5h5m10 0h5v5M2 16v5h5m10 0h5v-5M5 17l5-9h4l5 9M8 13h8M8.8 10.3h6.4"/>',
 car:'<path d="M3 17h17l1-8-6 2-1 3H9l-1-8H4L3 17Z"/><circle cx="7" cy="19" r="2"/><circle cx="17" cy="19" r="2"/><path d="M6 9h6l1-5"/>',
 index:'<path d="M8.5 6h12M8.5 12h12M8.5 18h12M3 6h1M3 12h1M3 18h1" stroke-width="2"/>',
 sun:'<circle cx="12" cy="12" r="4.65"/><path d="M12 1v2m0 18v2M1 12h2m18 0h2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4"/>',
 help:'<circle cx="12" cy="12" r="9.5"/><path d="M8.8 9a3.24 3 0 1 1 5 2.6c-1 .6-1.8 1.1-1.8 2.4m0 3h.01" stroke-width="1.9"/>',
 close:'<path d="M5 5l14 14M19 5 5 19"/>',
 plus:'<path d="M4 12h16M12 4v16"/>',minus:'<path d="M4 12h16"/>',
 frame:'<path d="M4 9V4h5M15 4h5v5m0 6v5h-5m-6 0H4v-5"/><path d="M9 9h6v6H9Z"/>',
 pin:'<path d="M12 22C9 18.4 4.6 13.9 4.6 9A7.4 7.4 0 0 1 19.4 9c0 4.9-4.4 9.4-7.4 13Z"/><circle cx="12" cy="9" r="2.66"/>',
 route:'<path d="M8 18h9a3 3 0 0 0 0-6H7a3 3 0 1 1 0-6h9"/><circle cx="5.5" cy="18" r="2.5"/><circle cx="18.5" cy="6" r="2.5"/>',
 focus:'<path d="M3 7V4h4m10 0h4v3M3 17v3h4m10 0h4v-3"/><circle cx="12" cy="12" r="4.7"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
 go:'<path d="M3 12h17M14 5l7 7-7 7" stroke-width="1.85"/>',
 play:'<path d="M6 4.8q0-1.9 1.8-.84l12.04 7.05q1.58.99 0 1.98L7.8 20q-1.8 1.1-1.8-.83Z" fill="currentColor" stroke="none"/>',
 pause:'<path fill="currentColor" d="M6 4h3.4v16H6zM14.6 4H18v16h-3.4z" stroke="none"/>',
 prev:'<path d="M5 5v14m14-13L9.5 12 19 18z" stroke-width="2" fill="currentColor"/>',
 next:'<path d="M19 5v14M5 6l9.5 6L5 18z" stroke-width="2" fill="currentColor"/>',
 mute:'<path d="M2 9h4l5-4v14l-5-4H2ZM16 9l6 6M16 15l6-6"/>',
 sound:'<path d="M2 9h4l5-4v14l-5-4H2Zm13-1q4 4 0 8m3-11q7 7 0 14"/>',
 eye:'<path d="M2 12C6 3 18 3 22 12c-4 9-16 9-20 0Z"/><circle cx="12" cy="12" r="3"/>',
 full:'<path d="M8 3H3v5m13-5h5v5m0 8v5h-5m-8 0H3v-5"/>',
 restore:'<path d="M3 8h5V3m13 5h-5V3M3 16h5v5m13-5h-5v5"/>',
 search:'<circle cx="10.3" cy="10.3" r="7.2"/><path d="m15.9 15.9 5 5"/>',
 swap:'<path d="M4 6h16l-4-4M20 18H4l4 4M4 6v5m16 7v-5"/>'
};
const ico=id=>'<svg class="ico" aria-hidden="true" viewBox="0 0 24 24">'+icons[id]+'</svg>';
const decorate=(elm,name,txt='')=>{elm.innerHTML=ico(name);if(txt)elm.append(document.createTextNode(txt))};
many('[data-icon]').forEach(e=>e.insertAdjacentHTML('afterbegin',ico(e.dataset.icon)));
const stage=$('stage'),audio=$('score'),directory=$('directory'),scrub=$('scrub');
const places=CFG.cues,buildings=CFG.features,byKey=new Map(buildings.map(o=>[o.mesh,o]));
const setFlag=(e,on)=>e.setAttribute('aria-pressed',on?'true':'false');
const zeros=n=>String(n).padStart(2,'0'),format=t=>zeros(Math.floor(t/60))+':'+zeros(Math.floor(t%60));

const tStart=i=>i<1?0:places[i].in/24;
const atId=t=>{let a=0;for(let i=0;i<places.length;i++){if(t<tStart(i))break;a=i;}return a};
const stamp=()=>performance.now();
let engine,ready=false,mode=0,playback=false,now=0,rate=1,soundOn=false;
let timeBase=0,stopId=-1,freeName=-1,obj=null,hot=true,front=true,showMap=false,pins=true;
let aboard=false,orbit,zoomRide=1,activeKey='',tab=0,lastNotice=0,pending=0,when=0,valid=false;
let interactive=false,busy=false,sync=null,spinTimer=0,renderedOnce=false;
let dragging=false,slide=false,req=0,qualityDue=0,renderStart=0;
let lastView=null,hadError=false,goodTime=0;
const rateChoices=[1,1.5,2,.25,.5,.75];
const maxSec=168;
const labels=new Map();
function announce(s){
 $('notification').textContent=s;$('notification').hidden=false;clearTimeout(lastNotice);
 lastNotice=setTimeout(()=>$('notification').hidden=true,2550);
}
function loadingFailure(error){
 hadError=true;console.warn('WebGL',error);$('start').hidden=false;$('start').classList.remove('done');
 $('loadbar').hidden=true;$('retry').hidden=false;
 $('statusMsg').textContent='未能载入三维场景。请检查网络，使用支持 WebGL 2 的浏览器并启用图形加速，或前往路线导览观看影片。';
}
$('retry').onclick=()=>location.reload();
// Landmark framing, in metres, always in the same local campus frame as the scene.
const views={
 1:[39,11,3,16],2:[176,24,13,-27],3:[324,39,12,8],4:[415,35,6,21],5:[254,34,4,-12],
 6:[249,14,12,21],7:[249,32,12,-26],8:[150,33,2,34],9:[228,22,12,-25],
 10:[394,25,6,17],11:[159,24,12,18],12:[264,28,14,118],13:[336,33,6,18],
 14:[445,47,10,-24],15:[277,42,3,22],16:[232,28,18,-24],17:[323,33,23,34],
 18:[149,27,13,-157],19:[155,28,13,158],20:[186,31,9,18],21:[406,39,10,25],22:[286,40,3,-27],
 23:[152,27,5,78],24:[252,28,14,-29],25:[165,25,11,-19],26:[164,22,13,23],27:[355,40,13,26],
 28:[153,25,11,161],29:[211,32,12,20],30:[169,27,9,24],31:[296,47,4,26],32:[380,39,14,146],
 33:[381,33,13,32],34:[82,16,6,-159],35:[245,27,24,-36],36:[196,24,23,-27],
 37:[64,15,7,24],38:[204,25,11,-17],39:[189,30,8,168],40:[174,24,9,24],
 41:[161,25,10,23],42:[166,30,10,23],43:[190,18,31,25],44:[229,24,29,109],
 45:[179,17,31,157],46:[30,2,6,179],47:[12,1,3,180],48:[9,1,3,180]
};
function pose(x,y,z,range,pitch=27,azimuth=25,angle=59){
 return {target:[x,y,z],range,pitch:pitch*rad,azimuth:azimuth*rad,angle};
}
function overview(){
 orbit=pose(139,-68,5,2110,35,9,62);
}
function framePlace(index){
 const q=places[index],[range,pitch,z,a]=views[q.id];
 orbit=pose(q.x,q.y,z,range,pitch,a,q.id===1?55:59);
 if(q.id===1)orbit.target[1]=-741;

 if(q.id===23)orbit.target[0]=1005;
 if(q.id===34)orbit.target[1]=613;
}
function fieldFit(field,aspect,free){
 const fill=free?Math.max(1,Math.min(1.495,aspect/1.72)):Math.max(1,Math.min(1.42,aspect/1.7778));
 return 2*Math.atan(Math.tan(field*rad/2)*fill)/rad;
}
function makeView(){
 const aspect=innerWidth/Math.max(1,innerHeight);
 if(mode===0){
  const {target:T,range:r,pitch:p,azimuth:a,angle:deg}=orbit;
  const distance=r*(!aboard&&aspect<.83&&r>400?1.07:1);
  const sided=Math.cos(p)*distance;
  const eye=plus(T,[Math.sin(a)*sided,-Math.cos(a)*sided,Math.sin(p)*distance]);
  eye[2]=Math.max(eye[2],1.44);
  return diagonal(eye,T,fieldFit(deg,aspect,true),0,limit(distance*.004,.115,5.1));
 }
 const pose=mode===1?engine.pov:engine.chase(front);
 return {...pose,field:limit(fieldFit(pose.field,aspect,false)*zoomRide,22,120)};
}
// Prefer the curated front elevation where the tour has a dedicated stop.
const featureStops={9:1,10:23,11:2,12:6,15:7,16:16,17:17,18:12,19:33,20:21,23:28,39:26,46:25,52:19,54:18,56:20,60:20,67:9,69:42,70:9,71:41,76:38,77:9,78:41,81:11,188:35,189:36,202:37,203:24,205:29,206:29,209:45,210:43,211:44,212:44,213:46,252:45,253:13};
function frameObject(o){
 const d=Math.max(29,Math.sqrt(o.width*o.width+o.depth*o.depth)*1.21,o.maxZ*2.28);
 orbit=pose(o.x,o.y,Math.max(2.5,o.maxZ*.41),d,27,21);
 const preset=CFG.angles[o.mesh];
 if(preset){
  const [range,pitch,angle,z]=preset;
  orbit=pose(o.x,o.y,z,range,pitch,angle);
 }
 if([9,11,12,23,52,54,81,188,189,202,203,209,210].includes(o.mesh))framePlace(featureStops[o.mesh]-1);
 if(o.mesh===10)orbit=pose(1017,-126,5,78,18,84);
 if(o.mesh===213)orbit=pose(409.9,346,5.1,26,4,176,61);
 if(o.mesh===252)orbit=pose(454,323,1.6,36,37,114);
 if(o.mesh===253)orbit=pose(-688,-134,3,44,19,-69);
}
function selectRailView(){
 if(!obj||!CFG.seats[obj.mesh])return;
 pause();const [frame,x,y,z,angle]=CFG.seats[obj.mesh];
 now=frame/24;engine.setTime(now);
 const d=minus(engine.pov.eye,[x,y,z]),dist=length3(d);
 const pitch=Math.asin(limit(d[2]/dist,-1,1))/rad;
 orbit=pose(x,y,z,dist,pitch,Math.atan2(d[0],-d[1])/rad,angle);
 engine.settings.rail=true;syncOptions();aboard=true;activeKey='';
 refresh();requestScene(true)
}
function clearObject(){
 aboard=false;obj=null;$('inspect').hidden=true;engine.settings.focus=-1;activeKey='';
 $('mininav').hidden=!showMap
}
function selectObject(o,lock){
 if(!o)return;
 if(mode!==0)mode=0;
 pause();clearObject();freeName=-2;obj=o;hot=true;engine.settings.focus=o.mesh;
 if(lock)frameObject(o);
 const [x,y]=o.wgs;
 $('inspect').hidden=false;$('mininav').hidden=true;
 $('objName').textContent=o.cn;
 $('objInfo').textContent='网格 '+String(o.mesh).padStart(3,'0')+'　·　模型最高点 '+o.maxZ.toFixed(2)+' m';
 $('objLoc').textContent='参考位置 '+y.toFixed(5)+'° N　'+x.toFixed(5)+'° E';
 $('osm').hidden=!o.source;
 if(o.source){
  $('osm').href='https://www.openstreetmap.org/way/'+o.source;
  $('osm').textContent='OSM 轮廓 '+o.source+' ↗';
 }
 $('fromRail').hidden=!CFG.seats[o.mesh];
 if(!$('fromRail').hidden)$('fromRail').title='转到影片 '+format(CFG.seats[o.mesh][0]/24)+' 的车上位置，转头观察这组建筑';
 $('focusBtn').textContent='关闭高亮';
 refresh();requestScene(true)
}
function jump(index,forceRide=false,keep=false){
 index=limit(index,0,places.length-1);
 const wasPlaying=playback&&keep;
 pause();clearObject();freeName=index;
 const q=places[index];now=q.photo;
 if(forceRide||index>=45)mode=1;
 if(mode===0)framePlace(index);
 if(index===0&&!keep&&forceRide)now=0;
 zoomRide=1;activeKey='';
 refresh();requestScene(true);if(wasPlaying)play()
}
function goHome(){
 pause();clearObject();mode=0;now=0;freeName=-1;zoomRide=1;overview();refresh();requestScene(true);
}
function switchMode(n){
 if(n===mode)return;
 clearObject();zoomRide=1;
 if(n===0){
  pause();freeName=atId(now);if(freeName>=45)freeName=44;framePlace(freeName);
 }
 if(n===2){engine.settings.rail=true;syncOptions()}
 mode=n;activeKey='';refresh();requestScene(true);
}
function startRide(){
 pause();clearObject();mode=1;now=0;zoomRide=1;
 engine.settings.rail=true;syncOptions();refresh();play();
}
function plaque(){jump(47,true)}
function zoom(k,slow=true){
 if(mode===0&&aboard)orbit.angle=limit(orbit.angle*k,8,118);
 else if(mode===0)orbit.range=limit(orbit.range*k,2.8,3400);
 else zoomRide=limit(zoomRide*k,.44,1.4);
 requestScene(slow);
}
function pan(dx,dy){
 aboard=false;
 const a=orbit.azimuth,L=orbit.range/Math.max(350,innerWidth)*1.189;
 orbit.target[0]=limit(orbit.target[0]+L*(-dx*Math.cos(a)-dy*Math.sin(a)),-900,1200);
 orbit.target[1]=limit(orbit.target[1]+L*(-dx*Math.sin(a)+dy*Math.cos(a)),-910,855);
 freeName=-2;
}
function rotate(dx,dy){
 aboard=false;
 orbit.azimuth-=dx*.0061;orbit.pitch=limit(orbit.pitch+.0058*dy,.012,1.536);
}
function setupMap(){
 const path=CFG.trail.map((a,i)=>(i?'L':'M')+a[0]+' '+(-a[1])).join('');
 for(const id of ['routeMap','travelled'])$(id).setAttribute('d',path);
 $('travelled').setAttribute('pathLength','1');
 for(const k of [45,6,1,10,24,37,8,15,32,14,29,22,34,39,3,9,35,43,21,7,16,28,33,20,26]){
  const q=places[k-1],b=document.createElement('button'),title=document.createElement('span');
  const name=({1:'南门',6:'李文正图书馆',15:'橘园运动场',24:'体育馆',29:'焦廷标馆',45:'土木工程大楼'})[k]||q.cn;
  title.textContent=name;b.title=q.en;b.dataset.cue=k;b.hidden=true;
  b.append(title,document.createElement('i'));b.onclick=()=>jump(k-1);$('pins').append(b);labels.set(k,b)
 }
 for(const q of places.slice(1)){
  const el=document.createElement('i');el.style.left=(q.in/24/168*100)+'%';$('beats').append(el)
 }
}
function showRoute(cam){
 const line=$('travelLine');
 const enabled=showMap&&mode===0&&engine.settings.rail&&orbit.range>=96;
 line.hidden=!enabled;
 if(!enabled){line.setAttribute('hidden','');return}
 line.removeAttribute('hidden');
 const W=innerWidth,H=innerHeight;
 function project(p){
  const d=minus(p,cam.eye),z=dot(cam.forward,d);
  if(z<6)return null;
  const x=.5*W*(1+dot(cam.right,d)/(z*cam.x));
  const y=.5*H*(1-dot(cam.up,d)/(z*cam.y));
  if(x<-55||y<-55||x>W+55||y>H+55)return null;
  return [x.toFixed(1),y.toFixed(1)]
 }
 let path='',go=false;
 for(const p of CFG.trail){
  const a=project(p);
  if(a){path+=(go?'L':'M')+a[0]+','+a[1];go=true}else go=false;
 }
 $('courseBack').setAttribute('d',path);$('courseFront').setAttribute('d',path);
 let dest=project(engine.body.o);
 $('indicator').setAttribute('cx',dest?dest[0]:-20);
 $('indicator').setAttribute('cy',dest?dest[1]:-20);
}
function projectPins(cam){
 showRoute(cam);
 const show=mode===0&&pins&&orbit.range>184&&!document.body.classList.contains('clean');
 $('pins').hidden=!show;
 const trueNorth=CFG.az*rad;
 const trueAxis=[Math.sin(trueNorth),Math.cos(trueNorth),0];
 const angle=Math.atan2(dot(cam.right,trueAxis),dot(cam.up,trueAxis));
 $('look').style.transform='rotate('+angle+'rad)';
 if(!show)return;
 const rects=[],W=innerWidth,H=innerHeight,compact=W<711;
 const ty=compact&&H>620?144:105,by=H-(H<530?125:compact?248:210);
 let count=0;
 for(let [k,b] of labels){
  b.hidden=true;
  if(k===freeName+1||((freeName===5||obj?.mesh===12)&&k===39)||count>=(compact?4:8))continue;
  const q=places[k-1];
  const p=minus([q.x,q.y,views[k][2]*1.7],cam.eye);
  const z=dot(cam.forward,p);if(z<76||z>3900)continue;
  const x=Math.round(W*.5*(1+dot(cam.right,p)/(z*cam.x))),y=Math.round(H*.5*(1-dot(cam.up,p)/(z*cam.y)));
  const half=15+b.firstChild.textContent.length*(compact?5.6:6.3);
  if(x<half+19||x>W-half-75||y>by||y<ty+31)continue;
  if((showMap||obj)&&x<(obj?362:225)+half&&y<(obj?403:300))continue;
  if(rects.some(([a,c,w])=>Math.abs(a-x)<half+w+24&&Math.abs(c-y)<70))continue;
  rects.push([x,y,half]);b.style.left=x+'px';b.style.top=y+'px';b.hidden=false;count++;
 }
}
function refresh(){
 engine.setTime(now);stopId=atId(now);
 const ix=mode===0?freeName:stopId,q=places[ix];
 const key=[ix,mode,obj?.mesh||0,front,playback,aboard].join('/');
 if(activeKey!==key){
  activeKey=key;
  document.body.classList.toggle('ride',mode!==0);
  document.body.classList.toggle('endwall',mode===1&&ix>=45);
  many('[data-mode]').forEach(e=>setFlag(e,mode===+e.dataset.mode));
  let title,subtitle,tip,action='',ic='go';
  if(mode===0&&!q){
   title='东南大学九龙湖校区';subtitle='Southeast University · Jiulonghu Campus';tip=obj?'建筑观察':'全校鸟瞰';
   if(obj){title=obj.cn;subtitle=obj.en}
   action='南门出发';
   if(aboard){tip='轨上观察　/　'+format(now);action='继续乘车'}
  }else{
   title=ix===0?'南门':q.cn;subtitle=ix===0?'South Gate · Southeast University':q.en;
   tip=ix<45?zeros(ix+1)+'  /  45　东南大学 · 九龙湖校区':'土木工程学院　/　到站';
   if(!mode)action='从此乘车';
   if(mode===1)action=playback?'暂停漫游':now>=167.98?'重新出发':'继续乘车';
   if(mode===2){
    action=front?'跟随车尾':'转向车头';ic='swap';tip='湖光号　/　'+(front?'车头机位':'车尾机位');
    if(ix>=45){title='土木楼北门';subtitle='Civil Engineering · North Entrance'}
   }
  }
  if(mode===1&&!now)action='南门出发';
  $('cn').textContent=title;$('en').textContent=subtitle;$('sceneNote').textContent=tip;
  $('hero').classList.toggle('long',title.length>=10);$('hero').classList.toggle('engraved',ix===47&&mode===1);
  decorate($('special'),ic,action);
  $('goFinal').hidden=ix===47&&mode===1;
  decorate($('play'),playback?'pause':'play');$('play').setAttribute('aria-label',playback?'暂停':'播放');
  $('previous').disabled=mode===0?ix<0:now<=0;
  $('next').disabled=ix>=47;
  $('pinsBtn').disabled=mode!==0;
 }
 $('clock').textContent=format(now);$('length').textContent=(engine.station/1000).toFixed(2);
 scrub.value=now;$('fill').style.width=(100*now/168)+'%';
 if(showMap){
  const body=engine.body;
  $('position').setAttribute('transform','translate('+body.o[0]+' '+(-body.o[1])+') rotate('+(Math.atan2(body.y[0],body.y[1])/rad)+')');
  $('travelled').setAttribute('stroke-dasharray',limit(engine.station/8802.616,0,1)+' 1');
 }
}
function mixSound(){
 if(!ready||!playback||!soundOn){audio.pause();return}
 audio.playbackRate=rate;audio.currentTime=Math.min(167.95,now);
 audio.play().catch(e=>{
  if(e.name==='AbortError')return;
  soundOn=false;paintSound();announce('当前浏览器无法播放内嵌音轨，可使用配套影片收听。');
 });
}
function paintSound(){
 decorate($('sound'),soundOn?'sound':'mute');setFlag($('sound'),soundOn);
 $('sound').title=soundOn?'关闭声音':'开启配乐与环境音';
}
function pause(){
 if(!playback)return;
 playback=false;audio.pause();refresh();requestScene(false)
}
function play(){
 if(!ready)return;
 if(mode===0){mode=1;clearObject();zoomRide=1;}
 if(now>167.93)now=0;
 playback=true;timeBase=stamp()-now*1000/rate;
 refresh();mixSound();requestScene(true)
}
function showQuiet(){
 document.body.classList.toggle('clean');
 if(!document.body.classList.contains('clean')&&lastView)projectPins(lastView)
}
function toggleFull(){
 if(document.fullscreenElement||document.webkitFullscreenElement){
  if(document.exitFullscreen)document.exitFullscreen();else document.webkitExitFullscreen()
 }else{
  const root=document.documentElement;
  if(root.requestFullscreen)root.requestFullscreen().catch(()=>announce('可用浏览器的全屏功能查看。'));
  else if(root.webkitRequestFullscreen)root.webkitRequestFullscreen();
  else announce('请使用浏览器菜单切换全屏。')
 }
}
function schedule(){
 if(!req&&!hadError&&ready)req=requestAnimationFrame(renderTick)
}
function requestScene(speed=true){
 if(!ready||hadError)return;
 pending=speed?1:2;
 qualityDue=speed?stamp()+(engine.software?440:185):0;
 schedule()
}
function canvasSize(fast){
 const small=engine.software,balanced=engine.settings.compact||engine.mobile;
 let maxW=(small?(fast?662:1152):balanced?(fast?1070:1640):(fast?1610:2560));
 let maxH=(small?(fast?414:774):balanced?(fast?845:1420):(fast?1180:1650));
 const k=Math.min(devicePixelRatio||1,maxW/Math.max(innerWidth,1),maxH/Math.max(innerHeight,1));
 const w=Math.max(10,Math.round(innerWidth*k)),h=Math.max(10,Math.round(innerHeight*k));
 if(stage.width!==w||stage.height!==h){stage.width=w;stage.height=h}
}
function renderTick(){
 req=0;if(!ready||hadError)return;
 const gl=engine.gl;
 if(playback){
  let target=Math.max(0,(stamp()-timeBase)*rate*.001);
  if(soundOn&&audio.readyState>=2&&!audio.paused&&!audio.seeking&&!audio.ended&&Math.abs(target-audio.currentTime)<.336)target=audio.currentTime;
  now=limit(target,0,maxSec);
  if(now>=maxSec){pause();pending=2}else{pending=1;qualityDue=0}
  refresh();
 }
 if(sync){
  let test=gl.clientWaitSync(sync,0,0);
  if(test===gl.TIMEOUT_EXPIRED){schedule();return}
  gl.deleteSync(sync);sync=null;busy=false;clearTimeout(spinTimer);$('spinner').classList.remove('on');
  if(test===gl.WAIT_FAILED||gl.isContextLost()){loadingFailure('lost context');return}
  valid=true;
  if(!renderedOnce){
   renderedOnce=true;$('start').classList.add('done');$('loadsize').style.width='100%';
   setTimeout(()=>{if(!hadError)$('start').hidden=true},425)
  }
  goodTime=stamp()-renderStart;
 }
 const t=stamp();
 if(!playback&&!dragging&&!slide&&qualityDue&&t>=qualityDue){pending=2;qualityDue=0}
 if(!pending){if(qualityDue||playback)schedule();return}
 if(playback&&t-when<1000/35){schedule();return}
 const fast=pending===1;
 pending=0;busy=true;valid=false;
 canvasSize(fast);renderStart=stamp();when=renderStart;
 try{
  const cam=makeView();
  engine.settings.car=mode===2;
  engine.render(cam,fast,now);
  lastView=engine.lastView;projectPins(lastView);
  $('height').textContent=cam.eye[2].toFixed(cam.eye[2]>99?0:1);
  sync=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush();
  if(!fast&&renderedOnce&&!showMap&&!obj)spinTimer=setTimeout(()=>{if(busy)$('spinner').classList.add('on')},460);
  if(!sync)throw new Error('missing synchronization');
 }catch(e){loadingFailure(e);return}
 schedule()
}
function syncOptions(){
 for(const a of many('[data-option]'))setFlag(a,!!engine.settings[a.dataset.option]);
 many('[data-sun]').forEach(b=>setFlag(b,engine.settings.sun===+b.dataset.sun));
 $('advice').textContent=engine.software?'当前环境使用软件绘制，建议保留轻量模式。切换画面或细化时可能需要几秒。流畅观看请播放 MP4。':'拖动或播放时可简化远景，暂停后恢复更多细节。日照为艺术预设。';
}
function setOption(opt){
 if(opt==='rail'&&mode===2&&engine.settings.rail){
  if(now>155)now=155;switchMode(1)
 }
 engine.settings[opt]=!engine.settings[opt];
 syncOptions();requestScene(true);
}
function listObjects(){
 const query=$('query').value.toLowerCase().trim();
 const data=tab?buildings:places,items=$('items');
 items.replaceChildren();const frag=document.createDocumentFragment();
 let n=0,current;
 for(let j=0;j<data.length;j++){
  const x=data[j];let a,b,no,end;
  if(tab){a=x.cn;b=x.en;no=String(x.mesh).padStart(3,'0');end=x.maxZ.toFixed(1)+' m'}
  else{a=x.cn;b=x.en;no=j<45?zeros(j+1):'◇';end=format(x.photo)}
  const alias=tab&&featureStops[x.mesh]?places[featureStops[x.mesh]-1]:null;
  if(query){
   const clean=v=>v.normalize('NFKC').toLowerCase().replace(/[ ·–—-]/g,'');
   const values=[a,b,no,x.mesh===139?'':x.name,alias?.cn,alias?.en,x.source?'OSM '+x.source:''].filter(Boolean);
   if(!values.some(v=>clean(v).includes(clean(query))) && !(tab&&String(x.mesh)===query))continue;
  }
  let btn=document.createElement('button'),word=document.createElement('span'),small=document.createElement('small'),number=document.createElement('em'),last=document.createElement('time');
  number.textContent=no;word.textContent=a;small.textContent=b;last.textContent=end;
  btn.dataset.id=tab?x.mesh:x.id;
  if(tab?obj&&x.mesh===obj.mesh:j===(mode?stopId:freeName)){btn.setAttribute('aria-current','true');current=btn}
  word.append(small);btn.append(number,word,last);
  btn.onclick=()=>{
   directory.close();
   if(tab)selectObject(x,true);else jump(j)
  };
  frag.append(btn);n++;
 }
 items.append(frag);$('empty').hidden=!!n;
 $('resultCount').textContent=query?'显示 '+n+' 项':tab?'203 组模型':'45 处地标 · 3 个机位';
 setFlag($('cueTab'),tab===0);setFlag($('objectTab'),tab===1);
 items.scrollTop=0;
 if(current&&!query)items.scrollTop=Math.max(0,current.offsetTop-items.offsetTop-items.clientHeight*.37);
}
function openPanel(id){
 pause();
 const p=$(id);p.showModal();
 if(id==='directory'){
  $('query').value='';listObjects();
  if(innerWidth>800)$('query').focus();
 }
}
function setupUI(){
 many('[data-mode]').forEach(b=>b.onclick=()=>switchMode(+b.dataset.mode));
 many('[data-end]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
 many('dialog').forEach(d=>d.addEventListener('click',e=>{
  if(e.target!==d)return;const a=d.getBoundingClientRect();
  if(e.clientX<a.left||e.clientX>a.right||e.clientY<a.top||e.clientY>a.bottom)d.close();
 }));
 $('showIndex').onclick=()=>{tab=obj?1:0;openPanel('directory')};
 $('query').oninput=listObjects;
 $('query').onkeydown=e=>{
  if(e.key!=='Enter'||e.isComposing||e.keyCode===229)return;
  e.preventDefault();e.stopPropagation();
  const clean=e.target.value.trim(),exact=tab&&/^\d+$/.test(clean)?$('items').querySelector('[data-id="'+Number(clean)+'"]'):null;
  (exact||$('items').querySelector('button'))?.click()
 };
 $('cueTab').onclick=()=>{tab=0;$('query').value='';listObjects()};
 $('objectTab').onclick=()=>{tab=1;$('query').value='';listObjects()};
 $('wallBtn').onclick=()=>{directory.close();plaque()};
 $('allBtn').onclick=()=>{directory.close();goHome()};
 $('help').onclick=()=>openPanel('info');
 $('settingsBtn').onclick=()=>{syncOptions();openPanel('settings')};
 many('[data-sun]').forEach(b=>b.onclick=()=>{
  engine.settings.sun=+b.dataset.sun;syncOptions();requestScene(true)
 });
 many('[data-option]').forEach(b=>b.onclick=()=>setOption(b.dataset.option));
 $('home').onclick=$('resetView').onclick=goHome;
 $('special').onclick=()=>{
  if(mode===2){front=!front;zoomRide=1;refresh();requestScene(true)}
  else if(aboard)play();
  else if(!mode&&freeName<0||now>=167.95)startRide();
  else if(playback)pause();else play()
 };
 $('orient').onclick=()=>{
  if(mode)switchMode(0);aboard=false;orbit.azimuth=0;refresh();requestScene(true)
 };
 $('goFinal').onclick=plaque;
 $('zoomIn').onclick=()=>zoom(.78);
 $('zoomOut').onclick=()=>zoom(1/.78);
 $('pinsBtn').onclick=()=>{pins=!pins;setFlag($('pinsBtn'),pins);if(lastView)projectPins(lastView)};
 $('mapBtn').onclick=$('mapHide').onclick=()=>{
  if(obj)clearObject();
  showMap=!showMap;setFlag($('mapBtn'),showMap);$('mininav').hidden=!showMap;refresh();requestScene(true)
 };
 $('undoPick').onclick=()=>{clearObject();refresh();requestScene(true)};
 $('fromRail').onclick=selectRailView;
 $('frameObj').onclick=()=>{if(obj)selectObject(obj,true)};
 $('focusBtn').onclick=()=>{
  if(!obj)return;
  hot=!hot;engine.settings.focus=hot?obj.mesh:-1;$('focusBtn').textContent=hot?'关闭高亮':'高亮显示';requestScene(true)
 };
 $('play').onclick=()=>playback?pause():play();
 $('previous').onclick=()=>{
  if(!mode&&freeName===0){goHome();return}
  let i=mode?stopId:freeName;jump(Math.max(0,i-1),false,true);
 };
 $('next').onclick=()=>jump((mode?stopId:Math.max(-1,freeName))+1,false,true);
 $('sound').onclick=()=>{soundOn=!soundOn;paintSound();mixSound();if(soundOn&&!playback)announce('已开启声音，播放时生效。')};
 $('rate').onclick=()=>{
  rate=rateChoices[(rateChoices.indexOf(rate)+1)%rateChoices.length];$('rate').textContent=rate+'×';
  if(playback){timeBase=stamp()-now*1000/rate;audio.playbackRate=rate}
 };
 $('hideUi').onclick=showQuiet;
 $('full').onclick=toggleFull;
 document.addEventListener('fullscreenchange',()=>{decorate($('full'),document.fullscreenElement?'restore':'full');requestScene(true)});
 scrub.addEventListener('pointerdown',()=>{slide=true;interactive=playback;pause()});
 scrub.addEventListener('input',()=>{
  now=limit(+scrub.value,0,168);
  if(!mode){mode=1;zoomRide=1;clearObject()}
  if(playback){timeBase=stamp()-now*1000/rate;mixSound()}
  refresh();requestScene(true)
 });
 function endSlide(){if(slide){slide=false;requestScene(true);if(interactive)play();interactive=false}}
 scrub.addEventListener('change',endSlide);
 document.addEventListener('pointerup',endSlide);
 document.addEventListener('pointercancel',endSlide);
 scrub.addEventListener('pointermove',e=>{
  if(innerWidth<610)return;
  const r=scrub.getBoundingClientRect(),x=limit(e.clientX-r.x,0,r.width),time=x/r.width*168;
  let label=places[atId(time)].cn;
  const s=$('timeBubble');s.textContent=format(time)+'　'+label;s.hidden=false;
  s.style.left=limit(x,s.clientWidth/2,r.width-s.clientWidth/2)+'px'
 });
 scrub.addEventListener('pointerleave',()=>$('timeBubble').hidden=true);
 window.addEventListener('resize',()=>requestScene(true));
 document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();else requestScene(true)});
 document.addEventListener('keydown',e=>{
  if(!ready||e.altKey||e.metaKey||e.ctrlKey||document.querySelector('dialog[open]'))return;
  if(e.key==='Escape'){if(document.body.classList.contains('clean'))showQuiet();else if(obj){clearObject();refresh();requestScene(true)}return}
  if(e.target===scrub&&![' ','f','h'].includes(e.key))return;
  switch(e.key.toLowerCase()){
   case ' ':if(playback)pause();else play();break;
   case 'f':toggleFull();break;
   case 'h':showQuiet();break;
   case 'arrowleft':$('previous').click();break;
   case 'arrowright':$('next').click();break;
   case 'home':goHome();break;
   case '1':switchMode(0);break;
   case '2':switchMode(1);break;
   case '3':switchMode(2);break;
   case '=':case '+':case 'arrowup':zoom(.8);break;
   case '-':case 'arrowdown':zoom(1.25);break;
   default:return
  }
  e.preventDefault();
 })
}
function setupPointer(){
 const points=new Map();
 let start,prevLine=null,hasMoved=false,downStamp=0,ignoreClick=false;
 function segment(){
  const [f,g]=[...points.values()];
  return {x:(f.x+g.x)/2,y:(f.y+g.y)/2,len:Math.max(8,Math.hypot(f.x-g.x,f.y-g.y))};
 }
 stage.oncontextmenu=e=>e.preventDefault();
 stage.addEventListener('pointerdown',e=>{
  if(!ready||e.button>2)return;
  if(document.body.classList.contains('clean')){showQuiet();return}
  stage.setPointerCapture(e.pointerId);
  points.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(points.size===1){
   start={x:e.clientX,y:e.clientY,button:e.button};hasMoved=false;downStamp=stamp();ignoreClick=mode!==0;
  }else{prevLine=segment();hasMoved=true;}
  dragging=true
 });
 stage.addEventListener('pointermove',e=>{
  if(!points.has(e.pointerId)||!ready)return;
  let p=points.get(e.pointerId),x=e.clientX,y=e.clientY;points.set(e.pointerId,{x,y});
  if(!hasMoved&&Math.hypot(x-start.x,y-start.y)<3.4)return;
  hasMoved=true;
  if(points.size>1){
   const q=segment();
   if(prevLine){zoom(prevLine.len/q.len);if(!mode)pan(q.x-prevLine.x,q.y-prevLine.y)}
   prevLine=q;
  }else if(!mode){
   if(e.shiftKey||start.button!==0)pan(x-p.x,y-p.y);else rotate(x-p.x,y-p.y);
  }else return;
  refresh();requestScene(true)
 });
 function endGrab(e){
  if(!points.has(e.pointerId))return;
  points.delete(e.pointerId);
  if(points.size>1)prevLine=segment();else prevLine=null;
  if(points.size)return;
  dragging=false;
  if(e.type==='pointerup'&&!ignoreClick&&start.button===0&&!hasMoved&&stamp()-downStamp<735){
   let h=engine.pick(2*e.clientX/innerWidth-1,1-2*e.clientY/innerHeight);
   if(h&&h.key===2){jump(7);return}
   if(h&&(h.key===214||h.key===215)){plaque();return}
   let b=h?byKey.get([13,14].includes(h.key)?12:h.key):null;
   if(b){selectObject(b,false);return}
   if(obj){clearObject();refresh();requestScene(true)}
  }else if(hasMoved)requestScene(true);
  schedule()
 }
 for(const name of ['pointerup','pointercancel','lostpointercapture'])stage.addEventListener(name,endGrab);
 stage.addEventListener('dblclick',e=>{
  if(!mode&&obj){selectObject(obj,true);return}
  if(mode&&!dragging){if(playback)pause();else play()}
 });
 stage.addEventListener('wheel',e=>{
  e.preventDefault();if(!ready)return;
  zoom(Math.exp(limit((e.deltaMode===1?24:1)*e.deltaY*.00125,-.5,.5)))
 },{passive:false});
}
async function boot(){
 try{
  setupMap();overview();
  engine=new TwinGL(stage);
  engine.settings.compact=engine.software||engine.mobile;
  await engine.open((i,n)=>{
   $('loadsize').style.width=(3+84*i/n)+'%';
   $('statusMsg').textContent=i===1?'正在准备湖面、光照和机位':i<n?'正在构建校区与轨道　'+Math.round(100*i/n)+'%':'正在绘制校园鸟瞰';
  });
  engine.setTime(0);setupUI();setupPointer();syncOptions();paintSound();
  ready=true;refresh();requestScene(true);
 }catch(e){loadingFailure(e)}
}
stage.addEventListener('webglcontextlost',e=>{e.preventDefault();pause();loadingFailure('WebGL context lost')});
boot();
