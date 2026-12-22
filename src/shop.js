// 暮川町 · 凪便利店。所有平面图案均由 Canvas 在启动时绘制。
import {paneLight} from './glazing.js';
import { box, rod, ball, plane, mat, ink, shade, glow, block } from './build.js';
import { installDoor } from './door.js';

const front = Math.PI / 2;
function rect(c,x,y,w,h,color) {
  c.fillStyle = color;
  c.fillRect(x,y,w,h);
}
function disc(c,x,y,r,color) {
  c.fillStyle = color;
  c.beginPath(); c.arc(x,y,r,0,Math.PI*2); c.fill();
}
function type(c,label,x,y,size,color,width) {
  c.textAlign='center'; c.textBaseline='middle'; c.fillStyle=color;
  c.font='900 '+size+'px "Hiragino Kaku Gothic ProN","Hiragino Sans","Yu Gothic",sans-serif';
  c.fillText(label,x,y,width);
}
function grad(c,h,...colors) {
  const g=c.createLinearGradient(0,0,0,h);
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
  return g;
}
function mark(c,x,y,r) {
  c.save(); c.translate(x,y); c.scale(r/100,r/100);
  disc(c,0,0,100,'#0960ab'); c.clip();
  disc(c,15,-15,66,'#ffcb42'); disc(c,-7,-34,64,'#0960ab');
  type(c,'✦',-16,-46,41,'#fffcdb',50);
  for(const [a,b,s] of [[-58,24,29],[-22,21,42],[20,32,29],[58,36,19]])
    disc(c,a,b,s,'#fff');
  disc(c,2,211,188,'#fff');disc(c,-64,289,250,'#16cbb1');
  disc(c,77,290,246,'#0190bc'); c.restore();
}
function brand(tall) {
  return ink(tall?768:1536,tall?640:340,(c,w,h)=>{
    rect(c,0,0,w,h,grad(c,h,'#bfd9ee','#effbff','#ffffff','#f6fdff','#d4e5f1'));
    for(const x of [12,w-12])for(const y of [12,h-12]){
      disc(c,x,y,4,'#859ab1');disc(c,x,y-1,2,'#d3e2f4');
    }
    if(tall) {
      mark(c,w/2,226,188);
      type(c,'ナギマート',w/2,521,134,'#00529f',680);
    } else {
      mark(c,217,170,143);
      type(c,'ナギマート',915,133,211,'#004e98',1080);
      type(c,'N A G I    M A R T',916,273,63,'#008970',860);
      for(const x of [416,1210])rect(c,x,268,195,6,'#20bfa9');
    }
  },0.91);
}
function panel(w,h,label,bg,fg='#fff',size=h*.62,brightness=1) {
  return ink(w,h,c=>{
    rect(c,0,0,w,h,bg);type(c,label,w/2,h*.52,size,fg,w*.92);
  },brightness);
}
function signpost() {
  const x=-4.83,z=-.22;
  block(x-.16,z-.16,x+.16,z+.16);
  shade(x,.108,z,.55,.42,.7);
  box(x,.26,z,.46,.32,.47,0x9295ac);
  box(x,.415,z,.393,.057,.399,0x45506c);
  for(const u of [-.142,.142])for(const v of [-.142,.142])
    rod(x+u,.427,z+v,x+u,.482,z+v,.025,0x6f7792,6);
  box(x,1.99,z,.14,3.50,.145,0x63718f);
  for(const y of [.49,3.31,3.415])box(x,y,z,.172,.042,.179,0x444c64);
  box(x,3.417,z,.57,.047,.19,0x464f6d);
  for(const dx of [-.234,.234])rod(x,3.2,z,x+dx,3.412,z,.017,0x667490);
  box(x-.056,1.94,z+.074,.024,3.29,.007,0xacb2c2);
  const panels=[
    [4.94,1.35,brand(true)],
    [4.09,.31,panel(768,144,'OPEN  24  HOURS','#076bb1','#ffffff',84,1.09)],
    [3.66,.41,panel(768,185,'ATM  酒  たばこ','#f65a21','#ffffde',104,1.02)]
  ];
  for(const [y,h,m] of panels) {
    box(x,y,z,1.68,h+.042,.26,0x566685);
    plane(x,y,z+.132,1.64,h,m);
    plane(x,y,z-.132,1.64,h,m,Math.PI);
    for(const sign of [-1,1]) {
      box(x+sign*.84,y,z,.008,h-.035,.212,mat(0xc3e1f2,.61));
      box(x,y+sign*(h/2+.012),z,1.696,.022,.281,sign>0?0x8f9eb1:0x36405b);
    }
  }
  glow(x,4.91,z+.19,3.8,3.1,0x8fd8ff,.055);
  glow(x,3.66,z+.17,2.05,.93,0xff8541,.16);
}
function poster(kind) {
  const coffee=kind===0,rice=kind===1;
  return ink(448,640,c=>{
    rect(c,0,0,448,640,'#fffce2');
    rect(c,9,9,430,622,grad(c,640,...[
      ['#70371e','#e39447','#ffe59d'],['#e73b29','#ff672c','#fff6ce'],['#0676b1','#15bfe7','#d4ffef']
    ][kind]));
    type(c,['挽きたて珈琲','おにぎり','夏のソーダ'][kind],224,90,69,'#fff',390);
    type(c,['N A G I   C A F É','ふっくら、できたて','S A L T   L E M O N'][kind],224,168,26,'#fff6c5',355);
    disc(c,220,367,143,'#ffffff42');
    if(rice) {
      c.beginPath();c.moveTo(102,405);c.lineTo(206,240);c.quadraticCurveTo(225,210,245,240);c.lineTo(346,405);c.quadraticCurveTo(373,456,327,460);c.lineTo(119,460);c.quadraticCurveTo(69,457,102,405);c.fillStyle='#221f40';c.fill();
      rect(c,147,346,154,67,'#fff6cd');type(c,'鮭',224,381,44,'#df451d',125);
    } else {
      c.save();c.translate(218,360);c.rotate(.17);
      rect(c,-77,-117,154,238,coffee?'#fff5e4':'#e5ffff');
      rect(c,-84,-136,168,24,coffee?'#352223':'#c6eeee');
      rect(c,-77,-68,154,140,coffee?'#7c4835':'#0a82ce');
      type(c,coffee?'N':'S',0,0,105,'#fff',140);
      if(!coffee){disc(c,72,84,45,'#ffffd5');disc(c,72,84,38,'#ffcc15');}
      c.restore();
    }
    rect(c,9,525,430,106,'#ffe77a');
    type(c,['新発売  120円','全品   100円','限定   138円'][kind],224,580,59,'#77311c',375);
  },.9);
}
// 一张贴图包括整组货架，重复的货架模块共用材质。
function stock(seed,drinks=false,category=0) {
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const palettes=[
    ['#d54532','#4279ae','#b97635','#eedfbe','#ffab38','#128b98','#efd450'],
    ['#fff5de','#743f24','#37594c','#bf5334','#ffc151','#f6eac8','#253851'],
    ['#a83321','#ffb534','#442233','#689239','#dc7149','#c64562','#fff4d7']
  ];
  const colors=palettes[category],pick=()=>colors[Math.floor(rand()*colors.length)];
  return ink(704,832,(c,w,h)=>{
    rect(c,0,0,w,h,drinks?'#325574':'#393041');
    const rows=drinks?6:5,dy=h/rows;
    for(let i=0;i<rows;i++) {
      // 同层商品成组摆放，不同行使用不同包装轮廓。
      const kind=drinks?i%2:[[4,1,1,3,0],[3,2,2,3,4],[4,3,4,1,3]][category][i];
      const n=[14,12,9,7,8][kind]+Math.floor(rand()*3)-1,dx=w/n;
      let color=pick(),accent=pick(),height=1;
      const y=dy*(i+1)-17;
      const shelf=c.createLinearGradient(0,y-dy,0,y);
      shelf.addColorStop(0,'#201e3900');shelf.addColorStop(1,drinks?'#a6cbde':'#a7958a');
      rect(c,0,y-dy+17,w,dy-17,shelf);
      for(let j=0;j<n;j++) {
        if(j%4===0||rand()<.35){color=pick();accent=pick();height=.86+rand()*.16;}
        if(rand()<(drinks ? .02 : .055))continue;
        const bh=dy*[.68,.62,.53,.68,.76][kind]*height;
        c.save();c.translate(dx*(j+.5),y);
        c.rotate((rand()-.5)*(kind===3 ? .145 : .035));
        c.scale(dx*(.83+rand()*.11)/80,bh/100);
        if(kind===0){
          rect(c,-17,-118,34,23,'#def5fd');rect(c,-19,-122,38,10,color);
          rect(c,-35,-100,70,100,'#d4eff4');
          rect(c,-35,-84,70,65,color);
        }else if(kind===1){
          rect(c,-38,-100,76,100,color);
          rect(c,-38,-100,76,6,'#efedf0');
          rect(c,-38,-19,76,14,accent);
        }else if(kind===2){
          // 饭团
          c.beginPath();c.moveTo(-40,-5);c.lineTo(-6,-94);
          c.quadraticCurveTo(0,-106,7,-94);c.lineTo(40,-5);c.lineTo(-40,-5);
          c.fillStyle='#1c2530';c.fill();
          rect(c,-20,-51,40,28,'#f9f5e7');rect(c,-17,-46,12,17,color);
        }else if(kind===3){
          // 薯片袋折边
          rect(c,-38,-100,76,100,color);
          rect(c,-39,-98,78,8,accent);
          rect(c,-39,-13,78,8,accent);
          disc(c,-4,-58,26,'#fff1af');disc(c,2,-50,18,'#e6aa57');
        }else{
          // 杯面或点心
          for(let k=0;k<2;k++){
            const off=k*51;
            rect(c,-33,-44-off,66,44,color);
            rect(c,-40,-47-off,80,9,'#fffbeb');
            rect(c,-30,-30-off,60,13,accent);
          }
        }
        if(kind!==2){
          rect(c,-24,-69,48,13,'#fff8db');
          if(kind===0||kind===1)disc(c,0,-43,15,accent);
          rect(c,-23,-61,38,4,'#613738');
          rect(c,-30,-93,8,89,'#ffffff44');
          rect(c,19,-94,15,91,'#28162242');
        }
        c.restore();
      }
      const shadow=c.createLinearGradient(0,y-dy+15,0,y);
      shadow.addColorStop(0,'#191632a8');shadow.addColorStop(.5,'#1e102100');
      shadow.addColorStop(1,'#2616284d');rect(c,0,y-dy+17,w,dy-17,shadow);
      rect(c,0,y,w,17,'#e1e0d7');rect(c,0,y,w,4,'#fff');
      rect(c,0,y+13,w,4,'#77889a');
      for(let j=4;j<w;j+=dx*2){
        rect(c,j,y+3,45,12,'#ffcf43');rect(c,j+20,y+4,22,8,'#de492c');
      }
    }
  },drinks ? .945 : .84);
}

