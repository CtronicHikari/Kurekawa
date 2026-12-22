// 暮川町 · 沿街杂景。换站、暂停、回拖时都从导览秒数求值，不累计帧间误差。
import * as T from 'three';
import {ball,block,box,ink,mat,plane,rod,shade} from './build.js';
import {timber,alloy} from './patina.js';
import {seconds} from './edition.js';
import {windAt} from './wind.js';

const {sin,cos,PI}=Math,tau=2*PI;
const smooth=T.MathUtils.smoothstep;
const iron=alloy(0x514455),wood=timber(0x825340);
const gold=alloy(0xdaac68);
const tauPerSec=tau/seconds;

// 一束小花。沿每根枝条长出两片叶子，开花的方向稍向街面，花心和花萼分色。
function posy(x,y,z,scale,n,tints){
  for(let i=0;i<n;i++){
    const a=2.4*i+z,dr=scale*.168*Math.sqrt(i/n);
    const u=x+cos(a)*dr,v=z+sin(a)*dr,h=y+(.34+.065*sin(i*5)-.092*i/n)*scale;
    rod(x,y,z,u,h,v,.006*scale,0x697640,5,.002*scale);
    for(let sign of [-1,1]){
      const f=.48+.14*sign,off=(a+.9*sign);
      const ox=x+(u-x)*f,oy=y+(h-y)*f,oz=z+(v-z)*f;
      rod(ox,oy,oz,ox+.118*scale*cos(off),oy+.087*scale,oz+.118*scale*sin(off),.004*scale,0x5b8445,5,.026*scale);
      ball(ox+.128*scale*cos(off),oy+.095*scale,oz+.128*scale*sin(off),scale*.034,scale*.018,scale*.034,0x7e9950,6);
    }
    const tone=mat(tints[i%tints.length],.87);
    const d=scale*(.016+.005*cos(i));
    for(let j=0;j<6;j++){
      const p=tau*j/6+a;
      ball(u+d*cos(p),h+d*sin(p),v-d*cos(p),d*.91,d,d*.91,tone,6);
    }
    ball(u+.53*d,h+.24*d,v+.44*d,d*.72,d*.71,d*.72,mat(0xd58b2e,.94),6);
  }
}
function crock(x,z,s,pot,tints){
  const r=.128*s,top=.101+.237*s;
  block(x-r,z-r,x+r,z+r);
  shade(x,.111,z,r*1.92,r*1.88,.77);
  rod(x,.103,z,x,top,z,r*.68,pot,12,r);
  rod(x,top-.026*s,z,x,top+.006*s,z,r*1.08,pot,12);
  rod(x,top-.002*s,z,x,top+.009*s,z,r*.92,0x453237,12);
  posy(x,top,z,s,8,tints);
}

