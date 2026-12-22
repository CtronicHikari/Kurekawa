// 暮川町 · 雨垂、路面修补和材料边缘。标记随合批顶点传递，不拆分批次。
import * as T from 'three';

export const marking=c=>({c,coat:1});
export const plaster=c=>({c,coat:2});
export const alloy=c=>({c,coat:3});
export const timber=c=>({c,coat:4});

// 主街路面只铺一张单通道的修补图。左、右边界留空，跨出取样范围不会滚动重复。
// 1 个像素对应 1.56 厘米，128 表示原路面。施工缝、旧修补面和零星开裂分开画。
export function roadRepairs(){
  const width=512,height=4096,scale=64;
  const data=new Uint8Array(width*height).fill(128);
  let seed=49007;
  function rand(){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  }
  function dab(x,z,radius,value){
    const cx=scale*(x+4),cy=scale*(8-z),r=radius*scale;
    for(let j=Math.floor(cy-r);j<=cy+r+1;j++){
      if(j<=0||j>=height-1)continue;
      for(let i=Math.floor(cx-r);i<=cx+r+1;i++){
        if(i<=0||i>=width-1)continue;
        const t=Math.min(1,Math.max(0,r+.6-Math.hypot(i-cx,j-cy)));
        const index=j*width+i;
        data[index]=Math.round(data[index]+t*(value-data[index]));
      }
    }
  }
  function seam(x,z,a,b,depth,bend){
    const length=Math.hypot(a-x,b-z),n=Math.ceil(length*64);
    let offset=0;
    for(let k=0;k<=n;k++){
      const t=k/n;
      if(k%4===0)offset=offset*.82+(rand()-.5)*bend;
      const d=offset*Math.sin(Math.PI*t);
      const X=x+(a-x)*t+d*(b-z)/length,Z=z+(b-z)*t-d*(a-x)/length;
      const r=(.55+.65*rand())*depth;
      if(k%3===0)dab(X+.024,Z+.017,r*.67,140);
      dab(X,Z,r,56+16*rand());
    }
  }
  // 维修井周围的冷补料有一圈压痕，分量随井盖磨损变化。
  for(let z=-50;z<=-2;z+=12){
    for(let i=0;i<360;i++){
      const a=Math.PI*i/180,r=.401+rand()*.019;
      dab(.26+r*Math.cos(a),z+r*Math.sin(a),.02+.052*rand(),94+rand()*22);
    }
    for(let k=0;k<3;k++){
      const a=(k+rand())*2,x=Math.cos(a),y=Math.sin(a),r=.58+rand()*.42;
      seam(.26+.4*x,z+.4*y,.26+r*x,z+r*y,.008,.071);
    }
  }
  for(const [x,z,w,h] of [[-.55,-2.83,3.21,.57],[1.14,-14.91,1.49,2.64],[-2.63,-26.09,2.28,1.16],[.93,-38.3,1.7,3.44]]){
    for(let j=z;j<z+h;j+=1/scale)for(let i=x;i<x+w;i+=1/scale){
      data[Math.floor((8-j)*scale)*width+Math.floor((i+4)*scale)]=101+rand()*17;
    }
    for(const i of [x,x+w])seam(i,z,i,z+h,.016,.022);
    for(const j of [z,z+h])seam(x,j,x+w,j,.017,.026);
  }
  for(let j=0;j<22;j++){
    const s=j%2?1:-1,x=s*(.68+1.43*rand()),z=5.1-j*2.58-rand()*.93;
    seam(s*2.68,z-.7,x,z,.009+.006*rand(),.086);
    seam(x,z,x+s*.25,z+.75,.008,.064);
    if(j%3===0)seam(x,z,x-s*.31,z+.43,.007,.06);
  }
  // 一道较旧的纵向摊铺接缝在路面修补处中断。
  for(const [a,b] of [[5,1],[-3.4,-10.5],[-16,-20],[-27.5,-32],[-35,-46]]){
    seam(-.79,a,-.84,b,.011,.038);
  }
  const map=new T.DataTexture(data,width,height,T.RedFormat);
  map.generateMipmaps=true;
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
  map.anisotropy=4;map.needsUpdate=true;
  return map;
}

