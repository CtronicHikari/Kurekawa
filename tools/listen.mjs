// 过桥与跨圈取样。
export const soundShots=[[80,26],[25,6],[212,8]];
export const soundTimes=soundShots.flatMap(([t,len])=>Array.from({length:len*30},(_,i)=>t+i/30));

// 竖屏分镜的连续性测试。1344 帧刚好对应 2100 个 AAC 帧。
export const reelShots=[[55,6],[81,24],[114,5],[144,4.8],[50,5]];
export const reelTimes=reelShots.flatMap(([t,len])=>Array.from({length:len*30},(_,i)=>t+i/30));
