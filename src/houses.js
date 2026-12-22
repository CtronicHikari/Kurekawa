// 暮川町 · 街屋、喫茶店和对岸灯火
import {paneLight} from './glazing.js';
import { box, rod, ball, plane, mat, ink, shade, glow, block } from './build.js'
import {createRooms} from './rooms.js'
import {alloy,plaster,timber as grain} from './patina.js'

const PI = Math.PI
const graphite = alloy(0x403945), iron = alloy(0x494559), frame = alloy(0x585364)
const stone = plaster(0xaaa3ab), zinc = alloy(0x807e8a), rim = 0xdbd3cd
const palette = [0xe8d7bd,0xc8c6cb,0xb2afb9,0xcab1a6,0xa1a8ae,0xdcd4c7,0xcabfc1]
const signs = [
  ['月 舟','喫茶','TSUKIFUNE    COFFEE  &  TOAST','#215254','#ffefbf'],
  ['しおり','書店','SHIORI    BOOKS','#42545a','#fff6d5'],
  ['ミモザ','花屋','MIMOSA    FLOWERS','#78454c','#ffeada'],
  ['浜 野','写真','HAMANO    STUDIO','#375972','#e5f7ff'],
  ['風 鈴','食堂','FURIN    DINER','#984b34','#fff3cf'],
]
const woodDark=grain(0x51393a)
let renderFinish, balconyMesh, laundry, menu, residences
let seed, pane, shoji, vent, boards, stands, storeGlass, grid, sprig, eaves
function rand() {
  seed = (Math.imul(seed,1664525) + 1013904223) >>> 0
  return seed / 4294967296
}
const pick = a => a[Math.floor(rand()*a.length)]
const tri = (c, a,b,d) => {
  c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.lineTo(...d); c.fill()
}
function grad(c,h,...cols) {
  const g=c.createLinearGradient(0,0,0,h)
  cols.forEach((k,i)=>g.addColorStop(i/(cols.length-1),k))
  return g
}


// 阳台栏杆、晾衣、灰泥墙都是同一街区反复出现的零件。
// 让有厚度的构件保留实体，密集栏杆和布料轮廓共用少量带裁切的画布。
function cutout(w,h,paint) {
  const material=ink(w,h,paint,0,true)
  material.transparent=false
  material.alphaTest=.39
  material.depthWrite=true
  return material
}
function facadeDetails(){
  balconyMesh=cutout(512,144,(c,w,h)=>{
    for(let j=0;j<16;j++){
      c.fillStyle='#343944'; c.fillRect(j*32+2,0,7,h)
      c.fillStyle='#88879b'; c.fillRect(j*32+2,0,2,h)
    }
    for(let y of [0,130]){
      c.fillStyle='#4a4557';c.fillRect(0,y,w,14)
      c.fillStyle='#9c9ca8';c.fillRect(0,y,w,4)
    }
  })
  renderFinish=ink(512,384,(c,w,h)=>{
    // 外廊底暗部、墙角遮蔽、分缝和模板拉杆孔。
    c.fillStyle=grad(c,h,'#170f2fca','#1e19385a','#211b340c','#211b3406','#1e173341')
    c.fillRect(0,0,w,h)
    const sides=c.createLinearGradient(0,0,w,0)
    for(const [i,color] of [[0,'#13112784'],[.12,'#15112900'],[.86,'#16162800'],[1,'#201a337d']])
      sides.addColorStop(i,color)
    c.fillStyle=sides;c.fillRect(0,0,w,h)
    for(let y=0;y<h;y+=128){
      for(let x=0;x<w;x+=256){
        c.fillStyle='#15142f54';c.fillRect(x,y,256,2);c.fillRect(x,y,2,128)
        c.fillStyle='#e4d8d53e';c.fillRect(x,y+2,256,1);c.fillRect(x+2,y,1,128)
        for(let s of [23,233])for(let t of [20,108]){
          c.fillStyle='#e2d2bb4f';c.fillRect(x+s-2,y+t,5,4)
          c.fillStyle='#120f2271';c.fillRect(x+s-2,y+t-2,5,4)
        }
      }
    }
  },1,true)
  laundry=cutout(512,256,(c,w,h)=>{
    // 金属挂钩、衬衣、条纹浴巾和折痕。
    for(let i of [0,1]){
      c.save(); c.translate(105+i*181,0)
      c.lineWidth=4;c.strokeStyle='#8d929e'
      c.beginPath();c.arc(0,11,8,-PI,.5);c.lineTo(0,21);c.lineTo(-64,53);c.lineTo(64,53);c.lineTo(0,21);c.stroke()
      c.fillStyle=grad(c,213,...(i===0 ? ['#f7ead8','#dfccaa','#d7c5ab'] : ['#a4d2da','#7199b0','#8499aa']))
      c.beginPath()
      c.moveTo(-24,31);c.quadraticCurveTo(0,63,24,31)
      for(let side of [[63,50],[88,102],[57,119],[43,99],[47,201],[7,208],[-35,204],[-48,201],[-42,101],[-55,119],[-86,102],[-63,50]])
        c.lineTo(...side)
      c.fill()
      c.fillStyle='#4437553e';tri(c,[-44,70],[-35,201],[-48,201]);tri(c,[42,81],[50,209],[19,205])
      c.fillStyle='#4938583b';c.fillRect(-9,56,4,144);c.fillRect(11,82,21,20)
      c.fillStyle='#ffffff60';c.fillRect(-12,59,3,143)
      c.restore()
    }
    c.fillStyle=grad(c,h,'#eee5d3','#fff1c6','#e0bf99')
    c.fillRect(393,4,114,243)
    c.fillStyle='#b36457'
    for(let y of [14,28,177,192,211,231])c.fillRect(393,y,114,7)
    c.fillStyle='#49415746'
    for(let x of [401,459,480])c.fillRect(x,5,6,239)
    c.fillStyle='#916a58'
    for(let x of [396,489])c.fillRect(x,0,9,23)
  })
  laundry.name='阳台 · 晾衣'
  menu=ink(384,512,(c,w,h)=>{
    c.fillStyle=grad(c,h,'#174446','#183337','#13292e');c.fillRect(0,0,w,h)
    c.lineWidth=3;c.strokeStyle='#f4ddaf'; c.strokeRect(13,13,w-26,h-26)
    c.fillStyle='#f7e5b8'; c.textAlign='center'
    c.font='italic bold 46px Georgia';c.fillText('Moon  Blend',192,76)
    c.font='bold 24px serif';c.fillText('喫 茶   月 舟',192,120)
    c.fillRect(44,138,296,3)
    c.beginPath();c.ellipse(246,222,33,25,-.3,0,PI*2);c.lineWidth=10;c.stroke()
    c.beginPath();c.moveTo(103,196);c.bezierCurveTo(107,301,245,301,248,196);c.fill()
    c.fillRect(82,279,188,7)
    for(let j=-1;j<=1;j++){
      c.beginPath();c.lineWidth=5
      const x=174+j*25
      c.moveTo(x,184);c.bezierCurveTo(x+11,169,x-12,166,x,151);c.stroke()
    }
    c.font='bold 24px serif'
    c.fillText('ブレンド珈琲　　¥ 420',192,341)
    c.fillText('季節のタルト　　¥ 520',192,385)
    c.fillRect(44,410,296,2)
    c.font='italic 29px Georgia';c.fillText('8:00  –  21:00',192,465)
  },1.12)
}

