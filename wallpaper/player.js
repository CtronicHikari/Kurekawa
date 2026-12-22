// 场景、光照和绘制管线与原工程共用，壁纸拥有独立的定点相机与控制逻辑。
import {riverside,start} from './frame.js';
const guide=promenade();
guide.seek(start);
guide.pinAt(93);
const sound=installSound(guide,camera);
const ui=byId('interface'), slider=byId('volume');
let dirty=true,last=null,eco=true;
ui.inert=true;
document.body.classList.add('clean');
paint.power(eco);

function frameCamera(){
  const p=riverside(camera.aspect);
  camera.position.set(p.x,p.y,p.z);
  camera.rotation.set(p.pitch,p.yaw,0,'YXZ');
  camera.zoom=p.zoom;
  camera.updateProjectionMatrix();
  paint.reset();dirty=true;last=null;
}
frameCamera();
addEventListener('resize',frameCamera);
document.addEventListener('visibilitychange',()=>{last=null;sound.stop()});

function state(){
  const {position:p,rotation:r}=camera;
  return {fixed:true,pinned:true,preset:1,still:1,route:1,stops:['榉树下'],routes:[],
    playing:guide.playing,time:guide.time,clean:true,eco,
    camera:[p.x,p.y,p.z,r.x,r.y,camera.zoom],
    trainX:trainX(railPhase(guide.time)),volume:slider.valueAsNumber,
    sound:byId('mute').getAttribute('aria-pressed')==='true'};
}
function apply(patch={}){
  if(!patch||typeof patch!=='object')return state();
  if(typeof patch.eco==='boolean'&&patch.eco!==eco){
    eco=patch.eco;paint.power(eco);frameCamera();
  }
  if(Number.isFinite(patch.time)){
    sound.stop();guide.seek(Math.min(duration,Math.max(0,patch.time)));
    dirty=true;last=null;paint.reset();
  }
  if(typeof patch.playing==='boolean'&&guide.playing!==patch.playing){
    guide.toggle();last=null;
    if(!guide.playing)sound.stop();
    byId('play').setAttribute('aria-label',guide.playing?'暂停':'继续');
  }
  if(Number.isFinite(patch.volume)){
    slider.value=String(Math.min(100,Math.max(0,patch.volume)));
    if(patch.sound!==false&&state().sound)slider.oninput();
  }
  if(patch.sound===false||patch.volume===0)sound.disable();
  else if(patch.sound===true)sound.enable();
  return state();
}
window.kurekawa=Object.freeze({state,apply});
addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||e.repeat)return;
  if(e.code==='KeyM')sound.toggle();
  if(e.code==='KeyE')apply({eco:!eco});
  if(e.code==='Space'){e.preventDefault();apply({playing:!guide.playing});}
  if(e.code==='KeyT')apply({time:84,playing:true});
  if(e.code==='KeyF'){
    if(document.fullscreenElement)document.exitFullscreen();
    else document.documentElement.requestFullscreen?.().catch(()=>{});
  }
});
function show(){
  const x=trainX(railPhase(guide.time));
  train.visible=x!==null;
  if(train.visible)train.position.set(x,track.top,track.z);
  lightBridge(x);signal(guide.phase);entrance(guide.phase);
  const car=traffic(roadPhase(guide.time),camera.position);
  const transmission=atmosphere.update(guide.elapsed,x,car,1);
  homes(guide.phase);leaves(guide.elapsed,transmission);daily(guide.time);
  paint(transmission,guide.elapsed);dirty=false;
}
function tick(now){
  requestAnimationFrame(tick);
  if(document.hidden||(!dirty&&!guide.playing))return;
  if(eco&&!dirty&&last!==null&&now-last<1000/30-1)return;
  const dt=last===null?0:Math.min(.15,Math.max(0,(now-last)*.001));
  last=now;
  if(guide.playing)guide.advance(sound.step(dt));
  sound.sync(false);show();
  if(!document.body.classList.contains('ready'))document.body.classList.add('ready');
}
requestAnimationFrame(tick);
