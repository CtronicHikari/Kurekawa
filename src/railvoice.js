// 暮川線的声场。只由轨道、听者姿态和采样时间求值，无历史播放状态。
import {crossing,track,consist,railPosition} from './rail.js';
import {railMid,railPhase} from './pace.js';

const c=343, tau=2*Math.PI;
const carOffsets=[-consist.spacing,0,consist.spacing];
const axleOffsets=carOffsets.flatMap(car=>[-1,1].flatMap(b=>
  [-1,1].map(d=>car+b*consist.bogie+d*consist.axle)));
// 选取桥中与相邻桥墩处作为虚拟轨缝。越远的接缝被街屋和桥体遮挡得越多。
const joints=[[-55,.20],[-15,.46],[15,1],[45,.47],[75,.23]];
export const wheelEvents=joints.flatMap(([x,level],j)=>axleOffsets.map((axle,i)=>({
  time:railMid+(x-crossing.center-axle)/crossing.speed,
  x,level:level*(.79+.19*Math.sin(2.3*i+.89*j)+.08*(i%2)),
  variant:(i+3*j)%5
}))).sort((a,b)=>a.time-b.time);

function smooth(t){
  const x=Math.min(1,Math.max(0,t));
  return x*x*(3-2*x);
}
// 用传播距离求发声时刻，避免固定的左右声道淡变。车体离开画面后仍有远响。
export function travel(t,offset,pose){
  const x=railPosition(railPhase(t))+offset-pose.x,z=track.z-pose.z;
  const h2=(track.top+.55-pose.y)**2+z*z;
  const v=crossing.speed;
  const lag=(Math.sqrt(c*c*x*x+(c*c-v*v)*h2)-v*x)/(c*c-v*v);
  const dx=x-v*lag;
  const pan=(Math.cos(pose.yaw)*dx-Math.sin(pose.yaw)*z)/(lag*c);
  return {emitted:t-lag,distance:lag*c,pan};
}

// 带通噪声经钢轮、桥面与车厢各自的共振频段着色，首端从末尾的滤波状态开始。
function metal(size,rate,seed,bands){
  const noise=new Float32Array(size),out=new Float32Array(size),mask=size-1;
  let power=0;
  for(let i=0;i<size;i++){
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    noise[i]=seed/2147483648-1;
  }
  for(const [hz,q,mix] of bands){
    const w=tau*hz/rate,a=Math.sin(w)/(2*q);
    const f=2*Math.cos(w)/(1+a),g=(a-1)/(1+a),b=Math.sqrt(a)*mix/(1+a);
    let u=0,v=0;
    for(let i=-16384;i<size;i++){
      const y=b*(noise[i&mask]-noise[(i-2)&mask])+f*u+g*v;
      v=u;u=y;
      if(i>=0)out[i]+=y;
    }
  }
  for(let i=0;i<size;i++)power+=out[i]*out[i];
  const gain=Math.sqrt(size/power);
  for(let i=0;i<size;i++)out[i]*=gain;
  return out;
}
function read(wave,at){
  const i=Math.floor(at),mask=wave.length-1;
  return wave[i&mask]+(at-i)*(wave[(i+1)&mask]-wave[i&mask]);
}

// 短促的轮轨接触，随后是桥面低频振动和沿河两侧不等时的反射。
function strike(rate,index,steel,deck){
  const count=Math.round(rate*.88),dry=new Float32Array(count);
  const left=dry.slice(),right=dry.slice(),offset=index*21773;
  const damp=1+index*.043;
  for(let i=0;i<count;i++){
    const t=i/rate,phase=t*tau;
    const onset=smooth(t/.003);
    const clang=.43*Math.sin(phase*(621+5*index))+.36*Math.sin(phase*1054)+.27*Math.sin(phase*1847);
    const thud=.78*Math.sin(phase*(119+index))+.49*Math.sin(phase*208)+.38*Math.sin(phase*327);
    dry[i]=onset*(
        (read(steel,i+offset)*1.53+1.23*clang)*Math.exp(-42*t*damp)
       +(read(deck,i+offset)*.77+thud)*Math.exp(-16*t*damp)
       +(.33*Math.sin(phase*71)+.27*read(deck,offset+2*i)+.095*Math.sin(phase*417))*Math.exp(-6*t));
  }
  for(const [delay,l,r] of [[0,1,1],[.012,.32,.31],[.057,.27,.07],[.094,.08,.32],[.164,.17,.04],[.219,.035,.16],[.326,.09,.03],[.391,.025,.065]]){
    const start=Math.round(rate*delay);
    let shade=0;
    for(let i=start;i<count;i++){
      shade+=(dry[i-start]-shade)*(delay ? .185 : 1);
      left[i]+=l*shade;right[i]+=r*shade;
    }
  }
  return [left,right];
}