// 透过玻璃看到的室内轮廓。内沿投影与斜向微光直接画进窗格，不用透明面叠加。
function windowEdge(c,w,h,strength) {
  const edge=c.createLinearGradient(0,0,w,0)
  for (const [x,col] of [[0,'#160d267f'],[.09,'#30274208'],[.89,'#26253003'],[1,'#18133499']])
    edge.addColorStop(x,col)
  c.fillStyle=edge;c.fillRect(0,0,w,h)
  const top=c.createLinearGradient(0,0,0,h)
  top.addColorStop(0,'#17132fc9');top.addColorStop(.17,'#1f184000')
  top.addColorStop(.86,'#1c153304');top.addColorStop(1,'#100f2872')
  c.fillStyle=top;c.fillRect(0,0,w,h)
  c.save();c.globalAlpha=strength;c.fillStyle='#e6dfff'
  for(const [x,size] of [[.45,.19],[.67,.032]]) {
    c.beginPath();c.moveTo(x*w,0);c.lineTo((x+size)*w,0)
    c.lineTo((x+size-.37)*w,h);c.lineTo((x-.37)*w,h);c.fill()
  }
  c.restore()
}

function planter(f,u,y,d,width){
  const {b,p}=f
  b(u,y+.089,d,width,.179,.222,0x854f45)
  b(u,y+.164,d,width+.041,.05,.247,0xb78665)
  const n=Math.ceil(width/.23)
  for(let i=0;i<n;i++){
    const height=.212+.13*Math.cos(i*2.42+u)**2
    p(u+width*((i+.5)/n-.5),y+.157+height*.5,d+(i%2 ? .06 : -.04),.347,height,sprig)
  }
}

function dryingRack(f,u,y,w,offset){
  const {b,p}=f
  // 伸臂连在外墙上，衣架的顶部和横杆相交。
  for(let sign of [-1,1]){
    b(u+sign*w*.47,y-.087,offset+.081,.071,.361,.181,frame)
    b(u+sign*w*.47,y,offset+.393,.049,.061,.693,zinc)
  }
  b(u,y,offset+.675,w+.15,.041,.047,rim)
  p(u,y-.238*w,offset+.68,w*.936,w*.48,laundry)
}
function materials() {
  facadeDetails()
  // 玻璃反光、百叶与窗帘。灯亮的窗户比店铺稍暗，保留冷暖层次。
  pane = [
    ['#33344c','#65647b','#4c495d'],['#26283b','#4b495e','#413e53'],
    ['#443947','#85727d','#645363'],['#9e6960','#ffd99a','#fbaf76'],
    ['#ac8791','#ffefce','#edb391'],['#737289','#dadaec','#aaa4bc']
  ].map((colors,i)=>ink(256,176,(c,w,h)=>{
    c.fillStyle=grad(c,h,...colors); c.fillRect(0,0,w,h)
    c.fillStyle='rgba(43,28,52,.24)'; c.fillRect(0,0,w,12)
    if(i%2) {
      for(let x=0;x<w;x+=9) {
        c.fillStyle='rgba(51,35,60,'+(.03+rand()*.17)+')'; c.fillRect(x,0,4,h)
      }
      c.fillStyle='rgba(55,35,58,.23)'
      tri(c,[0,0],[62,0],[0,160]);tri(c,[w,0],[w-50,0],[w,160])
    } else {
      c.fillStyle='rgba(32,25,49,.32)'
      for(let y=6;y<146;y+=9)c.fillRect(0,y,w,3)
      c.fillRect(39,0,2,145);c.fillRect(w-41,0,2,145)
    }
    if(i===3) {
      // 窗帘间漏出的吊灯、窗台、细枝盆栽剪影。
      c.fillStyle='#522c3966'; c.fillRect(173,0,3,39)
      tri(c,[151,56],[174,31],[198,56])
      c.fillStyle='#fff6bc';c.fillRect(161,56,26,6)
      windowPlant(c,60,164,.61)
    } else if(i===5){
      c.fillStyle='#44405e9e';c.fillRect(167,49,67,51)
      c.fillStyle='#f3e1c9bb';c.fillRect(171,53,59,43)
      c.fillStyle='#685774aa';tri(c,[171,92],[192,69],[228,92])
      c.fillStyle='#524560';c.fillRect(0,144,104,7)
      for(let k=0;k<6;k++)c.fillRect(21+k*10,144,8,-18-11*Math.cos(k*2))
    }
    if(i===4){
      c.fillStyle='#613d395e';c.fillRect(157,121,99,55)
      c.fillStyle='#5d394995';c.fillRect(190,74,5,51)
      c.fillStyle='#fff0ab';tri(c,[160,91],[194,54],[228,91])
      const lamp=c.createRadialGradient(193,91,4,193,91,54)
      lamp.addColorStop(0,'#ffe8a59e');lamp.addColorStop(1,'#ffb36900')
      c.fillStyle=lamp;c.fillRect(130,34,121,125)
    }
    windowEdge(c,w,h,i<3 ? .089 : .05)
    c.fillStyle='rgba(41,37,58,.83)'; c.fillRect(125,0,6,h)
    c.fillStyle='#ffffff44';c.fillRect(122,0,2,h)
    c.fillStyle='#35334a66'; c.fillRect(0,h-6,w,6)
  }, i<3 ? .66 : 1.20))
  for(const material of pane)paneLight(material)
  shoji=ink(192,256,(c,w,h)=>{
    c.fillStyle=grad(c,h,'#874e44','#ffca8a','#8d4740');c.fillRect(0,0,w,h)
    for(let x=0;x<w;x+=12){
      c.fillStyle='#603e3b'; c.fillRect(x,0,6,h)
      c.fillStyle='#ac7956'; c.fillRect(x,0,1.28,h)
      c.fillStyle='#43293290'; c.fillRect(x+6,0,1.6,h)
    }
    windowEdge(c,w,h,.072)
    for(let y=0;y<h;y+=89)c.fillRect(0,y,w,6)
  },.83)
  vent=ink(128,128,(c,w,h)=>{
    c.fillStyle='#cbc9c8';c.fillRect(0,0,w,h)
    c.translate(64,64);c.fillStyle='#464351'
    c.beginPath();c.arc(0,0,61,0,PI*2);c.fill()
    c.strokeStyle='#aba9af';c.lineWidth=2.3
    for(let r=16;r<63;r+=5) {c.beginPath();c.arc(0,0,r,0,PI*2);c.stroke()}
    c.fillStyle='#aaa9ac';c.beginPath();c.arc(0,0,15,0,PI*2);c.fill()
    for(let n=0;n<5;n++){c.fillRect(-2,-61,4,61);c.rotate(PI*.4)}
  },0)
  vent.name='街屋 · 外机'
  boards=[];stands=[]
  signs.forEach(([title,kind,name,bg,fg],idx)=>{
    boards.push(ink(768,112,(c,w,h)=>{
      c.fillStyle=bg;c.fillRect(0,0,w,h);c.strokeStyle=fg;c.lineWidth=1.7;c.strokeRect(6,6,w-12,h-12)
      c.textBaseline='middle';c.textAlign='center'
      c.font='bold 58px "Hiragino Mincho ProN",serif'
      c.fillStyle=fg;c.fillText(kind+'　'+title,w/2,47)
      c.font='bold 16px Georgia';c.fillText(name.split('').join(' '),w/2,92)
      for(const x of [98,670]) {
        c.beginPath();c.arc(x,56,33,0,PI*2);c.stroke()
        c.fillStyle=fg
        if(idx===0){
          c.beginPath();c.arc(x,50,19,0,PI*2);c.fill()
          c.fillStyle=bg;c.beginPath();c.arc(x+8,44,19,0,PI*2);c.fill()
          c.fillStyle=fg;c.fillRect(x-20,70,40,2);c.fillRect(x-9,75,24,2)
        } else {c.font='bold 38px serif';c.fillText(title[0],x,57)}
      }
    },1.25))
    stands.push(ink(160,416,(c,w,h)=>{
      c.fillStyle=bg;c.fillRect(0,0,w,h);c.strokeStyle=fg;c.lineWidth=3;c.strokeRect(7,7,w-14,h-14)
      c.textAlign='center';c.textBaseline='middle';c.fillStyle=fg
      c.font='bold 105px serif';c.fillText(kind[0],80,111);c.fillText(kind[1],80,246)
      c.fillRect(25,315,110,2);c.font='bold 34px serif';c.fillText(title,80,357)
    },1.45))
  })
  storeGlass=[0,1,2,3,4].map(k=>paneLight(shopInterior(k)))
  // 同一张带透明裁切的枝叶贴图，分不同角度向外展开。
  sprig=ink(256,256,(c,w,h)=>{
    c.fillStyle='#486048'
    c.fillRect(126,24,5,232)
    for(let i=0;i<5;i++)for(let sign of [-1,1]){
      c.save(); c.translate(128,217-i*39+sign*5)
      c.scale(sign*(1-i*.103),1-i*.09)
      c.fillStyle=['#27483f','#285744','#497343','#5e8a43','#8cae55'][i]
      c.beginPath();c.moveTo(0,0);c.bezierCurveTo(24,-36,64,-68,112,-40)
      c.bezierCurveTo(66,-33,69,-6,0,0);c.fill()
      c.fillStyle='#b8c87a88';tri(c,[0,0],[44,-30],[23,-18]); c.restore()
    }
  },.84,true)
  sprig.transparent=false; sprig.alphaTest=.39; sprig.depthWrite=true
  eaves=ink(256,256,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,0,h)
    for(const [at,tint] of [[0,'#1a1233a0'],[.07,'#20173440'],[.31,'#47355900'],[.81,'#2c234600'],[1,'#140f294f']])
      g.addColorStop(at,tint)
    c.fillStyle=g;c.fillRect(0,0,w,h)
    for(let i=0;i<h;i+=16){
      c.fillStyle='#261e3716';c.fillRect(0,i,w,1)
      c.fillStyle='#ffe1cd19';c.fillRect(0,i+1,w,1)
    }
  },1,true)
  // 四扇为一组，单元内混合熄灯、落地帘和冷暖灯光。横廊单独绘制。
  grid=Array.from({length:6},(_,i)=>ink(512,144,(c,w,h)=>{
    const hall=i===5
    const rows=['wdcd','ddwc','cwdd','ddww','dcdw','cccc']
    c.fillStyle=grad(c,h,'#201f37',hall?'#73768b':'#51546e','#7b7886');c.fillRect(0,0,w,h)
    for(let j=0;j<4;j++){
      const x=j*128, key=rows[i][j], night=key==='d'
      const tones={d:['#26263c','#47455b'],w:['#e59365','#ffdfa7','#e7a883'],c:['#8986a9','#e8f3ff','#a2a7c6']}
      const roomW=hall?41:i===2?84:102
      c.fillStyle=grad(c,h,...tones[key]);c.fillRect(x+14,16,roomW,93)
      if(hall){
        c.fillStyle='#34354f';c.fillRect(x+65,26,48,86)
        c.fillStyle='#effaff';c.fillRect(x+45,10,39,6)
        c.fillStyle='#d7cfb0';c.fillRect(x+60,59,5,9)
      }else{
        c.fillStyle='#30284377';c.fillRect(x+14+roomW*.56,16,4,93)
        if((i+j)%2)for(let k=0;k<6;k++)c.fillRect(x+14,22+k*9,roomW,2)
        else{c.fillRect(x+14,17,21,93);c.fillRect(x+14+roomW-17,17,17,93)}
        if(!night && (i+j)%3===0)windowPlant(c,x+32,100,.27)
      }
    }
    c.fillStyle='#2e2b40df';c.fillRect(0,83,w,5)
    for(let x=0;x<w;x+=14)c.fillRect(x,83,3,29)
    c.fillStyle=hall?'#494b68':'#58556a';c.fillRect(0,112,w,32)
    c.fillStyle='#928fa5';c.fillRect(0,112,w,3)
  },1.46))
}

