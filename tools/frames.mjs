// 逐帧取景采用 30 fps，音频按 48 kHz 合成。
export const takes=[[0,4],[26,4],[65,4],[88,10],[119,4],[130,2],[214,4]];
export const stills=[1,28,68,93,121,131,216];
export const samples=shots=>shots.flatMap(([s,n])=>Array.from({length:Math.round(n*30)},(_,k)=>s+k/30));
export const times=samples(takes);
export const frames=stills.map(t=>times.indexOf(t));
export const code=i=>'0'.repeat(Math.max(0,4-String(i).length))+i;
