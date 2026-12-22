// 彼岸线沿途街景。西岸和东岸共用这一份建筑、投影及倒影。
import * as T from 'three';
import {box,rod,ball,mat,shade,glow,plane,ink} from './build.js';
import {alloy,plaster,timber,marking} from './patina.js';
import {bicycle} from './props.js';
import {track} from './rail.js';

const west=-Math.PI/2, tau=Math.PI*2;
const iron=alloy(0x383542), steel=alloy(0x737780), nick=alloy(0xb8b9b4);
const teal=alloy(0x15585d), wood=timber(0xa06d50), cedar=timber(0x684035);
const plasterWall=plaster(0xccc2af), stone=plaster(0x98929b);
const lit=mat(0xffe6c8,2.5), cool=mat(0xfff5dc,2), brass=alloy(0xbd8b57);
const dot=(c,x,y,r,color)=>{
  c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,tau);c.fill();
};
function text(c,s,x,y,size,color,width,font='"Hiragino Sans",sans-serif'){
  c.font='bold '+size+'px '+font;
  c.textAlign='center';c.textBaseline='middle';
  c.fillStyle=color;c.fillText(s,x,y,width);
}

// 站名牌、线路图、店招、灯窗和钟面共用一张纹理，合为一次绘制。
function signage(scene){
  const cv=document.createElement('canvas');
  cv.width=2048;cv.height=1024;
  const c=cv.getContext('2d'),pos=[],uv=[],colors=[],index=[];
  function panel(x,y,w,h,bg,draw){
    c.save();c.translate(x,y);c.beginPath();c.rect(0,0,w,h);c.clip();
    if(bg){c.fillStyle=bg;c.fillRect(0,0,w,h)}
    draw(c,w,h);c.restore();
    // 边缘向内取样，以免缩小后读到相邻牌面的颜色。
    return (X,Y,Z,width,height,yaw=west,light=1)=>{
      const n=pos.length/3;
      for(const [a,b] of [[0,1],[1,1],[1,0],[0,0]]){
        pos.push(X+(a-.5)*width*Math.cos(yaw),Y+(.5-b)*height,Z-(a-.5)*width*Math.sin(yaw));
        uv.push((x+2+(w-4)*a)/cv.width,1-(y+2+(h-4)*b)/cv.height);
        colors.push(light,light,light);
      }
      index.push(n,n+1,n+2,n,n+2,n+3);
    };
  }

  const name=panel(0,0,896,184,'#ecdfc2',c=>{
    const deep='#143b47';
    c.fillStyle=deep;c.fillRect(0,0,195,184);c.fillRect(783,0,113,184);
    dot(c,100,91,57,'#ffe6a1');dot(c,117,76,48,deep);
    c.fillStyle='#ffe6a1';c.fillRect(30,113,135,6);c.fillRect(43,130,107,5);
    text(c,'夕 凪 駅',489,72,86,deep,489);
    text(c,'Y Ū N A G I     S T A T I O N',489,143,29,deep,523);
    text(c,'暮川線',837,52,22,'#f8e6bb',94);text(c,'K03',837,111,38,'#f8e6bb',94);
  });
  const route=panel(0,192,896,254,'#192438',(c,w,h)=>{
    text(c,'暮川線   ｜   路 線 案 内',w/2,36,28,'#fff1c7',w-60);
    c.fillStyle='#4fafb6';c.fillRect(0,149,w,8);
    ['弓ヶ浜','水鳥','夕凪','暮川町','月舟','しらさぎ'].forEach((s,i)=>{
      const x=80+i*147;
      dot(c,x,153,16,i===2?'#ff8748':'#c4e7e9');
      text(c,s,x,101,27,'#ecdeb7',123);
      text(c,'K 0'+(i+1),x,204,21,'#adbbb9',110);
    });
  });
  const clock=panel(904,0,248,248,null,c=>{
    dot(c,124,124,124,'#172432');dot(c,124,124,110,'#fff1d2');
    c.translate(124,124);
    for(let i=0;i<60;i++){
      c.rotate(tau/60);c.fillStyle='#513f3d';c.fillRect(i%5?-1.5:-4,-101,i%5?3:8,i%5?7:16);
    }
    c.rotate(6.25*tau/12);c.fillRect(-6,-65,12,75);
    c.rotate(1.5*tau/6-6.25*tau/12);c.fillRect(-4,-91,8,106);
    dot(c,0,0,9,'#ab453c');
  });
  const fares=panel(1160,0,352,440,'#c9c4b5',(c,w,h)=>{
    c.fillStyle='#1c4155';c.fillRect(0,0,w,72);
    text(c,'きっぷ   TICKETS',176,39,31,'#fdedbe',308);
    for(let j=0;j<4;j++)for(let i=0;i<3;i++){
      c.fillStyle=(j+i)%3===2?'#ffd39d':'#fff9ed';c.fillRect(18+i*107,98+52*j,98,45);
      text(c,'¥'+(170+20*i+70*j),67+i*107,122+52*j,27,'#263747',92);
    }
    c.fillStyle='#284355';c.fillRect(18,324,316,93);c.fillStyle='#56dfbc';c.fillRect(38,347,75,26);
    text(c,'IC チャージ',216,363,25,'#f4e3bd',160);
  });
  const arch=panel(0,456,824,180,'#15333b',(c,w,h)=>{
    c.strokeStyle='#c88f5c';c.lineWidth=5;c.strokeRect(9,8,w-18,h-16);
    text(c,'夕 凪 小 路',w/2,73,80,'#ffe19b',512,'serif');
    text(c,'ゆ う な ぎ　こ う じ',w/2,139,23,'#efc68c',375);
    for(const x of [86,738]){
      for(let i=0;i<6;i++)dot(c,x+21*Math.sin(i*tau/6),87+21*Math.cos(i*tau/6),16,'#e8975e');
      dot(c,x,87,13,'#fff0be');
    }
  });
  const panes=['#ffb060','#d1e1fb','#6b6f87'].map((t,i)=>panel(832+394*i,454,388,182,t,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,0,h);
    g.addColorStop(0,'#27192f9f');g.addColorStop(.42,'#fffdcc27');g.addColorStop(1,'#3e1935ab');
    c.fillStyle=g;c.fillRect(0,0,w,h);
    for(let q=0;q<3;q++){
      c.fillStyle='#43243833';c.fillRect(47+116*q,10,17,170);
      c.fillStyle='#ffd7881e';c.fillRect(39+116*q,10,11,170);
    }
    c.fillStyle='#301b32a0';
    c.fillRect(0,143,w,9);
    for(let j=0;j<18;j++)c.fillRect(205+9*j,143,7,-11-26*Math.abs(Math.sin(j*2+i)));
    for(let j=0;j<7;j++)c.fillRect(0,11+8*j,w,2);
    c.fillRect(64,0,4,61);c.fillRect(36,56,54,15);
    if(i===0)dot(c,64,73,12,'#fff5b6');
    c.fillStyle='#2f2336';c.fillRect(191,0,7,h);
  }));
  const boards=['波音庵','菓子  はる','そば処  燈','東 雲 荘','夕凪駅 北口','古本  凪','珈琲  ひより','川岸の宿'].map((s,i)=>
    panel(i%4*512,646+119*(i>>2),506,112,['#753934','#513949','#193c41','#1c4552'][i%4],(c,w,h)=>{
      c.strokeStyle='#d4b686';c.lineWidth=3;c.strokeRect(9,8,w-18,h-16);
      text(c,s,w/2,h/2+3,56,'#ffe8b9',428,'serif');
    })
  );
  const drinks=panel(1520,0,516,444,'#daeefa',(c,w,h)=>{
    for(let j=0;j<3;j++){
      for(let i=0;i<10;i++){
        const x=i*49+20,y=j*143+18;
        c.fillStyle=['#d24e41','#6cab83','#528cbc','#dc9746','#fbedb6','#7f5345'][(i*3+7*j+(i>>1))%6];
        c.fillRect(x,y+11,33,73);c.fillRect(x+8,y,17,16);
        c.fillStyle='#ffffdd';c.fillRect(x+5,y+33,24,11);
        c.fillStyle='#ffffff80';c.fillRect(x+5,y+12,5,71);
        c.fillStyle='#2a5c75';c.fillRect(x-4,y+90,42,29);
        dot(c,x+16,y+105,8,j===2?'#ff7255':'#9bffff');
      }
    }
  });
  const direction=panel(0,892,640,124,'#173649',c=>text(c,'夕凪駅　→',320,62,74,'#fff3d1',540));
  const home=panel(648,892,640,124,'#453942',c=>text(c,'川 東　ハ イ ツ',320,64,62,'#efe2bc',544,'serif'));
  const schedule=panel(1296,892,744,124,'#121622',c=>{
    text(c,'1　普 通　　 月 舟　　18:24',371,61,47,'#ffb763',687);
  });
  const finish=()=>{
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geo.setIndex(index);
    const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({map,alphaTest:.5,vertexColors:true}));
    mesh.name='夕凪 · 站牌和橱窗';
    scene.add(mesh);
  };
  return {name,route,clock,fares,arch,panes,boards,drinks,direction,home,schedule,finish};
}


