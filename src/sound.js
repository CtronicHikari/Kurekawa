// 实时和离线共用 48 kHz 立体声渲染。每块 10 ms，声场随视角变化，运动沿用导览时钟。
import {journeyPose} from './journey.js';
import {poseAt} from './motion.js';
import {phaseAt,duration} from './pace.js';
import {createTownSound} from './townsound.js';
import {createRailVoice} from './railvoice.js';

export const sampleRate=48000, blockSize=480, cycleSamples=duration*sampleRate;

export function createSound(getRoute=()=>1){
  const town=createTownSound(sampleRate),rail=createRailVoice(sampleRate);
  return (left,right,frame,aspect=16/9,pin=null)=>{
    const pose=getRoute()===2?journeyPose:poseAt;
    const a=pose(pin??phaseAt(frame/sampleRate),aspect);
    const b=pose(pin??phaseAt((frame+left.length)/sampleRate),aspect);
    town(left,right,frame,a,b);
    rail(left,right,frame,a,b);
    for(let i=0;i<left.length;i++){
      left[i]=Math.tanh(1.42*left[i]);
      right[i]=Math.tanh(1.42*right[i]);
    }
  };
}
