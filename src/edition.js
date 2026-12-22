// 常规浏览器持续演进。只在整圈母版取景时，给环境各自的时间加闭环约束。
export const master=false;
export const seconds=216;
export const periodic=(frequency,period=seconds)=>Math.round(frequency*period)/period;
export const rate=radians=>periodic(radians/(Math.PI*2))*Math.PI*2;
export function season(t){
  const u=Math.min(1,Math.max(0,(t-112)/88));
  return u*u*(3-2*u);
}
// 仰拍时视野最低处仍在地平线之上。水面在画外换到下一圈前的负时间。
export const tide=(t,cut=149)=>t<cut?t:t-seconds;