function windowPlant(c,x,y,size) {
  c.save();c.translate(x,y);c.scale(size,size)
  c.fillStyle='#34373fce'
  c.fillRect(-21,-39,42,38); c.fillRect(-25,-44,50,7)
  c.fillRect(-2,-107,4,66)
  for(let j=0;j<7;j++){
    const s=j%2?1:-1
    c.beginPath();c.ellipse(18*s,-58-j*8,26-j*1.5,9,-s*.62,0,PI*2);c.fill()
  }
  c.restore()
}

function shopInterior(k) {
  return ink(512,384,(c,w,h)=>{
    const colors=[
      ['#8c5146','#ffcd8d','#eb995f','#634044'],
      ['#544454','#ffdcac','#cca87a','#604645'],
      ['#696ea3','#dbeeff','#b8d0c5','#557870'],
      ['#534870','#cee4ff','#ffebdd','#776d98'],
      ['#91423b','#ffad60','#f8814b','#623537']
    ]
    c.fillStyle=grad(c,h,...colors[k]);c.fillRect(0,0,w,h)
    if(k===0 || k===4){
      for(let x=78;x<w;x+=172){
        const y=64+rand()*45
        const light=c.createRadialGradient(x,y+6,2,x,y+12,98)
        light.addColorStop(0,'#ffffea');light.addColorStop(.25,'#fff6bae0');light.addColorStop(1,'#ffaf5100')
        c.fillStyle=light;c.fillRect(x-110,y-110,220,220)
        c.fillStyle='#503134';c.fillRect(x-1,0,3,y)
        tri(c,[x-28,y+2],[x,y-23],[x+28,y+2])
      }
      c.fillStyle='#673c39a0'
      for(let x=0;x<w;x+=34){let j=rand()*36;c.fillRect(x,247-j,19,j)}
      c.fillRect(0,247,w,10); c.fillRect(0,278,w,17)
      for(let x=51;x<w;x+=127){
        c.fillStyle='#432b33cb';c.fillRect(x,230,68,32);c.fillRect(x,230,6,154);c.fillRect(x+62,230,6,154);c.fillRect(x,310,68,8)
      }
      if(k===0)windowPlant(c,423,275,.96)
      else for(let j=0;j<8;j++){
        c.fillStyle='#291a3eca';c.fillRect(j*64,0,62,118)
        c.fillStyle='#ffe19c';c.font='bold 32px serif';c.fillText('定食・焼魚・御飯'[j],j*64+16,78)
      }
    } else if(k===1){
      for(let y=142;y<h;y+=87){
        for(let x=5;x<w;x+=14){
          c.fillStyle=pick(['#984c41','#c89862','#5c565e','#dcc795','#527568','#7a4442'])
          c.fillRect(x,y,13,-41-rand()*28)
          c.fillStyle='#ffebc397'; c.fillRect(x,y-20,13,4)
        }
        c.fillStyle='#482c32';c.fillRect(0,y,w,11)
        c.fillStyle='#ffdeab';c.fillRect(0,y+12,w,5)
      }
    } else if(k===2){
      for(let j=0;j<8;j++)windowPlant(c,35+65*j,360-j%2*75,1.2+rand()*.7)
      for(let i=0;i<85;i++){
        c.fillStyle=pick(['#ff9ea4','#f7f8c2','#ffc447','#f1acad'])
        c.beginPath();c.arc(rand()*w,h*.52+rand()*h*.42,5+rand()*10,0,2*PI);c.fill()
      }
    } else {
      for(let i=0;i<4;i++){
        const x=i*128,y=68+(i%2)*43
        c.fillStyle='#493449';c.fillRect(x+14,y,100,144)
        c.fillStyle='#f9dec5';c.fillRect(x+20,y+6,88,132)
        c.fillStyle='#7994b4';c.fillRect(x+28,y+14,72,98)
        c.fillStyle='#ffb573';c.beginPath();c.arc(x+57,y+44,16,0,PI*2);c.fill()
        c.fillStyle='#4a4863';tri(c,[x+28,y+112],[x+79,y+53],[x+100,y+112])
      }
      c.fillStyle='#56445b';c.fillRect(0,291,w,93)
    }
    windowEdge(c,w,h,.106)
    c.fillStyle='#37283d8f';c.fillRect(0,0,w,14)
    for(let i=0;i<4;i++)c.fillRect(i*128,0,7,h)
    c.fillRect(0,142,w,5);c.fillRect(w-7,0,7,h)
  },1.22)
}