// 夕凪站是沿街高架的桥下站厅。检票闸机对准门洞，背后梯段绕到北侧站台。
function station(atlas){
  const z=track.z;
  const beam=alloy(0x33515c),tile=plaster(0x97a8ab);
  // 站台在轨道背面，边缘与车厢保留 22 厘米横向空隙。
  const floor=track.top+1.03;
  box(56,floor-.135,z-3.55,50,.27,3.86,stone);
  box(56,floor+.009,z-2.11,50,.018,.29,0xe4b24e);
  box(56,floor-.06,z-1.63,50,.077,.045,0xf3e6c4);
  for(let j=0;j<5;j++){
    const x=35+j*10;
    box(x,3.45,z-4.73,.59,7.08,.61,stone);
    box(x,floor+1.52,z-4.58,.154,3.11,.19,beam);
    box(x,floor+2.96,z-3.65,.127,.159,3.94,beam);
    rod(x,floor+2.07,z-4.58,x,floor+2.89,z-3.39,.063,beam,5);
    box(x+1,floor+2.84,z-3,5,.067,.08,cool);
    box(x+1,floor+2.9,z-3,5.1,.083,.139,iron);
  }
  box(55,floor+3.143,z-3.65,48.7,.154,4.12,steel,0,0,-.049);
  box(55,floor+3.029,z-1.61,48.7,.166,.121,teal);
  box(55,floor+1,z-5.43,48.7,.066,.077,iron);
  for(let j=0;j<=24;j++)box(31+j*2,floor+.51,z-5.43,.05,1,.054,steel);
  for(const x of [37,57]){
    box(x,floor+1.67,z-4.5,3.2,.7,.071,iron);
    atlas.name(x,floor+1.67,z-4.45,3.11,.65,0,1.12);
  }

  // 高架下的梁、伸缩缝、线槽、钢板和嵌灯。
  for(const x of [25.8,27.45,29.1,30.75,32.4]){
    box(x,4.691,z,.227,.18,5.638,iron);
    box(x,4.577,z,.394,.045,5.638,beam);
    for(const s of [-1,1])box(x,4.64,z+s*2.827,.394,.251,.073,beam);
  }
  for(const side of [-1,1]){
    const b=z+side*2.14;
    box(29.2,4.446,b,7.4,.223,.189,beam);
    box(29.2,4.31,b,7.4,.095,.366,steel);
    rod(26,4.134,b,32.9,4.134,b,.059,nick,9);
    for(let i=0;i<=16;i++)box(25.95+i*.409,4.359,b+.104,.03,.034,.083,brass);
    box(29.1,4.218,b-side*.4,2.27,.124,.307,iron);
    box(29.1,4.136,b-side*.4,2.146,.046,.24,cool);
    glow(29.1,4.091,b-side*.4,3.7,2.15,0xd5f2ff,.62);
    shade(29.1,.009,b-side*.4,2.34,2.33,.21,0xebecff);
  }
  // 入口面向河道，柱脚退到人行带内。
  box(36.4,.072,z,9.2,.144,7.03,stone);
  box(32.51,4.21,z,.67,1.055,6.93,beam);
  box(32.17,3.868,z,.213,1.34,6.75,teal);
  box(32.018,3.818,z,.184,1.262,5.847,iron);
  atlas.name(31.916,3.818,z,5.682,1.14,west,1.25);
  box(31.973,3.128,z,.92,.103,7.13,brass);
  box(31.968,3.034,z,1.058,.123,7.205,beam);
  box(31.926,2.947,z,.094,.063,6.62,lit);
  glow(31.83,2.893,z,6.96,2.77,0xffce85,.47);
  for(const side of [-1,1]){
    const b=z+3.15*side;
    box(32.651,1.563,b,1.021,2.946,.56,tile);
    box(32.633,.321,b,1.198,.412,.699,iron);
    box(32.106,1.742,b,.074,.077,.56,brass);
    for(let i=0;i<9;i++)box(32.134,.591+i*.263,b,.024,.009,.57,steel);
    box(31.93,3.808,b,.145,1.33,.082,brass);
    box(32.038,1.957,b,.131,.844,.238,iron);
    box(31.963,1.957,b,.052,.743,.185,lit);
    glow(31.922,1.946,b,1.21,2.07,0xffc18a,.77);
    box(32.591,3.212,b,.49,1.49,.42,beam);
    box(33.621,1.568,b,1.06,2.899,.421,plasterWall);
  }
  // 站内线路图、电子行先牌、检票机与售票机。
  box(34.317,1.666,z,.132,3.12,4.478,tile);
  box(34.206,1.85,z,.103,1.358,4.33,iron);
  atlas.route(34.148,1.85,z,4.161,1.183,west,1.4);
  box(33.49,2.651,z-.415,.215,.488,2.793,iron);
  atlas.schedule(33.37,2.651,z-.415,2.683,.426,west,1.62);
  for(const dz of [-1.386,-.433,.52]){
    box(33.09,.623,z+dz,1.239,.92,.253,steel);
    box(33.09,1.049,z+dz,1.276,.137,.287,teal);
    box(32.66,1.139,z+dz,.162,.041,.154,mat(0x6ee5e1,1.94));
    box(32.46,.824,z+dz,.067,.136,.154,mat(0x57bd81,1.66));
    box(32.439,.452,z+dz,.073,.341,.143,iron);
    box(32.89,.722,z+dz-.148,.417,.269,.074,brass);
  }
  box(33.054,1.053,z+1.948,.744,1.838,1.16,iron);
  box(32.66,1.205,z+1.948,.078,1.434,1.082,steel);
  atlas.fares(32.614,1.329,z+1.948,.917,1.078,west,1.23);
  box(32.589,.665,z+1.948,.171,.148,.831,iron);
  box(32.492,.69,z+1.948,.035,.029,.327,mat(0x87e8c0,1.64));
  for(let i=0;i<22;i++){
    const h=.142+(i+1)*(4.53-.142)/22;
    box(32.83+i*.287,h/2,z-2.61,.287,h,.808,stone);
    box(32.693+i*.287,h,z-2.61,.044,.024,.82,0xf4dfb9);
  }
  box(37.5,2.2,z-3.227,8.04,4.3,.11,tile);
  box(37.5,2.2,z+3.126,8.04,4.3,.11,tile);
  for(let i=0;i<4;i++)box(32.49+i*1.44,3.155,z-2.92,.937,.076,.199,cool);
  for(const x of [30.9,32.18,33.1])shade(x,x<31?.008:x<32?.101:.148,z,1.74,3.65,.45,0xffc375);
  // 站前的悬挂钟和双面指示牌，朝向沿街接近的两个方向。
  rod(32.17,3.968,z+3.27,31.08,3.968,z+3.27,.05,iron);
  rod(31.08,3.968,z+3.27,31.08,3.751,z+3.27,.038,brass);
  rod(31.08,3.331,z+3.198,31.08,3.331,z+3.346,.438,teal,32);
  for(const s of [-1,1])atlas.clock(31.08,3.331,z+3.27+s*.082,.836,.836,s===1?0:Math.PI,1.1);
  box(28.958,4.013,z+2.926,2.819,.569,.161,iron);
  atlas.direction(28.958,4.013,z+3.014,2.734,.502,0,1.47);
  for(const x of [27.9,30])box(x,4.58,z+2.926,.051,.683,.068,steel);
  // 桥墩防撞条和橙色反光标记。
  for(let i=0;i<12;i++)box(25.704,.902,z-1.895+i*.34,.115,1.362,.166,i%2?iron:0xe5a23a,0,0,.176);
  for(const s of [-1,1]){
    box(25,1.043,z+s*2.216,1.288,.865,.044,0xc8893c);
    for(let i=-2;i<=2;i++)box(25+i*.223,1.043,z+s*2.246,.102,.855,.04,iron,0,.311);
  }
}


