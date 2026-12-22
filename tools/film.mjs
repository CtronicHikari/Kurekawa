// node tools/film.mjs loop|one|wall|photos|probe 帧目录 [取样秒数…]
// 临时的本机取景页不进入播放器。逐帧核对尺寸、时间、序号，断点续拍仅使用同一快照。
import {createServer} from 'node:http';
import {readFileSync,existsSync,writeFileSync,mkdtempSync,mkdirSync,rmSync} from 'node:fs';
import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {spawn} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
import {code} from './frames.mjs';
import {capturePlan} from './capture-plan.mjs';
import {prepare,closeRiver} from '../wallpaper/export.mjs';

const [type,dir,...args]=process.argv.slice(2);
assert.ok(type&&dir,'用法 node tools/film.mjs loop|one|wall|photos|probe 帧目录 [取样秒数…]');
const {manifest,source,profile:preset}=capturePlan(type,args);
const {w,h,times:table}=manifest;
const wall=preset.fixed,loop=type==='loop',big=type==='one',custom=big||type==='probe';
mkdirSync(dir,{recursive:true});
const plan=join(dir,'times.json');
if(existsSync(plan))assert.deepEqual(JSON.parse(readFileSync(plan)),manifest);
else writeFileSync(plan,JSON.stringify(manifest),{flag:'wx'});
const path=i=>join(dir,code(i)+'.jpg');
let index=0;
while(index<table.length&&existsSync(path(index)))index++;
if(index===table.length){console.log('全部已拍摄');process.exit(0);}
const map=/<script type="importmap">.*?<\/script>/s;
const cfg=JSON.parse(source.match(map)[0].split('>')[1].split('<')[0]);
function patch(key,from,to){
 const id='kurekawa/'+key+'.js';
 const js=Buffer.from(cfg.imports[id].split(',')[1],'base64').toString();
 assert.match(js,from);
 cfg.imports[id]='data:text/javascript;base64,'+Buffer.from(js.replace(from,()=>to)).toString('base64');
}
patch('lens',/const w=innerWidth,h=innerHeight;/,'const w='+w+',h='+h+';');
patch('lens',/const scale=Math.min\(devicePixelRatio,[^;]+;/,'const scale=1;');
if(loop){
 closeRiver(patch);
 // 壁纸水波一直位于画内。分批取景时先绘制 36 帧使历史混合稳定，跨圈不重置历史帧。
 patch('main',/paint\(transmission,guide\.elapsed\);/,'paint(transmission,window.presentTime);');
}
if(loop)patch('edition',/export const master=false;/,'export const master=true;');
const views=custom?prepare(patch,table):null;
if(wall)patch('main',/let dirty=true,last=null,eco=true;/,'let dirty=true,last=null,eco=false;');
const token='/'+randomUUID();
patch('main',wall?/requestAnimationFrame\(tick\);\s*$/:/controls\(\);locate\(\);requestAnimationFrame\(frame\);/,`
async function film(){
 const times=${JSON.stringify(table)};
 const views=${JSON.stringify(views)};
 const preroll=${loop?36:0};
 if(canvas.width!==${w}||canvas.height!==${h})throw Error('画布尺寸异常');
 document.body.classList.add('clean');
 const first=Number(location.hash.slice(1)),batchSize=${big?180:480};
 for(let n=preroll;n>0;n--){
   guide.seek(0);guide.advance(times[(first-n+times.length)%times.length]);
   window.presentTime=(first-n)/30;show();
 }
 for(let i=first;i<times.length;i++){
   window.presentTime=i/30;
   if(i-first===batchSize){
     location.hash=String(i);location.reload();return;
   }
   if(views)window.scenery=views[i];
   guide.seek(0);guide.advance(times[i]);
   if(Math.abs(guide.elapsed-times[i])>1e-6)throw Error('时间轴异常');
   show();
   if(renderer.getContext().isContextLost())throw Error('渲染上下文失效');
   const blob=await new Promise(res=>canvas.toBlob(res,'image/jpeg',${big?.99:.977}));
   if(!blob)throw Error('读取失败 '+i);
   const data=await blob.arrayBuffer();
   for(let n=0;n<5;n++){
     try{
       if((await fetch('${token}/'+i,{method:'POST',body:data,headers:{'Content-Type':'image/jpeg'}})).ok)break;
     }catch{}
     if(n===4)throw Error('取景失败 '+i);
     await new Promise(done=>setTimeout(done,250*(n+1)));
   }
 }
}
film().catch(e=>console.error('EXPORT',String(e)));`);
const page=source.replace(map,()=>'<script type="importmap">'+JSON.stringify(cfg)+'</script>');
const profile=mkdtempSync(join(tmpdir(),'kurekawa-export-'));
let browser,origin,busy=false,timer,ending=false;
function finish(ok){
 if(ending)return;
 ending=true;clearTimeout(timer);server.close();browser?.kill();process.exitCode=ok?0:1;
}
function arm(){clearTimeout(timer);timer=setTimeout(()=>{console.error('取景超时',index);finish(false)},90000)}
const start=Date.now(),from=index;
const server=createServer(async(req,res)=>{
 const end=status=>{res.writeHead(status);res.end()};
 if(('http://'+req.headers.host)!==origin)return end(403);
 if(req.method==='GET'&&req.url===token){res.writeHead(200,{'Content-Type':'text/html;charset=utf-8','Cache-Control':'no-store'});res.end(page);return}
 if(req.url==='/favicon.ico')return end(204);
 if(index>from&&req.method==='POST'&&req.headers.origin===origin&&req.url===token+'/'+(index-1)){
   req.resume();return end(204);
 }
 if(busy||req.method!=='POST'||req.url!==token+'/'+index||req.headers.origin!==origin||req.headers['content-type']!=='image/jpeg')return end(404);
 busy=true;
 try{
   let n=0;const pieces=[];
   for await(const bytes of req){n+=bytes.length;assert.ok(n<24000000);pieces.push(bytes)}
   const data=Buffer.concat(pieces);
   assert.ok(n>40000&&data.readUInt16BE(0)===0xffd8&&data.readUInt16BE(n-2)===0xffd9);
   await writeFile(path(index),data,{flag:'wx'});
   index++;end(204);arm();
   if(index%120===0||index===table.length||index===from+2)console.log(type,index+'/'+table.length,((index-from)*1000/(Date.now()-start)).toFixed(1),'fps');
   if(index===table.length)finish(true);
 }catch(e){console.error(e);end(500);finish(false)}finally{busy=false}
});
server.listen(0,'127.0.0.1',()=>{
 origin='http://127.0.0.1:'+server.address().port;
 const chromium=process.env.CHROME||({
   darwin:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
   win32:join(process.env.ProgramFiles||'C:\\Program Files','Google','Chrome','Application','chrome.exe')
 })[process.platform]||'google-chrome';
 browser=spawn(chromium,[
 '--headless=new','--no-first-run','--no-default-browser-check','--user-data-dir='+profile,'--enable-gpu',...(process.platform==='darwin'?['--use-angle=metal']:[]),'--disable-sync','--disable-extensions','--disable-component-update','--disable-renderer-backgrounding','--disable-background-timer-throttling','--disable-backgrounding-occluded-windows','--enable-logging=stderr','--window-size=1280,720',origin+token+'#'+index
 ],{stdio:['ignore','ignore','pipe']});
 browser.stderr.on('data',d=>{const s=String(d);if(/Shader Error|GL_INVALID|Uncaught|EXPORT|CONSOLE.*Error|WebGL.*ERROR/i.test(s)){console.error(s.slice(0,1200));finish(false)}});
 browser.on('error',e=>{console.error(e);finish(false)});
 browser.on('close',()=>{rmSync(profile,{recursive:true,force:true});if(!ending)finish(false)});
 arm();
});
process.on('SIGINT',()=>finish(false));
