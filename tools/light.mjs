// 过桥、跨圈取样。
export const lightStarts=[0,58,89,124,211];
export const lightTimes=lightStarts.flatMap(start=>Array.from({length:240},(_,i)=>start+i/30));
export const lightPhotos=[30,450,600,900,1110];