// 伸出东岸的木平台。第一跑踏步在灯柱北面，面板高于岸上护栏。
// 穿入画面的立柱只在边角出现，北侧的细索让观景台仍可看见车窗倒影。
function terrace(){
  const deck=1.477;
  for(const x of [21.203,24.174])for(const z of [-26.13,-22.35]){
    rod(x,-1.711,z,x,1.309,z,.141,iron,9);
    rod(x,-.825,z,x,1.267,z,.18,steel,9);
    box(x,1.276,z,.42,.097,.45,iron);
    box(x,1.189,z,.24,.54,.279,iron);
  }
  for(const z of [-26.32,-24.876,-23.38,-22]){
    box(23.676,1.322,z,5.693,.137,.157,iron);
  }
  for(let i=0;i<32;i++){
    const x=20.893+.18*i;
    box(x,deck-.048,-24.16,.172,.096,4.552,timber([0x945f41,0x885644,0x995f46][i%3]));
  }
  box(23.666,1.375,-21.897,5.724,.189,.061,wood);
  box(23.666,1.375,-26.43,5.724,.189,.061,wood);
  box(20.799,1.375,-24.16,.09,.189,4.573,wood);
  function guard(x,z,u,v,n){
    for(let i=0;i<=n;i++){
      const X=x+(u-x)*i/n,Z=z+(v-z)*i/n;
      if(i!==0){
        box(X,1.98,Z,.077,1.012,.077,iron);
        box(X,1.525,Z,.122,.084,.122,steel);
      }
    }
    for(let i=0;i<5;i++)rod(x,1.689+.174*i,z,u,1.689+.174*i,v,.009,steel,5);
    rod(x,2.476,z,u,2.476,v,.044,wood,8);
  }
  guard(25.186,-21.977,20.938,-21.977,3);
  guard(20.938,-21.977,20.938,-26.321,3);
  guard(20.938,-26.321,26.43,-26.321,4);
  guard(26.43,-26.321,26.43,-21.977,3);
  for(const x of [20.938,26.43])for(const z of [-26.321,-21.977]){
    if((x===20.938&&z===-26.321)||(x===26.43&&z===-21.977))continue;
    box(x,2.519,z,.149,.144,.149,iron);
    box(x,2.6,z,.136,.109,.136,lit);
    box(x,2.672,z,.195,.044,.195,brass);
    glow(x,2.6,z,1.23,1.37,0xffce95,.75);
  }
  for(let i=0;i<8;i++){
    const y=(deck-.1)*(i+1)/8;
    box(25.8,.1+y*.5,-19.998-i*.252,1.219,y,.25,wood);
    box(25.8,.1+y,-19.893-i*.252,1.226,.012,.039,nick);
  }
  for(const x of [25.186,26.43]){
    for(const [z,h] of [[-19.909,1.117],[-21.977,2.476]])box(x,h-.497,z,.061,1.041,.061,iron);
    rod(x,1.117,-19.909,x,2.476,-21.977,.042,wood);
  }
  // 长椅背靠南栏。
  for(const x of [21.678,23.196]){
    for(const z of [-22.69,-22.281])box(x,1.685,z,.058,.417,.06,iron);
    box(x,1.9,-22.456,.063,.069,.58,steel);
  }
  for(let j=0;j<4;j++)box(22.432,1.96,-22.676+.129*j,2.027,.053,.113,wood);
}