// 立面局部坐标。u 沿立面向右，d 从外墙向街道伸出。
function face(x,z,side) {
  const a=side*PI/2, nx=Math.round(Math.sin(a)), nz=Math.round(Math.cos(a))
  const at=(u,d)=>[x+u*nz+d*nx,z-u*nx+d*nz]
  const b=(u,y,d,w,h,t,m)=>{
    const [X,Z]=at(u,d)
    box(X,y,Z,nx?t:w,h,nx?w:t,m)
  }
  const p=(u,y,d,w,h,m)=>{
    const [X,Z]=at(u,d)
    plane(X,y,Z,w,h,m,a)
  }
  const g=(u,y,d,w,h,col,o)=>{
    const [X,Z]=at(u,d)
    glow(X,y,Z,w,h,col,o)
  }
  const r=(u,y,d,v,h,e,rad,m)=>{
    const [X,Z]=at(u,d), [X2,Z2]=at(v,e)
    rod(X,y,Z,X2,h,Z2,rad,m,6)
  }
  return {b,p,r,g,at,a}
}
function windowBay(f,u,y,w,h,close,lit,guards=false,home){
  const {b}=f
  b(u,y,.043,w+.15,h+.14,.1,graphite)
  // 先完成原有的随机取样，以免临时改变一扇窗又挪动后方整排街景。
  const original=lit?pick(pane.slice(3)):pick(pane.slice(0,3))
  residences.draw(f,u,y,.101,w,h,home,original)
  b(u,y-h*.5-.06,.1,w+.26,.095,.25,zinc)
  b(u,y+h*.5+.09,.107,w+.29,.11,.26,iron)
  if(!close)return
  b(u,y,.121,.04,h,.056,frame)
  b(u,y+h*.5+.16,.13,w+.31,.035,.29,stone)
  if(guards) {
    b(u,y-h*.14,.23,w+.09,.045,.055,graphite)
    for(let i=0;i<=9;i++)b(u-w*.5+w*i/9,y-h*.35,.226,.023,h*.37,.036,iron)
    b(u,y-h*.53,.216,w+.09,.06,.07,iron)
  }
}
function ac({b,p,r},u,y){
  b(u,y,.21,.89,.61,.4,0xbdb9bd)
  b(u,y,.418,.83,.56,.028,0xcccaca)
  p(u-.125,y,.434,.51,.51,vent)
  b(u+.277,y+.13,.44,.16,.045,.016,0x48657c)
  for(let i=0;i<6;i++)b(u+.28,y-i*.037,.44,.18,.016,.02,zinc)
  for(let i of [-.32,.32])b(u+i,y-.34,.2,.08,.084,.46,graphite)
  r(u+.45,y-.1,.27,u+.58,y-.12,.27,.036,stone)
  r(u+.58,y-.12,.27,u+.58,y+.52,.27,.036,stone)
  r(u+.58,y+.52,.27,u+.58,y+.58,0,.036,stone)
}
function terrace({b},u,y,w,fine) {
  b(u,y,.47,w,.18,.97,stone)
  b(u,y-.098,.46,w-.035,.032,.92,iron)
  b(u,y+.38,.892,w,.58,.11,0x8e8991)
  b(u,y+.68,.896,w,.055,.126,frame)
  b(u,y+1,.91,w+.024,.063,.074,graphite)
  const count = Math.ceil(w/(fine ? .27 : .82))
  for(let i=0;i<=count;i++)b(u-w*.49+w*.98*i/count,y+.83,.912,.032,.34,.038,frame)
  for(let s of [-1,1])b(u+s*(w/2-.06),y+.49,.5,.12,.93,.88,stone)
}
function aerial({r},u,y,d){
  r(u,y,d,u,y+2.1,d,.026,zinc)
  r(u-.7,y+1.79,d,u+.7,y+1.79,d,.024,iron)
  for(let i=0;i<5;i++)r(u-.6+i*.3,y+1.8,d-.35,u-.6+i*.3,y+1.8,d+.35,.014,frame)
  r(u-.61,y,d,u,y+.87,d,.016,iron)
  r(u+.61,y,d,u,y+.87,d,.016,iron)
}

// 店框、木格和招牌支架做成实体，橱窗内摆设仍采用绘制的景片。
function shopTrim(f,w,k,fine){
  const {b,p,r,g,at}=f
  const timber=k===3 ? alloy(0x525877) : grain(0x654038)
  for(const s of [-1,1]){
    b(s*w*.461,1.353,.112,.164,2.55,.247,timber)
    b(s*w*.461,.245,.116,.212,.29,.282,0x7b747a)
    b(s*.681,1.316,.135,.116,2.43,.209,timber)
    b(s*w*.271,1.959,.132,w*.302,.041,.072,timber)
    b(s*w*.271,2.379,.185,w*.314,.078,.155,timber)
    if(fine){
      b(s*w*.42,2.411,.489,.055,.063,.854,iron)
      r(s*w*.42,2.139,.112,s*w*.42,2.412,.767,.021,iron)
      b(s*w*.271,.674,.101,w*.31,.022,.054,0xc99664)
      b(s*w*.271,.523,.086,w*.31,.046,.097,timber)
    }
  }
  if(k===0){
    // 咖啡馆右窗保留一小块桌面和粉笔菜单，挂灯位置避开伸臂。
    const u=1.344
    b(u,1.217,.239,.575,.773,.083,timber)
    p(u,1.217,.286,.53,.727,menu)
    b(u,.791,.2,.664,.09,.333,0x734c3b)
    b(u,.539,.256,.09,.528,.11,woodDark)
    b(u,.55,.13,.069,.128,.26,woodDark)
    b(-1.434,1.714,.21,.664,.234,.036,0x38494a)
    p(-1.434,1.714,.239,.631,.201,boards[0])
    for(const dx of [-.23,.23])b(-1.434+dx,2.112,.21,.014,.59,.011,woodDark)
    for(const s of [-1,1]){
      b(.681*s,2.17,.275,.057,.057,.282,graphite)
      const [x,z]=at(.681*s,.388)
      rod(x,1.827,z,x,2.135,z,.068,mat(0xffc575,1.89),8,.086)
      for(const y of [1.828,2.14])b(s*.681,y,.391,.184,.062,.182,0x40323a)
      g(s*.681,1.993,.50,.91,1.15,0xffc87d,.46)
    }
  }
}

