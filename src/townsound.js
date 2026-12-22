// 河湾、草丛、远鸟与街边机械。所有声源都可由采样位置直接读取，拖动进度时无需重播。
import {atPhase,duration,phaseAt,roadPhase} from './pace.js';
import {duration as roadCycle} from './motion.js';
import {trafficAt} from './traffic.js';
import {doorwayAt} from './door.js';


const tau=2*Math.PI;
function ease(x){
  const u=Math.max(0,Math.min(1,x));
  return u*u*(3-2*u);
}
function seed(n){
  return ()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);
}

// 不同层选不同的整数分频，调制包络也按整圈闭合。
function flutter(random,count){
  const points=Float32Array.from({length:count},random);
  return t=>{
    const x=t*count/duration;
    const i=Math.floor(x);
    return points[i%count]*(1-ease(x-i))+points[(i+1)%count]*ease(x-i);
  };
}

// 两段二阶滤波。在第一个采样前先用末段预热，让低频状态自然越过接缝。
function air(rate,random,length,low,high){
  const samples=new Float32Array(length);
  const a=Math.tan(Math.PI*low/rate),b=Math.tan(Math.PI*high/rate);
  const g=1/(1+Math.SQRT2*a+a*a),h=1/(1+Math.SQRT2*b+b*b);
  let x=0,y=0,z=0,w=0,energy=0;
  for(let i=0;i<length;i++)samples[i]=random()-.5;
  for(let i=-Math.floor(rate*.16);i<length;i++){
    const white=samples[i<0?i+length:i];
    const top=(white-(Math.SQRT2+a)*x-y)*g;
    const mid=a*top+x;
    x=mid+a*top;y+=2*a*mid;
    const body=(top-(Math.SQRT2+b)*z-w)*h;
    const band=b*body+z;
    const bottom=b*band+w;
    z=band+b*body;w=bottom+b*band;
    if(i>=0){samples[i]=bottom;energy+=bottom*bottom;}
  }
  const rms=Math.sqrt(energy/length);
  for(let i=0;i<length;i++)samples[i]/=rms;
  return samples;
}

function ripples(rate,random,length){
  const samples=new Float32Array(length);
  // 小波拍岸时夹入的气泡。短促的上滑和衰减按气泡大小错开。
  for(let i=0;i<length/rate*2.2;i++){
    const at=Math.floor(random()*length);
    const size=random()**2;
    const span=.022+.048*(1-size)*random(),frequency=280+size*690;
    const gain=(.15+random()**2)*(.98-.49*size);
    for(let j=0;j<span*rate;j++){
      const u=j/(rate*span);
      samples[(at+j)%length]+=gain*Math.sin(tau*frequency*span*u*(1+.04*u))*
        Math.min(u*14,1)*(1-u)**4;
    }
  }
  return samples;
}
function chirps(rate,random,length){
  const samples=new Float32Array(length);
  for(let t=.64;t<length/rate;t+=1.48+random()*4.13){
    const hz=2610+random()*790,gain=.26+.74*random();
    const count=3+Math.floor(random()*5);
    for(let n=0;n<count;n++){
      const at=Math.floor((t+n*.057)*rate),span=rate*(.029+.013*random());
      const f=(hz+random()*37)*tau/rate;
      for(let j=0;j<span;j++){
        const u=j/span;
        samples[(at+j)%length]+=gain*(.76*Math.sin(f*j*(1-.009*u))+.24*Math.sin(f*j*1.113))*Math.sin(Math.PI*u)**2;
      }
    }
  }
  return samples;
}

// 由门扇位移积分得到电机相位。开、关时转向相反，静止段无滑轨声。
function mechanism(rate,start){
  const span=rate*3;
  const sound=new Float32Array(span);
  const initial=doorwayAt(phaseAt(start)).offset;
  for(let i=0;i<span;i++){
    const seconds=start+i/rate;
    const offset=doorwayAt(phaseAt(seconds)).offset;
    const turn=Math.abs(offset-initial);
    const phase=(seconds-start)*109+turn*49+.026*Math.sin(tau*turn*13);
    sound[i]=Math.sin(tau*phase)+.29*Math.sin(tau*phase*2)+.11*Math.sin(tau*phase*3);
  }
  return sound;
}

