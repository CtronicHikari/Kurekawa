import {living} from './living.js';
import {master} from './edition.js';
import * as T from 'three';
import {finish,lightBridge} from './build.js';
import {evening} from './air.js';
import {lens} from './lens.js';
import {shop} from './shop.js';
import {houses} from './houses.js';
import {street} from './street.js';
import {grove} from './grove.js';
import {props} from './props.js';
import {district} from './district.js';
import {journeyPose,journeyZoom,journeyStops} from './journey.js';
import {poseAt,bridgeZoom as classicZoom} from './motion.js';
import {promenade,stops as oldStops,duration,roadPhase,railPhase,railStart} from './pace.js';
import {buildTrain,castTrainShadow} from './train.js';
import {installSignals} from './signal.js';
import {installTraffic} from './traffic.js';
import {installSound} from './player.js';
import {track,trainX} from './rail.js';

const byId=id=>document.getElementById(id);
const scene=new T.Scene(),camera=new T.PerspectiveCamera(62,1,.055,355);
const renderer=new T.WebGLRenderer({powerPreference:'high-performance'});
const canvas=renderer.domElement;
document.body.prepend(canvas);
const atmosphere=evening(scene,renderer);
street();
const entrance=shop(scene);
const homes=houses();
props();
district(scene);
const daily=living(scene);
const leaves=grove(scene,atmosphere.sun.shadow);
finish(scene);
const signal=installSignals(scene);
const traffic=installTraffic(scene);
const train=buildTrain();
castTrainShadow(train);
scene.add(train);
const paint=lens(renderer,camera,scene,atmosphere.sun.shadow);
const params=new URLSearchParams(location.search);
const routes=['旧街线','彼岸线'];
let route=params.get('route')==='2'?2:1;
let stops=route===2?journeyStops:oldStops;
const bridgeZoom=(time,aspect)=>(route===2?journeyZoom:classicZoom)(time,aspect);
const guide=promenade(Number(params.get('view')),params.get('train')==='1'?0:Number(params.get('still')),stops);
const still=byId('still');
if(params.get('train')==='1' && guide.playing)guide.seek(railStart);
else if(guide.playing&&!guide.pinned&&params.has('at')){
  const second=Number(params.get('at'));
  if(second>=0&&second<duration)guide.seek(second);
}
const sound=installSound(guide,camera,()=>route);
const audition=byId('audition');
// 试听链接等到明确手势后再起步，避免听者错过远处的先声。
if(params.get('listen')==='1' && guide.playing&&!guide.pinned){
  guide.seek(80);guide.toggle();audition.hidden=false;
}
function startListening(){
  audition.hidden=true;
  sound.enable();
  if(!guide.playing)guide.toggle();
  last=null;controls();
}
audition.onclick=startListening;
function toggleSound(){
  if(!audition.hidden)startListening();
  else {sound.toggle();last=null;}
}
byId('mute').onclick=toggleSound;
const seek=byId('seek'),play=byId('play'),ui=byId('interface');
const timer=document.querySelector('#timer time');
let last=null,needsDraw=true,scrubbing=false,previous=-1;
const stamp=t=>[Math.floor(t/60),Math.floor(t%60)].map(n=>String(n).padStart(2,'0')).join(':');
seek.max=duration;
document.querySelector('#timer span').textContent=stamp(duration);
let eco=false;
const power=byId('eco');
function setPower(value){
  eco=value;
  power.setAttribute('aria-pressed',String(eco));
  power.title=(eco?'恢复精细画质':'启用低功耗模式')+' (E)';
  paint.power(eco);needsDraw=true;last=null;
}
power.onclick=()=>setPower(!eco);
const change=byId('route');
let links;
function buildChapters(){
  const chapters=byId('chapters');
  chapters.replaceChildren();
  previous=-1;
  change.querySelector('span').textContent=routes[route-1];
  change.title='换乘'+routes[2-route]+' (L)';
  change.setAttribute('aria-label',routes[route-1]+'，'+change.title);
  links=stops.map(({name,time},i)=>{
    const link=document.createElement('button');
    link.textContent=name;link.title=name+' ('+(i+1)+')';
    link.style.flexGrow=(stops[i+1]?.time??duration)-time;
    link.onclick=()=>jump(time,true);
    chapters.append(link);
    return link;
  });
}
buildChapters();
function changeRoute(n){
  if((n!==1&&n!==2)||n===route)return;
  route=n;
  stops=route===2?journeyStops:oldStops;
  guide.setMarkers(stops);
  sound.stop();paint.reset();needsDraw=true;last=null;
  buildChapters();controls();locate();
}
change.onclick=()=>changeRoute(3-route);