function porch(f,w,id){
  const {b,p}=f
  const door=-w*.269, u=w*.19, smooth=0xc3b6a1
  // 玄关的踏步、投信口、窄侧窗和一对支撑门楣的木柱。
  b(door,.135,.804,2.33,.079,.179,stone)
  b(door,.241,.742,2.089,.032,.04,0xc9bfae)
  for(const s of [-1,1]){
    b(door+s*.871,1.4,.174,.109,2.332,.221,woodDark)
    b(door+s*.876,.364,.184,.16,.21,.258,0x827270)
  }
  b(door-.381,.8,.176,.44,.122,.068,graphite)
  b(door-.381,.833,.214,.384,.054,.047,smooth)
  b(door+.56,1.07,.164,.083,.403,.026,graphite)
  b(door,2.447,.218,1.81,.092,.402,woodDark)
  for(let i=0;i<5;i++)b(door+(i-2)*.401,2.49,.585,.055,.076,.722,woodDark)
  b(door+.991,1.762,.102,.237,.122,.052,iron)
  b(door+.991,1.762,.133,.212,.098,.019,0xf7e2be)

  if (id===2 || id===5){
    planter(f,u+.164,1.186,.774,1.255)
    b(u-.728,1.248,.78,.41,.134,.225,0x75483a)
    p(u-.728,1.496,.8,.41,.418,sprig)
    b(u+1.109,1.41,.242,.268,.72,.391,0x988983)
    b(u+1.109,1.41,.45,.204,.433,.031,0x585560)
  }
}

function shopUpper(f,w,y,k,fine){
  const {b,p}=f
  // 每家店二楼的用途不同，保留右侧的窗口透光。
  const u=w*.229, ledge=y+.691
  if(k===0 || k===2){
    for(const s of [-1,1]){
      b(s*u,ledge-.094,.249,w*.33,.105,.533,0x625159)
      for(const sign of [-1,1])b(s*u+sign*w*.119,ledge-.222,.191,.071,.233,.341,iron)
      planter(f,s*u+.191,ledge-.041,.367,w*.147)
    }
  }else if(k===1){
    dryingRack(f,-u,y+2.222,1.92,0)
    for(let i=0;i<4;i++)b(u-.938+.123*i,y+1.591,.269,.074,1.61,.09,woodDark)
    for(let h of [.814,2.354])b(u-.754,y+h,.132,.577,.061,.283,woodDark)
  } else {
    // 河东小店的金属窗台、外机和格栅。
    b(-u,ledge+.136,.218,w*.327,.041,.381,iron)
    p(-u,ledge+.476,.385,w*.313,.679,balconyMesh)
    b(-u,ledge+.848,.385,w*.322,.062,.052,graphite)
    ac(f,u+.451,y+.414)
    if(k===4)planter(f,-u,ledge+.147,.243,w*.2)
  }
  if(k===0 || fine) {
    const x=2.953
    for (let i=0;i<4;i++)b(x-.406+.121*i,y+1.401,.216,.059,1.714,.122,0x785540)
    for(let h of [.671,2.211])b(x-.236,y+h,.119,.611,.083,.245,woodDark)
    b(0,y+1.469,.084,.09,2.581,.152,0x594450)
  }
}

function storefront(f,w,k,fine){
  shopTrim(f,w,k,fine)
  const {b,p,g,at,r}=f
  const wood=grain(0x693f34), col=[0x327076,0x345362,0x9d5057,0x375f8c,0xb14e31][k]
  b(0,1.55,.023,w-.12,2.92,.067,0x613f3d)
  const win=w*.306
  for(let s of [-1,1]){
    const u=s*w*.271
    p(u,1.52,.083,win,1.73,storeGlass[k])
    for(let t of [-1,1])b(u+t*win*.5,1.5,.113,.095,1.86,.102,wood)
    b(u,.61,.15,win+.19,.128,.26,wood)
    b(u,1.53,.118,.056,1.72,.08,graphite)
    if(fine){
      for(let i=0;i<5;i++)b(u,.21+i*.076,.073,win,.066,.057,grain(0x845141))
      g(u,1.61,.26,3.9,3.4,0xff9b45,.24)
    }
  }
  b(0,1.22,.084,1.26,2.25,.082,wood)
  p(0,1.46,.13,1.03,1.55,shoji)
  b(.47,1.08,.177,.036,.39,.064,0xcfa065)
  b(0,.16,.29,1.56,.113,.58,stone)
  b(0,3.029,.117,w-.25,.825,.25,graphite)
  p(0,3.025,.25,w-.33,.76,boards[k])
  // 月舟与花店用条纹帆布，书店为蓝布，照相馆换成短雨棚。
  const n=[23,1,11,1,1][k]
  const depth=[.967,1.02,1.15,.64,1.18][k], slope=[.262,.12,.34,.04,.175][k]
  for(let i=0;i<n;i++) {
    const tone=i%2?0xfcf0cc:col
    const u=(i+.5-n/2)*(w-.28)/n, w0=(w-.28)/n+.002
    const [X,Z]=at(u,depth*.49)
    box(X,2.57,Z,depth,.076,w0,tone,0,-Math.sign(f.a)*slope)
    b(u,2.52-depth*slope/2,depth*.96,w0,k===3 ? .079 : .181,.061,tone)
  }
  const spill=[0xffc073,0xffd699,0xb9dfff,0xd8f6ff,0xff8c53][k]
  b(0,2.392,.234,w*.87,.062,.111,mat(spill,1.9))
  if(!fine){
    g(0,1.47,.35,w*1.1,3.8,spill,.29)
    const [sx,sz]=at(0,1.03)
    shade(sx,.029,sz,4.2,w*.72,.34,k===2||k===3 ? 0xcdeaff : 0xffa858)
    if(k===4){
      for(const u of [-.38,.38]){
        const [X,Z]=at(w*u,.674)
        ball(X,1.95,Z,.18,.32,.18,mat(0xff6331,2.48),9)
        b(w*u,2.149,.674,.113,.623,.113,iron)
        b(w*u,1.624,.674,.193,.071,.191,graphite)
        g(w*u,1.96,.91,1.8,2.2,0xff542b,.95)
      }
    }
  }
  if(fine){
    const u=-w*.5+.12
    for(let y of [3.26,4.4])r(u,y,0,u,y,.95,.044,iron)
    b(u,3.83,.687,.226,1.61,.695,graphite)
    const [X,Z]=at(u,.687)
    for(let s of [0,PI])plane(X,3.83,Z+Math.cos(s)*.118,.664,1.55,stands[k],s)
    const [lx,lz]=at(0,.65)
    shade(lx,.112,lz,2.85,w*.72,.34,0xffa858)
    for(let j of [-1,1]) {
      const [mx,mz]=at(j*w*.444,.39)
      shade(mx,.114,mz,.62,.59,.72)
      rod(mx,.114,mz,mx,.56,mz,.177,0xb37051,10,.26)
      rod(mx,.531,mz,mx,.59,mz,.282,0xbc7e59,12)
      rod(mx,.588,mz,mx,.598,mz,.229,0x45342d,12)
      for(let a=0;a<8;a++){
        const yaw=a*2.4+mx, h=.44+.4*a/7, tilt=.81-a*.089
        const reach=.5*h*Math.sin(tilt)
        plane(mx+Math.sin(yaw)*reach,.551+.5*h*Math.cos(tilt),mz+Math.cos(yaw)*reach,
          .46-a*.019,h,sprig,yaw,tilt,.29*Math.sin(a))
      }
    }
  }
}
function entry(f,w,k) {
  const {b,p,g,r}=f
  const x=-w*.269
  if(f.a>0)porch(f,w,k)
  b(x,1.279,.069,1.71,2.371,.146,0x594340)
  p(x,1.333,.147,1.45,2.075,shoji)
  b(x,1.31,.159,.061,2.21,.035,0x513938)
  b(x+.56,1.084,.198,.036,.31,.078,0xd9b892)
  b(x,.19,.374,2.06,.168,.751,stone)
  b(x,2.58,.464,2.46,.138,.976,iron)
  b(x,2.661,.464,2.51,.044,.999,zinc)
  b(x+.999,2.016,.1,.191,.337,.218,graphite)
  b(x+.999,2.016,.21,.12,.256,.042,mat(0xffda9e,1.45))
  g(x+1,2.03,.269,1.7,1.9,0xffb062,.32)
  b(x+.999,1.366,.077,.217,.328,.122,zinc)
  b(x+.999,1.42,.149,.159,.083,.04,iron)
  windowBay(f,w*.18,1.676,w*.363,1.346,true,k!==3,true)
  const wallW=w*.55, u=w*.19, y=1.15
  b(u,.62,.79,wallW,1.04,.141,plaster(0xc9c4bf))
  b(u,y,.79,wallW+.12,.075,.212,zinc)
  for(let i=0;i<4;i++)b(u,.316+i*.209,.863,wallW,.011,.014,zinc)
  for(let i=0;i<4;i++){
    b(u+wallW*(i-.5)/5,.736,.862,.011,.82,.016,zinc)
  }
  for(let i=0;i<5;i++)r(u+wallW*.47,1.24+i*.15,.063,u+wallW*.47,1.24+i*.15,.55,.016,iron)
}

