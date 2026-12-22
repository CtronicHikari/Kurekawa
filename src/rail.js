// 共享轨道基准。中心沿 +X 行进，车体原点位于中间车正下方轨顶。
// 车辆完全驶出两端建筑遮挡区才隐藏，下一圈不在画面中折返。
export const track=Object.freeze({z:-58.6,top:6.15,gauge:1.435,contact:10.95});
export const crossing=Object.freeze({start:31,mid:37.85,center:14.8,speed:11.8,limit:114});
// 车体与声场共享三节车的中心距、转向架偏移和轴距的一半。
export const consist=Object.freeze({spacing:17.5,bogie:5.83,axle:1.09});
export function railPosition(seconds){
  return crossing.center+(seconds-crossing.mid)*crossing.speed;
}
export function trainX(seconds){
  const x=railPosition(seconds);
  return Math.abs(x)<crossing.limit?x:null;
}
