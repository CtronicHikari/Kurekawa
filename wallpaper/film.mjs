// 竖片摄影轨迹。每个结点为时间、六个位置与角度参数、它们的速度。
// 在镜头首尾使用同一个结点和速度，五次 Hermite 段的端点加速度均归零。
import {poseAt} from '../src/motion.js';
import {phaseAt} from '../src/pace.js';
export const length=48;
const opening=poseAt(phaseAt(54),9/16);
const start=[opening.x,opening.y,opening.z,opening.yaw,opening.pitch,1];
const speed=[.121,-.009,.043,-.049,.0026,0];
const track=[
 [0,start,speed],
 [3.9,[3.215,1.92,-2.899,-.509,.079,1],[.237,.015,-.008,-.024,.004,.001]],
 [8,[4.156,2.06,-3.001,-.535,.077,1.026],[.211,.035,-.101,.022,-.006,.011]],
 [14,[5.184,2.20,-4.062,-.375,.021,1.094],[.11,.022,-.198,.018,-.006,.012]],
 [21,[5.642,2.355,-5.524,-.306,-.015,1.177],[.013,.018,-.081,.002,-.001,.005]],
 [26,[5.693,2.44,-5.74,-.301,-.018,1.195],[.003,.01,-.008,0,0,0]],
 [31,[5.595,2.49,-5.15,-.315,-.014,1.15],[-.047,-.003,.225,-.006,.003,-.017]],
 [37,[4.866,2.272,-3.555,-.374,.018,1.035],[-.235,-.06,.18,-.003,.01,-.015]],
 [42,[3.08,2.064,-3.178,-.24,.054,1],[-.33,-.03,.012,.035,0,0]],
 [45,[2.382,1.986,-3.142,-.176,.058,1],[-.107,-.022,.018,-.004,.0022,0]],
 [length,start,speed]
];
export function take(s){
 const t=((s%length)+length)%length;
 const i=track.findIndex(([at])=>at>t);
 const [from,a,da]=track[i-1],[to,b,db]=track[i];
 const span=to-from, u=(t-from)/span;
 const f=u**3*(10-15*u+6*u*u);
 const [x,y,z,yaw,pitch,zoom]=a.map((x,k)=>x+(b[k]-x)*f+
    span*u*(1-u)*((1-u)**2*(1+3*u)*da[k]-u*u*(4-3*u)*db[k]));
 return {x,y,z,yaw,pitch,zoom};
}
export const stillT=Array.from({length:24},(_,i)=>2*i);
export const cinema=Array.from({length:30*length},(_,i)=>i/30);
export const banks=cinema.map(()=>1);
export const lightAt=t=>54+18*(1-Math.cos(t*Math.PI/24))+24/Math.PI*Math.sin(t*Math.PI/24);
