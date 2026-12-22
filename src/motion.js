// 位置按米，偏航与仰角按弧度。前四个锚点沿用首轮的固定取景。
export const points=[
  [.16,5.68,.082,.147],
  [-1.05,-6.6,1.636,.076],
  [3.75,-2.7,-1.055,.112],
  [.22,-16.52,-.062,.147],
];
export const stops=[
  {name:'一丁目',time:0},
  {name:'凪便利店',time:13},
  {name:'川岸步道',time:29},
  {name:'月舟通',time:44},
  {name:'星空',time:58},
  {name:'归途',time:68}
];
export const duration=88;
export const bankPhase=38;
const [corner,shop,walk,crossing]=points;
const river=[5.36,-11.42,-.354,-.039,3.05];
const sky=[-.58,-20.33,-.064,.79,1.96];
const clamp01=x=>Math.min(1,Math.max(0,x));
const mix=(a,b,u)=>u<=0?a:u>=1?b:a+(b-a)*u;
const bow=u=>4*u*(1-u);

// 加速段以 (70/3)u²(1-u)²(1+2(2u-1)²) 分配加速度，积分两次得到位移。
// 中段匀速，收尾时反向套用同一缓动。
// 每段的位移、速度、加速度及加速度的一阶导数都能与静止段相接。
const integral=u=>u**4*(35+u*(-98+u*(126+u*(-80+u*20))))/6;
function glide(t,from,to,rise=.27,fall=rise){
  const u=(t-from)/(to-from);
  if(u<=0)return 0;
  if(u>=1)return 1;
  const area=1-(rise+fall)/2;
  if(u<rise)return rise*integral(u/rise)/area;
  if(u>1-fall)return 1-fall*integral((1-u)/fall)/area;
  return (u-rise/2)/area;
}

export function poseAt(seconds,aspect=16/9){
  const t=Math.min(duration,Math.max(0,seconds));
  // 竖屏退后取景，只在街口使用。路口和星空的灯盘留在画幅内。
  const cornerZ=corner[1]+.86*clamp01((1.31-aspect)/.295);
  const portrait=clamp01((.68-aspect)/.28);
  const crossingYaw=crossing[2]+portrait*.115;
  const skyYaw=sky[2]+portrait*.146;
  // 超宽屏右边缘收在轨道的遮挡区内。进出该机位只向一个方向转。
  const riverYaw=river[2]+.19*clamp01((aspect-2.225)/.98);
  let x,y,z,yaw,pitch;
  if(t<=13){
    // 从车道稍向右让，压低镜头，借邮筒和立杆把视线引到店门。
    const u=glide(t,1.2,13,.31),pan=glide(t,3.2,13,.29);
    x=mix(corner[0],shop[0],u)+.66*bow(u);
    z=mix(cornerZ,shop[1],u);
    y=1.64-.33*bow(u);
    yaw=mix(corner[2],shop[2],pan);
    pitch=mix(corner[3],shop[3],pan)+.043*bow(u);
  }else if(t<=29){
    // 横移先让门框离开，再望向树隙。沿着小镇的纵深划弧，避开树干。
    const u=glide(t,14.3,29,.31);
    x=mix(shop[0],walk[0],u);
    z=mix(shop[1],walk[1],u)+.89*bow(u);
    y=mix(1.64,1.74,u)+.29*bow(u);
    yaw=mix(shop[2],walk[2],glide(t,14.3,29,.235));
    pitch=mix(shop[3],walk[3],u)-.049*bow(u);
  }else if(t<=bankPhase){
    // 低位从树干的街道一侧绕过，离开枝叶后才向河面升起。
    const u=glide(t,30.15,bankPhase,.28);
    x=mix(walk[0],river[0],u)-1.65*bow(u)*(1.5-u);
    z=mix(walk[1],river[1],u-.07*bow(u)*(u-.5));
    y=mix(1.74,river[4],glide(t,32,bankPhase,.35));
    yaw=mix(walk[2],riverYaw,glide(t,30.15,bankPhase,.29));
    pitch=mix(walk[3],river[3],u);
  }else if(t<=44){
    // 等车尾驶远才退回路口，灯柱先挪向右侧，目光平稳回到斑马线。
    const u=glide(t,bankPhase,44,.32);
    x=mix(river[0],crossing[0],u);
    z=mix(river[1],crossing[1],u);
    y=mix(river[4],1.64,glide(t,38.65,44,.33));
    yaw=mix(riverYaw,crossingYaw,u);
    pitch=mix(river[3],crossing[3],u);
  }else if(t<=58){
    // 从喫茶店挑檐抬头望向星空。先缓下水平摇摄，再仰拍。
    const u=glide(t,45.2,58,.29);
    x=mix(crossing[0],sky[0],u)+.43*bow(u);
    z=mix(crossing[1],sky[1],glide(t,49.45,58,.34));
    y=mix(1.64,sky[4],u)-.23*bow(u);
    const turn=51.33,shopYaw=.91+.05*clamp01((1-aspect)/.44)+.05*portrait;
    yaw=t<turn?mix(crossingYaw,shopYaw,glide(t,45.2,turn,.31)):
      mix(shopYaw,skyYaw,glide(t,turn,58,.26));
    pitch=mix(crossing[3],sky[3],glide(t,49.9,58,.29))-(.058-.043*clamp01((aspect-2.8)/.65))*bow(u);
  }else{
    // 先抬升到树冠高度再沿街后退，回到车道前往左让出小车的通路。
    x=t<=68?mix(sky[0],1.13,glide(t,59.25,68,.34)):
      t<=84.7?mix(1.13,-.25,glide(t,68,84.7,.30)):mix(-.25,corner[0],glide(t,84.7,duration,.39));
    z=mix(sky[1],cornerZ,glide(t,59.25,duration,.16,.34));
    y=t<=71?mix(sky[4],6.17,glide(t,59.25,71,.36)):
      mix(6.17,1.64,glide(t,71,duration,.28));
    yaw=t<68?mix(skyYaw,-.565,glide(t,59.25,68,.36)):
      mix(-.565,corner[2],glide(t,68,81.5,.34));
    pitch=t<68?mix(sky[3],-.157,glide(t,59.25,68,.32)):
      mix(-.157,corner[3],glide(t,72,duration,.33));
  }
  return {x,y,z,yaw,pitch};
}

