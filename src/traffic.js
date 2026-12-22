import * as T from 'three';
import {duration} from './motion.js';

const pi=Math.PI, sin=Math.sin, cos=Math.cos;
const clamp=x=>Math.min(1,Math.max(0,x));
const smooth=x=>clamp(x)**2*(3-2*clamp(x));
const tire=.269, axle=1, lane=-1.34, returnLane=1.08, bend=3, stop=-27.55;
const a=55*pi/180;
const b=Math.acos((returnLane-lane)/(2*bend)-1+cos(a));
const turnZ=-45.8;
const endZ=turnZ+2*bend*(sin(b)-sin(a));

// 梯形速度曲线的积分。加速段和减速段两端的加速度都为零。
function roll(t,start,end,rise,fall){
  const span=end-start-.5*(rise+fall);
  const integral=u=>u*u*u*(1-u*.5);
  if(t<=start)return 0;
  if(t>=end)return 1;
  if(t<start+rise)return rise*integral((t-start)/rise)/span;
  if(t>end-fall)return 1-fall*integral((end-t)/fall)/span;
  return (t-start-.5*rise)/span;
}

// 用后轴中点描述路径，车头局部指向 -Z。三段圆弧间原地换挡、打轮。
// 倒车时前轮反打，右转、左倒、右转的半径一致，掉头后沿另一车道返回。
export function trafficAt(seconds){
  const t=((seconds+2)%duration+duration)%duration-2;
  let x=lane,z=5.95,yaw=0,steer=0,travel=0;
  const firstStop=-16.14, first=7.55;
  const speed=(5.95-firstStop)/(first-1.15);
  if(t<0)z-=speed*t;
  else if(t<8.4)z+=(firstStop-z)*roll(t,0,first,0,2.3);
  else z=firstStop+(turnZ-firstStop)*roll(t,8.4,21.3,3,2.6);
  travel=5.95-z;
  if(t>=21.3){
    const arc=(angle,direction)=>{
      x+=direction*bend*(cos(yaw)-cos(angle));
      z+=direction*bend*(sin(yaw)-sin(angle));
      travel+=direction*bend*(angle-yaw);
      yaw=angle;
    };
    arc(a*roll(t,22,25.4,1,1),1);
    arc(yaw+(b-a)*roll(t,26.2,29,1,1),-1);
    arc(yaw+(pi-b)*roll(t,29.8,34.8,1.2,1.3),1);
    steer=smooth((t-21.3)/.7)-2*smooth((t-25.4)/.8)+2*smooth((t-29)/.8)-smooth((t-34.8)/.7);
  }
  if(t>=34.8){
    const u=roll(t,35.5,47,2.5,3);
    // 出弯后向路侧靠拢，停在斑马线远端。绿灯亮起后留出起步反应时间。
    x=returnLane+.34*smooth(u);
    yaw=pi-Math.atan(.34*6*u*(1-u)/(stop-endZ));
    const s=(stop-endZ)*u+39*roll(t,77.58,86,3.25,0);
    travel+=s;
    z=endZ+s;
  }
  const brake=[[5.25,8.4],[18.7,22],[24.4,26.2],[28,29.8],[33.5,35.5],[44,77.58]]
    .some(([from,to])=>t>=from&&t<to);
  return {x:x+axle*sin(yaw),z:z-axle*cos(yaw),yaw,steer,travel,brake,reverse:t>=25.8&&t<29.4};
}

