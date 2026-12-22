import {night,lantern} from './twilight.js';
// 对街路灯与沿河横栏的镜像。只在玻璃本身着色，不向场景增加第二层透明面。
// 采用沿镜面方向和灯杆所在平面的交点，倒影位置随机位、朝向和门扇位置改变。
const projection=`
  {
    vec3 toEye=normalize(cameraPosition-paneWorld);
    vec3 nPane=normalize(paneNormal);
    float tilt=1.-clamp(dot(toEye,nPane),0.,1.);
    vec3 reflectedRay=reflect(-toEye,nPane);
    float xMirror=abs(nPane.x);
    float side=sign(nPane.x);
    float dx=max(.16,side*reflectedRay.x);
    float eastPane=step(14.,paneWorld.x);
    float lampDistance=abs(mix(4.08,26.04,eastPane)-paneWorld.x)/dx;
    vec2 pole=paneWorld.zy+reflectedRay.zy*lampDistance;
    vec2 source=vec2(mod(pole.x+10.6,18.)-9.,pole.y-4.86);
    float glowWidth=.085+.009*lampDistance;
    float disc=length(source*vec2(1.34,.92));
    float pointLamp=1.-smoothstep(glowWidth*.39,glowWidth,disc);
    float lum=exp(-disc*disc/(.044*lampDistance+.019));
    float limit=xMirror*(1.-smoothstep(21.,44.,lampDistance))*smoothstep(.14,.32,dx);
    vec3 reflectedLamp=limit*vec3(1.,.68,.43)*(pointLamp*2.17+lum*.51);
    float railDistance=abs(mix(5.95,24.65,eastPane)-paneWorld.x)/dx;
    vec2 bar=paneWorld.zy+reflectedRay.zy*railDistance;
    float rod=abs(mod(bar.x+89.25,2.5)-1.25);
    vec3 high=abs(bar.y-vec3(.49,.805,1.14));
    float heightRail=min(high.x,min(high.y,high.z));
    float line=min(heightRail,rod+max(0.,bar.y-1.17));
    float railing=(1.-smoothstep(.013,.041+.0028*railDistance,line))*smoothstep(.1,.27,bar.y);
    float roll=clamp(reflectedRay.y*2.4+.38,0.,1.);
    vec3 sky=mix(vec3(.084,.093,.171),vec3(.284,.274,.48),roll);
    sky+=vec3(.71,.253,.09)*smoothstep(.08,.82,-reflectedRay.z)*(1.-smoothstep(.16,.55,abs(reflectedRay.y-.13)));
    // 对岸楼顶在玻璃里有层次。按反射射线落在对面立面上的位置确定明暗。
    vec2 reflected=reflectedRay.zy*abs(mix(32.,-8.,eastPane)-paneWorld.x)/dx+paneWorld.zy;
    float block=floor(reflected.x/9.);
    float roof=7.5+5.7*fract(sin(block*42.72)*433.75);
    float silhouette=(1.-smoothstep(roof-.7,roof+.7,reflected.y))*smoothstep(.15,.43,dx);
    vec2 pane=abs(fract(reflected/vec2(2.63,2.93))-.5);
    float square=(1.-smoothstep(.19,.31,pane.x))*(1.-smoothstep(.15,.29,pane.y));
    sky*=1.-.45*evening;
    sky=mix(sky,vec3(.048,.052,.102)+vec3(.119,.07,.045)*square,silhouette*.73);
    reflectedLamp*=lampLevel;
    sky*=1.-.71*limit*railing;
    float fresnel=tilt*tilt;
    #ifdef SHOP_FRONT
      // 双扇玻璃保留货架和门贴，只有反射到灯芯时局部增加不透明度。
      diffuseColor.rgb+=reflectedLamp+sky*(.15+.38*fresnel);
      diffuseColor.rgb*=1.-.36*railing*limit;
      diffuseColor.a=min(.78,diffuseColor.a+limit*(.105*pointLamp+.092*railing+.038));
    #else
      float unlit=1.-smoothstep(.11,.48,dot(diffuseColor.rgb,vec3(.28,.6,.12)));
      vec2 outer=min(vMapUv,1.-vMapUv);
      float clearArea=smoothstep(.01,.055,min(outer.x,outer.y));
      float reflectedWeight=clearArea*(.068+.19*unlit+.41*fresnel);
      // 在窗框内侧留出窗洞进深，斜视时侧壁更宽。
      vec2 inner=vMapUv+.095*vec2(toEye.z*side,toEye.y)/max(.3,abs(dot(toEye,nPane)));
      float reveal=min(min(inner.x,1.-inner.x),min(inner.y,1.-inner.y));
      diffuseColor.rgb*=.62+.38*smoothstep(-.014,.055,reveal);
      diffuseColor.rgb=mix(diffuseColor.rgb,sky+reflectedLamp,reflectedWeight);
    #endif
  }
`;
export function paneLight(material,shop=false){
  const decorate=material.onBeforeCompile;
  if(shop)material.defines={...material.defines,SHOP_FRONT:1};
  const original=material.customProgramCacheKey();
  material.customProgramCacheKey=()=>original+'-pane';
  material.onBeforeCompile=shader=>{
    decorate.call(material,shader);
    shader.uniforms.lampLevel=lantern;shader.uniforms.evening=night;
    const vars='varying vec3 paneWorld,paneNormal;\n';
    if(shader.vertexShader)shader.vertexShader=vars+shader.vertexShader.replace('#include <worldpos_vertex>',`
      #include <worldpos_vertex>
      paneWorld=(modelMatrix*vec4(transformed,1.)).xyz;
      paneNormal=mat3(modelMatrix)*normal;
    `);
    shader.fragmentShader='uniform float lampLevel,evening;\n'+vars+shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n'+projection);
  };
  return material;
}