// 两岸各有一层近声。离岸五米外、抬高到天台时，近处的水花不追着听者走。
export function shoreLevel(x,y){
  const distance=Math.max(0,6.1-x,x-24.5);
  return (1-ease(distance/5))*(1-.92*ease((y-2)/6));
}
export function eveningCalls(t){
  const group=(at,span)=>at.reduce((v,s)=>v+ease((t-s)/.46)*ease((s+span-t)/.65),0);
  return {bird:group([14,48,66,112,160,184],3.4),cicada:group([6,40,60,120,140,168,198],5.2)};
}
// 远处短短的两三啼有自然滑音，蝉声分成随时间疏开的短脉冲，列车附近留静。
function summer(rate,insect){
  const wave=new Float32Array(rate*(insect?6:9));
  let phase=0;
  for(let i=0;i<wave.length;i++){
    const t=i/rate;
    if(insect){
      phase+=tau*(3660+180*Math.sin(4*t)+52*Math.sin(81*t))/rate;
      const pulse=(.5+.5*Math.sin(tau*(47*t+1.1*Math.sin(t*6))))**3;
      wave[i]=Math.sin(Math.PI*t/6)**2*pulse*(Math.sin(phase)+.27*Math.sin(phase*1.39));
    }else{
      for(const [s,d,f,v] of [[.65,.2,1840,1],[.94,.13,2130,.61],[3.6,.15,1940,.53],[3.81,.23,1820,1],[6.24,.21,2210,.7],[6.55,.18,1760,.56]]){
        const u=(t-s)/d;
        if(u<0||u>1)continue;
        const a=tau*d*(f*u+495*u*u-507*u*u*u)+.43*Math.sin(u*16);
        wave[i]+=v*Math.sin(Math.PI*u)**2*(Math.sin(a)+.14*Math.sin(a*2));
      }
    }
  }
  return wave;
}

