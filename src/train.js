import * as T from 'three';
import {consist} from './rail.js';

// 三节同向编组。局部原点在中间车的轨顶，+X 为运行方向。
// 三节车厢共用一张图集。窗框、灯管、空座和门缝用 mipmap 保住远景轮廓。
function carriageAtlas(){
  if(typeof document==='undefined')return null;
  const cv=document.createElement('canvas');
  cv.width=2048;cv.height=1280;
  const c=cv.getContext('2d');
  const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
  function gradient(y,h,...colors){
    const g=c.createLinearGradient(0,y,0,y+h);
    colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
    return g;
  }
  function label(text,x,y,size,color){
    c.font='bold '+size+'px "Hiragino Sans", sans-serif';
    c.textAlign='center';c.fillStyle=color;c.fillText(text,x,y);
  }
  function oval(x,y,w,h,color){
    c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2);c.fill();
  }
  // 灯带、对侧窗、长椅和吊环各自保留明暗边，缩到河岸视距也能看出空车层次。
  function interior(w,h,index){
    const amber=['#ffb154','#eca25e','#ffd38c','#ffb456','#eda167'][index%5];
    const wide=w>150;
    rect(0,0,w,h,gradient(0,h,'#ae6d50',amber,'#ffe7a5',amber,'#995769'));
    rect(0,12,w,19,gradient(12,19,'#ffbc7344','#fff7bb','#ffd58c55'));
    rect(0,17,w,8,'#fffada');
    rect(0,26,w,2,'#b57752');
    if(wide){
      // 对侧窗外的晚霞与玻璃内侧返光。每两组窗错开立柱，避免连成一整条灯箱。
      const split=w*(index%2?.42:.58);
      rect(10,41,w-20,h-76,'#9b604e');
      rect(14,45,w-28,h-84,gradient(45,h-84,'#9e7481','#ed9c78','#ffcf88','#ffe9b1'));
      rect(14,47,w-28,4,'#f2aa78');
      rect(14,69,w-28,2,'#edb989');
      rect(split-3,42,6,h-80,'#8a5c55');
      rect(split,42,2,h-80,'#ffdaa3');
      rect(7,h-43,w-14,5,'#ffdaa0');
      // 连续的空长椅，椅背分缝与座垫的高光保持同一节奏。
      rect(0,h-37,w,34,gradient(h-37,34,'#683f48','#ad6156','#ce7962','#723d4a'));
      rect(0,h-36,w,3,'#ee9b71');
      for(let j=27;j<w;j+=47){
        rect(j,h-33,2,21,'#77414b');
        rect(j+2,h-33,1,21,'#e8916c');
      }
      rect(0,h-15,w,3,'#63394b');
      rect(0,h-12,w,4,'#f1996b');
      rect(0,h-8,w,6,'#81444a');
    }else{
      // 窄窗内对着另一侧车门，可见玻璃与铝合金门裙。
      rect(6,43,w-12,h-69,gradient(43,h-69,'#ba7f70','#ffda8f','#ffe8b3'));
      rect(0,h-27,w,24,gradient(h-27,24,'#d29566','#97615f'));
      rect(0,h-28,w,3,'#ffeab7');
    }
    // 立杆的投影和朝向灯管的亮边。深浅两道圆环包围镂空内圈。
    const pole=wide?w*(index%2?.72:.29):w*.79;
    rect(pole-3,10,6,h,'#926052');
    rect(pole-1,10,2,h,'#ffecb8');
    rect(0,32,w,4,'#88584f');
    rect(0,32,w,1,'#ffedb6');
    for(let j=18;j<w-8;j+=36){
      rect(j-2,35,4,14,'#885044');
      rect(j-1,35,2,14,'#ffe9b5');
      for(const [width,color] of [[6,'#925749'],[3,'#fff2c6']]){
        c.beginPath();c.ellipse(j,53,5,6,0,0,Math.PI*2);
        c.strokeStyle=color;c.lineWidth=width;c.stroke();
      }
    }
    const blind=wide&&({2:46,10:68,17:37})[index];
    if(blind){
      rect(0,0,w,blind,gradient(0,blind,'#795463','#b28972'));
      rect(0,blind-5,w,5,'#675060');
      rect(w/2-4,blind,8,9,'#704d4a');
    }
  }
  function pane(x,y,w,h,index,cab=false){
    rect(x-4,y-4,w+8,h+9,'#dbc4b1');
    rect(x-4,y-5,w+8,h+7,'#293343');
    rect(x,y,w,h,'#172639');
    c.save();c.beginPath();
    c.moveTo(x+9,y+5);c.lineTo(x+w-9,y+5);c.quadraticCurveTo(x+w-4,y+5,x+w-4,y+11);
    c.lineTo(x+w-4,y+h-10);c.quadraticCurveTo(x+w-4,y+h-4,x+w-11,y+h-4);
    c.lineTo(x+11,y+h-4);c.quadraticCurveTo(x+4,y+h-4,x+4,y+h-10);
    c.lineTo(x+4,y+11);c.quadraticCurveTo(x+4,y+5,x+9,y+5);c.clip();
    c.translate(x,y);
    if(cab){
      rect(0,0,w,h,gradient(0,h,'#18263f','#59607b','#172638'));
      rect(0,7,w,6,'#c99177');
      rect(0,h*.75,w,h*.25,'#1b2334');
    }else interior(w,h,index);
    c.transform(1,0,-.44,1,0,0);
    rect(w*.57,0,w*.23,h,'#fff1df26');
    rect(w*.85,0,w*.035,h,'#fff1df33');
    c.restore();
  }
  rect(0,0,2048,1280,'#343d52');
  for(let i=0;i<3;i++){
    c.save();c.translate(24,8+320*i);
    rect(-8,-7,2016,314,gradient(0,300,'#5c6579','#b6a7a0','#b9b5b8','#9296aa','#6f788d'));
    rect(0,0,2000,13,'#13475a');
    rect(0,13,2000,4,'#f2bb83');
    rect(0,207,2000,9,'#ef8652');
    rect(0,218,2000,54,'#07485b');
    rect(0,222,2000,6,'#177287');
    rect(0,270,2000,5,'#e1b18c');
    rect(0,292,2000,8,'#37425b');
    for(const d of [320,1000,1680]){
      rect(d-87,22,174,278,'#283144');
      rect(d-81,27,162,265,gradient(30,250,'#9b999e','#b1abb0','#828395'));
      rect(d-81,207,162,9,'#d48455');
      rect(d-81,218,162,54,'#154254');
      for(const s of [-1,1])pane(d+s*40-27,50,54,136,i+d/40+(s+1)/2);
      rect(d-3,25,6,271,'#303449');
      rect(d-81,291,162,5,'#b5a8a0');
    }
    let n=i*7;
    for(const x of [432,1112]){
      for(const dx of [0,236])pane(x+dx,43,220,146,n++);
    }
    for(const s of [-1,1]){
      const cab=s===i-1;
      const x=s===1?1792:16;
      pane(x,43,192,146,n++,cab);
      if(cab){
        rect(x+80,40,9,166,'#172b3d');
        rect(x+78,191,12,16,'#d9a973');
      }
    }
    rect(470,224,128,41,'#152634');
    label('普通  月舟',534,254,22,'#ffae52');
    // 月舟线徽和编组编号。第一节在 +X 端。
    oval(1385,247,17,17,'#ffdfa9');
    oval(1392,241,14,14,'#07485b');
    label('K  0'+(3-i),1454,257,28,'#ffdfa9');
    c.restore();
  }
  // 两个驾驶端共用的行先窗。最下沿留空给实体灯座。
  c.save();c.translate(24,974);
  rect(0,0,360,296,gradient(0,290,'#12192b','#2b475a','#182337','#163c50'));
  for(const x of [14,190]){
    rect(x,62,156,161,gradient(62,161,'#282c45','#655b75','#243445'));
    rect(x+7,72,142,5,'#d39675');
    rect(x,213,156,10,'#161d2d');
    c.save();c.transform(1,0,-.48,1,x+49,62);
    rect(40,0,30,147,'#f3bcc322');c.restore();
  }
  rect(60,9,240,45,'#111624');label('普 通　月 舟',180,44,32,'#ffb356');
  rect(0,238,360,11,'#ff9057');
  rect(0,257,360,9,'#087a8a');
  c.restore();
  const map=new T.CanvasTexture(cv);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return map;
}