function streetscape(atlas){
  // 东岸的砖面和窄边岛台。水泥分缝与大面积地板共用批次。
  box(32.6,.045,-43.05,3.2,.09,38.2,plaster(0xa9a1a0));
  for(let i=0;i<56;i++){
    const z=-61.636+i*.683;
    box(31.079,.1,z,.152,.036,.676,nick);
    box(32.42,.094,z+.34,2.8,.008,.012,steel);
  }
  for(let j=0;j<4;j++)box(31.414+j*.604,.094,-42.85,.011,.008,37.48,steel);
  for(let i=0;i<21;i++)box(30.577,.011,-61+i*1.85,.084,.009,1.363,marking(0xe3d6c3));
  for(let i=0;i<14;i++)box(31.108+i*.192,.114,-59.118,.181,.016,.298,0xd7a34b);
  // 公寓迎街的木格栅、门牌和邮箱。
  box(33.931,.117,-39.324,3.226,.227,4.211,stone);
  box(32.155,.056,-39.324,.68,.112,4.63,plasterWall);
  for(const z of [-41.19,-37.46]){
    box(32.779,1.515,z,.184,2.7,.237,cedar);
    box(32.779,.387,z,.253,.367,.275,stone);
    box(32.681,1.804,z,.242,.453,.2,iron);
    box(32.534,1.844,z,.061,.21,.178,lit);
    glow(32.443,1.864,z,1.703,1.975,0xffca7e,.54);
  }
  box(33.184,2.876,-39.32,2.06,.149,4.318,iron);
  box(33.184,2.932,-39.32,2.178,.093,4.526,nick);
  box(32.431,2.762,-39.32,.189,.045,3.872,lit);
  box(32.275,2.531,-39.32,.16,.478,2.604,iron);
  atlas.home(32.189,2.531,-39.32,2.509,.39,west,1.37);
  box(33.687,1.517,-39.32,.141,2.576,3.933,cedar);
  atlas.panes[0](33.603,1.467,-39.32,3.614,2.34,west,1.21);
  for(let i=-10;i<=10;i++)box(33.554,1.483,-39.32+i*.178,.049,2.373,.042,wood);
  for(const y of [.347,1.023,2.243])box(33.488,y,-39.32,.058,.061,3.77,cedar);
  shade(32.336,.12,-39.32,2.1,2.87,.33,0xffc487);
  box(32.638,.864,-42.03,.31,1.545,1.19,iron);
  for(let j=0;j<4;j++)for(const s of [-1,1]){
    const pos=-42.03+s*.283;
    box(32.457,.643+j*.243,pos,.053,.225,.534,steel);
    box(32.429,.677+j*.243,pos,.021,.046,.294,iron);
    box(32.425,.619+j*.243,pos+.107,.012,.034,.084,brass);
  }
  for(const z of [-34.321,-36.69,-43.801,-44.466,-47.327,-49.258]){
    box(32.79,.471,z,.26,.722,.29,iron);
    box(32.79,.871,z,.206,.076,.232,lit);
    box(32.79,.924,z,.26,.052,.29,iron);
    glow(32.688,.884,z,1.903,1.21,0xffc270,.392);
    shade(32.47,.099,z,1.02,1.408,.28,0xffc072);
  }
  // 站旁的饮料机，投币面和取物口朝街道。
  box(31.906,1.078,-53.367,.734,1.884,1.251,alloy(0x983836));
  box(31.528,1.337,-53.367,.041,1.088,1.194,iron);
  atlas.drinks(31.503,1.337,-53.367,1.147,1.031,west,1.29);
  box(31.508,.47,-53.456,.083,.227,.781,iron);
  box(31.459,.54,-53.456,.052,.025,.701,steel);
  box(31.508,.604,-52.945,.089,.314,.175,teal);
  for(const z of [-52.88,-53.84])box(31.902,.13,z,.62,.111,.128,iron);
  glow(31.449,1.41,-53.367,2.538,2.251,0xa1d9ff,.424);
  shade(31.542,.102,-53.367,1.422,1.477,.275,0xcadaff);
}