function rainPipe(f,u,top) {
  const {r,b}=f
  r(u,.18,.087,u,top-.37,.087,.052,zinc)
  // 管道在底端折向街边，两个套环和出水口的暗部保留实际进深。
  r(u,.264,.087,u,.264,.216,.046,zinc)
  b(u,.264,.264,.083,.075,.005,graphite)
  for(const y of [.295,.792])r(u,y,.087,u,y+.037,.087,.059,alloy(0x655866))
  r(u,top-.37,.087,u,top-.05,.352,.057,zinc)
  for(let y=.47;y<top-.2;y+=1.87)b(u,y,.091,.128,.047,.137,iron)
}
function roof(f,w,d,h,sloped,fine,wall) {
  const {b,at}=f
  const tile=pick([0x484253,0x514855,0x475262,0x58424c])
  if(sloped){
    const pitch=.289, extent=w/2+.24, length=extent/Math.cos(pitch)
    const rise=extent*Math.tan(pitch)
    const [x,z]=at(0,-d/2)
    // 山墙收尖，顶面沿前后两侧出檐
    for(let i=0;i<12;i++)b(0,h+rise*(i+.5)/12,-d/2,w*(1-i/12),rise/12,d,wall)
    for(let s of [-1,1]){
      box(x,h+rise*.5,z+s*extent*.5,d+.9,.162,length,tile,0,0,s*pitch)
      for(let sign of [-1,1]){
        box(x+sign*(d/2+.402),h+rise*.5-.055,z+s*extent*.5,.138,.226,length,graphite,0,0,s*pitch)
      }
      if(fine)for(let j=1;j<11;j++){
        box(x,h+rise*j/11+.082,z+s*extent*(1-j/11),d+.88,.036,.049,iron,0,0,s*pitch)
      }
      box(x,h-.067,z+s*extent,d+.89,.161,.194,iron)
    }
    box(x,h+rise+.041,z,d+1.03,.2,.29,graphite)
    if(fine || rand()<.55)aerial(f,0,h+rise,-d*.69)
  } else {
    b(0,h,-d*.5,w+.55,.232,d+.62,frame)
    b(0,h+.175,-d*.5,w+.25,.163,d+.28,wall)
    b(0,h+.28,-d*.5,w+.36,.072,d+.39,iron)
    b(w*.147,h+.82,-d*.623,w*.38,1.22,d*.34,zinc)
    b(w*.147,h+1.47,-d*.623,w*.38+.23,.14,d*.34+.2,iron)
    if(rand()<.7)aerial(f,w*.25,h+1.5,-d*.61)
    if(fine){
      for(let i=0;i<5;i++)b(w*.147,h+.507+i*.14,-d*.447,w*.262,.077,.085,iron)
      for(let j=0;j<=6;j++)b(w*(j/6-.5),h+.66,.039,.038,.78,.038,iron)
      b(0,h+1.03,.04,w+.08,.06,.072,iron)
    }
  }
}

function street(x, z, side, w, floors, k, id, fine=true, depth=9.5){
  const f=face(x,z,side), {b}=f
  const retail=k>=0, base=retail?3.52:3.12, wall=plaster(palette[id%palette.length])
  const top=base+(floors-1)*2.93, d=depth
  const sloped=floors===2 && id%3!==1
  const terraceStyle=floors>2 || id%2===0
  const [cx,cz]=f.at(0,-d*.5)
  b(0,top*.5,-d*.5,w,top,d,wall)
  b(0,.302,-d*.5,w+.139,.589,d+.139,zinc)
  b(0,base-.04,-d*.5,w+.235,.19,d+.31,retail ? graphite : frame)
  b(0,base+.093,-d*.5,w+.13,.071,d+.166,rim)
  shade(x,.104,z,2.85,w*.79,.64)
  if(fine)block(cx-d/2,cz-w/2,cx+d/2+.891,cz+w/2)
  if(retail)storefront(f,w,k,fine)
  else entry(f,w,id)
  for(const s of [-1,1]) {
    b(s*(w*.5-.091),top*.5,.038,.182,top,.099,retail?0x79554b:stone)
    if(fine || s===1)rainPipe(f,s*(w*.5-.189),top)
  }
  for(let j=1;j<floors;j++) {
    const y=base+(j-1)*2.93
    f.p(0,y+1.5,.012,w-.186,2.79,eaves)
    const withRail=terraceStyle && (j>1 || !retail || floors>3)
    const u=(id%2 ? -.17:.17)*w
    if(withRail) {
      windowBay(f,u,y+1.19,w*.437,2.06,fine,rand()>.42)
      terrace(f,u,y+.071,w*.576,fine)
      const home=z===-27.631?'kitchen':z===-35.632&&j===2?'attic':undefined
      windowBay(f,-u*1.485,y+1.53,w*.212,1.364,fine,rand()>.59,false,home)
      if(fine)ac(f,-u*1.46,y+.437)
    } else {
      for (const s of [-1,1])windowBay(f,s*w*.229,y+1.433,w*.312,1.516,fine,rand()>.44||id===0&&s===-1,fine)
      if(fine) {
        b(0,y+2.493,.253,w*.871,.073,.616,iron)
        b(0,y+2.542,.26,w*.88,.031,.638,zinc)
      }
    }
    if(retail && j===1)shopUpper(f,w,y,k,fine)
    if(withRail && fine && j===1){
      planter(f,u-.479,y+.779,.905,1.042)
      if(id===2 || id===6)dryingRack(f,u+.27,y+2.354,1.715,0)
    }
    if(j>1)b(0,y,-d*.5,w+.101,.105,d+.121,stone)
  }
  roof(f,w,d,top,sloped,fine,wall)

  // 近处支路侧墙也做真实窗洞、室外机、电表和排水管。
  for(let s of [1,-1]){
    if(!fine && s<0)continue
    const end=face(cx,cz+s*w*.5,s===1?0:2)
    const hero=fine && (s===1&&z<0 || s===-1&&z>0)
    for(let j=0;j<floors;j++) {
      const y=j===0?0:base+(j-1)*2.93
      const height=(j===0?base:2.93)-.21
      if(hero)end.p(0,y+height*.5+.1,.018,d-.06,height,eaves)
      if(hero && j===0 && id===0) {
        windowBay(end,d*.237,1.518,2.23,1.48,true,true)
        end.p(d*.237,1.518,.106,2.21,1.46,storeGlass[0])
        end.b(d*.237,2.483,.21,2.58,.095,.54,iron)
        end.b(d*.237,2.415,.27,2.14,.041,.085,mat(0xffd99d,1.45))
        for(let a=0;a<8;a++)end.b(-.73+a*.098,1.852,.085,.061,1.034,.115,frame)
        end.b(-.384,2.293,.051,.893,.089,.113,graphite)
      } else {
        windowBay(end,d*.173,y+1.666,1.716,1.145,hero,rand()>.7,false,
          hero&&z===-20&&j===1?'desk':undefined)
      }
      if(hero){
        windowBay(end,-d*.243,y+1.903,1.265,.608,false,rand()>.73)
        if(j===0 || j%2===1)ac(end,-d*.24,y+.703)
      }
    }
    if(hero){
      rainPipe(end,-d*.433,top)
      rainPipe(end,d*.403,top)
      end.b(d*.417,1.742,.213,.361,.614,.152,stone)
      end.b(d*.417,1.801,.292,.232,.134,.035,iron)
      end.r(d*.406,1.43,.211,d*.406,.136,.211,.034,iron)
      end.r(d*.424,1.43,.211,d*.424,.136,.211,.037,iron)
      end.b(0,top-.105,.131,d+.193,.164,.31,iron)
    }
  }
}
function gardenWall(x,z,w){
  block(x-w*.5-.16,z-.17,x+w*.5+.16,z+.17)
  box(x,.738,z,w,1.361,.171,plaster(0xb6b0ae))
  box(x,1.483,z,w+.094,.138,.241,frame)
  for(let j=0;j<5;j++)box(x,.269+j*.224,z,w,.011,.177,zinc)
  const n=Math.floor(w/.417)
  for(let j=0;j<n;j++){
    box(x-w*.5+(j+.5)*w/n,1.243,z,.304,.168,.176,iron)
    for(let s of [1,-1])box(x-w*.5+(j+.5)*w/n+s*.056,1.241,z,.031,.213,.178,stone,0,s*.68)
  }
  for(let s of [-1,1])box(x+s*w*.5,.796,z,.321,1.55,.335,stone)
}