// 车身和车窗按水平截面放样，车顶收窄，挡风玻璃向后倾斜。
function shell(rows,cap=true){
  const points=[],indices=[],n=20;
  rows.forEach(([y,half,back,front,r],j)=>{
    for(let i=0;i<n;i++){
      const q=Math.floor(i/5),angle=q*pi/2+i%5*pi/8,k=j*n+i,next=j*n+(i+1)%n;
      points.push((q<2?1:-1)*(half-r)+r*sin(angle),y,(q===0||q===3?back-r:front+r)+r*cos(angle));
      if(j)indices.push(k-n,next-n,k,k,next-n,next);
    }
  });
  if(cap)for(let i=1;i<n-1;i++){
    const k=(rows.length-1)*n;
    indices.push(0,i+1,i,k,k+i,k+i+1);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  g.setIndex(indices);g.computeVertexNormals();return g;
}

// 车漆、车灯等按材质合批，车轮另用共用网格，绕各自的轮轴转动。
function batch(){
  const p=[],c=[],n=[],indices=[],cube=new T.BoxGeometry(),v=new T.Vector3();
  function add(g,tint,x=0,y=0,z=0,w=1,h=1,d=1,q=new T.Quaternion(),gain=1){
    const start=p.length/3,col=new T.Color(tint).multiplyScalar(gain),{position,normal}=g.attributes;
    for(let i=0;i<position.count;i++){
      v.fromBufferAttribute(position,i);
      v.set(v.x*w,v.y*h,v.z*d).applyQuaternion(q);
      p.push(v.x+x,v.y+y,v.z+z);
      v.fromBufferAttribute(normal,i);
      v.set(v.x/w,v.y/h,v.z/d).normalize().applyQuaternion(q);
      n.push(v.x,v.y,v.z);c.push(col.r,col.g,col.b);
    }
    for(const i of g.index.array)indices.push(start+i);
  }
  const box=(x,y,z,w,h,d,tint,gain)=>add(cube,tint,x,y,z,w,h,d,undefined,gain);
  const oval=(x,y,z,w,h,d,tint)=>add(new T.SphereGeometry(1,12,8),tint,x,y,z,w,h,d);
  function rod(x,y,z,X,Y,Z,r,tint,count=8,gain=1){
    const dir=new T.Vector3(X-x,Y-y,Z-z),len=dir.length();
    const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize());
    add(new T.CylinderGeometry(1,1,1,count),tint,(x+X)/2,(y+Y)/2,(z+Z)/2,r,len,r,q,gain);
  }
  function mesh(material){
    const g=new T.BufferGeometry();
    for(const [key,arr] of [['position',p],['normal',n],['color',c]])
      g.setAttribute(key,new T.Float32BufferAttribute(arr,3));
    g.setIndex(indices);
    return new T.Mesh(g,material);
  }
  return {box,oval,rod,add,mesh};
}
const paint=0x6cbab4, cream=0xffedca, steel=0xb4bbca, black=0x202033, trim=0x39415a;
function enamel(glass=false){
  const material=glass?new T.MeshBasicMaterial({transparent:true,opacity:.52,depthWrite:false}):
    new T.MeshLambertMaterial({vertexColors:true});
  material.customProgramCacheKey=()=>glass?'trafficGlass':'trafficPaint';
  material.onBeforeCompile=s=>{
    const inputs='varying vec3 carP,carN;\n'+(glass?'varying vec3 pane;\n':'');
    s.vertexShader=inputs+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      carP=(modelMatrix*vec4(position,1.)).xyz;
      carN=mat3(modelMatrix)*normal;
      ${glass?'pane=vec3(position.xy,-normal.z);':''}
    `);
    // 程序反光。高处取晚霞色，左侧店面加一道随车掠过的冷光。
    s.fragmentShader=inputs+s.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 eye=normalize(cameraPosition-carP),cn=normalize(carN);
      vec3 ray=reflect(-eye,cn);
      float rim=pow(1.-clamp(dot(eye,cn),0.,1.),3.);
      float shop=(1.-smoothstep(6.,10.,abs(carP.z+7.5)))*max(0.,-ray.x);
      float stripe=ray.x+.31*ray.y-ray.z*.25;
      float band=smoothstep(.14,.16,stripe)*(1.-smoothstep(.24,.255,stripe));
      vec3 sky=mix(vec3(.17,.09,.19),vec3(.65,.37,.39),smoothstep(-.12,.19,ray.y));
      sky=mix(sky,vec3(.125,.16,.38),smoothstep(.19,.65,ray.y));
      sky+=vec3(.25,.46,.59)*shop+vec3(.24,.21,.34)*band;
      ${glass?`
        // 前挡保留冷色天光与一层柔和的晚霞倒影，边缘随视角改变。
        float front=smoothstep(.25,.73,pane.z);
        float height=smoothstep(.99,1.49,pane.y);
        float sweep=pane.x+.52*(pane.y-1.24)+.68*ray.x;
        float streak=1.-smoothstep(.04,.14,abs(sweep-.29));
        float echo=1.-smoothstep(.009,.032,abs(sweep-.46));
        vec3 tint=mix(vec3(.065,.045,.111),vec3(.19,.25,.43),height);
        tint+=vec3(.19,.082,.077)*(1.-smoothstep(.0,.31,abs(height-.38+.17*ray.x)));
        outgoingLight=sky*(.44+.44*rim);
        outgoingLight=mix(outgoingLight,tint+.27*sky+vec3(.105,.12,.148)*(streak+.62*echo),.78*front);
        diffuseColor.a*=1.+.5*front+.37*rim;
      `:`outgoingLight+=sky*(.059+.16*rim)*smoothstep(.18,.68,carP.y);`}
      #include <opaque_fragment>
    `);
  };
  return material;
}

