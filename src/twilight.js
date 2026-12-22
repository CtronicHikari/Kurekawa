// 一圈是一段循环暮色，观车时太阳仍在桥上，仰拍时进入蓝调，回程回暖。
import {seconds} from './edition.js';
const ramp=(a,b,x)=>{
 const v=Math.min(1,Math.max(0,(x-a)/(b-a)));
 return v*v*v*(10-15*v+6*v*v);
};
export const night={value:0},lantern={value:0};
export function eveningAt(secondsIn){
 const t=((secondsIn%seconds)+seconds)%seconds;
 const returnLight=ramp(157,seconds,t);
 const drop=(.34*ramp(0,127,t)+.66*ramp(93,158,t))*(1-returnLight);
 const blue=ramp(92,151,t)*(1-returnLight);
 const lamp=ramp(37,98,t)*(1-ramp(175,215,t));
 return {east:.343+.135*drop,height:.208-.212*drop,blue,lamp};
}