function lantern(x,y,z,scale=1){
  const r=.174*scale;
  ball(x,y,z,r,.293*scale,r,mat(0xff7332,2.38),10);
  for(const s of [-1,1]){
    box(x,y+s*.278*scale,z,.175*scale,.067,.174*scale,iron);
    rod(x,y+s*.161*scale,z,x,y+s*.179*scale,z,.149*scale,mat(0xea652a,1.21),9);
  }
  glow(x,y,z,2.07*scale,2.39*scale,0xff6f26,.824);
}

// 北口小巷两侧共用一组木格门、腰窗和出挑的檐下灯笼。
// 左侧是二层住宅底商，右侧为高架下的窄小铺面，尽头让出一线晚霞。
function alley(atlas){
  const mid=-67.318;
  box(55,.01,mid,48,.02,6.924,plaster(0x857b88));
  for(const sign of [-1,1]){
    const z=mid+sign*2.306;
    box(55,.033,z,47,.019,.106,steel);
    for(let i=0;i<72;i++)box(31.325+i*.658,.058,z+sign*.452,.641,.078,.789,stone);
    box(55,.037,z-sign*.269,47,.014,.063,marking(0xc9bfa7));
    for(let i=0;i<28;i++)box(31.758+i*1.678,.04,z-sign*.268,.074,.015,.079,0x65606c);
  }
  for(let j=0;j<8;j++){
    const s=j<4?-1:1;
    const x=34.83+(j%4)*6.36;
    const z=mid+s*2.975;
    const wall=[0xcdbcab,0xab9283,0x856e71,0xe3c7a8][(j*3)%4];
    const depth=s===-1?5.07:2.351;
    const h=(j<4?[6.47,5.767,6.098,6.792]:[4.42,4.227,4.288,4.1])[j%4];
    const yaw=s===-1?0:Math.PI;
    const front=(d)=>z-s*d;
    box(x,.5*h,front(-depth*.5),6.209,h,depth,plaster(wall));
    box(x,.189,front(.046),6.22,.315,.196,stone);
    box(x,h+.051,front(-depth*.5),6.338,.155,depth+.61,iron);
    box(x,2.767,front(.012),6.227,.54,.22,cedar);
    box(x,2.607,front(.469),6.266,.127,1.013,iron,0,0,-s*.157);
    box(x,2.526,front(.989),6.306,.137,.136,wood);
    for(const a of [-2.89,-1.239,.578,2.892])box(x+a,1.329,front(.136),.124,2.421,.193,cedar);
    for(const [i,o] of [[0,-2.091],[1,-.33],[2,1.732]]){
      const width=[1.597,1.66,2.19][i],base=i===1?.287:.772;
      box(x+o,1.244,front(.104),width,2.185,.089,cedar);
      atlas.panes[(i===1?0:(j+i)%3)](x+o,(base+2.251)*.5,front(.161),width-.074,2.251-base,yaw,i===1?1.39:.894);
      const slats=i===1?10:5;
      for(let k=0;k<=slats;k++)box(x+o+width*(k/slats-.5),1.314,front(.205),.038,2.121,.049,cedar);
      for(const y of [.309,.827,1.962,2.249])box(x+o,y,front(.216),width,.062,.065,cedar);
    }
    box(x,3.196,front(.112),3.231,.754,.185,iron);
    atlas.boards[j](x,3.196,front(.218),3.13,.663,yaw,1.28);
    box(x,2.44,front(.723),2.818,.063,.064,lit);
    for(const a of [-2.417,2.417]){
      rod(x+a,2.633,front(.862),x+a,2.151,front(.862),.019,iron,5);
      lantern(x+a,1.939,front(.862),.907);
      shade(x+a,.103,front(.77),1.138,1.826,.35,0xff8b46);
    }
    for(const a of [-3.028,3.028])rod(x+a,.124,front(.331),x+a,h,front(.331),.053,steel,6);
    if(s===-1){
      const ridge=front(-depth*.5);
      for(const side of [-1,1])box(x,h+.332,ridge+side*1.586,6.345,.19,3.284,iron,0,0,side*.196);
      box(x,h+.638,ridge,6.31,.174,.269,steel);
      for(const offset of [-1.367,1.367]){
        const y=4.488;
        box(x+offset,y,front(.078),1.989,1.603,.134,cedar);
        atlas.panes[(j+(offset>0?1:0))%3](x+offset,y,front(.164),1.821,1.448,0,1.07);
        box(x+offset,y+.811,front(.277),2.193,.071,.616,steel);
        box(x+offset,y-.811,front(.255),2.193,.09,.583,wood);
        box(x+offset,y-.227,front(.504),2.138,.067,.082,iron);
        for(let i=-5;i<=5;i++)box(x+offset+.175*i,y-.521,front(.503),.028,.552,.04,iron);
      }
    }
  }
  // 屋檐下的拱牌、垂线与一串纸灯笼。
  for(let j=0;j<4;j++){
    const x=36.285+j*6.36;
    for(const s of [-1,1]){
      const z=mid+s*2.343;
      box(x,2.497,z,.13,4.85,.15,teal);
      box(x,.425,z,.275,.796,.292,stone);
      box(x,4.815,z,.261,.152,.295,brass);
      box(x,4.136,z-s*.66,.123,.113,1.998,teal,0,0,s*.743);
      if(j===0)lantern(x,3.451,z-s*.538,1.31);
      if(j>0)rod(x-6.36,4.839,z,x,4.839,z,.022,iron,4);
    }
    box(x,4.774,mid,.184,.181,5.236,teal);
    if(j===0){
      box(x,4.254,mid,.207,.921,3.698,brass);
      atlas.arch(x-.115,4.254,mid,3.566,.783,west,1.54);
      box(x,3.767,mid,.182,.081,3.541,wood);
    }else{
      for(let i=-3;i<=3;i++){
        const z=mid+i*.601;
        const y=3.309+.037*i*i;
        rod(x,4.754,z,x,y+.2,z,.014,iron,4);
        lantern(x,y,z,.78);
      }
    }
  }
  for(let i=0;i<6;i++){
    const x=61.249+(i%3)*7.143, z=mid+(i<3?-1:1)*4.63;
    box(x,2.962,z,7.03,5.934,4.533,plasterWall);
    for(const h of [1.687,4.761])atlas.panes[(i+1)%3](x,h,z+(i<3?1:-1)*2.296,4.825,1.476,i<3?0:Math.PI);
    box(x,5.968,z,7.178,.324,5.166,iron);
  }
  box(70.2,4.008,mid,5.268,8.013,8.31,stone);
  for(let i=0;i<3;i++)atlas.panes[i](67.54,1.399+2.57*i,mid,5.724,1.459);
}