function coachwork(car){
  const body=batch(),lit=batch(),tail=batch(),reverse=batch(),{box,oval,rod,add}=body;
  box(0,.323,0,1.16,.264,2.85,black);
  box(0,.418,0,1.42,.366,1.39,paint);
  for(const dir of [-1,1])box(0,.445,dir*1.441,1.363,.313,.283,paint);
  add(shell([[.568,.698,1.576,-1.573,.115],[.619,.722,1.59,-1.577,.122],
    [.846,.725,1.564,-1.559,.146],[.915,.709,1.546,-1.515,.154],
    [.952,.677,1.529,-1.388,.135],[.96,.652,1.506,-1.295,.123]]),paint);
  add(shell([[.961,.689,1.522,-1.017,.102],[.999,.689,1.508,-.977,.102]]),black);
  const glass=new T.Mesh(shell([[.991,.69,1.504,-.979,.109],[1.487,.623,1.371,-.619,.117]],false),enamel(true));
  glass.name='暮川小车 · 侧窗和前后挡风玻璃';
  car.add(glass);
  add(shell([[1.466,.629,1.382,-.633,.113],[1.493,.659,1.41,-.665,.135],
    [1.541,.633,1.396,-.644,.16],[1.576,.552,1.32,-.588,.19]]),cream);
  // 空车只留低矮矩形头枕、空座、右舵方向盘和后视镜。
  box(0,1.004,-.768,1.22,.098,.277,black);
  box(0,1.41,-.546,.196,.075,.048,black);
  rod(0,1.41,-.546,0,1.48,-.57,.012,black);
  for(const side of [-1,1]){
    box(side*.307,.984,.114,.445,.319,.135,trim);
    box(side*.307,1.165,.115,.282,.124,.098,trim);
    box(side*.307,.963,1.125,.502,.21,.12,trim);
    box(side*.307,1.103,1.125,.261,.117,.097,trim);
  }
  add(new T.TorusGeometry(.144,.014,6,28).rotateX(-.38),black,.338,1.04,-.525);
  rod(.338,.988,-.66,.338,1.04,-.525,.043,black);
  rod(.2,1.04,-.525,.476,1.04,-.525,.015,trim);
  for(const s of [-1,1]){
    // 圆角 A、C 柱、中柱和门线。
    rod(.646*s,.96,-.939,.583*s,1.491,-.574,.05,cream);
    rod(.654*s,.966,1.46,.586*s,1.49,1.331,.068,cream);
    for(const z of [.078,1.025])rod(.682*s,.978,z,.615*s,1.485,z,.048,black);
    box(s*.708,.468,0,.027,.06,1.39,trim);
    box(s*.719,.926,.03,.018,.023,2.76,cream);
    for(const z of [.081,.96]){
      box(s*.727,.747,z,.007,.337,.01,0x486570);
      box(s*.731,.84,z-.125,.024,.04,.148,trim);
      box(s*.746,.845,z-.122,.01,.021,.14,steel);
    }
    rod(.672*s,1.018,-.792,.81*s,1.055,-.768,.022,black);
    oval(.817*s,1.095,-.774,.101,.071,.064,cream);
    oval(.817*s,1.096,-.735,.089,.059,.033,trim);
    for(const d of [-1,1]){
      // 显露轮胎上沿的一圈深色轮眉。
      for(let i=0;i<12;i++){
        const u=pi*i/12,v=pi*(i+1)/12;
        rod(s*.701,tire+.307*sin(u),d+.308*cos(u),s*.701,tire+.307*sin(v),d+.308*cos(v),.026,trim);
      }
    }
    rod(.455*s,.724,-1.532,.455*s,.724,-1.597,.145,trim,24);
    rod(.455*s,.724,-1.59,.455*s,.724,-1.607,.131,steel,24);
    // 灯碗的琥珀外沿、反射圈与中心光源分层，近看仍能辨认圆灯内缘。
    lit.rod(.455*s,.724,-1.603,.455*s,.724,-1.616,.118,0xffb663,32,1.24);
    lit.rod(.455*s,.724,-1.616,.455*s,.724,-1.622,.098,0xffeabd,32,2.25);
    lit.rod(.455*s,.724,-1.622,.455*s,.724,-1.628,.065,0xfff0cb,24,5.2);
    lit.box(.613*s,.527,-1.605,.076,.049,.024,0xff9347,1.6);
    box(.562*s,.748,1.563,.179,.31,.068,trim);
    tail.box(.562*s,.778,1.605,.145,.186,.024,0xe71d3a,1.1);
    for(let j=-2;j<=2;j++)tail.box(.562*s,.778+.034*j,1.619,.119,.018,.006,0xff4743,2.25);
    lit.box(.562*s,.657,1.605,.143,.044,.026,0xe77d32,.89);
    box(.562*s,.614,1.601,.136,.041,.01,0xd7bdac);
    reverse.box(.562*s,.614,1.604,.136,.041,.031,0xffe9c9,2.32);
    rod(s*.41,1.574,-.307,s*.41,1.574,1.13,.012,steel);
    // 尾门缝、折边和后挡顶端细窄的高位制动灯。
    rod(s*.427,.518,1.588,s*.437,.856,1.566,.008,trim);
    rod(s*.437,.856,1.566,s*.527,.953,1.532,.008,trim);
    rod(s*.525,.955,1.535,s*.606,1.476,1.391,.011,trim);
  }
  box(0,.548,1.589,.858,.012,.012,trim);
  box(0,1.462,1.397,.356,.044,.036,black);
  tail.box(0,1.462,1.418,.303,.021,.01,0xf51c32,.8);
  box(0,.861,1.568,.86,.019,.016,steel);
  box(0,.85,-1.557,.622,.027,.021,steel);
  for(const s of [-1,1])rod(.358*s,.85,-1.551,.525*s,.879,-1.535,.013,steel);
  for(const s of [-1,1])rod(.493*s,.963,-.992,.493*s,1.006,-.979,.009,black);
  for(const s of [-1,1])rod(.266*s,1.005,-.986,.266*s-.28,1.054,-.955,.011,black);
  // 前格栅、后窗雨刮、尾门拉手、上下镀铬饰条和保险杠。
  box(0,.712,-1.58,.526,.194,.062,black);
  for(let i=0;i<4;i++)box(0,.65+.041*i,-1.615,.493,.012,.017,steel);
  rod(0,.711,-1.62,0,.711,-1.634,.058,cream,16);
  box(0,.697,1.588,.387,.213,.032,trim);
  box(0,.876,1.571,.216,.038,.036,steel);
  box(0,1.014,1.508,1.169,.036,.023,black);
  rod(-.236,1.03,1.536,.326,1.13,1.509,.011,black);
  rod(-.156,1.076,1.529,.457,1.151,1.517,.014,black);
  for(const d of [-1,1]){
    box(0,.39,d*1.56,1.395,.19,.152,trim);
    box(0,.448,d*1.638,1.357,.032,.016,steel);
  }
  const shellMesh=body.mesh(enamel());
  shellMesh.name='暮川小车 · 车体';
  shellMesh.receiveShadow=true;
  const lights=b=>b.mesh(new T.MeshBasicMaterial({vertexColors:true}));
  const brakes=lights(tail),backUp=lights(reverse);
  car.add(shellMesh,lights(lit),brakes,backUp);
  if(typeof document!=='undefined'){
    const cv=document.createElement('canvas');cv.width=256;cv.height=132;
    const ctx=cv.getContext('2d');
    ctx.fillStyle='#ffd462';ctx.fillRect(0,0,256,132);ctx.fillStyle='#312537';ctx.textAlign='center';
    ctx.font='bold 31px sans-serif';ctx.fillText('暮川 ５８０',128,39);
    ctx.font='bold 74px sans-serif';ctx.fillText('17-36',144,110);
    ctx.font='bold 32px sans-serif';ctx.fillText('な',24,104);
    const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;
    const plate=new T.MeshBasicMaterial({map});
    for(const side of [-1,1]){
      const panel=new T.Mesh(new T.PlaneGeometry(.339,.175),plate);
      panel.position.set(0,side>0?.697:.426,side*1.65);
      panel.rotation.y=side>0?0:pi;car.add(panel);
    }
  }
  return {brakes,backUp};
}