// 变焦早于升高启动。固定机位、停靠与循环接点维持固定焦段。
export function bridgeZoom(t,aspect=16/9){
  const narrow=.72*Math.min(1,Math.max(.22,aspect/1.46));
  const extra=Math.min(narrow,Math.max(0,1.88*1.79/aspect-1));
  const u=t<=bankPhase?glide(t,30.15,bankPhase,.44,.28):1-glide(t,bankPhase,44,.36);
  return 1+extra*u;
}

export function tour(initialView=0,stillView=0,markers=stops,period=duration){
  const start=markers[initialView-1];
  let pin=start?null:markers[stillView-1]?.time??null;
  let time=start?.time??pin??0,playing=!start,elapsed=time;
  return {
    get time(){return time;},
    get elapsed(){return elapsed;},
    get playing(){return playing;},
    // 定点时只锁定取景，相机外的时间线仍能播、停、拖动及跨圈。
    get cameraTime(){return pin??time;},
    get pinned(){return pin!==null;},
    setMarkers(next){markers=next;pin=null;},
    pinAt(t){if(Number.isFinite(t))pin=Math.max(0,Math.min(t,period));},
    get preset(){return pin===null?0:markers.findIndex(s=>s.time===pin)+1;},
    togglePin(){pin=pin===null?time:null;},
    station(t){
      this.seek(t);
      if(pin!==null)pin=time;
    },
    get stop(){return markers.findLastIndex(s=>s.time<=this.cameraTime);},
    seek(t){if(Number.isFinite(t))elapsed=time=Math.max(0,Math.min(t,period));},
    toggle(){playing=!playing;},
    restart(){pin=null;elapsed=time=0;playing=true;},
    advance(dt){
      if(!playing || !Number.isFinite(dt) || dt<=0)return;
      // 相机循环时环境时钟不归零，否则水纹、风动和落叶会同时跳回原位。
      elapsed+=dt;time=(time+dt)%period;
    }
  };
}

// 沿用首轮街道的净空边界，用于校验整条相机轨迹。
export function canWalk(blocks,x,z){
  if(x>5.69||z>24.4||z< -51.3||x< -7.705)return false;
  if(x< -4.58&&(z>6.78||z< -15.61))return false;
  for(const [a,b,c,d] of blocks){
    const tx=Math.max(0,a-x,x-c),tz=Math.max(0,b-z,z-d);
    if(tx*tx+tz*tz<.047)return false;
  }
  return true;
}
