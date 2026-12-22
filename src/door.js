// 凪便利店双扇自动门。X 轴穿过门槛，门扇沿 Z 轴滑入两侧固定窗的内侧。
import * as T from 'three';

const { PI }=Math;
const doorX=-8.13, doorZ=-5, stroke=1.16;
// 此处接收已经循环的导览相位。镜头转向店前时开门，离开时合拢。
// 直接用相位求位置，暂停、回拖或切换机位均无需重建电机状态。
export function doorwayAt(phase){
  const open=T.MathUtils.smoothstep(phase,11.55,12.4)*(1-T.MathUtils.smoothstep(phase,14.65,15.65));
  return {open,offset:stroke*open};
}

// 每扇由接缝处的胶封承载，铝框、下挡、胶条、玻璃和贴纸一同平移。
// 细边用同一组实例绘制，保留正面的高光和折边暗线。
function panel(scene,sign,{glass,strip,door}){
  const seal=new T.Mesh(new T.BoxGeometry(.092,2.555,.026),
    new T.MeshBasicMaterial({color:0x27364a}));
  seal.name='凪便利店 · '+(sign>0?'左':'右')+'门扇';
  const cy=1.4215;
  const pieces=[];
  function bar(z,y,x,w,h,d,tint){
    pieces.push([new T.Matrix4().makeScale(d,h,w).setPosition(x,y-cy,sign*(z-.013)),tint]);
  }
  for(const z of [.049,1.253]){
    bar(z,cy,0,.053,2.555,.076,0x8796b1);
    bar(z-.017,cy,.039,.011,2.555,.005,0xd7e5fb);
    bar(z+.024,cy,.038,.009,2.555,.007,0x4c5972);
    bar(z===.049?.079:1.223,cy,.013,.012,2.467,.038,0x3a4760);
  }
  for(const y of [.182,2.663]){
    bar(.658,y,0,1.154,.072,.071,0x8d9db2);
    bar(.658,y+.018,.037,1.154,.011,.005,0xd7e5fb);
    bar(.658,y+.03,.036,1.154,.009,.004,0x515d79);
  }
  const frame=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),pieces.length);
  pieces.forEach(([m,c],i)=>{frame.setMatrixAt(i,m);frame.setColorAt(i,new T.Color(c));});
  seal.add(frame);
  function sticker(name,material,y,x,w,h){
    const p=new T.Mesh(new T.PlaneGeometry(w,h),material);
    p.name=name;
    p.rotation.y=PI/2;
    p.position.set(x,y-cy,sign*(.65-.013));
    seal.add(p);
  }
  sticker('玻璃',glass,cy,0,1.188,2.436);
  sticker('腰线',strip,1.127,.009,1.148,.116);
  sticker('自動ドア',door,1.344,.01,.89,.169);
  scene.add(seal);
  return offset=>seal.position.set(doorX,cy,doorZ+sign*(.013+offset));
}

export function installDoor(scene,materials){
  const left=panel(scene,1,materials),right=panel(scene,-1,materials);
  const sensor=new T.Mesh(new T.BoxGeometry(.015,.023,.126),new T.MeshBasicMaterial());
  sensor.name='凪便利店 · 感应器';
  sensor.position.set(-7.76,2.772,doorZ);
  const standby=new T.Color(0x508ca9),active=new T.Color(0x59ffcc).multiplyScalar(2.35);
  scene.add(sensor);
  function update(t){
    const state=doorwayAt(t);
    left(state.offset);right(state.offset);
    sensor.material.color.lerpColors(standby,active,T.MathUtils.smoothstep(state.open,0,.2));
  }
  update(0);
  return update;
}