function runningGear(car){
  const wheel=batch(),wheels=[];
  wheel.rod(-.084,0,0,.084,0,0,tire,0x151526,32);
  for(const side of [-1,1]){
    wheel.rod(.08*side,0,0,.09*side,0,0,.183,steel,24);
    wheel.rod(.09*side,0,0,.096*side,0,0,.148,cream,24);
    wheel.rod(.096*side,0,0,.109*side,0,0,.059,trim,12);
    for(let j=0;j<6;j++){
      const y=.105*sin(j*pi/3),z=.105*cos(j*pi/3);
      wheel.rod(.093*side,y,z,.101*side,y,z,.024,trim);
    }
  }
  const tireMesh=wheel.mesh(new T.MeshLambertMaterial({vertexColors:true}));
  for(const z of [-axle,axle])for(const side of [-1,1]){
    const mesh=tireMesh.clone();
    mesh.name='暮川小车 · '+(z<0?'前轮':'后轮');
    mesh.position.set(.61*side,tire,z);mesh.rotation.order='YXZ';
    car.add(mesh);wheels.push(mesh);
  }
  return wheels;
}

// 两束近光、尾灯在路上的红色散射和接地暗部绘入一个面，不改变其他灯的阴影缓存。
function roadLight(car){
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{stopLight:{value:0},visibility:{value:1}},
    vertexShader:`varying vec2 ground,world;
      void main(){ground=vec2(position.x,-position.y-1.);
        vec4 p=modelMatrix*vec4(position,1.);world=p.xz;gl_Position=projectionMatrix*viewMatrix*p;}`,
    fragmentShader:`varying vec2 ground,world;
      uniform float stopLight,visibility;
      void main(){
        vec2 p=abs(ground);
        float mask=(1.-smoothstep(2.56,2.79,abs(world.x)))*smoothstep(-52.,-51.6,world.y);
        vec2 tire=(p-vec2(.61,1.))*vec2(6.,4.);
        vec2 under=max(p-vec2(.46,1.09),0.)*vec2(2.5,1.84);
        // 轮胎下方的接触影比车底环境遮蔽更紧，外围再压一层柔和的半影。
        float shadow=.58*exp(-dot(under,under))+.18*exp(-.43*dot(under,under))
                    +.40*exp(-dot(tire,tire));
        float v=-ground.y-1.43;
        float dx=(p.x-.45-.05*v)/(.27+.27*max(0.,v));
        float beam=.23*exp(-1.25*dx*dx)*smoothstep(0.,.43,v)*(1.-smoothstep(1.,4.2,v));
        vec2 delta=(ground-vec2(sign(ground.x)*.56,1.92))*vec2(2.1,1.1);
        float red=(.082+stopLight*.145)*exp(-dot(delta,delta));
        float alpha=min(.94,shadow+beam+red);
        vec3 c=(vec3(.018,.009,.033)*shadow+vec3(.99,.65,.32)*beam+vec3(.97,.043,.039)*red)/max(.001,alpha);
        gl_FragColor=vec4(c,alpha*mask*visibility);
        #include <colorspace_fragment>
      }`
  });
  const light=new T.Mesh(new T.PlaneGeometry(4.8,9.4),material);
  light.name='暮川小车 · 路面';
  light.position.set(0,.022,-1);light.rotation.x=-pi/2;
  car.add(light);
  // 单面灯晕，利用深度测试保留前景遮挡。
  const glare=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{visibility:material.uniforms.visibility},
    vertexShader:`varying vec2 p;void main(){
      p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader:`varying vec2 p;uniform float visibility;
      void main(){
        vec2 q=vec2(abs(p.x)-.455,p.y);
        float r=length(q);
        float lens=.24*exp(-r*r*28.)+.07*exp(-abs(q.y)*40.-abs(q.x)*6.);
        gl_FragColor=vec4(1.,.72,.45,lens*visibility*(1.-smoothstep(.32,.51,r)));
      }`
  });
  const halo=new T.Mesh(new T.PlaneGeometry(2,1.04),glare);
  halo.rotation.y=pi;halo.position.set(0,.724,-1.657);
  halo.name='暮川小车 · 近光晕';car.add(halo);
  return material.uniforms;
}

export function installTraffic(scene){
  const car=new T.Group();
  car.name='暮川町 · 小街车';
  const {brakes,backUp}=coachwork(car);
  const wheels=runningGear(car),pool=roadLight(car);
  const casters=[car.children[0],...wheels],shadow={};
  scene.add(car);
  // 只有手动锁在行车线上才会进入车体。贴近镜头时渐隐，避免看到车内几何切面。
  const materials=new Map();
  for(const mesh of car.children){
    const m=mesh.material;
    if(!m.isShaderMaterial)materials.set(m,{opacity:m.opacity,transparent:m.transparent});
  }
  let last=1;
  function update(seconds,camera){
    const p=trafficAt(seconds),{x,z,yaw,steer,travel,brake}=p;
    car.position.set(x,0,z);
    car.rotation.y=-yaw;
    if(camera){
      const X=camera.x-x,Z=camera.z-z;
      const dx=Math.max(0,Math.abs(X*cos(yaw)+Z*sin(yaw))-.748);
      const dz=Math.max(0,Math.abs(Z*cos(yaw)-X*sin(yaw))-1.65);
      const d=Math.hypot(dx,dz,Math.max(0,camera.y-1.58));
      pool.visibility.value=smooth((d-.109)/.31);
    }else pool.visibility.value=1;
    const opacity=pool.visibility.value;
    if(opacity!==last){
      for(const [m,initial] of materials){
        m.opacity=initial.opacity*opacity;
        m.transparent=initial.transparent||opacity<1;
      }
      last=opacity;
    }
    car.visible=opacity>0;
    // 机位定在车道时，渐隐到相机里的一瞬间不留下空车影。
    const cast=opacity>.5;
    for(const part of casters)part.castShadow=cast;
    brakes.material.color.setScalar(brake?2.44:1);
    pool.stopLight.value=brake?1:0;
    backUp.visible=p.reverse;
    for(const wheel of wheels){
      const {x:side,z:along}=wheel.position;
      wheel.rotation.x=-travel/tire;
      wheel.rotation.y=along<0?-steer*Math.atan(2*axle/(bend-Math.sign(steer)*side)):0;
    }
    shadow.x=x;shadow.z=z;shadow.yaw=yaw;shadow.cast=cast;
    return shadow;
  }
  update(0);return update;
}