function inside() {
  const wall=mat(0xe1dfe7,.89),steel=mat(0x8c94ab,.84),light=mat(0xfffeff,1.64);
  const pale=mat(0xf7f8ff,.98),rim=mat(0x545c7b,.88);
  const tile=ink(768,1344,(c,w,h)=>{
    rect(c,0,0,w,h,grad(c,h,'#eeeeff','#fff7ee','#efedff'));
    // 灯盘在瓷砖上的柔和光池及靠货架的遮蔽。
    for(let i=0;i<6;i++) for(let j=0;j<4;j++) {
      const x=116+j*190, y=118+i*218;
      const g=c.createRadialGradient(x,y,0,x,y,148);
      g.addColorStop(0,'#ffffff00');g.addColorStop(.63,'#5f577313');g.addColorStop(1,'#40395329');
      rect(c,x-95,y-109,190,218,g);
    }
    for(let x=0;x<w;x+=48)rect(c,x,0,1.6,h,'#9295aa52');
    for(let y=0;y<h;y+=48)rect(c,0,y,w,1.6,'#9295aa52');
    for(let i=0;i<h;i++) {
      const d=(i*67)%w;
      rect(c,d,i,4,4,'#55464609');
    }
    for(let edge=0;edge<2;edge++){
      c.save();if(edge){c.translate(w,h);c.rotate(Math.PI);}
      const g=c.createLinearGradient(0,0,0,137);
      g.addColorStop(0,'#44436699');g.addColorStop(1,'#44436600');
      rect(c,0,0,w,137,g);
      const s=c.createLinearGradient(0,0,101,0);
      s.addColorStop(0,'#6a65836e');s.addColorStop(1,'#6a658300');
      rect(c,0,0,101,h,s);c.restore();
    }
  },.79);
  plane(-12.5,.122,-7.5,8.95,15.95,tile,0,-front);
  box(-16.93,1.59,-7.5,.14,2.97,16,wall);
  box(-12.5,1.59,-15.44,9,2.97,.12,wall);
  const ceiling=ink(512,896,(c,w,h)=>{
    rect(c,0,0,w,h,'#727a97');
    for(let i=0;i<6;i++)for(let j=0;j<4;j++){
      const x=55+j*127,y=79+i*147;
      const glow=c.createRadialGradient(x,y,1,x,y,109);
      glow.addColorStop(0,'#fefcff');glow.addColorStop(.43,'#e6e5f3dc');
      glow.addColorStop(1,'#e6e5f300');
      rect(c,x-110,y-110,220,220,glow);
    }
    for(let x=0;x<w;x+=64)rect(c,x,0,1,h,'#58567261');
    for(let y=0;y<h;y+=74)rect(c,0,y,w,1,'#58567261');
  },.775);
  plane(-12.5,3.054,-7.5,9,16,ceiling,0,front);
  const endWall=ink(768,256,(c,w,h)=>{
    rect(c,0,0,w,h,grad(c,h,'#767892','#e1dbe6','#e1dbe6','#9d95a7'));
    for(let x=0;x<w;x+=115)rect(c,x,0,1,h,'#48455f40');
  },.91);
  plane(-12.5,1.59,-15.373,9,2.96,endWall);
  box(-12.5,3.112,-7.5,9,.107,16,wall);
  for(let i=0;i<6;i++) {
    const z=-.94-i*2.61;
    box(-12.5,3.049,z-1.28,8.94,.012,.022,mat(0xb9bfd1,.87));
    for(const x of [-8.98,-11.11,-13.25,-15.64]) {
      box(x,3.018,z,.276,.066,1.57,steel);
      box(x,2.989,z,.245,.031,1.54,wall);
      const cool=(i===1&&x===-11.11)||(i===3&&x===-8.98);
      const tube=cool?mat(0xcae2ef,.74):i>3?mat(0xffecd7,1.5):light;
      for(const d of [-.061,.061])box(x+d,2.97,z,.091,.021,1.52,tube);
      if(!cool)glow(x,2.954,z,.85,.53,0xddf2ff,.083);
    }
  }
  // 后墙冷柜与分类灯箱。
  const cold=[stock(32,true),stock(17,true,1),stock(88,true,2)];
  const titles=['お茶 ・ 水','飲みもの','果汁飲料','乳製品','お酒','冷凍食品'];
  for(let i=0;i<6;i++){
    const z=-.92-i*2.42;
    box(-16.25,1.32,z,.94,2.37,2.395,steel);
    box(-15.77,1.35,z,.03,2.03,2.36,rim);
    plane(-15.746,1.35,z,2.32,1.97,cold[i%3],front);
    for(let j=-1;j<=1;j++) {
      box(-15.70,1.35,z+1.18*j,.065,2.03,.053,steel);
      box(-15.656,1.35,z+1.18*j,.015,2.01,.015,light);
    }
    for(const dz of [-.085,.085]){
      box(-15.62,1.414,z+dz,.047,.539,.025,rim);
      for(const y of [1.155,1.668])box(-15.66,y,z+dz,.11,.026,.024,steel);
    }
    box(-15.872,2.61,z,.38,.37,2.39,wall);
    plane(-15.673,2.61,z,2.378,.34,panel(512,74,titles[i],i===4?'#2a65af':'#148b96'),front);
  }
  // 横向货架，两侧货品和端头分开，保留通向后墙的真实过道。
  const goods=[stock(124),stock(826,false,1),stock(77,false,2)];
  [-1.23,-3.36,-6.62,-8.73,-11.01,-13.31].forEach((z,i)=>{
    const count=i>3?2:3;
    const end=-14.67+count*1.68, mid=(end-14.67)*.5;
    shade(mid,.125,z,count*1.2,1.21,.65);
    box(mid,.217,z,1.68*count,.18,.84,rim);
    box(mid,.931,z,1.68*count,1.33,.91,steel);
    box(mid,1.62,z,1.68*count+.03,.066,.95,pale);
    for(let j=0;j<count;j++){
      const x=-14.67+(j+.5)*1.68;
      for(const s of [-1,1])
        plane(x,.94,z+s*.461,1.654,1.282,goods[(j+i+1)%3],s===1?0:Math.PI);
    }
    plane(end+.004,.94,z,.874,1.29,goods[(i+1)%3],front);
    for(let j=0;j<6;j++) {
      const y=.301+.256*j;
      box(mid,y,z,1.68*count+.05,.024,.974,pale);
    }
    if(i===0||i===2){
      // 纸盒高低错落，在货架顶端产生小范围视差。
      const count=i===0?4:3;
      for(let j=0;j<count;j++){
        const height=.11+.04*(j%2),x=end-.31-.224*j;
        box(x,1.653+height/2,z,.2,height,.26,mat(i===0?0xe9d3af:0xf3e4c4,.89));
        box(x,1.72,z,.204,.047,.263,mat(i===0?0xac503d:0x378b7e,.88));
      }
    }
    if(i===1||i===3) {
      const label=i===1?'01   お弁当 ・ パン':'02   お菓子';
      box(end-.55,2.43,z,.046,.26,1.39,steel);
      plane(end-.523,2.43,z,1.36,.233,panel(384,68,label,'#1469a5'),front);
      for(const k of [-.57,.57])rod(end-.55,2.56,z+k,end-.55,3,z+k,.01,rim);
    }
  });
  // 靠门的提篮架及套叠的购物篮，留出入口通道。
  const bx=-8.535,bz=-3.042;
  shade(bx,.128,bz,.551,.605,.6);
  box(bx,.219,bz,.41,.098,.606,rim);
  for(let i=0;i<7;i++){
    const y=.348+i*.055;
    box(bx,y,bz,.371,.166,.526,mat(0x166770,.82));
    box(bx,y+.061,bz,.416,.028,.572,mat(0x23a295,.85));
    box(bx,y+.036,bz,.407,.018,.549,mat(0x0b4e68,.9));
  }
  box(bx,.757,bz,.341,.009,.482,mat(0x0f3c55,.91));
  for(const s of [-1,1]){
    box(bx+s*.168,.773,bz,.018,.013,.409,rim);
    for(const f of [-1,1])box(bx+s*.084,.772,bz+f*.195,.171,.012,.018,rim);
  }
  // 收银台、咖啡机、扫码屏与迷你热柜。
  const grain=ink(768,128,(c,w,h)=>{
    rect(c,0,0,w,h,'#d39e74');
    for(let i=0;i<w;i+=6)rect(c,i,0,1+i%4,h,'#7b47352a');
    for(let i=0;i<w;i+=48)rect(c,i,0,1,h,'#6d493a');
    rect(c,0,0,w,13,'#49222d4d');
    rect(c,0,13,w,8,'#49222d1a');
    rect(c,0,h-18,w,16,'#49222d1a');
  },.89);
  shade(-10.04,.128,-12.09,1.1,3.56,.66);
  box(-10.04,.643,-12.09,.83,1.02,4.53,steel);
  plane(-9.62,.669,-12.09,4.49,.84,grain,front);
  box(-10.04,1.169,-12.09,.99,.102,4.64,pale);
  box(-10.04,1.081,-12.09,.916,.078,4.56,rim);
  box(-10.04,.231,-12.09,.869,.054,4.56,rim);
  box(-10.04,1.112,-12.09,.933,.019,4.57,mat(0xffd19b,1.32));
  for(const z of [-9.87,-11.44,-12.94,-14.312])box(-9.606,.657,z,.022,.793,.028,mat(0x956951,.91));
  const pos=ink(240,160,c=>{
    rect(c,0,0,240,160,'#d9f4fa');rect(c,0,0,240,40,'#1d5a99');
    type(c,'N A G I   M A R T',120,20,21,'#fff',197);
    mark(c,120,100,46);
  },.86);
  for(const z of [-10.62,-12.25]) {
    box(-10.04,1.37,z,.155,.31,.19,steel);
    box(-10.04,1.58,z,.094,.345,.481,rim);
    plane(-9.987,1.58,z,.441,.304,pos,front);
    box(-9.884,1.262,z-.219,.32,.063,.22,mat(0x407d86,.92));
    for(let i=0;i<4;i++)box(-9.78,1.252+i*.045,z-.498,.13,.044,.277,mat(i%2?0xd09548:0xdcd8cf,.98));
    box(-9.78,1.29,z+.21,.12,.137,.12,rim);
    box(-9.71,1.29,z+.21,.03,.038,.091,mat(0x3bffa9,1));
  }
  box(-9.97,1.57,-13.59,.73,.7,.93,rim);
  const warmer=ink(320,240,(c,w,h)=>{
    rect(c,0,0,w,h,grad(c,h,'#e08831','#a0481b','#6d3118'));
    for(let i=0;i<3;i++){
      const y=(i+1)*80-5;
      for(let j=0;j<5;j++){
        const x=36+60*j;
        disc(c,x,y-22,26,'#df7725');disc(c,x-3,y-28,23,'#ffb041');
        disc(c,x-11,y-36,10,'#ffdf93');
      }
      rect(c,0,y-8,w,12,'#f8d692');
    }
  },1.03);
  plane(-9.598,1.57,-13.59,.88,.65,warmer,front);
  plane(-9.97,1.57,-13.118,.68,.65,warmer);
  box(-9.965,1.946,-13.59,.749,.069,.951,steel);
  box(-9.965,1.914,-13.59,.755,.029,.952,mat(0xffcd74,1.5));
  glow(-9.563,1.694,-13.59,1.07,.84,0xffbc58,.19);
  box(-11.71,.652,-14.86,3.58,1.034,.918,steel);
  box(-11.71,1.16,-14.86,3.63,.069,.951,pale);
  for(const x of [-12.53,-12.32,-12.11]){
    rod(x,1.195,-14.68,x,1.582,-14.68,.068,pale,10,.087);
    for(let j=0;j<5;j++)rod(x,1.413+.032*j,-14.68,x,1.434+.032*j,-14.68,.092,wall,10);
  }
  box(-11.71,1.68,-14.86,.71,1.07,.75,rim);
  box(-11.71,1.65,-14.466,.48,.51,.085,steel);
  box(-11.71,1.532,-14.413,.357,.318,.06,rim);
  box(-11.71,1.913,-14.43,.531,.107,.09,mat(0x322833,.86));
  box(-11.71,1.91,-14.373,.194,.041,.03,mat(0x8be6eb,1.12));
  plane(-11.73,2.51,-15.332,2.42,.42,panel(480,88,'N A G I    C A F É','#513535','#fff4ca'));
}
function roof() {
  // 前后两面连续绕角的灯带，外压金属收边。
  const x=-12.13,z=-7.45;
  const anodized=mat(0x4a566e,.81), aluminium=mat(0xb8cad5,.79);
  // 复合灯箱的边条和压槽。每节灯罩只复用一张纹理。
  const section=ink(640,192,(c,w,h)=>{
    rect(c,0,0,w,h,grad(c,h,'#008477','#0ab695','#42d5b9','#dcf6ff','#fcffff','#e5fbff','#238ec4','#0c6ba6','#0b4e89'));
    rect(c,0,0,w,40,grad(c,40,'#08967f','#10caa3','#3ed7b1'));
    rect(c,0,40,w,83,'#ecfcff');
    rect(c,0,123,w,69,'#0862af55');
    for(let i=0;i<2;i++){
      c.save();if(i){c.translate(w,0);c.scale(-1,1);}
      const g=c.createLinearGradient(0,0,29,0);
      g.addColorStop(0,'#0e345540');g.addColorStop(1,'#11305800');
      rect(c,0,0,29,h,g);rect(c,0,0,2,h,'#3857768c');rect(c,2,0,2,h,'#eefbff8c');
      c.restore();
    }
  },1.01);
  for(let i=0;i<9;i++)plane(-7.097,3.67,1.035-(i+.5)*16.97/9,16.97/9,.687,section,front);
  for(let i=0;i<5;i++)plane(-17.16+(i+.5)*10.06/5,3.67,1.037,10.06/5,.687,section);
  box(x,3.345,z,10.092,.031,17.017,anodized);
  box(x,3.315,z,10.097,.021,17.019,aluminium);
  box(x,3.19,z,10.082,.048,17.005,anodized);
  box(x,3.165,z,10.089,.012,17.008,aluminium);
  box(x,4.021,z,10.069,.026,17.008,anodized);
  box(x,4.093,z,10.138,.018,17.067,aluminium);
  box(x,3.224,z,9.99,.226,16.91,0xa8aaba);
  box(x,3.255,z,10.07,.14,16.99,mat(0xb0b9d0,.67));
  box(x,3.65,z,10.02,.72,16.94,mat(0x1682bb,.97));
  box(x,4.054,z,10.10,.075,17.02,0x75879b);
  box(x,4.098,z,10.04,.025,16.95,0xb4c1cc);
  box(-12.5,3.112,z,8.95,.01,15.92,mat(0xb4c0c9,.77));
  const fascia=brand(false);
  box(-7.034,3.729,-5.24,.165,1.074,4.868,0x5d637e);
  plane(-6.949,3.73,-5.24,4.807,1.017,fascia,front);
  box(-11.07,3.729,1.107,4.868,1.074,.154,0x5d637e);
  plane(-11.07,3.73,1.188,4.81,1.017,fascia);
  glow(-6.91,3.67,-5.24,5.6,2.45,0x92cdff,.028);
  glow(-11.06,3.7,1.21,5.8,2.3,0x92ceff,.045);
  // 檐底采用朝下的照明面，灯体两侧有压边，深处保留灰蓝暗槽。
  const soffit=ink(512,192,(c,w,h)=>{
    rect(c,0,0,w,h,grad(c,h,'#404c68','#8c92ab','#b5bfd5','#747b95','#3a4057'));
    const g=c.createLinearGradient(0,0,w,0);
    for(const [k,v] of [[0,'#272c4d67'],[.18,'#cdf3ff17'],[.5,'#f5faff5d'],[.82,'#cdf3ff17'],[1,'#272c4d67']])g.addColorStop(k,v);
    rect(c,0,0,w,h,g);
    for(const y of [19,171])rect(c,0,y,w,2,'#32344799');
    rect(c,0,0,3,h,'#30384b');
    for(const y of [32,158])for(const u of [26,w-26])disc(c,u,y,2.4,'#4c556f');
  },.87);
  const tube=mat(0xecfcff,1.66),frame=mat(0x8993aa,.77);
  box(-7.151,3.117,z,.05,.089,16.91,anodized);
  box(x,3.117,.96,9.899,.089,.053,anodized);
  for(let i=0;i<9;i++) {
    const q=.05-1.87*i;
    plane(-7.574,3.104,q,1.87,.875,soffit,front,front);
    box(-7.54,3.081,q,.235,.068,1.406,frame);
    box(-7.54,3.042,q,.198,.029,1.347,anodized);
    for(const d of [-.049,.049])box(-7.54+d,3.024,q,.076,.028,1.301,i===7?mat(0xc0d5ec,1.05):tube);
    glow(-7.47,3.02,q,1.38,.58,0xcceeff,.165);
  }
  for(let i=0;i<4;i++) {
    const p=-9.09-i*1.98;
    plane(p,3.103,.752,1.98,.502,soffit,0,front);
    box(p,3.083,.795,1.34,.075,.18,frame);
    box(p,3.042,.795,1.31,.04,.15,tube);
  }
  for(const p of [-14.32,-12.46]) {
    box(p,4.39,-9,1.72,.53,1.45,0x8a8b9f);
    for(let i=0;i<6;i++) box(p,4.22+i*.065,-8.26,1.47,.024,.04,0x44495d);
  }
}