// 月舟行海报。海岸、月光、列车和标题均在本地绘制，供两处站旁橱窗使用。
function nightPoster(){
  return ink(384,512,(c,w,h)=>{
    const sky=c.createLinearGradient(0,0,0,368);
    for(const [k,color] of [[0,'#102e46'],[.61,'#48689e'],[.85,'#ea8d92'],[1,'#ffd9a1']])sky.addColorStop(k,color);
    c.fillStyle=sky;c.fillRect(0,0,w,h);
    dot(c,122,223,60,'#ffdda5');
    text(c,'暮 川 線 で',187,52,22,'#cee6eb',284);
    text(c,'月 舟 へ 。',197,109,58,'#fff4c9',282,'serif');
    for(let i=0;i<55;i++)dot(c,(43*i)%370,66+(91*i)%156,1+.6*Math.sin(i*i),'#fff8c77c');
    for(const side of [-1,1]){
      c.fillStyle=side<0?'#75628b':'#46486c';
      c.beginPath();c.moveTo(180,328);
      for(let i=0;i<19;i++){
        const a=i/18;
        c.lineTo(180+220*side*a,338-(side>0?112:87)*a-17*Math.sin(a*5)-5*Math.sin(i*2));
      }
      c.lineTo(180+220*side,356);c.lineTo(180,356);c.fill();
    }
    const water=c.createLinearGradient(0,332,0,h);
    water.addColorStop(0,'#d89292');water.addColorStop(.5,'#496496');water.addColorStop(1,'#173654');
    c.fillStyle=water;c.fillRect(0,332,w,180);
    for(let j=0;j<51;j++){
      const y=330+j*2;
      c.fillStyle=j%2?'#ffebb5':'#f2a57c';
      c.fillRect(121+Math.sin(j*j)*30-9,y,5+38*Math.abs(Math.cos(3*j)),1.35);
    }
    c.fillStyle='#19283d';c.fillRect(0,318,w,12);
    for(let x=42;x<w;x+=110){
      c.fillRect(x,325,11,49);c.fillRect(x-7,328,25,6);
      c.fillRect(x,256,3,62);c.fillRect(x,255,121,2);
    }
    for(let i=0;i<3;i++){
      const x=36+99*i;
      c.fillStyle='#f3dfbb';c.fillRect(x,290,97,24);
      c.fillStyle='#2e6c85';c.fillRect(x,304,97,5);
      c.fillStyle='#1e4052';c.fillRect(x+7,314,78,4);
      for(let j=0;j<8;j++){
        c.fillStyle='#245063';c.fillRect(x+3+12*j,294,9,8);
        c.fillStyle='#ffbe71';c.fillRect(x+4+12*j,295,7,5);
      }
    }
    text(c,'Y Ū N A G I    ｜    T S U K I F U N E',192,467,18,'#ffeed3',307);
    c.strokeStyle='#f9deac';c.lineWidth=4;c.strokeRect(12,12,360,488);
  },1.16);
}