function streetObjects(){
  // 现有蓝色单车。窄底纸包立在前筐内，包口上方露一束雏菊。
  const x=-4.24,z=.18;
  rod(x,.908,z+.581,x,1.178,z+.584,.071,0xb98963,7,.119);
  rod(x,1.11,z+.584,x,1.125,z+.584,.113,0x865340,7,.115);
  posy(x,1.158,z+.579,.82,10,[0xffecaf,0xffba34,0xfff2ca,0xffac51]);
  // 车铃、前灯和带皮扣的驮包，避开踏板和钢丝。
  ball(x+.164,1.207,z+.319,.029,.026,.029,gold,10);
  rod(x,.892,z+.603,x,.829,z+.603,.012,iron,6);
  rod(x,.806,z+.579,x,.806,z+.669,.047,iron,10,.052);
  rod(x,.806,z+.669,x,.806,z+.676,.04,mat(0xffe6b9,.86),10);
  box(x+.113,.682,z-.556,.104,.255,.333,0x835036);
  box(x+.123,.776,z-.556,.108,.085,.346,0xa26642);
  for(const s of [-1,1]){
    box(x+.179,.736,z-.556+s*.102,.014,.149,.027,0x573631);
    box(x+.187,.69,z-.556+s*.102,.007,.021,.038,gold);
    rod(x+.064,.814,z-.556+s*.102,x+.17,.814,z-.556+s*.102,.011,0x624b36,6);
  }
  const coral=[0xfb8463,0xffbe9b,0xee6566,0xffe7b6],cream=[0xe9dee2,0xedaa40,0xffebac];
  crock(-5.438,-17.315,1.15,0x6f928e,coral);
  crock(-5.116,-17.547,.81,0xb96e4e,cream);
  crock(-5.103,-23.036,.95,0xb17145,coral);
  crock(-7.522,-7.382,.85,0x617c80,cream);
  crock(-7.472,-8.29,.97,0xb6745f,coral);
  // 临河集市的旧传单。旧纸底色、三色套印、折痕和褪色都在初始化时绘制。
  const notice=ink(384,544,(c,w,h)=>{
    c.fillStyle='#f5dfbe';c.fillRect(0,0,w,h);
    c.fillStyle='#174d56';c.fillRect(16,16,w-32,h-32);
    c.fillStyle='#f5ddb3';c.fillRect(21,21,w-42,h-42);
    c.fillStyle='#df754f';c.beginPath();c.arc(192,199,122,PI,2*PI);c.fill();
    c.fillRect(70,198,244,55);
    c.fillStyle='#f9c17f';c.fillRect(70,175,244,74);
    c.fillStyle='#ffeead';c.beginPath();c.arc(236,175,52,0,tau);c.fill();
    for(const y of [134,142,163,182])c.fillRect(y-42,y,y*.42,3);
    for(const s of [-1,1]){
      c.fillStyle='#2f7270';
      for(let i=0;i<5;i++){
        const u=192+s*(73+i*11);
        c.fillRect(u,228-i*7+(i%2)*19,12,62);
      }
    }
    c.fillStyle='#284551';c.fillRect(49,225,286,12);
    for(const x of [95,193,281])c.fillRect(x,235,14,34);
    c.fillRect(46,264,292,17);
    for(let i=0;i<3;i++){
      const u=113+64*i;c.fillRect(u,193,61,31);
      c.fillStyle='#ffdf9d';
      for(let j=0;j<5;j++)c.fillRect(u+4+j*11,197,8,14);
      c.fillStyle='#284551';
    }
    c.fillStyle='#277678';
    for(let i=0;i<4;i++)c.fillRect(51+i*14,284+i*7,282-i*28,4);
    c.textAlign='center';c.font='bold 28px serif';c.fillStyle='#73473e';
    c.fillText('暮　川　町',192,58);
    c.font='bold 65px serif';c.fillStyle='#234451';c.fillText('夕涼み市',192,389);
    c.fillStyle='#ae4e3a';c.font='bold 50px Georgia,serif';c.fillText('8.17  —  18',192,452);
    c.fillStyle='#3f5862';c.font='bold 25px serif';c.fillText('暮 川 橋 広 場',192,496);
    let seed=74;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    for(let i=0;i<4200;i++){
      const x=random()*w,y=random()*h;
      c.fillStyle=i%3?'#ffe0b52e':'#623a3721';
      c.fillRect(x,y,1+random()**4*8,1+random()*3);
    }
    for(const p of [84,257,442]){
      c.fillStyle='#8f625d47';c.fillRect(0,p,w,2);
      c.fillStyle='#ffebbd6a';c.fillRect(0,p+2,w,2);
    }
    for(const p of [43,303])for(const q of [20,508]){
      c.fillStyle='#d4ba92ac';c.fillRect(p,q,38,20);
    }
  },.79);
  const X=-4.85,Z=-18.64,a=1.31;
  const point=(u,d)=>[X+cos(a)*u+sin(a)*d,Z-sin(a)*u+cos(a)*d];
  block(X-.47,Z-.43,X+.122,Z+.335);
  shade(X-.03,.106,Z,.61,.78,.61);
  box(X,.698,Z,.675,.93,.058,wood,a);
  const [px,pz]=point(0,.031);
  plane(px,.699,pz,.58,.82,notice,a);
  for(const s of [-1,1]){
    const [u,v]=point(.312*s,0),[f,g]=point(.312*s,-.364);
    rod(u,.101,v,u,1.182,v,.034,wood,6);
    rod(f,.101,g,u,1.117,v,.029,wood,6);
    rod(f+.103,.439,g+.027,u,.439,v,.007,iron,6);
    ball(u+.03,1.12,v,.015,.014,.014,gold);
  }
}

