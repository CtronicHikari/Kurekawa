import * as T from 'three';

// 将两岸临河的灯窗投到各自的立面。沿河每米 4 格，向上每米 6 格。
// RGB 为溢光，A 记下窗户离岸的深度，用于剔除同方向的后排楼和路边物件。
const columns=400,rows=96;
export function windowSpill(){
  const data=new Uint8Array(columns*rows*2*4);
  const map=new T.DataTexture(data,columns,rows*2);
  map.magFilter=map.minFilter=T.LinearFilter;
  const rooms=[];
  function register(x,y,z,w,h,tint,id){
    const east=x>0;
    const distance=x-(east?30:-9);
    if(distance<0||distance>8||z< -54||z>44)return;
    const u=(z+55)*4,v=y*6;
    const color=new T.Color(tint);
    const pixels=[];
    // 对实际窗矩形求距离，越接近檐下与窗沿越亮。
    for(let j=Math.max(0,Math.floor(v-3*h-10));j<Math.min(rows,v+3*h+10);j++){
      for(let i=Math.max(0,Math.floor(u-2*w-7));i<Math.min(columns,u+2*w+7);i++){
        const dx=Math.max(0,Math.abs(i+.5-u)*.25-w*.43);
        const dy=Math.max(0,Math.abs(j+.5-v)/6-h*.39);
        const weight=226*Math.exp(-2.4*dx*dx-1.95*dy*dy);
        if(weight<1)continue;
        pixels.push({k:4*((j+(east?rows:0))*columns+i),weight});
      }
    }
    rooms.push({pixels,color,depth:Math.round(255*distance/8),id,level:-1});
  }
  function update(levelFor){
    let dirty=false;
    for(const r of rooms){
      const next=r.id?levelFor(r.id):1;
      if(next!==r.level){dirty=true;r.level=next;}
    }
    if(!dirty)return;
    data.fill(0);
    for(const {pixels,color,level,depth} of rooms){
      if(!level)continue;
      for(const {k,weight} of pixels){
        const power=weight*level;
        if(power<=Math.max(data[k],data[k+1],data[k+2]))continue;
        data[k]=Math.round(power*color.r);
        data[k+1]=Math.round(power*color.g);
        data[k+2]=Math.round(power*color.b);
        data[k+3]=depth;
      }
    }
    map.needsUpdate=true;
  }
  return {map,register,update};
}
export const spill=windowSpill();