// 只在有逐帧日光投影的场景中开启，窗片与自发光文字不作第二层遮挡。
export function castTrainShadow(train){
  train.children[0].castShadow=true;
}

// 局部合批，不把可动车厢交给街区的静态合批和阴影缓存。
function batch(){
  const positions=[],colors=[],uv=[],indices=[],tint=new T.Color();
  function vertex(p,color,gain=1,u=0,v=0){
    positions.push(...p);
    tint.setHex(color).multiplyScalar(gain);
    colors.push(tint.r,tint.g,tint.b);uv.push(u,v);
  }
  function face(a,b,c,d,color,gain=1){
    const n=positions.length/3;
    for(const p of [a,b,c,d])vertex(p,color,gain);
    indices.push(n,n+1,n+2,n,n+2,n+3);
  }
  function cap(points,center,color){
    const n=positions.length/3;
    vertex(center,color);
    for(const [i,p] of points.entries()){
      vertex(p,color);
      indices.push(n,n+1+i,n+1+(i+1)%points.length);
    }
  }
  function panel(a,b,c,d,x,y,w,h,gain){
    const n=positions.length/3;
    for(const [p,u,v] of [[a,x,y+h],[b,x+w,y+h],[c,x+w,y],[d,x,y]])
      vertex(p,0xffffff,gain,u/2048,1-v/1280);
    indices.push(n,n+1,n+2,n,n+2,n+3);
  }
  function box(x,y,z,w,h,d,color,gain=1){
    const a=x-w/2,b=x+w/2,l=z-d/2,r=z+d/2,u=y+h/2,v=y-h/2;
    const p=[a,v,l],q=[b,v,l],s=[b,v,r],t=[a,v,r];
    const P=[a,u,l],Q=[b,u,l],S=[b,u,r],U=[a,u,r];
    face(t,s,S,U,color,gain);face(q,p,P,Q,color,gain);
    face(s,q,Q,S,color,gain*.84);face(p,t,U,P,color,gain*.84);
    face(U,S,Q,P,color,gain*1.26);face(p,q,s,t,color,gain*.54);
  }
  function add(group,name,map=null){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    if(map)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setIndex(indices);
    const m=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,map}));
    m.name=name;group.add(m);
  }
  return {face,panel,box,cap,add};
}

