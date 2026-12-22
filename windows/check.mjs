// node windows/check.mjs <解压后的 Kurekawa.html> <全新输出目录>
// 在独立 Chromium 中注入实际 Bridge.js。只模拟 WebView2 消息通道，未运行 Windows 程序或 Explorer。
import {strict as assert} from 'node:assert';
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {existsSync,readFileSync,mkdirSync,mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {setTimeout as delay} from 'node:timers/promises';
import {duration,railPhase} from '../src/pace.js';
import {trainX} from '../src/rail.js';

const [input,out]=process.argv.slice(2);
// 可用 KUREKAWA_SOAK=222 在静音低功耗桌面模式下追加一整圈连续观测。
const seconds=Number(process.env.KUREKAWA_SOAK||0);
assert(seconds===0||Number.isFinite(seconds)&&seconds>=duration+1&&seconds<=3600);
assert(input&&out&&process.argv.length===4,'用法 node windows/check.mjs <Kurekawa.html> <新目录>');
const html=pathToFileURL(resolve(input)),bridge=new URL('./native/Bridge.js',import.meta.url);
const digest=p=>createHash('sha256').update(readFileSync(p)).digest('hex');
const report={ok:false,scope:'Chromium 离线场景与 WebView2 脚本消息模拟',platform:process.platform,
  html:digest(html),bridge:digest(bridge),timeline:[],errors:[],warnings:[]};
const chrome=process.env.CHROME_PATH||({
  darwin:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  win32:join(process.env['ProgramFiles(x86)']||'C:\\Program Files (x86)','Microsoft','Edge','Application','msedge.exe'),
  linux:'/usr/bin/google-chrome'
})[process.platform];
assert(chrome&&existsSync(chrome),'请用 CHROME_PATH 指定 Chrome 或 Edge');
mkdirSync(out);

// 只采集导览页面本身的画面和音频总线，扬声器静音。主机发来的事件用 MessageEvent 交给正式脚本。
function probe(){
  const p=window.__watch={messages:0,lost:0,draws:0,starts:0,errors:[],commands:[],samples:0,drift:0};
  window.chrome??={};
  const channel=window.chrome.webview=new EventTarget();
  channel.postMessage=data=>{
    const copy=structuredClone(data);
    if(copy.type==='error')p.errors.push(copy.message);
    if(['fullscreen','desktop','escape'].includes(copy.type))p.commands.push(copy.type);
    if(copy.type==='ready')p.initial=copy.state;
    if(copy.type==='ready'||copy.type==='state'){p.current=copy.state;p.messages++;}
  };
  p.send=patch=>channel.dispatchEvent(new MessageEvent('message',{data:{type:'apply',patch}}));
  document.addEventListener('webglcontextlost',()=>p.lost++,true);
  const proto=WebGL2RenderingContext.prototype,clear=proto.clear;
  proto.clear=function(...args){p.draws++;return clear.apply(this,args)};
  p.startRun=()=>{
    const s=kurekawa.state();
    p.run={time:s.time,first:s.time,start:performance.now(),prevDraws:p.draws,prevStamp:null,
      intervals:[],maxStep:0,wraps:0,moved:0,nearest:null,hidden:0};
  };
  p.endRun=()=>{
    const run=p.run;
    p.run=null;
    const a=run.intervals.sort((a,b)=>a-b);
    const q=v=>a[Math.floor((a.length-1)*v)];
    const elapsed=(performance.now()-run.start)/1000;
    return {elapsed,first:run.first,last:run.time,wraps:run.wraps,moved:run.moved,hidden:run.hidden,
      frames:a.length+1,fps:(a.length+1)/elapsed,p50:q(.5),p95:q(.95),max:q(1),over100:a.filter(d=>d>100).length,
      nearestTrain:run.nearest,maxStep:run.maxStep};
  };
  document.addEventListener('visibilitychange',()=>{if(p.run&&document.hidden)p.run.hidden++});
  p.canvas=()=>{const c=document.querySelector('canvas');return [c.width,c.height]};
  p.clean=()=>[...document.querySelectorAll('#interface,#cover,button,input')].every(el=>{
    if(!el.getClientRects().length)return true;
    for(let node=el;node;node=node.parentElement){
      const css=getComputedStyle(node);
      if(css.visibility==='hidden'||Number(css.opacity)===0)return true;
    }
    return false;
  });
  // 逐次读取同一画幅下的相机。切换宽屏后单独记录新的取景参数。
  requestAnimationFrame(function inspect(){
    if(p.initial&&innerWidth===1920&&innerHeight===1080){
      p.samples++;
      if(JSON.stringify(kurekawa.state().camera)!==JSON.stringify(p.initial.camera))p.drift++;
    }
    const r=p.run;
    if(r&&p.draws!==r.prevDraws){
      const s=kurekawa.state(),now=performance.now();
      if(r.prevStamp!==null)r.intervals.push(now-r.prevStamp);
      if(s.time<r.time)r.wraps++;
      if(JSON.stringify(s.camera)!==JSON.stringify(p.initial.camera))r.moved++;
      r.maxStep=Math.max(r.maxStep,(s.time-r.time+216)%216);
      if(s.trainX!=null&&(!r.nearest||Math.abs(s.time-93)<Math.abs(r.nearest.time-93))){
        r.nearest={time:s.time,x:s.trainX};
      }
      r.time=s.time;r.prevDraws=p.draws;r.prevStamp=now;
    }
    requestAnimationFrame(inspect);
  });
  const connect=AudioNode.prototype.connect,start=AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start=function(...args){p.starts++;return start.apply(this,args)};
  AudioNode.prototype.connect=function(destination,...args){
    if(this instanceof GainNode&&destination===this.context.destination){
      const analyser=this.context.createAnalyser();
      analyser.fftSize=2048;
      connect.call(this,analyser);
      const bins=new Float32Array(analyser.fftSize);
      p.rms=()=>{
        analyser.getFloatTimeDomainData(bins);
        return Math.sqrt(bins.reduce((sum,x)=>sum+x*x,0)/bins.length);
      };
    }
    return connect.call(this,destination,...args);
  };
  p.sample=async jpg=>{
    const image=new Image();
    image.src='data:image/jpeg;base64,'+jpg;
    await image.decode();
    const ctx=new OffscreenCanvas(32,18).getContext('2d');
    ctx.imageSmoothingQuality='high';ctx.drawImage(image,0,0,32,18);
    const pixels=ctx.getImageData(0,0,32,18).data,values=[];
    for(let i=0;i<pixels.length;i+=4)values.push((pixels[i]+2*pixels[i+1]+pixels[i+2])/4);
    return {width:image.width,height:image.height,values};
  };
}

const profile=mkdtempSync(join(tmpdir(),'kurekawa-host-'));
const browser=spawn(chrome,[
  '--headless=new','--remote-debugging-pipe','--user-data-dir='+profile,'--mute-audio','--enable-gpu',
  ...(process.platform==='darwin'?['--use-angle=metal']:[]),'--autoplay-policy=no-user-gesture-required',
  '--no-first-run','--no-default-browser-check','--disable-background-networking','--disable-sync',
  '--disable-extensions','--disable-component-update','--disable-renderer-backgrounding',
  '--disable-background-timer-throttling','--disable-backgrounding-occluded-windows','about:blank'
],{stdio:['ignore','ignore','ignore','pipe','pipe']});
let partial='',next=0,sessionId,closed=false,stage='启动浏览器';
const pending=new Map(),watchdog=setTimeout(()=>browser.kill(),100000+1000*seconds);
const stopped=new Promise(done=>{
  function stop(error){
    closed=true;
    for(const task of pending.values())task.reject(error);
    pending.clear();done();
  }
  browser.once('error',stop).once('exit',()=>stop(Error('浏览器已退出')));
  for(const fd of browser.stdio.slice(3))fd.on('error',stop);
});
browser.stdio[4].setEncoding('utf8').on('data',chunk=>{
  const items=(partial+chunk).split('\0');partial=items.pop();
  for(const line of items){
    const {id,error,result,method,params}=JSON.parse(line);
    if(pending.has(id)){
      const task=pending.get(id);pending.delete(id);
      if(error)task.reject(Error(error.message));else task.resolve(result);
    }else if(method==='Network.requestWillBeSent'&&/^https?:/i.test(params.request.url)){
      report.errors.push('场景尝试访问网络 '+params.request.url.slice(0,120));
    }else if(method==='Runtime.exceptionThrown'||method==='Inspector.targetCrashed'||
      method==='Runtime.consoleAPICalled'&&params.type==='error'||method==='Log.entryAdded'&&params.entry.level==='error'){
      report.errors.push(JSON.stringify(params).slice(0,320));
    }else if(method==='Log.entryAdded'&&params.entry.level==='warning'||method==='Runtime.consoleAPICalled'&&params.type==='warning'){
      report.warnings.push(JSON.stringify(params).slice(0,200));
    }
  }
});
function call(method,params={}){
  return new Promise((resolve,reject)=>{
    if(closed)return reject(Error('浏览器已退出'));
    const id=++next;
    pending.set(id,{resolve,reject});
    browser.stdio[3].write(JSON.stringify({id,sessionId,method,params})+'\0');
  });
}
async function js(expression){
  const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
  if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description?.slice(0,350)||r.exceptionDetails.text);
  return r.result.value;
}
async function wait(expression,ms=5000){
  const limit=Date.now()+ms;
  while(Date.now()<limit){
    if(report.errors.length)throw Error(report.errors[0]);
    const value=await js(expression);
    if(value)return value;
    await delay(40);
  }
  throw Error('超时 '+expression);
}
const state=()=>js('kurekawa.state()');
async function send(patch){
  const n=await js('(()=>{const n=__watch.messages;__watch.send('+JSON.stringify(patch)+');return n})()');
  return wait('__watch.messages>'+n+'&&__watch.current');
}
async function expect(fields){
  const scene=await state();
  assert.equal(scene.fixed,true);
  assert.equal(scene.clean,true);
  assert.deepEqual(scene.camera,report.camera,'固定镜头发生位移或变焦');
  for(const [k,v] of Object.entries(fields))assert.deepEqual(scene[k],v,k+' 的值不符');
  return scene;
}
const settle=()=>js('new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true))))');
const size=(width,height)=>call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
async function capture(name,w=1920,h=1080){
  await settle();
  await wait('__watch.clean()');
  const {data}=await call('Page.captureScreenshot',{format:'jpeg',quality:94,fromSurface:true});
  const {width,height,values}=await js('__watch.sample("'+data+'")');
  assert.deepEqual([width,height],[w,h]);
  assert(Math.max(...values)-Math.min(...values)>25,'截屏缺少明暗层次');
  writeFileSync(join(out,name+'.jpg'),Buffer.from(data,'base64'),{flag:'wx'});
  return values;
}
const delta=(a,b)=>a.reduce((sum,x,i)=>sum+Math.abs(x-b[i]),0)/a.length;
try{
  report.browser=(await call('Browser.getVersion')).product;
  const {targetId}=await call('Target.createTarget',{url:'about:blank'});
  sessionId=(await call('Target.attachToTarget',{targetId,flatten:true})).sessionId;
  for(const method of ['Runtime.enable','Inspector.enable','Log.enable','Page.enable','Network.enable'])await call(method);
  await size(1920,1080);
  await call('Page.addScriptToEvaluateOnNewDocument',{source:'('+probe.toString()+')()'});
  await call('Page.addScriptToEvaluateOnNewDocument',{source:readFileSync(bridge,'utf8')});
  stage='首次绘制与 ready 消息';
  const navigation=await call('Page.navigate',{url:html.href});
  assert(!navigation.errorText,navigation.errorText);
  const initial=await wait('window.__watch?.initial&&document.body?.classList.contains("ready")&&__watch.initial',30000);
  assert.equal(initial.desktop,false);
  assert.equal(initial.suspended,false);
  assert(initial.camera?.length===6&&initial.camera.every(Number.isFinite));
  report.camera=initial.camera;
  report.start=initial.time;
  assert(Math.abs(report.start-72)<1,'初始进度不是 72 秒附近');
  await expect({playing:true,sound:false,eco:true});
  assert.equal(await js('__watch.starts'),0);
  await send({playing:false,time:72});
  await expect({playing:false,time:72});
  await capture('window');
  report.eco=await js('__watch.canvas()');
  stage='窗口快捷键转发';
  for(const code of ['KeyF','F8','Escape']){
    for(const type of ['keyDown','keyUp'])await call('Input.dispatchKeyEvent',{type,code});
  }
  await settle();
  report.commands=await js('__watch.commands');
  assert.deepEqual(report.commands,['fullscreen','desktop','escape']);
  stage='桌面选项与画质切换';
  assert.equal((await send({desktop:true})).desktop,true);
  await expect({eco:true,sound:false,playing:false,time:72});
  await capture('desktop');
  if(seconds){
    stage='固定机位低功耗长测';
    await send({playing:true});
    await js('__watch.startRun()');
    await delay(seconds*1000);
    report.run=await js('__watch.endRun()');
    await send({playing:false,time:72});
    const r=report.run;
    assert(r.wraps>=1&&!r.hidden&&!r.moved&&r.frames>duration&&r.nearestTrain);
  }
  await send({eco:false});
  await expect({eco:false,playing:false,time:72});
  report.normal=await js('__watch.canvas()');
  assert(report.eco.every((n,i)=>n>0&&n<report.normal[i]));
  await send({eco:true});
  assert.deepEqual(await js('__watch.canvas()'),report.eco);
  // 由正式消息接口跳时，分别检查同画幅相机、列车绝对位置与当前实际画面。
  const shots=new Map();
  for(const time of [0,54,84,93,103,151,215.9]){
    stage='固定镜头 '+time+' 秒';
    await send({time});
    const sample=await capture('t'+String(time).replace('.','-'));
    shots.set(time,sample);
    const s=await expect({playing:false,eco:true,sound:false,time});
    const x=trainX(railPhase(time));
    if(x===null)assert.equal(s.trainX,null);
    else assert(Math.abs(s.trainX-x)<1e-8,'列车位置与导览时钟不一致');
    report.timeline.push({time,trainX:s.trainX,camera:s.camera});
  }
  report.toneChange=+delta(shots.get(54),shots.get(151)).toFixed(3);
  assert(report.toneChange>1,'昼夜画面没有变化');
  stage='跨越 216 秒边界';
  const start=await js('__watch.draws');
  await send({playing:true});
  report.wrap=await wait('(()=>{const t=kurekawa.state().time;return t>0&&t<2&&__watch.draws>'+start+'&&t})()');
  await expect({playing:true,sound:false});
  stage='隐藏停驻与重显';
  assert.equal((await send({suspended:true})).suspended,true);
  const pause=(await expect({playing:false})).time;
  await delay(210);
  await expect({time:pause});
  assert.equal((await send({suspended:false})).suspended,false);
  await wait('kurekawa.state().time>'+pause);
  await send({playing:false});
  await send({suspended:true});await send({suspended:false});
  await expect({playing:false});
  stage='声音开启、静音、停止排程';
  assert.equal(await js('__watch.starts'),0);
  await send({playing:true,sound:true,time:93});
  await expect({playing:true,sound:true});
  report.rms=await wait('__watch.rms?.()>1e-6&&__watch.rms()');
  await send({sound:false});
  await expect({sound:false});
  await wait('__watch.rms()<1e-7');
  const starts=await js('__watch.starts');
  await delay(350);
  assert.equal(await js('__watch.starts'),starts);
  stage='恢复窗口与重复切换';
  await send({playing:false,time:93});
  assert.equal((await send({desktop:false})).desktop,false);
  await expect({time:93,eco:true,sound:false});
  await send({eco:false,sound:true});
  await send({desktop:true});
  await expect({eco:true,sound:false});
  await send({desktop:false});
  await expect({eco:false,sound:true});
  stage='超宽桌面';
  await send({sound:false});
  await send({desktop:true});
  await size(2560,720);await wait('__watch.clean()&&innerWidth===2560');
  await capture('wide',2560,720);
  const wide=await state();
  report.wideCamera=wide.camera;
  assert(wide.fixed&&wide.clean&&!wide.sound&&wide.time===93);
  await send({time:151});await settle();
  assert.deepEqual((await state()).camera,report.wideCamera);
  report.cameraSamples=await js('__watch.samples');
  report.cameraDrift=await js('__watch.drift');
  assert(report.cameraSamples>12&&report.cameraDrift===0);
  report.messages=await js('__watch.messages');
  report.errors.push(...await js('__watch.errors'));
  assert.equal(await js('__watch.lost'),0);
  assert.equal(report.errors.length,0);
  assert.equal(report.html,digest(html));
  assert.equal(report.bridge,digest(bridge));
  report.ok=true;
}catch(error){
  report.stage=stage;report.failure=error.message;
  report.scene=await state().catch(()=>null);
  report.host=await js('__watch.current').catch(()=>null);
  throw error;
}finally{
  clearTimeout(watchdog);
  if(browser.exitCode===null)browser.kill();
  await stopped;
  rmSync(profile,{recursive:true,force:true,maxRetries:4});
  writeFileSync(join(out,'report.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
  const {timeline,...short}=report;
  console.log(JSON.stringify({...short,train:timeline.map(s=>[s.time,s.trainX])}));
}