// 把远岸的建筑、树影、架空线和街灯画进共用的反光层。
// 近景斜视时，天空和灯火随视线移动，窗框边缘的玻璃压痕固定在每扇窗上。
function reflection() {
  const glass=ink(2048,512,(c,w,h)=>{
    rect(c,0,0,w,h,grad(c,h,'#5261b6','#a493d8','#e999ae','#ffbea1','#6872a5','#2d375b','#4a4c65','#9989ac'));
    for(let i=0;i<27;i++) {
      const x=i*77,y=223+Math.sin(i*1.22)*39-Math.cos(i*.41)*21;
      rect(c,x,y,77,336-y,i%3?'#4d5273':'#383f66');
      rect(c,x-3,y,83,5,'#252d51');
      for(let r=0;r<4 && y+20*r<300;r++){
        for(let j=0;j<4;j++){
          const color=(i*7+r*2+j*3)%9<3?'#ffce8e':'#24345c';
          rect(c,x+7+j*17,y+r*20+9,11,9,color);
        }
        rect(c,x,y+r*20+20,77,3,'#282e4f');
      }
    }
    for(let i=0;i<9;i++){
      const x=76+i*241;
      rect(c,x-4,215,8,139,'#1a263f');
      for(let j=0;j<49;j++){
        const a=2.4*j, r=52*Math.sqrt(j/48);
        const px=x+r*Math.sin(a),py=230+.77*r*Math.cos(a);
        disc(c,px,py,8+6*Math.cos(j),j%5<2?'#203052':'#192a47');
      }
      for(let j=0;j<5;j++){
        const px=x+j*49;
        rect(c,px,305,4,54,'#18213e');
      }
      rect(c,x,304,243,4,'#1c2340');
      rect(c,x,323,243,2,'#283050');
      rect(c,x,342,243,2,'#283050');
      rect(c,x+86,167,5,189,'#232c4b');
      rect(c,x+85,165,23,5,'#37405e');
      rect(c,x+96,166,21,7,'#fffbe1');
      const g=c.createRadialGradient(x+106,172,2,x+106,172,43);
      g.addColorStop(0,'#fffde3');g.addColorStop(.33,'#ffca8cb3');g.addColorStop(1,'#ff987000');
      rect(c,x+61,129,88,88,g);
    }
    for(let i=0;i<3;i++){
      c.strokeStyle='#202643';c.lineWidth=2;
      c.beginPath();c.moveTo(0,24+i*16);
      c.quadraticCurveTo(745,208+i*12,1300,72+i*12);
      c.quadraticCurveTo(1650,151+i*16,w,55+i*14);c.stroke();
    }
    rect(c,1300,34,8,315,'#2a2e51');
    for(let y=70;y<120;y+=26)rect(c,1274,y,59,4,'#313557');
  },1,true);
  glass.onBeforeCompile=shader=>{
    const vars='varying vec3 paneP; varying vec3 paneN;\n';
    shader.vertexShader=vars+shader.vertexShader.replace('#include <worldpos_vertex>',`
      #include <worldpos_vertex>
      paneP=(modelMatrix*vec4(transformed,1.)).xyz;
      paneN=mat3(modelMatrix)*normal;
    `);
    shader.fragmentShader=vars+shader.fragmentShader.replace('#include <map_fragment>',`
      vec3 sight=normalize(cameraPosition-paneP);
      float facing=clamp(dot(paneN,sight),0.,1.);
      vec3 tangent=cross(vec3(0.,1.,0.),paneN);
      float turn=dot(-sight,tangent);
      float yaw=atan(turn,max(facing,.001));
      float u=.5+.296*yaw+.00155*dot(paneP,tangent);
      float v=clamp(.38-1.37*sight.y,.008,.992);
      vec3 skyPane=texture2D(map,vec2(u,v)).rgb;
      float graze=pow(1.-facing,1.65);
      float sunset=pow(max(0.,turn),4.)*(1.-smoothstep(.0,.56,abs(v-.61)));
      vec2 edgeDist=min(vMapUv,1.-vMapUv);
      float edge=1.-smoothstep(.0,.065,min(edgeDist.x,edgeDist.y*1.8));
      float diagonal=fract(.47+turn*1.93+sight.y*.49);
      float streak=.085*(1.-smoothstep(.015,.072,abs(diagonal-.23)))+
                   .048*(1.-smoothstep(.004,.019,abs(diagonal-.35)));
      float reflectedLamp=smoothstep(.55,.92,skyPane.r);
      diffuseColor.rgb=skyPane.rgb+vec3(.36,.17,.09)*sunset
        +vec3(.047,.115,.196)*graze+vec3(.76,.89,1.)*streak;
      diffuseColor.rgb*=1.-edge*.52;
      diffuseColor.a=(.173+.31*graze+.105*edge+.16*reflectedLamp+streak)
        *smoothstep(0.,.103,facing);
    `);
  };
  return paneLight(glass,true);
}

