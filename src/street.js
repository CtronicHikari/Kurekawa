import {lantern} from './twilight.js';
import * as T from 'three';
import {alloy,marking} from './patina.js';
import {track} from './rail.js';
import {signalMount} from './signal.js';
import {box,rod,plane,ink,mat,ball,shade,block,glow} from './build.js';
const {PI,cos,sin}=Math, up=-PI/2;
const iron=alloy(0x283142), rail=alloy(0x354355), chalk=marking(0xede8d5), black=0x131627;
function rng(seed){
  return ()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
}
function grit(base,sidewalk=false){
  const rand=rng(base);
  const tex=ink(1024,1024,(c,w,h)=>{
    const a=c.createImageData(w,h);
    for(let i=0;i<a.data.length;i+=4){
      const s=(rand()+rand()+rand()-1.5)*(sidewalk?12:23);
      a.data[i]=base+s;a.data[i+1]=base+s-3;a.data[i+2]=base+s+7;a.data[i+3]=255;
    }
    c.putImageData(a,0,0);
    for(const res of [6,16,48,128,320]){
      const cv=document.createElement('canvas');cv.width=cv.height=res; const d=cv.getContext('2d');
      for(let j=0;j<res;j++)for(let i=0;i<res;i++){
        d.fillStyle=rand()>.5?'#eee0dc':'#261f34';d.globalAlpha=rand()*.082;d.fillRect(i,j,1,1);
      }
      c.drawImage(cv,0,0,w,h);
    }
    if(sidewalk)for(let i=0;i<w;i+=256){
      c.fillStyle='#332a413d';c.fillRect(i,0,2,h);c.fillRect(0,i,w,2);
      c.fillStyle='#fff2e656';c.fillRect(i+2,0,1,h);c.fillRect(0,i+2,w,1);
    }
  },0);
  tex.map.wrapS=tex.map.wrapT=T.RepeatWrapping;
  return tex;
}
function ground(x,y,z,w,l,material,scale=7){
  const m=material.clone();m.onBeforeCompile=material.onBeforeCompile;
  if(material.defines)m.defines={...material.defines};
  m.map=material.map.clone();m.map.repeat.set(w/scale,l/scale);m.map.needsUpdate=true;
  plane(x,y,z,w,l,m,0,up);
}
function roads(){
  const asphalt=grit(151),walk=grit(181,true),forecourt=grit(167);
  asphalt.defines={ROAD_TOP:1};
  forecourt.defines={COURTYARD:1};
  ground(0,0,-12,5.74,198,asphalt,6);
  ground(-12,.002,4,18.7,5.25,asphalt);
  ground(-10.38,.1,-35,15.06,72.8,forecourt);
  ground(-11.84,.1,35,18,56.8,walk);
  ground(4.48,.10,-11,3.26,189,walk,5);
  ground(25.92,.10,-11,2.9,189,walk);
  ground(29.2,0,-11,3.7,189,asphalt);
  box(-59,-.53,-8,82,1,173,0x706986);
  box(70,-.50,-8,78,1,173,0x74677e);
  for(const [x,z,l] of [[2.88,-10,176],[-2.88,-33,68.77],[-2.88,33,52.8],[27.32,-10,176]]){
    box(x,.042,z,.18,.112,l,0x988d9c);
    for(let k=-l*.5+.7;k<=l*.5;k+=1.4)
      box(x,.093,z+k,.185,.043,1.386,0xcec5c6);
    const s=x>0?1:-1;
    box(x-.2*s,.004,z,.22,.01,l,0x988f9c);
    box(x-.335*s,.005,z,.023,.009,l,0x635c6a);
    for(let q=z-l/2+1;q<z+l/2;q+=7) {
      box(x-.19*s,.012,q,.22,.008,.61,0x343748);
      for(let j=-6;j<=6;j++)box(x-.19*s,.018,q+j*.043,.22,.006,.015,0xa29ba3);
    }
  }
  // 路牙内侧稀疏的积叶。两半叶片沿叶脉折出一个小角，留出离地间隙。
  const rand=rng(467),leafColors=[0xdaa447,0xfabc58,0xc28047,0xb76433,0x967347];
  for(const base of [-42,-31,-23,-13,-6,0,8,17]){
    for(let i=0;i<15;i++){
      const x=2.49-rand()**2*1.26,z=base+(rand()-.5)*8;
      const yaw=rand()*PI, tint=leafColors[Math.floor(rand()*5)];
      const size=.022+rand()*.023;
      if(Math.abs(x-2.405)<.072)continue;
      const dx=cos(yaw),dz=sin(yaw);
      for(const sign of [-1,1]){
        const lateral=sign*size*.165;
        box(x-lateral*dz,.006,z+lateral*dx,size*1.49,.0018,size*.344,tint,-yaw,0,sign*.32);
      }
      rod(x-dx*size,.009,z-dz*size,x+dx*size*.71,.009,z+dz*size*.71,.0018,0x925139,4);
    }
  }
  for(const sign of [-1,1]){
    for(const [z,l] of sign===1?[[-29,56],[15,28]]:[[-32,65],[17,19]])
      box(sign*2.405,.004,z,.095,.006,l,chalk);
    for(let i=0;i<4;i++)box(sign*2.405,.004,1+i*1.7,.095,.006,.73,chalk);
  }
  for(let i=-4;i<=4;i++)box(i*.54,.005,-22,.28,.008,2.18,chalk);
  box(-1.26,.005,-19.1,2.32,.009,.25,chalk);
  for(let z of [1.4,6.6]){
    box(-11,.008,z,16.3,.012,.12,0xd4cdd0);box(-11,.05,z,15.9,.1,.1,0xa29bac);
  }
  const label=ink(256,768,(c,w,h)=>{
    c.fillStyle='#efe4d0cf';c.font='900 210px sans-serif';c.textAlign='center';
    [...'止まれ'].forEach((l,i)=>c.fillText(l,w/2,211+i*251));
  },0,true);
  plane(-1.3,.015,-15.55,.85,5.6,label,0,up);
  const cover=ink(512,512,c=>{
    c.translate(256,256);
    c.fillStyle='#504e58';c.strokeStyle='#b2a9a2';c.lineWidth=4;
    c.beginPath();c.arc(0,0,254,0,2*PI);c.fill();
    for(let r of [53,60,212,225,245]){
      c.beginPath();c.arc(0,0,r,0,2*PI);c.stroke();
    }
    for(let i=0;i<36;i++){
      c.rotate(PI/18); for(let j=0;j<5;j++)c.strokeRect(79+j*26,-6,13,12);
    }
    c.font='bold 62px serif';c.fillStyle='#afa8a0';c.fillText('川',-31,20);
  },0,true);
  for(let z=-50;z<26;z+=12)plane(.26,.012,z,.78,.78,cover,0,up);
  // 河道两岸的石垣和上沿
  for(const x of [5.95,24.65]){
    box(x,-1.26,-15,.41,2.66,237,0x595365);
    box(x,.107,-15,.44,.22,237,0xa699a4);
    for(let k=0;k<5;k++){
      const y=-.074-k*.32;
      box(x,y,-15,.44,.016,222,0x343347);
      for(let z=-60+k%2*.61;z<42;z+=1.22)
        plane(x+(x<10?1:-1)*.207,y-.16,z,.014,.318,0x39334b,x<10?PI/2:-PI/2);
    }
    for(let i=-88;i<55;i+=2.5){
      const masonry=(i+88)%10===0;
      if(masonry){
        box(x,.637,i,.228,1.058,.263,0xada5a5);
        box(x,1.174,i,.253,.081,.295,0xcbc3bb);
        box(x,.293,i,.269,.18,.312,0x797887);
        box(x,1.01,i,.239,.065,.276,0x756b78);
      }else box(x,.65,i,.094,1.12,.1,iron);
      box(x,.255,i,.17,.125,.19,rail);
      box(x,1.21,i,.12,.094,.135,rail);
      if(!masonry&&x<10&&i>=-38&&i<16){
        // 护栏桩的抱箍、六角螺帽和嵌脚接缝。贴近镜头的西岸才保留小零件。
        box(x,.369,i,.112,.046,.114,alloy(0x576071));
        box(x,.315,i,.111,.012,.125,0x242137);
        for(const y of [.49,.805,1.14]){
          box(x,y,i,.115,.068,.146,iron);
          rod(x-.057,y,i,x-.071,y,i,.017,alloy(0x90909c),6);
        }
      }
      if(i<52)for(let y of [.49,.805,1.14])
        box(x,y,i+1.25,y===1.14?.092:.05,y===1.14?.091:.044,2.55,rail);
    }
    box(x,1.193,-16,.085,.008,141,0xaea2a5);
  }
}
function plaque(text,background='#1e5c71',foreground='#f2fbfe',v=false){
  return ink(v?136:680,v?688:154,(c,w,h)=>{
    c.fillStyle=background;c.fillRect(0,0,w,h);c.strokeStyle='#ffffffa0';c.lineWidth=3;c.strokeRect(6,6,w-12,h-12);
    c.fillStyle=foreground;c.font='bold '+(v?91:98)+'px "Hiragino Sans",sans-serif';
    c.textAlign='center';c.textBaseline='middle';
    if(v)[...text].forEach((l,i)=>c.fillText(l,w/2,h*(i+.5)/text.length+5));
    else c.fillText(text,w/2,h/2+5,w-35);
  },.81);
}
function lamps(){
  const bulb=new T.MeshBasicMaterial({color:0xfff0db});
  bulb.onBeforeCompile=shader=>{
    shader.uniforms.level=lantern;
    shader.fragmentShader='uniform float level;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',
      'outgoingLight*=.24+level*4.;\n#include <opaque_fragment>');
  };
  for(const x of [4.92,25.2])for(let z=-55.6;z<42;z+=18){
    const s=x<6?-1:1;
    rod(x,.11,z,x,4.77,z,.067,iron,12,.045);
    rod(x,.1,z,x,.8,z,.117,rail,12,.087);
    rod(x,4.73,z,x+s*.24,4.96,z,.052,iron);
    rod(x+s*.24,4.96,z,x+s*.83,4.96,z,.055,iron);
    box(x+.84*s,4.96,z,.83,.133,.33,0x333848);
    box(x+.84*s,5.033,z,.68,.037,.264,0x636477);
    box(x+.84*s,4.898,z,.785,.037,.318,0x94939a);
    for(let u of [-1,1])rod(x+.84*s+.344*u,4.879,z-.15,x+.84*s+.344*u,4.879,z+.15,.011,0xc3b4b2,6);
    rod(x,.774,z,x,.826,z,.101,0x4b5160,12);
    rod(x,.1,z,x,.176,z,.174,rail,12);
    shade(x,.11,z,.65,.5,.8);
    box(x+.84*s,4.881,z,.72,.046,.29,bulb);
    glow(x+.84*s,4.827,z,2.52,2.20,0xffebd5,.81,true);
    glow(x+.84*s,4.84,z,4.5,4.55,0xffb477,.205,true);
    if(x>20||z< -20||z>0)shade(x+.94*s,.11,z,1.9,3.55,.16,0xffcb97);
    if(x>20)glow(x+.86*s,4.78,z,4.2,3.75,0xffdcaa,.64,true);
    block(x-.1,z-.1,x+.1,z+.1);
  }
}
function wire(a,b,sag,r=.018,n=14,m=black){
  let p=a;
  for(let j=1;j<=n;j++){
    const t=j/n, q=a.map((v,i)=>v*(1-t)+b[i]*t-(i===1?4*t*(1-t)*sag:0));
    rod(...p,...q,r,m,5);p=q;
  }
}
function poles(){

  const roadName=plaque('暮川町一丁目','#066369','#eeffff',true);
  const caution=ink(256,340,(c,w,h)=>{
    c.fillStyle='#ffb036'; c.fillRect(0,0,w,h); c.fillStyle='#191d24';c.transform(1,0,-.57,1,0,0);
    for(let i=0;i<7;i++)c.fillRect(i*80,0,39,h);
  },.71);
  const zs=[36,18,1.163,-15.42,-32,-50,-69];
  for(let j=0;j<zs.length;j++){
    const z=zs[j],x=j===2?-4.72:-3.25;
    const nextX=j===1?-4.72:-3.25;
    rod(x,.08,z,x,8.52,z,.157,0x7c7a88,14,.098);
    rod(x,.1,z,x,.26,z,.2,0x434453,14);
    for(let y of [.31,1.15,2.91,4.06,5.66,6.03,7.3,8.36])
      rod(x,y,z,x,y+.045,z,.163-y*.0065,0x394052,12);
    for(let s of [0,PI/2,-PI/2,PI]){
      plane(x+.155*sin(s),.725,z+.155*cos(s),.207,.745,caution,s);
    }
    shade(x,.112,z,.85,.57,.76); block(x-.155,z-.155,x+.155,z+.155);
    const lift=j===2?.43:0;
    for(let y of [5.67+lift,7.36,8.355])box(x,y,z,1.69,.075,.09,0x383542);
    for(let dx of [-.72,-.3,.28,.72]){
      for(let y of [8.36,7.36]){
        for(let k=0;k<3;k++)rod(x+dx,y+.065*k,z,x+dx,y+.065*(k+1),z,.062,0x827984,7,.036);
      }
    }
    if(j%2===0){
      rod(x-.36,6.11,z,x-.36,6.91,z,.247,0x454754,16);
      for(let y of [6.18,6.45,6.85])rod(x-.36,y,z,x-.36,y+.048,z,.268,0x232533,16);
      box(x+.24,5.22,z,.34,.54,.31,0x7f7a89);
      wire([x-.36,6.89,z],[x+.41,7.35,z+.36],.65,.027);
      wire([x-.58,6.9,z],[x+.2,5.25,z],.51,.026);
    }
    if(j===2||j===3||j===5){
      const yaw=.62;
      for(const y of [1.524,2.594])rod(x,y,z,x,y+.042,z,.166,0x95929b,14);
      box(x+.162*sin(yaw),2.06,z+.162*cos(yaw),.242,1.305,.046,rail,yaw);
      plane(x+.188*sin(yaw),2.06,z+.188*cos(yaw),.234,1.28,roadName,yaw);
    }
    // 南北两侧的街线各自收在桥前杆上，末跨不得穿过车厢。
    if(j<zs.length-1 && zs[j+1]>track.z){
      for(const [dx,y,sag,r] of [[-.72,8.55,.45,.015],[.28,8.55,.58,.014],[.72,8.55,.39,.015],[-.3,7.55,.6,.014],[.72,7.55,.49,.017],[.22,5.70,.53,.035],[-.12,5.74,.33,.022],[-.48,5.70,.54,.013]]){
        const low=y<6;
        wire([x+dx,y+(low?lift:0),z],[nextX+dx,y+(low&&j===1?.43:0),zs[j+1]],sag,r);
      }
    }
    if(j>1){
      // 以灯杆和屋后支线立柱固定横跨街道的架空线。
      const branchX=-18.4,branchZ=z-3.2;
      rod(branchX,-.2,branchZ,branchX,8.67,branchZ,.132,0x504a56,8,.085);
      box(branchX,8.35,branchZ,1.05,.071,.073,iron);
      wire([x,5.8+lift,z],[branchX,5.84,branchZ],.68,.025);
      wire([x-.5,7.44,z],[branchX,8.35,branchZ],.58,.016);
    }
    if(j===2||j===4){
      rod(26.69,.1,z-13,26.69,8.58,z-13,.113,0x625d6a,8,.074);
      wire([x,7.44,z],[26.69,8.32,z-13],1.12,.016);
    }
  }
  // 街角橙色凸面镜，镜面绘出巷口的鱼眼剪影。
  const face=ink(384,384,(c,w,h)=>{
    c.translate(192,192);c.beginPath();c.arc(0,0,190,0,Math.PI*2);c.clip();
    const g=c.createLinearGradient(0,-190,0,190);
    ['#637dbd','#f9a0a3','#4c526c','#9a9bbc'].forEach((v,i)=>g.addColorStop(i/3,v));
    c.fillStyle=g;c.fillRect(-192,-192,384,384);
    for(let i=-5;i<=5;i++){
      c.fillStyle=i%2?'#676480':'#484a60';c.fillRect(i*40,-60-3*i*i,41,74+5*i*i);
      c.fillStyle='#f6d098';c.fillRect(i*40+4,-53,18,6);
    }
    c.fillStyle='#efcebd83';c.beginPath();c.ellipse(-72,-116,77,15,-.43,0,6.29);c.fill();
  },.86,true);
  rod(-3.24,.096,6.94,-3.24,2.77,6.94,.055,0xff7b29);
  const yaw=1.055,x0=-3.24,z0=6.94;
  const p=d=>[x0+d*sin(yaw),2.72,z0+d*cos(yaw)];
  rod(...p(-.07),...p(.05),.415,0xff732c,32);
  plane(...p(.054),.78,.78,face,yaw);
  block(-3.3,6.88,-3.18,7);
}
function signals(){
  const x=-3.1,{x:middle,y,z,pitch,radius}=signalMount;
  rod(x,.1,z,x,4.95,z,.093,rail,10);
  rod(x,4.68,z,-1.48,4.68,z,.052,rail);
  box(middle,y,z,1.36,.49,.31,0x162732);
  for(let j=-1;j<2;j++){
    const cx=middle+j*pitch;
    // 固定灯座和熄灭的镜片合入街区。遮檐朝向 +Z，留出从下方看灯的角度。
    rod(cx,y,z+.15,cx,y,z+.20,.163,0x071827,24);
    rod(cx,y,z+.19,cx,y,z+.215,radius,0x262830,24);
    for(let k=-4;k<=4;k++){
      const angle=k*PI/12;
      box(cx+.168*sin(angle),y+.168*cos(angle),z+.242,.046,.014,.15,0x1b2b39,0,-angle);
    }
  }
  plane(-2.6,3.79,z+.15,1.48,.375,plaque('暮 川 橋 西','#f4f3e8','#193454'));
  block(-3.19,z-.1,-3,z+.1);
}
function towers(){
  const anchors=[[4.36,-33],[12.4,-83],[40,-120]];
  const steel=0x313046;
  for(const [index,[x,z]] of anchors.entries()){
    if(x>6.2 && x<24.4){
      box(x,-.92,z,4.62,2.62,4.62,0x63556a);
      box(x,.37,z,4.83,.21,4.83,0x95849a);
    }
    const levels=[0,2.4,5.7,9.2,12.6,15.3,18.1,20.78];
    const width=y=>Math.max(.35,1.68-y*.10);
    const a=(i,y)=>[x+width(y)*(i%3===0?1:-1),y,z+width(y)*(i<2?1:-1)];
    for(let j=1;j<levels.length;j++){
      const lo=levels[j-1],hi=levels[j];
      for(let i=0;i<4;i++){
        const u=(i+1)%4;
        rod(...a(i,lo),...a(i,hi),.068,steel,5);
        rod(...a(i,hi),...a(u,hi),.05,steel,5);
        rod(...a(i,lo),...a(u,hi),.036,steel,5);
        rod(...a(u,lo),...a(i,hi),.034,steel,5);
        if(j===1){const [xx,,zz]=a(i,lo);box(xx,.42,zz,.44,.83,.44,0x716575);
          block(xx-.22,zz-.22,xx+.22,zz+.22);}
      }
    }
    for(let j=0;j<3;j++){
      let y=12.6+j*2.75,w=3.45-j*.34;
      for(const s of [1,-1]){
        const tip=[x+s*w,y,z];
        for(const off of [-.42,.42]){
          rod(x,y,z+off,...tip,.062,steel,5);
          rod(x,y+1.08,z+off,...tip,.054,steel,5);
          for(let k=1;k<=4;k++){
            const a=(k-1)/4,b=k/4;
            rod(x+s*w*a,y,z+off*(1-a),x+s*w*b,y+1.08*(1-b),z+off*(1-b),.027,steel,4);
          }
        }
        for(let k=1;k<4;k++)rod(x+s*k*w/4,y,z,x+s*k*w/4,y+1.08*(1-k/4),z,.025,steel,4);
        rod(...tip,x+s*w,y-.68,z,.052,0x757080);
        for(let i=0;i<5;i++)rod(x+s*w,y-.15-i*.10,z,x+s*w,y-.21-i*.10,z,.107,0x9c9195,6,.061);
        const next=anchors[index+1];
        if(next){
          // 过轨一跨的最低线抬至接触网之上，后跨维持原有弧度。
          const sag=index===0 && j===0?.4:2.2;
          wire([x+s*w,y-.68,z],[next[0]+s*w,y-.68,next[1]],sag,.035,22,steel);
        }
      }
    }
    for(let i=0;i<4;i++)rod(...a(i,20.78),x,22.32,z,.038,steel);
    ball(x,22.34,z,.084,.1,.084,mat(0xff493a,2));
    glow(x,22.33,z,1.06,1.06,0xff595a,.47);
  }
  box(4.36,3.15,-31.56,2.93,.09,.06,steel);
  plane(4.36,3.15,-31.52,1.3,.63,plaque('高 電 圧','#9f2334'));
}
function viaduct(){
  for(const z of [track.z,45.5]){
    const active=z===track.z;
    const crossbar=active?11.55:10.63,contact=active?track.contact+.0155:10;
    box(0,5.4,z,174,1.24,5.6,0x67707f);
    for(const j of [-1,1]){
      box(0,5.95,z+j*2.88,174,.19,.31,0xb5a6a9);
      box(0,5.27,z+j*2.81,174,.62,.12,0x406276);
      box(0,4.89,z+j*2.84,174,.14,.22,0x393852);
      for(let k=-26;k<49;k+=2.5){
        box(k,5.31,z+j*2.89,.075,.862,.097,0x656578);
        if(k%10===4)box(k,5.76,z+j*2.94,.68,.075,.105,mat(0xffc38e,1.9));
      }
      box(0,6.7,z+j*2.76,174,.11,.1,iron);
      for(let k=-64;k<70;k+=1.2)box(k,6.31,z+j*2.76,.05,.73,.08,iron);
    }
    for(let x=-70;x<72;x+=10){
      box(x-5,1.55,z,1.3,6.5,4.4,0x82757d);
      box(x-5,-1.28,z,1.83,.87,4.88,0x545064);
      box(x-5,4.14,z,2.15,.33,4.72,0x746873);
      box(x-5,4.52,z,3.6,.7,5.11,0x978994);
      const height=active?6:5;
      box(x,6.02+height/2,z-2.08,.115,height,.14,0x414254);
      box(x,crossbar,z,.12,.16,5.22,0x545468);
      rod(x,active?10.3:9.21,z-2.08,x,crossbar-.03,z-.38,.052,0x414254,5);
      rod(x,crossbar-.03,z,x,contact,z,.059,iron,5);
    }
    box(0,contact,z,151,.031,.036,iron);
    if(active){
      for(const side of [-1,1]){
        const line=z+side*track.gauge*.5;
        box(0,track.top-.08,line,174,.10,.065,0x3d3443);
        box(0,track.top-.02,line,174,.04,.115,0xb09ca2);
      }
      for(let x=-51;x<58;x+=.72)box(x,6.045,z,.19,.05,2.37,0x493f51);
    }
  }
  box(-.1,1.45,-54.5,6.26,3,.22,0x8c8592);
  for(let i=0;i<12;i++)box(-2.91+i*.51,1.46,-54.36,.473,2.92,.05,i%2?0x9b979f:0x9997a3);
  for(let x of [-2.89,2.89]){
    box(x,1.44,-54.23,.062,2.9,.067,rail);
    ball(x,2.85,-54.18,.091,.091,.091,mat(0xff7622,2.2));
    glow(x,2.86,-54.01,1.45,1.65,0xff7715,.85);
  }
  for(let k=0;k<4;k++){
    const x=-2.35+1.6*k;
    for(const o of [-.58,.58])box(x+o,.415,-52,.097,.83,.1,iron);
    box(x,.65,-52,1.54,.28,.16,0xffaa2c);
    for(let s=0;s<6;s++)box(x-.63+.247*s,.649,-51.909,.105,.313,.026,black,0,.48);
  }
  const street=plaque('川 沿 い 工 事 中','#f8f6f0','#48424c');
  plane(0,1.49,-54.293,2.45,.69,street);
}
export function street(){roads();lamps();poles();signals();towers();viaduct();}
