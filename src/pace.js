// 轨迹与街景按 0–88 的相位编排。进度条、拍摄、列车和环境使用实际秒数。
import {tour,bankPhase as bank,stops as markers,duration as span} from './motion.js';
import {crossing} from './rail.js';

export const tempo=2.25;
export const riverStart=bank*tempo, riverEnd=riverStart+18;
export const atPhase=p=>p*tempo+(p>bank?riverEnd-riverStart:0);
export const phaseAt=t=>t<riverStart?t/tempo:t<=riverEnd?bank:(t-(riverEnd-riverStart))/tempo;
export const duration=atPhase(span);
export const stops=markers.map(({name,time})=>({name,time:atPhase(time)}));

// 镜头先安定，列车才进画。车尾驶远后看一会儿倒影，再离开河岸。
export const railMid=riverStart+7.5;
export const railStart=railMid-(crossing.mid-crossing.start);
export const railPhase=t=>crossing.mid+(t-railMid);

// 小车保留独立车速，在街尾停车再掉头，在红灯外等待。
// 用静止时段吸收多出的时间，让跨圈的速度、位置及车轮角度连续。
export function roadPhase(t){
  const speed=.72,wait=1.45;
  const arrival=atPhase(46),leave=duration+wait-(span-77.58)/speed;
  if(t<21.3/speed+wait)return (t-wait)*speed;
  // 镜头隔河看公寓时完成掉头，列车经过时让街角的车停着。桥上净空后再驶向路口。
  const turn=atPhase(21);
  if(t<turn)return 21.3;
  if(t<arrival-(47-35.5)/speed)return Math.min(35.5,21.3+(t-turn)*speed);
  if(t<arrival)return 47+(t-arrival)*speed;
  if(t<leave)return 47+(77.58-47)*(t-arrival)/(leave-arrival);
  return span+(t-duration-wait)*speed;
}

export function promenade(view=0,still=0,routeStops=stops){
  // 在真实时间轴上锁定机位、跳站、拖动。停靠时钟照走，只有取景和街区相位停住。
  const path=tour(view,still,routeStops,duration);
  return {
    get time(){return path.time;},
    get elapsed(){return path.elapsed;},
    get phase(){return phaseAt(path.time);},
    get cameraTime(){return phaseAt(path.cameraTime);},
    get stop(){return path.stop;},
    get pinned(){return path.pinned;},
    get playing(){return path.playing;},
    get preset(){return path.preset;},
    setMarkers(next){path.setMarkers(next);},
    pinAt(t){path.pinAt(t);},
    togglePin(){path.togglePin();},
    toggle(){path.toggle();},
    restart(){path.restart();},
    seek(t){path.seek(t);},
    station(t){path.station(t);},
    advance(dt){path.advance(dt);}
  };
}