function shell({face,cap},x){
  // 水平截面自下而上收进，车角和屋肩分别倒圆。
  const bands=[
    [.87,.10],[.96,.02,0x293349],[1,0,0x596276],
    [1.20,0,0x8b8992],[1.68,0,0x064458],[1.76,0,0xf08d60],
    [3.34,0,0x9895a3],[3.46,0,0x144557],[3.50,.01,0xe0ada3],
    [3.61,.045,0x746d80],[3.70,.14,0x998b94],[3.77,.31,0xc99b95],[3.82,.67,0xdeada1]
  ];
  let last;
  for(const [y,inset,col] of bands){
    const ring=[];
    for(let k=0;k<4;k++)for(let j=0;j<=3;j++){
      const a=(k+j/3)*Math.PI/2;
      ring.push([x+(k===0||k===3?1:-1)*(8.29-inset*.25)+.26*Math.cos(a),y,
        (k<2?1:-1)*(1.14-inset)+.26*Math.sin(a)]);
    }
    if(!last)cap(ring,[x,y,0],0x1b2131);
    else for(let k=0;k<ring.length;k++){
      // 长侧面由图集网格直接封口，避免 60 米外薄片与底板争夺深度。
      if((k===3||k===11)&&y>1&&y<=3.46)continue;
      const n=(k+1)%ring.length;
      face(last[k],ring[k],ring[n],last[n],col,.8+.2*Math.abs(Math.sin((k+.5)*Math.PI/8)));
    }
    last=ring;
  }
  cap(last.reverse(),[x,3.82,0],0xbf9b9a);
}