function field(t,offset,p){
  const {emitted,distance,pan}=travel(t,offset,p);
  const near=Math.min(1.2,48/distance);
  const u=emitted-railMid;
  const approach=smooth((u+15)/7)*smooth((15-u)/7);
  const gain=.035*approach*near**1.49;
  // 桥上枕木每隔 72 cm。低频轻微起伏，高频在驶近时才听清。
  const phase=tau*(u*crossing.speed+offset)/.72;
  const roll=gain*(1+.068*Math.sin(phase)+.094*Math.sin(5.47*u+offset));
  const air=gain*near*(.6+.088*Math.sin(phase+.9)+.08*Math.sin(u*3.5));
  return {emitted,pan,roll,air};
}

export function createRailVoice(rate){
  const size=1<<18;
  const deck=metal(size,rate,3701,[[54,4,.39],[82,6,.7],[126,2.2,.52],[174,3,.44],[258,2,.26]]);
  const wheels=metal(size,rate,821,[[278,2,.69],[495,4,.54],[803,7,.33],[1172,4,.42],[1820,3,.25],[2950,3,.19]]);
  const rail=metal(size,rate,193,[[324,11,.39],[732,21,.47],[1493,19,.36],[2158,9,.44],[3700,1.2,.38]]);
  // 钢轨窄频振动叠在滚动声下，桥头与车尾各有一次较轻的擦响。
  const ring=metal(size,rate,1799,[[501,73,.29],[867,91,.69],[1344,116,.65],[1731,85,.4],[2404,93,.18]]);
  const impulses=Array.from({length:5},(_,j)=>strike(rate,j,rail,deck));
  function rolling(buffer,side,start,end,seed){
    // 左右耳的传播时差随角度变化，低频保留较宽的中心声像。
    const time=a=>(a.emitted+side*a.pan*.00029)*rate;
    const count=buffer.length;
    const first=time(start),step=(time(end)-first)/count;
    const gain=(f,key,pan)=>f[key]*Math.sqrt(1+side*pan*f.pan);
    let low=gain(start,'roll',.65),high=gain(start,'air',.91);
    const dl=(gain(end,'roll',.65)-low)/count,dh=(gain(end,'air',.91)-high)/count;
    for(let i=0;i<count;i++){
      const sample=first+step*i,at=sample+seed;
      // 传动齿轮的弱窄带声和金属噪声使用同一个发声时刻，多普勒来自传播时差的变化。
      const t=sample/rate;
      const motor=.28*Math.sin(tau*307.4*t+.65*Math.sin(4.3*t)+seed)
                 +.21*Math.sin(tau*619.5*t+.54*Math.sin(5.1*t)+seed)
                 +.12*Math.sin(tau*940.7*t+2.1*Math.sin(8.3*t)+seed);
      const u=t-railMid;
      const rub=.17+.32/(1+((u+2.4)*1.7)**2)+.53/(1+((u-1.75)*1.65)**2);
      const reflection=read(deck,at-(side>0?4134:6314));
      buffer[i]+=low*(read(deck,at)+.28*reflection)
                +high*(read(wheels,at)+.34*read(rail,at*1.013)+motor+rub*read(ring,at));
      low+=dl;high+=dh;
    }
  }
  return (left,right,frame,poseA,poseB)=>{
    const t=frame/rate,count=left.length,until=t+count/rate;
    if(until<railMid-16||t>railMid+17)return;
    for(const [i,offset] of carOffsets.entries()){
      const start=field(t,offset,poseA),end=field(until,offset,poseB);
      if(!(start.roll||end.roll))continue;
      rolling(left,-1,start,end,75893*i);
      rolling(right,1,start,end,75893*i);
    }
    for(const hit of wheelEvents){
      if(hit.time>until)break;
      if(t-hit.time>1.25)continue;
      const [a,b]=impulses[hit.variant];
      const distance=p=>Math.hypot(hit.x-p.x,track.top-p.y,track.z-p.z);
      const d=distance(poseA),next=distance(poseB);
      const at=(t-hit.time-d/c)*rate,step=1+(d-next)*rate/(count*c);
      const pan=(Math.cos(poseA.yaw)*(hit.x-poseA.x)-Math.sin(poseA.yaw)*(track.z-poseA.z))/d;
      const gain=.075*hit.level*Math.min(1.16,48/d);
      const l=gain*Math.sqrt(1-.66*pan),r=gain*Math.sqrt(1+.66*pan);
      for(let i=0;i<count;i++){
        const j=at+step*i;
        if(j<0||j>=a.length-1)continue;
        const k=Math.floor(j);
        left[i]+=l*(a[k]+(j-k)*(a[k+1]-a[k]));
        right[i]+=r*(b[k]+(j-k)*(b[k+1]-b[k]));
      }
    }
  };
}
