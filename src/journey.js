// 彼岸线。与旧街线共享 0–88 的相位；电车经过的 18 秒内相位停在 38。
import {tempo,riverEnd,riverStart,duration} from './pace.js';

export const journeyStops=[
  {name:'夕凪站',time:0},{name:'东岸灯窗',time:30},{name:'风铃食堂',time:47},
  {name:'观景台',time:85.5},{name:'高架桥下',time:164},{name:'夕凪小巷',time:192}
];
const hold=riverEnd-riverStart,period=duration-hold;
// 各段参考点为导览秒数、转弯半时长、X Y Z、水平/俯仰角和窄屏水平偏移。
// 同一条街两次经过，出站贴近人行道，回站时由河心向高架桥下看。
const guide=[
 [0,  6,27.71,1.77,-55.2,-.91,.168,-.018],
 [16, 7,28.28,1.89,-46.0,-.20,.166,-.04],
 [32, 7,28.09,1.77,-36.3,-1.065,.28,-.098],
 [47, 3,27.85,1.63,-28.0,-1.29,.13,-.104],
 [52, 2,28.05,1.80,-24.9,-.975,.119,-.045],
 [63, 3,26.922,2.56,-19.99,-.28,.14,.028],
 [68, 2,25.78,3.31,-21.912,.069,.09,.027],
 [75, 3,23.70,3.368,-23.49,.206,.045,0],
 [82, 3,21.738,3.547,-24.38,.200,-.049,.015],
 [108,4,21.738,3.547,-24.38,.200,-.049,.015],
 [122,4,22.146,3.25,-31.5,.09,.032,.036],
 [132,4,28.37,3.10,-35.3,-.30,.097,.03],
 [145,7,28.55,2.51,-44.5,-.164,.127,-.076],
 [160,5,27.94,1.68,-54.6,-.525,.146,-.08],
 [170,4,28.32,1.68,-60.5,-.358,.103,.03],
 [184,4,29.26,1.94,-66.8,-1.28,.11,-.038],
 [192,4,31.72,1.61,-67.5,-1.57,.174,0],
 [202,5,28.34,1.80,-64.95,-1.486,.18,.008],
].map(([t,...p])=>[t>riverEnd?t-hold:t,...p]);
const shift=(a,d)=>[a[0]+d,...a.slice(1)];
const points=[shift(guide.at(-1),-period),...guide,shift(guide[0],period),shift(guide[1],period)];
// 将相邻直线的速度用五次缓动连接，解析积分求位移。端点按周期补齐，
// 正放、倒拖和直接跳站都使用同一条连续轨迹，换圈不停车。
function corner(t,r){
 if(t<=-r)return 0;
 if(t>=r)return t;
 const a=(t+r)/(2*r);
 return r*a**4*(5-6*a+2*a*a);
}
// 超宽屏适当拉远，街区稍抬画心给屋檐和招牌留空，观车时下移纳入水中倒影。
// 最低倍率 0.90，避免镜头按倍率换算出的焦距过近而虚化远景。
const ultraWide=aspect=>Math.min(1,Math.max(0,(aspect-2.56)/.99));
function focus(t){
 const k=Math.max(0,Math.min(1,(t-60)/25,(111-t)/25));
 return k*k*(3-2*k);
}
export function journeyPose(phase,aspect=16/9){
 const s=phase*tempo;
 const t=s===period?0:s;
 let k=1;
 while(k<points.length-2&&t>points[k][0]+points[k][1])k++;
 const a=points[k-1],b=points[k],c=points[k+1],dt=t-b[0],after=corner(dt,b[1]);
 const u=(dt-after)/(b[0]-a[0]),v=after/(c[0]-b[0]);
 const f=j=>b[j]+(b[j]-a[j])*u+(c[j]-b[j])*v;
 const portrait=Math.min(1,Math.max(0,(1.6-aspect)/.92));
 const wide=ultraWide(aspect);
 return {x:f(2),y:f(3),z:f(4),yaw:f(5)+f(7)*portrait,pitch:f(6)+wide*(.056-.101*focus(t))};
}
export function journeyZoom(phase,aspect=16/9){
 const t=phase*tempo;
 const maxZoom=Math.max(1,Math.min(1.31,2.45/aspect));
 return 1-.1*ultraWide(aspect)+Math.min(maxZoom-1,.07+.24*aspect/(16/9))*focus(t);
}