function shopfront(ads,scene) {
  const frame=mat(0x8b99b1,.78),seal=mat(0x3d4966,.84);
  const glint=mat(0xe8eefb,.9),base=mat(0xd0d6e4,.76),trim=mat(0x667189,.8);
  const glass=reflection();
  const kickplate=ink(512,144,(c,w,h)=>{
    rect(c,0,0,w,h,grad(c,h,'#8892a7','#d6ddef','#f4f6ff','#d9e1f5','#929cb3'));
    for(let i=0;i<18;i++){
      const x=(i*197)%w;
      rect(c,x,0,1+i%3,18+(i*47)%62,'#63566a09');
    }
    for(const x of [12,w-12])for(const y of [12,h-12]){
      disc(c,x,y,2.8,'#626d7d');disc(c,x,y+1,1.6,'#dbdfec');
    }
  },.89);
  const strip=ink(768,68,(c,w,h)=>{
    rect(c,0,0,w,20,'#0ccbac');
    rect(c,0,20,w,7,'#f7ffff');
    rect(c,0,27,w,41,'#076cb8');
    type(c,'N A G I   M A R T',384,49,22,'#fff',305);
  });
  const door=ink(512,112,c=>{
    rect(c,0,0,512,112,'#fafefe');
    type(c,'◀　自動ドア　▶',256,56,58,'#1e4b82',486);
  });
  const seams=[.5,-.9,-2.3,-3.7,-5,-6.3];
  for(let j=1;j<=6;j++)seams.push(-6.3-j*(9.2/6));
  function bays(side,edges) {
    const glassTop=3.03;
    function bar(pos,y,offset,w,h,d,m) {
      if(side) box(pos,y,.5+offset,w,h,d,m);
      else box(-8+offset,y,pos,d,h,w,m);
    }
    function print(pos,y,offset,w,h,m) {
      if(side)plane(pos,y,.5+offset,w,h,m);
      else plane(-8+offset,y,pos,w,h,m,front);
    }
    for(let j=0;j<edges.length;j++) {
      const a=edges[j];
      // 正中是两扇门的接缝。两条胶封随门移动，不能留下固定立柱。
      if(side||j!==4){
        bar(a,1.604,0,.088,2.99,.117,frame);
        bar(a-.031,1.604,.063,.016,2.99,.014,glint);
        bar(a+.043,1.604,.049,.013,2.976,.022,trim);
      }
      if(j===edges.length-1)break;
      const b=edges[j+1],len=a-b,pos=(a+b)/2;
      const slider=!side&&(j===3||j===4);
      if(!slider) {
        print(pos,1.758,0,len-.076,2.393,glass);
        print(pos,1.127,.028,len-.08,.116,strip);
        print(pos,.317,.052,len-.093,.365,kickplate);
        bar(pos,.317,0,len-.088,.414,.1,base);
        bar(pos,.131,.051,len-.088,.04,.033,trim);
        bar(pos,.546,0,len-.088,.054,.135,frame);
        bar(pos,.577,0,len-.088,.018,.068,seal);
        bar(pos,.505,.061,len-.088,.018,.024,seal);
        bar(pos,.569,.065,len-.088,.014,.019,glint);
      }
      bar(pos,glassTop,0,len,.108,.118,frame);
      bar(pos,2.977,0,len,.016,.109,seal);
      bar(pos,2.94,0,len,.046,.05,trim);
      const ad=side?[null,2,null,0][j]:({1:1,6:2,10:0})[j];
      if(ad!=null) {
        const y=1.985+(j===6 ? .041 : 0);
        for(const sign of [-1,1]){
          bar(pos,y+sign*.569,.022,.812,.023,.018,trim);
          bar(pos+sign*.294,(2.932+y+.575)/2,.014,.007,2.932-y-.575,.007,seal);
        }
        print(pos,y,.019,.784,1.127,ads[ad]);
      }
    }

  }
  bays(false,seams); bays(true,[-8,-9.4,-10.8,-12.2,-13.6]);
  box(-7.98,2.841,-5,.226,.246,2.78,frame);
  box(-7.863,2.884,-5,.02,.07,2.77,glint);
  box(-7.822,2.771,-5,.112,.09,.313,mat(0x242839,.9));
  // 滑轨从门头延伸到两侧固定玻璃后方，留出门扇重叠的轨道。
  box(-8.132,2.758,-5,.15,.113,5.081,trim);
  box(-8.067,2.713,-5,.028,.026,5.081,glint);
  box(-8.132,.127,-5,.091,.01,5.04,trim);
  // 门机盖板、下缘滑轨和靠门的营业时间贴。
  box(-7.85,2.726,-5,.037,.037,2.793,seal);
  box(-7.838,2.748,-5,.009,.012,2.796,glint);
  box(-7.847,2.944,-5,.032,.017,2.829,trim);
  for(const z of [-6.333,-3.667]){
    box(-7.971,1.469,z,.163,2.481,.091,trim);
    box(-7.884,1.469,z,.015,2.481,.019,glint);
    for(const y of [.232,2.639,2.826])
      rod(-7.889,y,z,-7.861,y,z,.013,seal,7);
  }
  for(const [x,y,m] of [[-7.904,.118,trim],[-7.96,.122,glint],[-8.011,.126,trim]]){
    box(x,y,-5,.054,.023,2.538,m);
  }
  const schedule=ink(480,292,(c,w,h)=>{
    rect(c,0,0,w,h,'#f2f6fc');
    rect(c,6,6,w-12,62,'#0a598f');
    type(c,'ナギマート　暮川町一丁目店',240,38,30,'#fff',426);
    type(c,'24時間営業',245,136,76,'#0c4270',406);
    rect(c,10,197,460,4,'#14b699');
    const pay=[['IC','#0d8877'],['カード','#21568e'],['電子マネー','#bf522d']];
    for(let i=0;i<3;i++){
      rect(c,14+154*i,214,142,62,pay[i][1]);type(c,pay[i][0],86+154*i,245,28,'#fff',130);
    }
  },.84);
  plane(-7.98,1.667,-3.277,.557,.339,schedule,front);
  const matting=ink(768,256,(c,w,h)=>{
    rect(c,0,0,w,h,'#343954');
    rect(c,9,9,w-18,h-18,'#566484');
    for(let y=12;y<h-12;y+=6){
      rect(c,10,y,w-20,3,'#314262');
      rect(c,10,y+3,w-20,1,'#8f9cb2');
    }
    rect(c,145,81,478,93,'#46506c');
    type(c,'N A G I    M A R T',384,129,46,'#acbcd4',423);
    for(let i=0;i<850;i++)rect(c,(i*67)%w,(i*223)%h,3,2,'#ebf2fa24');
  },.9);
  box(-7.558,.108,-5,.651,.013,2.459,seal);
  plane(-7.558,.117,-5,2.432,.636,matting,front,-front);
  for(const x of [-7.22,-7.89])box(x,.113,-5,.015,.014,2.49,trim);
  box(-15.305,1.605,.421,3.39,3,.164,0xb8b9c7);
  for(let j=0;j<11;j++)box(-13.71-j*.319,1.605,.505,.015,2.94,.02,0x9295ad);
  box(-15.305,.282,.511,3.39,.36,.032,0x858696);
  return installDoor(scene,{glass,strip,door});
}
function pot(x,z) {
  block(x-.175,z-.175,x+.175,z+.175);
  shade(x,.109,z,.63,.54,.72);
  shade(x+.21,.108,z,.72,.45,.3);
  rod(x,.112,z,x,.447,z,.136,0x866055,14,.212);
  rod(x,.382,z,x,.408,z,.203,0x5f463f,14,.209);
  rod(x,.409,z,x,.467,z,.225,0x956e5d,14);
  rod(x,.468,z,x,.476,z,.193,mat(0x4d3943,.78),14);
  const greens=[0x235446,0x33745e,0x417f56,0x285648,0x5c905d];
  for(let i=0;i<13;i++){
    const a=i*2.4, r=.105+.165*(i%5)/4;
    const dx=Math.cos(a),dz=Math.sin(a);
    const u=x+r*dx, v=z+r*dz, y=1.086-r*1.22+.047*Math.sin(i*4);
    rod(x,.47,z,u,y,v,.014,0x484334,5,.007);
    for(let j=0;j<4;j++){
      const angle=a+j*2.31,offset=.078+.033*(j%2);
      const ly=y+j*.038-.11;
      const px=u+Math.cos(angle)*offset,pz=v+Math.sin(angle)*offset;
      const green=greens[(i*3+j)%5];
      rod(u,ly,v,px,ly+.059,pz,.041,green,5,.021);
      ball(px,ly+.061,pz,.074,.028,.067,green,5);
    }
  }
}
function street(ads) {
  const metal=0x626b80, chrome=mat(0xcad3e1,.81);
  const ochre=mat(0xffc658,.84);
  // 路桩、基座、绘制在地面的导引线和灯箱投光。
  for(const z of [.25,-1.55,-3.48,-6.52,-8.65,-10.7,-15.18]){
    const x=-6.97;
    block(x-.09,z-.09,x+.09,z+.09);
    shade(x,.108,z,.55,.51,.81);
    shade(x+.43,.106,z,.89,.19,.35);
    rod(x,.101,z,x,.164,z,.147,0x2c3144,12,.133);
    rod(x,.164,z,x,.217,z,.095,0x394050,12,.085);
    rod(x,.159,z,x,.936,z,.077,metal,12);
    rod(x,.708,z,x,.831,z,.08,0x4a5264,12);
    rod(x,.725,z,x,.816,z,.081,ochre,12);
    rod(x,.922,z,x,.946,z,.084,0x354053,12);
    rod(x,.946,z,x,.969,z,.083,chrome,12,.073);
  }
  const white=mat(0xece3cc,.74);
  const paint=ink(128,512,(c,w,h)=>{
    rect(c,0,0,w,h,grad(c,h,'#d1c4ac','#e8dfc9','#f8eed6','#e1d5bf'));
    let seed=221;
    const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    for(let k=0;k<3200;k++)rect(c,w*rnd(),h*rnd(),1+rnd()*3,1+rnd()*3,'#594c651a');
    for(let j=0;j<h;j++){
      rect(c,0,j,rnd()*4,2,'#77657460');rect(c,w-rnd()*5,j,6,3,'#77657460');
    }
  },.86);
  for(const z of [-15.28,-10.81,-8.44,-1.99,.31]){
    box(-5.73,.11,z,1.93,.008,.072,white);
    box(-4.765,.11,z,.072,.008,.49,white);
  }
  for(let j=0;j<4;j++) {
    const x=-7.006+j*.636;
    plane(x,.111,-5,.317,1.68,paint,0,-front,j%2?Math.PI:0);
  }
  for(const z of [-.83,-4.98,-8.5,-13.1]) {
    shade(-7.63,.103,z,2.58,3.08,.28,0xcbe3ff);
    shade(-7.896,.104,z,.321,2.38,.53);
  }
  // 玻璃框与地面接触的窄暗边及檐灯的分段冷白光。
  for(let i=0;i<9;i++) {
    const z=.05-1.87*i;
    shade(-7.4,.106,z,1.43,1.12,.12,0xdeeaff);
    shade(-7.962,.107,z,.237,1.89,.57);
  }
  shade(-11,.103,.55,6.73,2.5,.23,0xd5eaff);
  pot(-7.45,-7.851);
  const x=-6.76,z=-2.611,rot=1.26;
  const timber=mat(0x906043,.91);
  block(x-.23,z-.35,x+.23,z+.35);
  shade(x,.108,z,.65,.615,.68);
  box(x,.619,z,.68,1.02,.078,timber,rot);
  for(const dx of [-.29,.29]) {
    const px=x+dx*Math.cos(rot),pz=z-dx*Math.sin(rot);
    rod(px,.121,pz,px,1.135,pz,.033,timber,4);
    rod(px-.361,.121,pz-.106,px-.052,1.122,pz-.024,.033,timber,4);
  }
  for(const side of [-1,1]){
    const u=x+side*.297*Math.cos(rot),v=z-side*.297*Math.sin(rot);
    rod(u,.43,v,u-.25,.415,v-.075,.012,0x62586c,5);
    rod(u,1.08,v,u+.05,1.08,v+.017,.013,0xb8956b,8);
  }
  plane(x+.043,.632,z+.014,.596,.894,ads[0],rot);
}