// 同一张图集上分开布边、门帘与透光帘。缝线被布料的真实起伏带动。
function fabric(){
  const cloth=ink(1024,512,(c,w,h)=>{
    c.fillStyle='#f2d5ae';c.fillRect(0,0,w,h);
    for(let i=0;i<23;i++){
      c.fillStyle=i%2?'#fceec9':'#346f74';c.fillRect(i*w/23,0,w/23+1,120);
      c.fillStyle='#3b34315e';c.fillRect(i*w/23,0,2,120);
    }
    c.fillStyle='#e6b575';c.fillRect(0,88,w,8);
    c.fillStyle='#28382d7d';c.fillRect(0,98,w,2);
    c.fillStyle='#274f56';c.fillRect(0,120,w,256);
    c.fillStyle='#376664';c.fillRect(0,138,w,16);
    const paper='#ffe3ac';
    c.fillStyle=paper;
    c.beginPath();c.arc(478,233,64,0,tau);c.fill();
    c.fillStyle='#274f56';c.beginPath();c.arc(501,215,63,0,tau);c.fill();
    c.fillStyle=paper;
    for(const y of [301,322,344]){
      for(let i=0;i<w;i++)c.fillRect(i,y+6*sin(.04*i+.027*y),1,2.8);
    }
    c.fillRect(0,364,w,3);
    c.font='bold 86px serif';c.fillText('月',131,269);c.fillText('舟',760,269);
    c.fillStyle='#f2d2a2';c.fillRect(0,376,w,136);
    for(let i=0;i<w;i+=32){
      c.fillStyle='#89563355';c.fillRect(i,376,7,136);
      c.fillStyle='#ffffd588';c.fillRect(i+7,376,6,136);
    }
    for(const y of [463,470,495]){c.fillStyle='#744b357d';c.fillRect(0,y,w,2)}
    for(let i=0;i<w;i+=5){
      c.fillStyle=i%2?'#fff5b306':'#40282c0b';c.fillRect(i,0,2,h);
    }
  },0);
  cloth.side=T.DoubleSide;cloth.name='月舟 · 帆布与窗帘';
  cloth.emissive.setRGB(.04,.018,.008);
  return cloth;
}

// 所有布片的上沿固定。按缝线分段，衣物与毛巾各有一个摆动相位。
function sheets(){
  const pos=[],uv=[],indices=[],sections=[];
  function strip({x,y,z,w,h,facing=1,depth=0,motion,phase=0,across=10,down=4,
    u0=0,u1=1,v0=0,v1=1,scallop=0,flair=0}){
    const start=pos.length/3;
    sections.push({start,across,down,motion,phase,x,z,h});
    for(let j=0;j<=down;j++)for(let i=0;i<=across;i++){
      const s=i/across,t=j/down,edge=1-cos(s*tau*(across/6));
      const span=w*(1+flair*sin(PI*t));
      pos.push(x+facing*depth*edge,y-h*t-t*scallop*edge,z-facing*(s-.5)*span);
      uv.push(u0+s*(u1-u0),v1+t*(v0-v1));
      if(i<across&&j<down){
        const a=start+j*(across+1)+i,b=a+across+1;
        indices.push(a,b,a+1,b,b+1,a+1);
      }
    }
  }
  function build(g){
    const data=new T.Float32BufferAttribute(pos,3).setUsage(T.DynamicDrawUsage);
    g.setAttribute('position',data);g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setIndex(indices);g.deleteAttribute('normal');g.computeVertexNormals();
    g.computeBoundingBox();g.computeBoundingSphere();
    g.boundingBox.expandByScalar(.125);g.boundingSphere.radius+=.125;
    const rest=data.array.slice();
    return t=>{
      const a=tauPerSec*t,join=smooth(t,211,216);
      for(const sheet of sections){
        const {x,z,start,across,down,motion,phase,h}=sheet;
        const gust=windAt(x,z,t)*(1-join)+windAt(x,z,t-seconds)*join;
        const flow=motion*(.18+.82*gust);
        const lift=.45*sin(a*38+phase)+.55*sin(a*67+x+z);
        for(let j=1;j<=down;j++){
          const v=j/down;
          const sway=flow*v*(.70+.25*sin(a*58+phase-v)+.09*sin(a*97+v*2));
          for(let i=0;i<=across;i++){
            const k=(start+j*(across+1)+i)*3;
            const curl=sin(a*119+phase+i*5/across-v*1.8);
            const dx=sway*(1+curl*.15);
            data.array[k]=rest[k]-dx;
            data.array[k+1]=rest[k+1]+dx*dx/(2*h*v);
            data.array[k+2]=rest[k+2]+v*flow*(.28+.42*lift+curl*.09);
          }
        }
      }
      data.needsUpdate=true;
    };
  }
  return {strip,build};
}