function controls(){
  document.querySelector('#brand span').textContent=guide.pinned?'定点观景':'自动导览';
  still.setAttribute('aria-pressed',guide.pinned);
  still.querySelector('span').textContent=guide.pinned?'回到导览':'定点观景';
  still.title=guide.pinned?'跟随当前导览进度 (V)':'固定镜头，继续观看风景 (V)';
  const label=guide.playing?'暂停导览':'继续导览';
  play.title=label+'（空格）';play.setAttribute('aria-label',label);
  byId('icon').setAttribute('d',guide.playing?'M5 4h5v16H5zm9 0h5v16h-5z':'M6 3 21 12 6 21Z');
}
function locate(){
  const current=guide.stop;
  if(current!==previous){
    links[previous]?.removeAttribute('aria-current');
    links[current].setAttribute('aria-current','location');
    previous=current;
  }
  const label=stamp(guide.time);
  if(timer.textContent!==label||seek.getAttribute('aria-valuetext')!==stops[current].name+' '+label){
    timer.textContent=label;
    seek.setAttribute('aria-valuetext',stops[current].name+' '+label);
  }
  if(!scrubbing&&Number(seek.value)!==Math.round(guide.time*10)/10)seek.value=guide.time.toFixed(1);
  seek.parentNode.style.setProperty('--progress',(guide.time*100/duration)+'%');
}
function show(){
  const cameraTime=guide.cameraTime;
  const p=(route===2?journeyPose:poseAt)(cameraTime,camera.aspect);
  camera.position.set(p.x,p.y,p.z);
  camera.rotation.set(p.pitch,p.yaw,0,'YXZ');
  const zoom=bridgeZoom(cameraTime,camera.aspect);
  if(camera.zoom!==zoom){camera.zoom=zoom;camera.updateProjectionMatrix();}
  const x=trainX(railPhase(guide.time));
  train.visible=x!==null;
  if(train.visible)train.position.set(x,track.top,track.z);
  lightBridge(x);signal(guide.phase);
  entrance(guide.phase);
  const car=traffic(roadPhase(guide.time),camera.position);
  const weather=master ? guide.elapsed%duration : guide.elapsed;
  const transmission=atmosphere.update(weather,x,car,route);
  homes(guide.phase);
  leaves(weather,transmission);
  daily(guide.time);
  paint(transmission,guide.elapsed);locate();needsDraw=false;
}
function jump(t,changeStation=false){
  paint.reset();
  audition.hidden=true;sound.stop();
  if(changeStation)guide.station(t);else guide.seek(t);
  last=null;needsDraw=true;locate();
}
function pinCamera(){
  paint.reset();
  audition.hidden=true;
  guide.togglePin();last=null;needsDraw=true;controls();locate();
}
function toggle(){
  if(!audition.hidden){startListening();return;}
  guide.toggle();last=null;controls();
  if(!guide.playing)sound.stop();
}
function replay(){guide.restart();controls();jump(0);}
function watchTrain(){
  if(!audition.hidden){startListening();return;}
  if(guide.pinned)pinCamera();
  jump(railStart);
  if(!guide.playing)toggle();
}
function clean(){
  ui.inert=document.body.classList.toggle('clean');
}
function full(){
  if(document.fullscreenElement)document.exitFullscreen();
  else document.documentElement.requestFullscreen?.().catch(()=>{});
}
function photo(){
  show();
  const name='暮川町-'+stops[guide.stop].name+'-'+Date.now()+'.jpg';
  canvas.toBlob(blob=>{
    if(!blob)return;
    const a=document.createElement('a'),url=URL.createObjectURL(blob);
    a.href=url;a.download=name;a.click();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  },'image/jpeg',.95);
}