export const pavementLight=`
      #ifdef ROAD_TOP
        // 橡胶磨平的车辙交替映出晚霞与天空。粗粒石屑在反光边缘较明显。
        float distanceFade=1.-smoothstep(19.,46.,length(cameraPosition-p));
        float rubber=abs(abs(p.x)-1.37);
        float trail=abs(rubber-.71+.038*stain);
        float pressed=1.-smoothstep(.05,.21,trail);
        float duskRay=pow(max(0.,dot(reflected,normalize(vec3(.27,.12,-1.)))),19.);
        float roughness=clamp(.41+.59*grit+.67*stain,.04,.9);
        float repaired=texture2D(repairs,(vec2(p.x,-p.z)+vec2(4.,8.))/vec2(8.,64.)).r*(255./128.);
        float centerRoad=1.-smoothstep(2.74,2.87,abs(p.x));
        vec3 lustre=mix(vec3(.029,.043,.087),vec3(.154,.069,.017),duskRay);
        outgoingLight+=lustre*roughness*(.42+.83*pressed)*distanceFade*centerRoad;
        outgoingLight*=1.+distanceFade*centerRoad*(repaired-1.-.13*pressed+.13*grit-.06);
      #endif
      #ifdef COURTYARD
        // 店前的混凝土按实际米制分仓。靠檐处积水痕浅，下缘只在侧光中显现。
        vec2 slab=mod(p.xz+vec2(7.85,6.27),vec2(2.38,2.61));
        vec2 gap=min(slab,vec2(2.38,2.61)-slab);
        float aa=min(.075,max(.003,length(fwidth(p.xz))));
        float joint=min(gap.x,gap.y);
        float width=.013+.006*stain;
        float dip=1.-smoothstep(width-aa*.4,width+aa*.6,joint);
        float catchLight=1.-smoothstep(.005,.016+aa,abs(min(slab.x,slab.y)-.023));
        float underEaves=smoothstep(-8.,-7.65,p.x)*(smoothstep(-16.,-15.,p.z));
        float damp=1.-smoothstep(.0,.31,abs(p.x+7.1-.15*stain));
        outgoingLight*=1.+underEaves*(.084*stain+.08*grit-.13*damp+min(1.,.02/aa)*(.152*catchLight-.49*dip));
      #endif
`;

// uv 在单个面的范围内，尺寸用于换算到米。金属倒角和漆线边缘均按投影足迹滤波。
export const materialLight=`
      #ifdef BLOCK_FINISH
      if(streetP.w>.5){
        vec2 faceSize=coatUV.zw;
        vec2 margin=min(coatUV.xy,1.-coatUV.xy)*faceSize;
        float border=faceSize.x==0.?margin.y:min(margin.x,margin.y);
        float closeUp=1.-smoothstep(27.,50.,length(cameraPosition-p));
        if(streetP.w<1.5){
          float nearEdge=1.-smoothstep(.0,.033,border);
          float trackWear=1.-smoothstep(.04,.29,abs(abs(abs(p.x)-1.37)-.71));
          float flake=texture2D(grainTex,p.xz*.117).r-.5;
          float worn=smoothstep(.18,.55,flake+.54*grit+.27*nearEdge+.125*trackWear);
          outgoingLight*=1.-closeUp*(.55*worn+.16*nearEdge+.096*trackWear+.068-.18*stain);
        }else if(streetP.w<2.5){
          // 压顶下、落水管旁和地脚的积灰深浅不同，灰泥本色在中部露出。
          float corner=1.-smoothstep(.05,.52,margin.x);
          float drip=texture2D(grainTex,coating*vec2(.034,.0019)).r-.5;
          float streak=smoothstep(.08,.46,drip+.39*wash+.24*stain);
          float edgeWet=1.-smoothstep(.06,.64+stain*.4,margin.y);
          float splash=1.-smoothstep(.12,.82+.29*wash,max(0.,p.y));
          float dusty=.18*splash+.13*corner+.089*edgeWet+streak*(.14+.19*corner+.25*edgeWet);
          vec3 plasterTone=vec3(.94,.91,.83)*dusty;
          outgoingLight*=1.+wall*closeUp*(.16*stain+.108*grit+.064*wash-plasterTone);
        }else if(streetP.w<3.5){
          // 近看折边读成毫米级的漆面磨光，远看随投影面积渐弱。
          float foot=clamp(length(cameraPosition-p)*.00092,.001,.035);
          float bright=1.-smoothstep(.002,.006+foot,border);
          float top=clamp(wn.y+.44*wall+.24*edge,0.,1.);
          float nick=clamp(.71+.59*grit+.48*wash,.09,1.);
          float stainAtFoot=1.-smoothstep(.12,.46+.14*stain,p.y);
          vec3 skyTint=mix(vec3(.063,.092,.162),vec3(.26,.12,.066),
             smoothstep(.36,.92,dot(reflected,vec3(.34,.21,-.915))));
          vec3 glint=skyTint*(.13+.39*edge+.67*bright*min(1.,.006/foot));
          outgoingLight*=1.+(.15*stain+.16*grit-.19*stainAtFoot)*closeUp;
          outgoingLight+=glint*nick*top*closeUp;
        }else{
          // 咖啡馆门框、河畔座板的纹理沿长边。轮廓磨浅，板芯偏暖。
          vec2 board=coatUV.xy*faceSize;
          if(faceSize.y>faceSize.x)board=board.yx;
          float fibre=texture2D(grainTex,board*vec2(.013,.67)+.051*stain).r-.5;
          float rub=1.-smoothstep(.001,.018,border);
          outgoingLight*=1.+closeUp*(.32*fibre+.17*stain+.18*rub);
          outgoingLight+=vec3(.043,.022,.009)*rub*closeUp;
        }
      }
      #endif
`;
