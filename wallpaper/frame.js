// 榉树下。只有屏幕宽高比改变时才重新取景。世界、车辆与声场使用各自的时钟。
export const start = 72;
export function riverside(aspect = 16/9) {
  const wide = Math.min(1,Math.max(0,(aspect-2.3)/1.2));
  return {
    x:5.36, y:2.14, z:-3.62,
    yaw:-.33, pitch:.014-.034*wide,
    zoom:Math.min(1.58,3.22/aspect,.94+.48*aspect)
  };
}