// 店门边的绣球花采用交叉的硬裁剪叶片，彼此和实景正常作深度测试。
function hydrangea(){
  const leaf=ink(256,256,c=>{
    for(let i=0;i<65;i++){
      const r=Math.sqrt((i*43)%65/65),a=i*2.4;
      const x=124+99*r*Math.cos(a),y=128+77*r*Math.sin(a);
      c.fillStyle=['#1d3846','#35594a','#596948','#466557','#6b8954','#57744a'][i%6];
      c.beginPath();c.ellipse(x,y,13,23,a+.93,0,tau);c.fill();
      c.strokeStyle='#bed59691';c.lineWidth=1;
      c.beginPath();c.moveTo(x,y);c.lineTo(x+14*Math.cos(a-.64),y+14*Math.sin(a-.64));c.stroke();
    }
    for(const [x,y,r] of [[116,48,33],[79,131,35],[196,107,27],[163,147,24],[58,85,23]]){
      dot(c,x,y,r,'#564d8b');
      for(let j=0;j<65;j++){
        const a=2.4*j,s=r*Math.sqrt(j/65),u=x+s*Math.cos(a),v=y+s*Math.sin(a);
        const k=Number(v>y)*2+j%2;
        dot(c,u,v,5.3,['#d7c1ec','#b0b8f1','#8c85be','#7464aa'][k]);
        dot(c,u-1,v-1,1.68,'#dfddba');
      }
    }
  },.88,true);
  leaf.transparent=false;leaf.alphaTest=.41;leaf.depthWrite=true;
  return (x,y,z,r,i)=>{
    const clay=[0x97584c,0x986055,0x54626f,0x80625b][i%4];
    rod(x,y,z,x,y+r*1.36,z,.71*r,clay,9,r);
    rod(x,y+r*1.20,z,x,y+r*1.42,z,r*1.068,clay,9);
    rod(x,y+r*1.405,z,x,y+r*1.447,z,r*.91,0x352234,8);
    shade(x,y+.01,z,1.83*r,1.83*r,.61);
    for(let j=0;j<3;j++)plane(x,y+r*2.09,z,r*(3.13+.42*j),r*(2.57+.15*j),leaf,i*1.29+j*Math.PI/3,Math.sin(2*i+j)*.37);
  };
}