export function createTownSound(rate){
  const random=seed(67632),channel=[];
  function emitter(wave,offset=0){
    const id=channel.length*2;
    channel.push({wave,offset});
    return id;
  }
  const len=count=>Math.round(rate*duration/count);
  const noise=(count,lo,hi)=>air(rate,random,len(count),lo,hi);
  const stream=noise(54,112,432),froth=noise(60,440,1180);
  const bubbles=ripples(rate,random,len(16));
  const night=emitter(chirps(rate,random,len(8)));
  const parts=[0,1].map(side=>({
    roll:emitter(stream,side*88431),wash:emitter(froth,side*76345),pop:emitter(bubbles,side*276633),
    swell:flutter(random,91),splash:flutter(random,142)
  }));
  const motor=noise(60,49,183),rubber=noise(64,175,845);
  const finch=emitter(summer(rate,false)),cicada=emitter(summer(rate,true));
  const cars=[0,1].map(i=>({
    body:emitter(motor,i*83003),tire:emitter(rubber,i*53051)
  }));
  const fan=emitter(motor,127505),vent=emitter(stream,61619);
  const slide=emitter(rubber,15925),contact=emitter(motor,13035);
  const latch=emitter(froth,2577);
  // 两段电机波形都多留一段静音区，防止转速尚未归零时读到波形接点。
  function motorRun(start){
    const wave=mechanism(rate,start);
    return emitter(wave,wave.length-Math.round(start*rate)%wave.length);
  }
  const outward=motorRun(25.5),inward=motorRun(32.5);
  const stopOpen=atPhase(12.4),stopClose=atPhase(15.65);
  const idle=emitter(Float32Array.from({length:rate},(_,i)=>
    Math.sin(tau*99*i/rate)+.3*Math.sin(tau*199*i/rate)));

  function gains(out,t,listener){
    if(t===duration)t=0;
    const {x,y,z,yaw,pitch}=listener;
    const cos=Math.cos(yaw),sin=Math.sin(yaw);
    function pan(dx,dz,dy=0){
      return (dx*cos-dz*sin)/Math.hypot(dx,dz,dy,.85);
    }
    function place(id,gain,p){
      out[id]=gain*Math.sqrt(1-p);
      out[id+1]=gain*Math.sqrt(1+p);
    }
    const quiet=1-.41*ease((pitch-.25)/.52);
    const bank=shoreLevel(x,y)*quiet;
    for(let i=0;i<2;i++){
      const s=parts[i],side=i?1:-1;
      const surge=ease((s.swell(t)-.25)/.64);
      const splash=bank*ease((s.splash(t)-.43)/.46);
      const shore=pan((x<15.3?8.4:22.2)-x,side*7,-1.24-y);
      place(s.roll,bank*(.00115+.0025*surge),.74*shore+.13*side);
      place(s.wash,splash*(.00035+.0009*surge),.7*shore+.22*side);
      place(s.pop,splash*surge*.012,.81*shore);
    }
    place(night,(.0037+.0029*ease(pitch/.76))*(.72+.28*bank),.72*pan(4.75-x,-14-z));
    const wildlife=eveningCalls(t);
    place(finch,wildlife.bird*.0065,.71*pan(21-x,-36-z,7));
    place(cicada,wildlife.cicada*.0019,.77*pan(4-x,-9-z,3));

    const phase=roadPhase(t);
    const pace=(roadPhase(t+.015)-roadPhase(t-.015))/.03;
    // 车辆在画外从一条车道回收到另一条。分开延续两侧车的速度，
    // 交叠两秒，让方位和响度平缓过渡。远端掉头时换回另一组胎噪。
    const reset=roadCycle-2;
    const outgoing=ease((phase-25)/8)*(1-ease((phase-reset+.76)/1.52));
    for(let i=0;i<2;i++){
      const s=cars[i];
      const weight=i?outgoing:1-outgoing;
      let p=phase;
      if(phase>reset-1)p=i?Math.min(phase,reset-.02):Math.max(phase,reset+.02);
      const car=trafficAt(p);
      const a=trafficAt(p-.015),b=trafficAt(p+.015);
      const speed=Math.min(1.25,Math.hypot(a.x-b.x,a.z-b.z)*pace/(.03*3));
      const dz=car.z-z+(phase-p)*(b.z-a.z)/.03,dx=car.x-x;
      const d=Math.hypot(dx,dz,y-.45),point=.86*pan(dx,dz,y-.45);
      const level=quiet*weight/Math.hypot(1,d/3.34);
      place(s.body,level*(.002+.022*speed),point);
      place(s.tire,level*.011*speed,point);
    }

    const open=doorwayAt(phaseAt(t)).open;
    const dx=-8.13-x,dz=-5-z,point=.84*pan(dx,dz);
    const store=quiet/(1+Math.pow(Math.hypot(dx,dz,y-1)/9,4));
    place(fan,store*(.002+.003*open),point);
    place(vent,store*(.0008+.002*open),point);
    place(idle,store*(.002+.005*open),point);
    const v=(doorwayAt(phaseAt(t+.01)).offset-doorwayAt(phaseAt(t-.01)).offset)*50;
    place(slide,store*.039*Math.abs(v),point);
    place(outward,store*.018*Math.max(v,0),point);
    place(inward,store*.022*Math.max(-v,0),point);
    const touch=Math.min(Math.abs(t-stopOpen),Math.abs(t-stopClose));
    place(contact,store*.041*(1-ease(touch/.071)),point);
    place(latch,store*.025*(1-ease(touch/.023)),point);
  }
  const begin=new Float64Array(channel.length*2),end=begin.slice();
  return (left,right,frame,poseA,poseB)=>{
    const count=left.length;
    gains(begin,frame/rate,poseA);
    gains(end,(frame+count)/rate,poseB);
    for(let j=0;j<channel.length;j++){
      const k=j*2;
      if(begin[k]===0&&end[k]===0)continue;
      const {wave,offset}=channel[j];
      const dl=(end[k]-begin[k])/count,dr=(end[k+1]-begin[k+1])/count;
      let l=begin[k],r=begin[k+1],index=(frame+offset)%wave.length;
      for(let i=0;i<count;i++){
        const sample=wave[index];
        left[i]+=l*sample;right[i]+=r*sample;
        if(++index===wave.length)index=0;
        l+=dl;r+=dr;
      }
    }
  };
}