// 远景墙面用单层窗格组合，共用六张纹理，按街段决定天台和电梯间轮廓。
function apartment(x,z,side,w,d,count,style=0) {
  const f=face(x,z,side), {b,p,at}=f
  const cool=[0xb4bbd7,0xbfc6da,0x8b9ab7,0x9495ae]
  const tone=pick(style ? cool : palette), top=count*2.93+.41
  const corridor=style===2
  b(0,top/2,-d/2,w,top,d,tone)
  b(0,top,-d/2,w+.491,.31,d+.46,frame)
  b(0,top+.317,-d/2,w+.129,.42,d+.096,tone)
  const rooftop=style || (rand()<.47 && z>-70)
  if(rooftop) {
    const offset=style===1?w*.265:-w*.25
    b(offset,top+1.38,-d*.5,w*.326,2.216,d*.53,stone)
    b(offset,top+2.549,-d*.5,w*.326+.231,.162,d*.53+.238,iron)
    if(rand()<.34)aerial(f,offset,top+2.53,-d*.381)
    if(style){
      b(offset,top+1.64,-d*.227,w*.248,.397,.046,frame)
      b(0,top+1.019,.01,w+.15,.067,.068,iron)
      for(let i=0;i<=6;i++)b((i/6-.5)*w,top+.76,.01,.061,.549,.064,frame)
    }
  }
  const bays=w>17?2:1
  const [cx,cz]=at(0,-d/2)
  const end=Math.abs(side)===1
    ? face(cx,cz+(z<7?1:-1)*w*.5,z<7?0:2)
    : face(cx+(x<0?1:-1)*w*.5,cz,x<0?1:-1)
  for(let j=0;j<count;j++) {
    const y=.42+j*2.93
    for(let q=0;q<bays;q++) {
      const width=(w-1.11)/bays
      const bridgeWindow = z < -70 && x > -31 && x < 0 && j === count-1
      const tile = bridgeWindow ? grid[x > -10 ? 3 : 5]
        : corridor ? grid[5] : grid[Math.floor(rand()*5)]
      p((q-(bays-1)*.5)*width,y+1.46,.062,width-.197,2.549,tile)
    }
    b(0,y+.076,.252,w-.469,.214,.824,j%2?tone:stone)
    if(style) {
      b(0,y+.381,.55,w-.184,.56,.157,tone)
      b(0,y+.69,.55,w-.113,.072,.216,frame)
    }
    end.p(0,y+1.54,.044,d*.72,1.847,corridor?pick(pane):pick(grid))
  }
  if(style||rand()<.44){
    const spine=(style===1 ? .394 : -.4)*w
    b(spine,top*.5,.649,1.628,top+.32,1.618,tone)
    for(let j=0;j<count;j++){
      const y=1.87+j*2.93
      b(spine,y,1.473,.693,1.181,.06,iron)
      p(spine,y,1.526,.575,1.05,pane[j%3===0?4:5])
    }
  }
}

// 防火分隔板把整条外廊分成住宅露台。不同层错开放置晒衣、花盆和空调。
function riverBay(f,center,y,off,width,n,j,floors,mirrored){
  const {b,p}=f
  const span=width/n
  for(let i=0;i<n;i++){
    const u=center+(i-(n-1)*.5)*span
    const lit=(j+2*i+(mirrored?0:1))%5<3
    const room=(i*2+3*j+floors)%7
    const win=span*(room===5 ? .623 : .773)
    const tone=lit ? [3,5,4,3,4,5,3][room] : (i+j)%3
    // 窗洞上沿和侧边留出实物进深，内墙绘上模板缝。
    p(u,y+1.526,off+.021,span-.017,2.846,renderFinish)
    b(u,y+1.37,off+.053,win+.15,2.128,.087,0x3b3948)
    const home=floors===5?({2:'study',12:'reading',21:'living',30:'laundry',40:'upstairs'})[j*10+i]
      :j===1&&i===1?(floors===3?'farBank':'south'):undefined
    residences.draw(f,u,y+1.36,off+.105,win,1.967,home,pane[tone])
    b(u,y+1.362,off+.131,.056,2.063,.091,iron)
    b(u,y+2.461,off+.12,win+.279,.113,.289,zinc)
    if(i>0){
      b(u-span*.5,y+1.616,off+.141,.134,2.739,.308,0xbcb4b0)
      b(u-span*.5,y+1.207,off+.673,.072,1.91,.967,0x878791)
      b(u-span*.5,y+2.155,off+.673,.082,.061,.985,0xb5b3ad)
    }
    if(room===0 || (floors===5 && j===2 && i===0)){
      dryingRack(f,u+.12,y+2.245,2.07,off)
    }else if(room===4 || (j===0 && i===1)){
      planter(f,u-.28,y+.675,off+1.142,1.49)
    }else if(room===6 && off===0){
      // 外机置于护栏较低的一侧，留出上方灯窗。
      const x=u+.23*span
      b(x,y+.659,.534,.936,.722,.414,0xc7bbb1)
      p(x-.116,y+.681,.753,.598,.598,vent)
      b(x+.312,y+.67,.756,.132,.415,.029,iron)
      b(x,y+.282,.534,1.023,.104,.481,zinc)
    }
    if(room===3){
      b(u+.181,y+2.645,off+.186,.488,.061,.377,iron)
      b(u+.181,y+2.596,off+.242,.402,.049,.194,mat(0xffdfa5,1.62))
    }
  }
  for(let s of [-1,1]){
    b(center+s*(width*.5+.15),y+1.522,off+.551,.143,2.759,1.174,0x958f96)
    b(center+s*(width*.5+.142),y+.608,off+1.137,.147,1.079,.122,frame)
  }
  // 露台下缘加一道投影色，护栏改成明暗相间的实墙和竖格栅。
  b(center,y+.093,off+.58,width+.526,.287,1.34,stone)
  b(center,y+.013,off+1.256,width+.529,.085,.031,frame)
  b(center,y+.432,off+1.15,width+.54,.425,.18,roomTone(floors,j))
  b(center,y+.636,off+1.15,width+.61,.078,.243,0xb6afb2)
  b(center,y+1.169,off+1.17,width+.64,.068,.085,graphite)
  for(let i=0;i<n;i++){
    const u=center+(i-(n-1)*.5)*span
    p(u,y+.911,off+1.171,span,.501,balconyMesh)
  }
  for(let i=0;i<=n;i++)b(center-width*.5+i*span,y+.918,off+1.17,.061,.524,.088,iron)
}
function roomTone(floors,j){
  return floors===5 ? (j%2===0?0x81899c:0x959fb2) : 0x9f918f
}