play.onclick=toggle;
// 观看时让出画面。暂停、操作进度条、键盘导航时保留控件，手动隐藏仍由 H 管理。
let quietTimer;
function wake(){
  clearTimeout(quietTimer);
  document.body.classList.remove('quiet');
  quietTimer=setTimeout(()=>{
    if(guide.playing&&!scrubbing&&!ui.inert&&!ui.querySelector(':focus-visible')){
      document.body.classList.add('quiet');
    }
  },5200);
}
for(const type of ['pointerdown','pointermove','pointerup','keydown','focusin','visibilitychange']){
  document.addEventListener(type,wake,{passive:true});
}
still.onclick=pinCamera;
byId('train').onclick=watchTrain;
byId('restart').onclick=replay;
byId('full').onclick=full;
byId('clean').onclick=clean;
byId('photo').onclick=photo;
canvas.onclick=()=>{if(ui.inert)clean();};
seek.onpointerdown=e=>{seek.setPointerCapture(e.pointerId);scrubbing=true;sound.stop();};
seek.onlostpointercapture=()=>{scrubbing=false;last=null;};
seek.oninput=()=>jump(Number(seek.value));
window.addEventListener('resize',()=>{needsDraw=true;last=null;});
document.addEventListener('visibilitychange',()=>{last=null;scrubbing=false;sound.stop();});
window.addEventListener('keydown',e=>{
  if(e.metaKey||e.ctrlKey||e.altKey||e.repeat)return;
  switch(e.code){
    case 'KeyE':setPower(!eco);break;
    case 'KeyL':changeRoute(3-route);break;
    case 'KeyM':toggleSound();break;
    case 'KeyH':clean();break;
    case 'KeyP':photo();break;
    case 'KeyF':full();break;
    case 'KeyR':replay();break;
    case 'KeyT':watchTrain();break;
    case 'KeyV':pinCamera();break;
    case 'Space':e.preventDefault();toggle();break;
    case 'Escape':if(ui.inert)clean();else if(guide.playing)toggle();break;
    default:if(/^Digit[1-6]$/.test(e.code))jump(stops[+e.code.at(-1)-1].time,true);
  }
});
function frame(now){
  // 合成器首次预热可能占用一帧，恢复时从当前时刻起算，避免吃进旧的帧时间戳。
  // 留足音频预排时间。跳站和缩放可立即画，正常播放时按上次真绘制时间前进。
  if(eco&&!needsDraw&&last!==null&&now-last<1000/30-1){
    requestAnimationFrame(frame);return;
  }
  if(last===null)now=performance.now();
  const dt=last===null?0:Math.max(0,Math.min(.15,(now-last)*.001));
  last=now;
  if(!document.hidden){
    if(guide.playing&&!scrubbing){guide.advance(sound.step(dt));needsDraw=true;}
    sound.sync(scrubbing);
    if(needsDraw){
      show();
      if(!document.body.classList.contains('ready')){document.body.classList.add('ready');wake();}
    }
  }
  requestAnimationFrame(frame);
}
// 网页和桌面端共用操作。定点可与独立的时间一起恢复，换线与调画质不重启时钟。
function state(){
  return {
    route,routes:[...routes],stops:stops.map(s=>s.name),time:guide.time,
    preset:guide.preset,still:guide.preset,pinned:guide.pinned,playing:guide.playing,
    eco,clean:ui.inert,sound:byId('mute').getAttribute('aria-pressed')==='true'
  };
}
function apply(patch={}){
  if(!patch||typeof patch!=='object')return state();
  changeRoute(patch.route);
  const n=patch.still??patch.preset;
  if(Number.isInteger(n)&&n>0&&n<=stops.length){
    const t=stops[n-1].time;
    guide.pinAt(t);
    if(!Number.isFinite(patch.time))jump(t);
    else paint.reset();
  }else if(n===0||typeof patch.pinned==='boolean'){
    if(guide.pinned!==(n!==0&&patch.pinned))pinCamera();
  }
  if(Number.isFinite(patch.time))jump(patch.time);
  if(typeof patch.playing==='boolean'&&patch.playing!==guide.playing){
    audition.hidden=true;toggle();
  }
  if(typeof patch.eco==='boolean'&&patch.eco!==eco)setPower(patch.eco);
  if(typeof patch.clean==='boolean'&&patch.clean!==ui.inert)clean();
  if(patch.sound===true)sound.enable();
  if(patch.sound===false)sound.disable();
  controls();locate();wake();
  return state();
}
window.kurekawa=Object.freeze({state,apply});
if(params.get('eco')==='1')setPower(true);
if(params.get('clean')==='1')clean();
controls();locate();requestAnimationFrame(frame);