function bogies({box,face,cap},x){
  const steel=0x242637;
  for(const s of [-1,1]){
    const mid=x+s*consist.bogie;
    box(mid,.57,0,3.01,.42,2.17,0x191e30);
    for(const j of [-1,1]){
      box(mid,.49,j*1.09,3.05,.22,.09,0x484254);
      for(const d of [-1,1]){
        const ax=mid+d*consist.axle;
        const tire=(a,z)=>[ax+.34*Math.cos(a),.34+.34*Math.sin(a),j*.7175+z];
        const rim=z=>Array.from({length:12},(_,i)=>tire(i*Math.PI/6,z));
        const left=rim(-.07),right=rim(.07);
        for(let i=0;i<12;i++)face(left[i],left[(i+1)%12],right[(i+1)%12],right[i],steel);
        cap(left.reverse(),[ax,.34,j*.7175-.07],steel);
        cap(right,[ax,.34,j*.7175+.07],steel);
        box(ax,.38,j*1.1,.43,.24,.15,0x252936);
      }
    }
  }
  for(let j=-2;j<=2;j++){
    box(x+j*1.45,.59,0,1.31,.55,2.14,steel);
    box(x+j*1.45,.61,0,1.25,.38,2.18,j===1?0x484353:0x343646);
  }
}

function collector({box,face},x){
  // 伸缩菱形受电弓，滑板高于轨顶 4.8 米。
  box(x,3.91,0,2.33,.18,1.38,0x40394b);
  for(const z of [-.44,.44]){
    for(const d of [-1,1]){
      const a=x+.75*d;
      for(const y of [4,4.74]){
        const l=[x-.07,y,z],r=[x+.07,y,z],u=[a+.07,4.37,z],v=[a-.07,4.37,z];
        if(y<4.37)face(l,r,u,v,0x232537);
        else face(r,l,v,u,0x232537);
      }
    }
  }
  box(x,4.75,0,.19,.10,1.86,0x292637);
}

export function buildTrain(){
  const train=new T.Group();train.name='暮川線 · 月舟行';
  const body=batch(),windows=batch();
  const {box}=body;
  for(let i=0;i<3;i++){
    const x=(i-1)*consist.spacing;
    shell(body,x);bogies(body,x);
    if(i!==0){
      const joint=x-8.75;
      box(joint,2.04,0,.45,2.28,1.96,0x151a28);
      for(const a of [-.12,0,.12])box(joint+a,2.12,0,.06,2.42,2.08,0x393542);
      box(joint,.73,0,.55,.25,.51,0x1a1b26);
    }
    for(const side of [-1,1]){
      const z=side*1.4,w=side*8.29;
      // 背侧只交换两端驾驶窗，中央编号与正面一致。
      function strip(start,end,row){
        const a=x-w+start*w/1000,b=x-w+end*w/1000;
        windows.panel([a,1,z],[b,1,z],[b,3.46,z],[a,3.46,z],24+start,8+row*320,end-start,300,1.48);
      }
      if(side<0&&i!==1){
        strip(0,222,2-i);strip(222,1778,i);strip(1778,2000,2-i);
      }else strip(0,2000,i);
      box(x,3.48,z,16.57,.034,.04,0xe6aca3);
      box(x,1.008,z,16.53,.058,.043,0x444151);
      for(const d of [-1,0,1])box(x+d*5.637,.934,z,1.38,.08,.044,0x635f71);
      const acX=x+side*3.66;
      box(acX,3.965,0,3.32,.31,1.69,0x777185);
      box(acX,4.13,0,3.12,.073,1.6,0xb09092);
      for(const s of [-1,1])for(let j=-1;j<=1;j++)
        box(acX+j*.99,3.969,s*.847,.83,.146,.017,0x353748);
    }
    if(i===1){collector(body,x);continue;}
    const dir=i-1,front=x+dir*8.565;
    const p=(u,y)=>[front,y,-dir*u];
    box(x+dir*8.53,2.34,0,.06,2.24,2.34,0x17293a);
    windows.panel(p(-1.145,1.25),p(1.145,1.25),p(1.145,3.42),p(-1.145,3.42),24,974,360,296,1.37);
    box(x+dir*8.472,.953,0,.22,.37,2.3,0x233344);
    box(x+dir*8.56,.7,0,.25,.16,.44,0x1c1c27);
    for(const side of [-1,1]){
      const head=dir>0;
      box(front,1.45,side*.91,.102,.3,.46,0x202338);
      box(front+dir*.049,1.45,side*.92,.066,.167,.31,head?0xffe9bd:0xff321b,head?8:4);
      box(front-dir*.135,1.51,side*1.36,.21,.145,.064,head?0xffc37d:0xff261c,head?4:3);
    }
  }
  body.add(train,'暮川線 · 车体与转向架');
  windows.add(train,'暮川線 · 暖窗与行先牌',carriageAtlas());
  return train;
}