// 临水一排采用挑檐、退台、偏置楼梯间，错开后方亮廊。
function riverside(x,z,w,floors,mirrored) {
  const f=face(x,z,-1), {b,p,g}=f, d=9.48, top=3*floors+.4
  const panel=plaster(mirrored?0x9fa9bb:0xa19da7)
  const dir=mirrored?-1:1
  b(0,top*.5-1.5,-d/2,w,top-3,d,panel)
  b(.106*w*dir,top-1.5,-d*.5-.67,w*.788,3,d-1.34,panel)
  b(.106*w*dir,top,-d*.5-.67,w*.788+.63,.286,d-.84,iron)
  b(.136*w*dir,top+.51,-d*.62,w*.27,1.23,d*.36,stone)
  b(.136*w*dir,top+1.16,-d*.62,w*.27+.2,.148,d*.36+.18,iron)
  aerial(f,.192*w*dir,top+1.24,-d*.58)
  const shaft=.38*w*dir
  b(shaft,top*.5-.775,-.27,2.19,top-1.49,2.36,0x727e94)
  b(shaft,top-1.49,-.27,2.35,.119,2.5,frame)
  // 楼梯井侧面收水管线，上端插入压顶，下端落到地面。
  for(let s of [-1,1]){
    const u=shaft+s*.963
    b(u,(top-1.49)*.5,.955,.075,top-1.54,.086,frame)
    for(let j=0;j<floors;j++)b(u,j*3+.685,.95,.118,.086,.137,stone)
  }
  const end=face(x+d/2,z+(z<0 ? .5 : -.5)*w,z<0?0:2)
  for(let j=0;j<floors;j++){
    const y=3*j+.385, upper=j===floors-1
    const off=upper?-1.34:0, width=upper ? .588*w : .774*w, center=(upper?0:-.105*w)*dir
    riverBay(f,center,y,off,width,upper?2:3,j,floors,mirrored)
    if(!upper){
      end.p(0,y+1.42,.063,d*.79,1.915,pick(grid))
      end.b(0,y+.18,.082,d+.45,.292,.23,stone)
      b(shaft,y+1.341,.938,1.212,1.044,.131,iron)
      p(shaft,y+1.341,1.012,1.07,.9,pane[j%3===2?1:j%2?4:5])
      p(shaft,y+1.403,.926,2.142,2.987,renderFinish)
      b(shaft,y+1.933,1.043,1.386,.092,.322,zinc)
      b(shaft,y+1.36,1.05,.047,1.003,.057,iron)
      b(shaft,y+.793,1.021,1.328,.086,.274,stone)
      if(j===1 || j===3){
        b(shaft,y+.368,1.004,.771,.39,.208,stone)
        p(shaft-.155,y+.359,1.121,.341,.341,vent)
        b(shaft+.176,y+.361,1.114,.165,.211,.027,zinc)
      }
    }
    if(j===0)g(center,1.24,1.19,4.6,2.59,0xffbf8b,.32)
  }
}
export function houses(){
  seed=138143
  materials()
  residences=createRooms(pane)
  seed=875135
  // 便利店往北，月舟喫茶、木格子住宅、书店、两栋小公寓。
  street(-5.79,-20,1,7.51,2,0,0)
  street(-6.01,-27.631,1,6.98,2,-1,2)
  street(-5.81,-35.632,1,7.633,3,1,5)
  street(-6.14,-43.214,1,6.913,3,-1,3)
  street(-5.87,-50.946,1,7.118,2,-1,1)
  street(-6.18,11.361,1,8.147,2,-1,5)
  gardenWall(-9.52,7.138,6.23)
  street(-5.82,20.402,1,8.31,3,-1,6)
  street(-5.98,28.37,1,6.683,2,2,4)
  street(-5.86,35.41,1,6.558,2,-1,2)
  // 河东街区。桥头留出天空，越往南住宅越高，橱窗间留几条能看到后排楼的巷子。
  street(32.68,-50, -1,8.12,2,-1,3,false,8.5)
  riverside(34.95,-39.41,11.18,3,false)
  street(32.44,-28.68,-1,7.75,2,4,7,false,8.5)
  street(33.47,-19.82,-1,8.54,2,3,6,false,8.5)
  riverside(35.19,-7.42,13.36,5,true)
  street(32.71,4.21,-1,7.83,2,2,4,false,8.5)
  street(33.15,13.67,-1,8.17,3,1,1,false,8.5)
  riverside(34.67,26.17,12.68,4,false)
  street(32.94,37.53,-1,7.18,2,-1,2,false,8.5)
  for(const [x,z,w,n,style] of [
    [50,-45,16,4,0],[48,-28,14,6,1],[50,-9.52,18,8,2],
    [47,10,16,5,0],[49,30.1,18,7,1],
    [69,-43.4,19,5,0],[73,-22,20,8,2],[68,.8,19,6,1],[72,25,21,8,0]
  ])apartment(x,z,-1,w,11,n,style)
  for(const [x,count] of [[-24.5,3],[-49,4]]){
    let edge=-54
    while(edge<38){
      const w=11+rand()*9, d=9+rand()*4.21
      const floors=Math.max(2,Math.round(count+rand()*2.41-1.27))
      apartment(x-rand()*3,edge+w*.5,1,w,d,floors)
      edge+=w+1.47+rand()*3.75
    }
  }
  // 横向远景只占天际线下缘，保留桥头的晚霞开口。
  for(let x=-78;x<90;x+=17.61) {
    if(x>-31 && x<0) {
      // 桥西两幢错落的低楼。最高一排灯窗从桥上露出，北面的天光缝保持开敞。
      const z=x>-10?-72:-76
      apartment(x,z,0,x>-10?11.7:14,11,3)
    } else {
      apartment(x,-76-rand()*11,0,14+rand()*3,11,x<21?1:Math.floor(1+rand()*2.75))
    }
    apartment(x,53+rand()*7,2,15,12,Math.floor(3+rand()*4))
  }
  // 从桥洞下看到的下一条街。只复用远窗和简单体块，楼顶之间留出晚霞。
  // 尽头的驳岸沉到水面之下，避免倒影和天际线之间出现亮缝。
  box(14,-.94,-103,91,3,2,0x705976)
  for(const [x,w,z,n] of [
    [-21,15,-106,4],[-9,9,-102,3],[.4,9.1,-109,2],[8,6.2,-114,4],
    [14.6,6.7,-106,3],[22,7.9,-109,2],[31.1,9.9,-112,4],[42,11,-109,3]
  ]){
    const h=2.76*n+.42
    box(x,h*.5,z-4,w,h,8,0x776581)
    box(x,h,z-4,w+.38,.22,8.4,0x514b68)
    box(x+w*.21,h+.62,z-3.8,w*.33,1.42,4.2,0x615c75)
    if(n===2)aerial(face(x,z,0),-w*.21,h+.1,-1.2)
    for(let j=1;j<n;j++)plane(x,2.76*j+1.56,z+.045,w-.7,1.94,pick(grid))
  }
  residences.update(0)
  return residences.update
}
