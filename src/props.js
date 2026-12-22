import {timber} from './patina.js'
import { box, plane, rod, ball, mat, shade, block, ink } from './build.js'

const halfPi = Math.PI / 2
const steel = 0x393446, rim = 0xccc9c1, black = 0x221f2e
const font = '"Hiragino Sans","Yu Gothic",sans-serif'

function plate(number) {
  return ink(320,168,(c,w,h)=>{
    c.fillStyle='#f7cc50'
    c.fillRect(0,0,w,h)
    c.fillStyle='#332e35'
    c.textAlign='center'
    c.font='bold 39px ' + font
    c.fillText('暮川 ４８０',160,51)
    c.font='bold 95px sans-serif'
    c.fillText(number,182,145)
    c.font='bold 36px ' + font
    c.fillText('わ',28,134)
  },.69)
}

// 两台车共用挡风玻璃和侧窗纹理。后排窗格固定，窗上的斜光随观察方向偏移。
function windows(front) {
  const glass=ink(512,256,(c,w,h)=>{
    const sky=c.createLinearGradient(0,0,0,h)
    for(const [stop,color] of [[0,'#6578ab'],[.36,'#786e93'],[.61,'#514863'],[1,'#222443']])
      sky.addColorStop(stop,color)
    c.fillStyle=sky
    c.fillRect(0,0,w,h)
    c.fillStyle='#2b2f4daa'
    c.fillRect(0,0,w,35)
    // 后窗与座椅的低矮直线，保留透过前挡看到的车厢纵深。
    c.fillStyle='#24294588'
    c.fillRect(50,71,412,9)
    for(const x of [55,449])c.fillRect(x,71,8,126)
    for(const x of [40,304])c.fillRect(x,190,169,44)
    if(front){
      c.fillStyle='#24283a'
      c.fillRect(252,13,8,47)
      c.fillRect(211,51,90,22)
      c.strokeStyle='#343045'
      c.lineWidth=9
      c.beginPath()
      c.arc(134,251,64,Math.PI,2*Math.PI)
      c.stroke()
      c.fillStyle='#c9dfebb5'
      c.fillRect(27,41,23,22)
    }
    c.fillStyle='#1f2441b0'
    c.fillRect(0,222,w,34)
    c.lineWidth=17
    c.strokeStyle='#191f34'
    c.strokeRect(0,0,w,h)
  },.81)
  glass.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 glassPos;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n glassPos=(modelMatrix*vec4(transformed,1.)).xyz;')
    shader.fragmentShader='varying vec3 glassPos;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec3 eye=normalize(cameraPosition-glassPos);
      float k=vMapUv.x-.31*vMapUv.y+.42*eye.x-.32*eye.z;
      float glint=smoothstep(.26,.27,k)*(1.-smoothstep(.34,.35,k))
                 +.63*smoothstep(.36,.37,k)*(1.-smoothstep(.39,.40,k));
      diffuseColor.rgb+=vec3(.067,.093,.134)*glint*(.45+.55*vMapUv.y);
    `)
  }
  return glass
}

function keiVan(x,z,body,number,windshield,glass) {
  const panel=(dx,y,dz,w,h,d,m,rx=0)=>box(x+dx,y,z+dz,w,h,d,m,0,0,rx)
  const line=(a,b,r,m,n=8)=>rod(x+a[0],a[1],z+a[2],x+b[0],b[1],z+b[2],r,m,n)
  const trim=0x3a394d
  const tire=0x24222b
  const plateMat=plate(number)
  block(x-.74,z-1.65,x+.74,z+1.65)
  shade(x,.108,z,1.4,2.6,.86)
  shade(x,.109,z,1.15,2.02,.93)
  // 底盘、小排量厢车的短引擎盖与稍稍前倾的车身。
  panel(0,.406,0,1.25,.245,3.05,tire)
  panel(0,.764,-.02,1.451,.445,3.184,body)
  panel(0,.446,0,1.445,.197,1.73,body)
  panel(0,1.308,-.155,1.38,.762,2.607,glass)
  panel(0,1.715,-.104,1.402,.083,2.79,body)
  panel(0,1.764,-.104,1.32,.04,2.7,body)
  panel(0,1.319,1.27,1.291,.69,.038,windshield,-.193)
  panel(0,1.625,1.218,1.315,.056,.036,0x687091,-.193)
  panel(0,.986,1.428,1.39,.093,.29,body,.062)
  panel(0,.459,1.574,1.425,.219,.131,trim)
  panel(0,.46,-1.575,1.419,.203,.131,trim)
  panel(0,.717,1.582,.702,.16,.029,trim)
  for(let j=0;j<3;j++)panel(0,.676+j*.05,1.6,.697,.012,.022,rim)
  panel(0,.738,1.612,.105,.088,.022,rim)
  panel(0,.738,1.625,.073,.058,.012,0x484765)
  panel(0,.465,1.635,.38,.201,.021,steel)
  plane(x,.465,z+1.648,.345,.181,plateMat)
  plane(x,.723,z-1.622,.345,.181,plateMat,Math.PI)
  panel(0,.897,-1.624,.32,.044,.021,trim)
  panel(0,1.304,-1.483,1.26,.641,.047,glass)
  for (const s of [-1,1]) {
    // 左右门缝、门把手、窗框和后视镜。
    for (const dz of [-1.413,-.68,.224]) {
      panel(s*.683,1.329,dz,.052,.71,.078,dz===-1.413?body:trim)
    }
    panel(s*.671,1.323,1.259,.075,.783,.095,body,-.19)
    panel(s*.681,1.324,1.158,.039,.712,.174,trim)
    panel(s*.692,1.628,-.157,.012,.035,2.609,0x676a8a)
    panel(s*.72,.966,-.02,.028,.048,2.759,trim)
    panel(s*.682,1.32,-1.478,.084,.734,.098,body)
    panel(s*.707,.694,1.565,.039,.25,.056,body)
    for (const dz of [-.705,.212,1.325]) panel(s*.726,.735,dz,.008,.406,.009,trim)
    for (const dz of [.36,.045]) panel(s*.735,.865,dz,.032,.039,.156,trim)
    panel(s*.726,.589,0,.016,.04,1.722,trim)
    line([s*.68,1.026,1.198],[s*.842,1.078,1.206],.023,steel)
    panel(s*.842,1.121,1.196,.144,.138,.082,trim)
    panel(s*.842,1.121,1.151,.127,.11,.017,0x8f99b8)
    panel(s*.482,.747,1.581,.259,.184,.043,trim)
    panel(s*.482,.747,1.61,.231,.147,.024,mat(0xffe6b9,.52))
    panel(s*.652,.747,1.57,.071,.151,.081,mat(0xfbb75a,.65))
    panel(s*.625,.734,-1.617,.134,.321,.037,0xc8303b)
    panel(s*.625,.753,-1.64,.122,.064,.013,0xf99343)
    line([s*.291,1.033,1.356],[s*.291-.26,1.091,1.346],.009,steel)
    line([s*.291+.09,1.056,1.361],[s*.291-.326,1.099,1.354],.013,steel)
    panel(s*.528,1.789,-.143,.028,.019,2.407,rim)
    for(const dz of [-1.069,1.078]) {
      const axle=(a,b,r,c,n=18)=>line([s*a,.376,dz],[s*b,.376,dz],r,c,n)
      axle(.523,.739,.271,tire,24)
      axle(.741,.749,.163,0x858491)
      axle(.748,.759,.12,rim)
      axle(.755,.766,.061,0x747786,6)
      for(let j=0;j<6;j++){
        const a=j*Math.PI/3
        ball(x+s*.764,.376+Math.cos(a)*.094,z+dz+.094*Math.sin(a),.006,.016,.016,steel,5)
      }
      shade(x+s*.622,.11,z+dz,.365,.431,.91)
    }
  }
}

export function bicycle(x,z) {
  const tube=(a,b,r,m=steel)=>rod(x+a[0],a[1],z+a[2],x+b[0],b[1],z+b[2],r,m,7)
  const frame=0x316788, alloy=0xbec4c9
  block(x-.13,z-.89,x+.14,z+.89)
  shade(x,.108,z,.41,1.33,.6)
  function arc(dz,cy,rx,radius,r,m,n,from=0,to=2*Math.PI){
    const pt=a=>[rx,cy+Math.cos(a)*radius,dz+Math.sin(a)*radius]
    for(let j=0;j<n;j++)tube(pt(from+(to-from)*j/n),pt(from+(to-from)*(j+1)/n),r,m)
  }
  for (const dz of [-.544,.544]) {
    arc(dz,.441,0,.317,.023,black,36)
    arc(dz,.441,0,.292,.009,alloy,32)
    arc(dz,.441,0,.359,.016,0x929ba2,16,-1.37,1.24)
    tube([-.061,.441,dz],[.061,.441,dz],.024,alloy)
    for(let j=0;j<18;j++){
      const a=j*Math.PI/9
      tube([j%2?.028:-.028,.441,dz],[0,.441+Math.sin(a)*.292,dz+Math.cos(a)*.292],.0026,alloy)
    }
    shade(x,.11,z+dz,.19,.36,.82)
  }
  const crank=[0,.38,-.055],seat=[0,.922,-.209],stem=[0,.852,.379]
  tube(crank,seat,.022,frame)
  tube([0,.793,-.174],[0,.986,-.233],.016,alloy)
  tube(crank,stem,.027,frame)
  tube([0,.545,-.103],stem,.016,frame)
  tube([0,.69,.431],[0,1.171,.341],.023,alloy)
  arc(-.055,.38,.067,.092,.013,rim,18)
  ball(x,.996,z-.226,.094,.038,.134,0x6c4235,12)
  for(const side of [-1,1]){
    const hub=[side*.048,.441,-.544]
    tube(crank,hub,.016,frame)
    tube(seat,hub,.013,frame)
    tube([side*.044,.441,.544],[side*.029,.78,.403],.016,frame)
    tube([0,1.164,.34],[side*.218,1.19,.307],.014,alloy)
    tube([side*.218,1.19,.307],[side*.265,1.183,.181],.02,black)
    tube([side*.063,.38,-.055],[side*.089,.38+.133*side,-.055],.014,alloy)
    box(x+side*.12,.38+.133*side,z-.055,.099,.027,.059,black)
    tube(hub,[side*.074,.82,-.64],.009,alloy)
    tube([side*.07,.82,-.762],[side*.07,.82,-.317],.009,alloy)
    tube([side*.044,.441,.544],[side*.115,.881,.557],.008,steel)
    tube([.067,.38+.084*side,-.052],[.067,.44+.028*side,-.541],.006,steel)
  }
  for(let j=0;j<4;j++)tube([-.07,.82,-.74+j*.12],[.07,.82,-.74+j*.12],.007,rim)
  tube([-.04,.44,-.544],[-.182,.104,-.623],.012,black)
  box(x,.798,z-.762,.07,.049,.019,mat(0xdd2c1a,.66))
  // 前筐的锥形金属网。
  box(x,.892,z+.574,.289,.018,.22,steel)
  for(let j=0;j<=6;j++){
    const a=j/6, w=.14+a*.039,d=.106+a*.038, y=.896+a*.197
    for (const s of [-1,1]) {
      tube([-w,y,.574+s*d],[w,y,.574+s*d],j===6?.008:.0035)
      tube([s*w,y,.574-d],[s*w,y,.574+d],j===6?.008:.0035)
      const t=2*a-1
      tube([s*.14,.896,.574+t*.106],[s*.179,1.093,.574+t*.144],.004)
      tube([t*.14,.896,.574+s*.106],[t*.179,1.093,.574+s*.144],.004)
    }
  }
}

function postbox(x,z) {
  const red=0xdf261e
  block(x-.302,z-.271,x+.302,z+.271)
  shade(x,.11,z,.65,.63,.8)
  box(x,.163,z,.54,.119,.419,0x7b6972)
  box(x,.461,z,.202,.591,.17,red)
  box(x,1.071,z,.61,.76,.505,red)
  box(x,1.461,z,.632,.055,.519,0xef4031)
  box(x,1.365,z+.263,.643,.065,.113,0xc3191c)
  const face=ink(480,512,(c,w,h)=>{
    c.fillStyle='#db2119'
    c.fillRect(0,0,w,h)
    c.fillStyle='#fff6dc'
    c.textAlign='center'
    c.font='900 43px '+font
    c.fillText('手紙・はがき     その他',240,55)
    c.font='900 137px '+font
    c.fillText('〒',240,288)
    c.font='bold 68px '+font
    c.fillText('郵 便',240,378)
    c.font='bold 68px sans-serif'
    c.fillText('P O S T',240,473)
  },.93)
  plane(x,1.024,z+.255,.612,.651,face)
  for(const s of [-1,1]){
    box(x+.143*s,1.222,z+.265,.243,.051,.02,black)
    box(x+.143*s,1.254,z+.283,.253,.016,.061,0xe65740)
    box(x+.143*s,1.204,z+.278,.242,.009,.019,rim)
  }
  const sticker=ink(288,252,(c,w,h)=>{
    c.fillStyle='#e42b21'
    c.fillRect(0,0,w,h)
    c.fillStyle='#fffaf4'
    c.textAlign='center'
    c.font='bold 125px '+font
    c.fillText('〒',w/2,135)
    c.font='bold 68px sans-serif'
    c.fillText('POST',w/2,219)
  },.91)
  plane(x+.307,1.185,z,.487,.426,sticker,halfPi)
  box(x+.307,.902,z,.013,.109,.154,rim)
}

function bench(x,z) {
  block(x-.296,z-.946,x+.341,z+.946)
  shade(x,.11,z,.715,1.452,.83)
  const wood=[0xb37a4a,0xa06649,0xc1814d,0xbd7546,0x9a6247].map(timber)
  for(let i=0;i<5;i++)box(x-.242+.101*i,.549,z,.09,.052,1.859,wood[i])
  for(let i=0;i<3;i++)box(x+.207+.024*i,.721+i*.113,z,.052,.103,1.859,wood[3-i],0,-.18)
  for(const s of [-1,1]){
    const dz=z+s*.68
    for(const side of [-1,1]){
      box(x+side*.201,.307,dz,.059,.395,.082,steel,0,.09*side)
      box(x+side*.218,.127,dz,.118,.044,.146,steel)
      shade(x+side*.218,.109,dz,.13,.174,.81)
    }
    box(x,.492,dz,.576,.068,.081,steel)
    box(x+.265,.761,dz,.056,.564,.075,steel,0,-.19)
    rod(x-.207,.546,dz,x-.207,.761,dz,.025,steel)
    rod(x-.207,.761,dz,x+.262,.761,dz,.025,steel)
    for(let i=0;i<3;i++)ball(x+.181+.024*i,.721+i*.113,dz,.007,.011,.011,steel,6)
  }
}

export function props() {
  const front=windows(true),side=windows(false)
  keiVan(-6.3,-12.9,0xd2d3ca,'22-06',front,side)
  keiVan(-3.62,-34,0x94b0b1,'73-41',front,side)
  bicycle(-4.24,.18)
  postbox(-4.1,-1.18)
  for(const z of [-1.2,-21,-37])bench(5.48,z)
}