function sideFixtures() {
  const x=-14.49;
  const steel=mat(0x7a8798,.8),dark=mat(0x2e394d,.87);
  // 侧街的自动售货机，照明饮料橱窗、按钮和出货口分层。
  block(x-.59,.5,x+.59,1.33);
  shade(x,.107,.98,1.4,1.2,.51);
  shade(x,.108,1.46,1.09,1.61,.26,0xb5faff);
  box(x,1.065,.946,1.153,1.873,.746,0xced4dc);
  box(x,.181,.958,1.157,.114,.743,dark);
  box(x,1.431,1.326,1.071,.937,.034,steel);
  const vending=ink(576,512,(c,w,h)=>{
    const colors=['#f74e3a','#ffcc4a','#65993f','#3792ed','#1cbccf','#7c462f'];
    rect(c,0,0,w,h,'#fff');
    for(let row=0;row<3;row++)for(let j=0;j<12;j++){
      const l=j*48, t=row*170, tint=colors[(row*13+Math.floor(j/2))%6];
      rect(c,l+12,t+8,24,9,'#4487c6');
      rect(c,l+9,t+17,30,10,'#ccedff');
      rect(c,l+5,t+27,38,88,tint);
      disc(c,l+24,t+55,15,'#fffaeb');
      rect(c,l+9,t+33,6,76,'#ffffff44');
      rect(c,l,t+115,48,27,'#3f5c70');
      rect(c,l+4,t+120,40,15,'#fff5a4');
      rect(c,l,t+142,48,28,row===2?'#f08771':'#83cefa');
      disc(c,l+24,t+156,10,'#f6fbff');
    }
  },1.12);
  plane(x,1.427,1.346,1.023,.901,vending);
  box(x+.353,.748,1.339,.271,.344,.045,dark);
  box(x+.35,.816,1.369,.219,.065,.018,mat(0x4cd2f7,1));
  box(x+.39,.694,1.376,.126,.048,.023,mat(0xff9553,1.08));
  box(x,.4,1.326,.788,.183,.036,dark);
  box(x,.455,1.357,.711,.03,.027,steel);
  plane(x-.163,.763,1.327,.677,.265,panel(384,120,'天然水','#effcff','#1374ac'));
  glow(x,1.47,1.375,2,1.6,0xa4d6f9,.17);
  // 室外机扇罩，放射状叶片和金属格栅。
  const fan=ink(256,256,c=>{
    rect(c,0,0,256,256,'#b5b6be');disc(c,128,128,121,'#2e394f');
    c.translate(128,128);
    for(let i=0;i<4;i++){
      c.rotate(front);c.fillStyle='#8792a2';c.beginPath();
      c.ellipse(65,0,49,32,-.23,0,2*Math.PI);c.fill();
    }
    disc(c,0,0,30,'#c2c6d4');
    c.strokeStyle='#c5cbcf';c.lineWidth=3;
    for(let r=30;r<123;r+=12){c.beginPath();c.arc(0,0,r,0,2*Math.PI);c.stroke();}
    for(let i=0;i<12;i++){c.rotate(Math.PI/6);rect(c,0,-1.4,119,2.8,'#b4b5c0');}
  },.61);
  block(-16.65,.5,-15.48,.99);
  shade(-16.12,.11,.89,1.1,.7,.61);
  box(-16.1,.572,.76,1.12,.82,.431,0x9ea4b1);
  plane(-16.23,.57,.984,.77,.77,fan);
  for(let i=0;i<6;i++)box(-15.692,.371+.057*i,.979,.184,.018,.017,0x545a72);
  for(let i=0;i<2;i++) {
    const xx=-15.4+i*.085;
    rod(xx,.477,.788,xx,3.133,.588,.039,0x858ca5,8);
    rod(-15.66,.477,.788,xx,.477,.788,.039,0x858ca5,8);
  }
}

export function shop(scene) {
  block(-17,-15.5,-8,.52);
  const ads=[poster(0),poster(1),poster(2)];
  inside();
  const entrance=shopfront(ads,scene);
  roof();
  street(ads);
  sideFixtures();
  signpost();
  return entrance;
}