function neighborhood(atlas){
  const poster=nightPoster(),pot=hydrangea();
  // 小巷入口两侧的灯箱与排水管，右手橱窗正对回站的镜头。
  for(const [z,length,h] of [[-63.168,2.342,4.42],[-72.824,5.068,6.47]]){
    box(31.663,.389,z,.139,.552,length,stone);
    for(const s of [-1,1]){
      const b=z+s*(length*.5-.158);
      rod(31.604,.118,b,31.604,h,b,.046,steel,8);
      for(let y=.288;y<h;y+=1.653)box(31.63,y,b,.16,.043,.135,iron);
      box(31.683,.378,b,.223,.54,.224,stone);
    }
    box(31.683,3.435,z,.149,.142,length,cedar);
    box(31.561,3.487,z,.413,.075,length+.127,iron);
    const u=z>-65?z:z+1.14;
    box(31.627,1.98,u,.18,2.217,1.67,iron);
    box(31.53,1.98,u,.045,2.121,1.586,brass);
    plane(31.491,1.98,u,1.51,2.01,poster,west);
    box(31.441,3.134,u,.507,.073,1.792,teal);
    box(31.268,3.074,u,.098,.054,1.481,lit);
    glow(31.291,3.021,u,2.441,1.832,0xffbd7d,.517);
    shade(31.24,.026,u,1.345,1.872,.28,0xffc284);
    if(z<-65){
      box(31.638,4.75,z,.212,1.643,3.964,cedar);
      atlas.panes[1](31.516,4.75,z,3.799,1.504,west,1.039);
      for(let j=-3;j<=3;j++)box(31.473,4.75,z+j*.48,.055,1.601,.051,cedar);
      box(31.411,3.939,z,.648,.078,4.018,steel);
      box(31.566,1.829,z-1.235,.287,2.136,1.934,wood);
      for(let i=-5;i<=5;i++)box(31.372,1.822,z-1.235+i*.157,.095,2.042,.068,cedar);
    }
  }
  // 人行带边的月台引导砖，给花盆、车架和屋檐下的灯留出净宽。
  for(let i=0;i<78;i++)box(31.323,.104,-61.838+i*.469,.297,.014,.457,marking(0xcba766));
  bicycle(32.04,-35.51);
  const row=[
    [31.305,.02,-63.76,.257],[31.301,.02,-62.573,.193],[31.217,0,-71.286,.31],
    [31.212,0,-71.935,.196],[31.293,0,-74.397,.25],[32.174,.104,-44.284,.24],
    [32.196,.104,-44.914,.178],[32.227,.104,-37.048,.193],[31.969,.104,-33.813,.29],
    [32.003,.101,-33.175,.204],[31.982,.101,-31.979,.253],[31.992,.101,-25.671,.229],
    [31.945,.104,-54.427,.183],[31.989,.104,-52.204,.247]
  ];
  row.forEach((a,i)=>pot(...a,i));
  // 色泽不同的暖帘和街边各自栽种的花丛。
  for(let j=0;j<8;j++){
    const x=34.83+j%4*6.36,s=j<4?-1:1;
    const front=d=>-67.318+s*(2.975-d);
    const hue=[0x1e5360,0x8e4432,0x3d4a58,0x62413f,0x3a4d52,0x8d6055,0x775246,0x415362][j];
    if(j!==3&&j!==4){
      rod(x-1.328,2.242,front(.38),x+.665,2.242,front(.38),.028,wood,6);
      for(let i=-2;i<=2;i++){
        const u=x-.33+i*.341;
        box(u,1.979,front(.38),.328,.53,.018,hue,0,.01*Math.sin(i+j));
        box(u,1.765,front(.396),.318,.012,.011,0xd8b890);
        ball(u,1.994,front(.398),.061,.061,.01,0xd8b890,7);
      }
    }
    pot(x-2.521,.097,front(.629),.231,j);
    if(j%3===1)pot(x-1.949,.097,front(.617),.169,j+3);
    pot(x+2.728,.097,front(.628),.182,j+1);
  }
}

export function district(scene){
  const atlas=signage(scene);
  station(atlas);
  terrace();
  streetscape(atlas);
  alley(atlas);
  neighborhood(atlas);
  atlas.finish();
}