function cafe(scene){
  const {strip,build}=sheets();
  const rail=-5.467;
  rod(rail,2.276,-20.571,rail,2.276,-19.429,.019,wood,9);
  for(const s of [-1,1])rod(-5.659,2.276,-20+.546*s,rail,2.276,-20+.546*s,.016,iron);
  // 杆和门框之间留出布帘向内摆动的距离。窗帘边缘落在外窗框内。
  for(let i=0;i<2;i++){
    strip({x:rail,y:2.287,z:-20+(i===0 ? .266 : -.266),w:.523,h:.436,depth:.012,
      motion:.068,phase:i*1.4,across:24,down:8,u0:i*.5,u1:(i+1)*.5,v0:140/512,v1:389/512});
  }
  for(const sign of [-1,1])for(const edge of [-1,1]){
    strip({x:-5.661,y:5.68,z:-20+sign*7.51*.229+.927*edge,w:.394,h:1.45,depth:.014,
      motion:.017,phase:edge+sign*1.8,across:18,flair:-.27,v0:5/512,v1:131/512});
  }
  box(-4.817,2.391,-20,.059,.019,7.23,0x386265);
  strip({x:-4.791,y:2.391,z:-20,w:7.23,h:.178,motion:.024,scallop:.024,
    across:138,down:3,phase:3.77,v0:397/512,v1:506/512});
  const g=new T.BufferGeometry(),move=build(g);
  const mesh=new T.Mesh(g,fabric());mesh.name='月舟 · 门帘、窗帘与檐边';
  mesh.receiveShadow=true;scene.add(mesh);
  return move;
}

// 此批只有 houses.js 的 dryingRack 所绘四顶点矩形。保持原 UV 和挂杆不动，
// 将衬衣、浴巾分别切成条带。材质仍沿用外墙光照和原透明裁切。
function clothes(g){
  const {position:p,normal}=g.attributes;
  const {strip,build}=sheets();
  for(let k=0;k<p.count;k+=4){
    const y=p.getY(k),x=p.getX(k),z=p.getZ(k);
    const h=y-p.getY(k+2),dz=p.getZ(k+1)-z;
    const facing=Math.sign(normal.getX(k));
    const seams=[0,.381,.754,1];
    for(let j=0;j<3;j++){
      const u0=seams[j],u1=seams[j+1];
      strip({x,y,z:z+dz*(u0+u1)/2,w:Math.abs(dz)*(u1-u0),h,
        u0,u1,across:6,down:6,facing,phase:z+j*1.47,motion:j===2 ? .062 : .098});
    }
  }
  return build(g);
}

// 扇叶位于静止护罩后方，只在网格暗部绘制。小于几像素的扇盘逐渐退到平均转动亮度。
function fans(mesh,clock){
  const material=mesh.material,g=mesh.geometry;
  const wheels=new Float32Array(g.attributes.position.count);
  for(let i=0;i<wheels.length;i+=4)wheels.fill(i*.27,i,i+4);
  g.setAttribute('fanOffset',new T.BufferAttribute(wheels,1));
  const previous=material.onBeforeCompile,key=material.customProgramCacheKey();
  material.customProgramCacheKey=()=>key+'-fan';
  material.onBeforeCompile=shader=>{
    previous.call(material,shader);
    shader.uniforms.turn=clock;
    shader.vertexShader='attribute float fanOffset; varying float offsetFan;\n'+
      shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\noffsetFan=fanOffset;');
    shader.fragmentShader='uniform float turn; varying float offsetFan;\n'+
      shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        vec2 axle=vMapUv-.5;
        float hub=length(axle);
        float area=smoothstep(.11,.14,hub)*(1.-smoothstep(.44,.47,hub));
        float behind=1.-smoothstep(.09,.27,diffuseColor.r);
        float detail=1.-smoothstep(.045,.128,fwidth(hub));
        float wheel=atan(axle.y,axle.x+.00001)+hub*1.55-turn+offsetFan;
        float blade=smoothstep(-.43,.47,sin(3.*wheel));
        diffuseColor.rgb+=vec3(.114,.122,.129)*behind*area*mix(.42,blade,detail);
      `);
  };
  material.needsUpdate=true;
}

// 枯叶随 +Z 主流走。下游吸水下沉，回收时位于镜面之下，再从远处相继浮起。
function flotsam(scene){
  const p=[],rgb=[],indices=[];
  for(let i=0;i<=10;i++){
    const u=i/10,d=u-.5,span=.285*Math.pow(Math.max(0,sin(PI*u)),.79);
    const sweep=.08*sin(u*PI)*d;
    const k=p.length/3;
    for(let j=-1;j<=1;j++){
      p.push(j*span+sweep,.085*d*d+(j===0?.025:0),d);
      const v=j===0?1:j<0 ? .78 : .54;
      rgb.push(v,v,v);
    }
    if(i<10)for(const m of [k,k+1])indices.push(m,m+3,m+1,m+1,m+3,m+4);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  geo.setIndex(indices);
  const foliage=[
    [9.2,-5.4,68,.17],[11,-4.1,67,.131],[8.9,-6.2,63,.192],[10.05,-5.62,65,.147],
    [7.91,-13.3,81,.155],[10.05,-18.7,82,.138],[8.35,-20.7,86,.184],
    [9.83,-24.54,93,.174],[10.22,-24.01,93,.142],[8.65,-27.3,93,.195],
    [14.3,-29.27,93,.178],[13.8,-32.51,93,.161],[22.9,-19.5,107,.162],
    [21.2,-14.1,105,.192],[22.6,-4.8,103,.144]
  ];
  const speed=.226,full=speed*seconds;
  const mesh=new T.InstancedMesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true}),foliage.length);
  mesh.name='暮川 · 随波落叶';
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.boundingSphere=new T.Sphere(new T.Vector3(15,-1.24,-18),45);
  const pose=new T.Object3D();
  const tints=[0xf1b134,0xd1733c,0xd8ac50,0xe58437,0xd89a39];
  foliage.forEach((_,i)=>mesh.setColorAt(i,new T.Color(tints[i%tints.length])));
  scene.add(mesh);
  return t=>{
    const q=t*tauPerSec;
    for(let i=0;i<foliage.length;i++){
      const [x,z,ref,length]=foliage[i],a=i*2.39;
      const progress=(z+speed*(t-ref)+41+full)%full;
      const edge=smooth(Math.min(progress,full-progress),0,1.73);
      pose.position.set(x+.173*sin(12*q+a)+.028*sin(39*q+i),
        -1.236+.0032*cos(137*q+a)-.058*(1-edge),progress-41+.022*sin(41*q+a));
      pose.rotation.set(.07*sin(a+159*q),.64*sin(q*6+1.4*a)+q*(i%3+1)+a,.084*cos(q*126+i));
      pose.scale.setScalar(length);
      pose.updateMatrix();mesh.setMatrixAt(i,pose.matrix);
    }
    mesh.instanceMatrix.needsUpdate=true;
  };
}

export function living(scene){
  streetObjects();
  const changes=[cafe(scene),flotsam(scene)],turn={value:0};
  let linked=false;
  return secondsIn=>{
    // finish(scene) 在静态物件全部提交后才输出网格。首帧接好两种共用材质即可。
    if(!linked){
      scene.traverse(mesh=>{
        if(mesh.material?.name==='阳台 · 晾衣')changes.push(clothes(mesh.geometry));
        if(mesh.material?.name==='街屋 · 外机')fans(mesh,turn);
      });
      linked=true;
    }
    const t=secondsIn%seconds;
    turn.value=(274*tauPerSec*t)%tau;
    for(const change of changes)change(t);
  };
}
