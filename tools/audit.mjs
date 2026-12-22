// node audit.mjs 目标.mp4 [--sheet 新文件.jpg]。不覆盖已有文件，只读检查影片。
// FFmpeg 一次解码。灰度帧与原采样率的双声道 PCM 走两个管道，逐帧、逐样本检查。
// 缩小画面的灰度差适合查找切点和重复画面，不用于判定原始分辨率或材质的细节。
import {spawn,execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {existsSync} from 'node:fs';
import {createInterface} from 'node:readline';
import assert from 'node:assert/strict';

const [name,flag,output]=process.argv.slice(2);
assert.ok(name&&(!flag||flag==='--sheet'&&output),'用法 node audit.mjs 文件.mp4 [--sheet 联系表.jpg]');
const src=resolve(name),sheet=output&&resolve(output);
if(sheet)assert.ok(/\.jpg$/i.test(sheet)&&!existsSync(sheet),'联系表须为不存在的新 JPG 文件');
const probe=JSON.parse(execFileSync('ffprobe',['-v','error','-show_format','-show_streams','-of','json',src]));
const video=probe.streams.find(s=>s.codec_type==='video'),audio=probe.streams.find(s=>s.codec_type==='audio');
assert.ok(video&&audio,'影片须含视频和声音');
const fraction=x=>x.split('/').reduce((a,b)=>a/b);
const fps=fraction(video.avg_frame_rate),rate=+audio.sample_rate,duration=+video.duration;
assert.deepEqual([fps,audio.channels,rate],[30,2,48000],'预期 30 fps、48 kHz 立体声');
const portrait=video.width<video.height;
const [w,h]=portrait?[144,256]:[256,144];
const program={
  216:{role:'固定机位循环壁纸',train:21,cuts:[],link:0,grid:[4,6,270,90]},
  48:{role:'榉树下竖屏',train:24,cuts:[],link:0,grid:[6,4,60,0]}
}[duration];
assert.ok(program,'未知剪辑时间表，不能猜测切点');
const {role,train,cuts,link,grid:[cols,rows,stride,start]}=program;
const cutsAt=cuts.map(s=>Math.round(fps*s));
const events=[0,...cuts,...(link?[link]:[])];
const fmt=(n,digits=4)=>Number.isFinite(n)?+n.toFixed(digits):String(n);
const dB=x=>fmt(20*Math.log10(x),2);
const pct=(data,p)=>data.slice().sort((a,b)=>a-b)[Math.floor((data.length-1)*p)];
const lines=[],issues=[];
function report(title,v){lines.push(title+' '+JSON.stringify(v));}
function check(ok,label){if(!ok)issues.push(label);}
report('文件',{src,role,bytes:+probe.format.size,duration,format:video.codec_name,dimensions:[video.width,video.height],fps,space:video.color_space,pixel:video.pix_fmt,bitrate:+video.bit_rate,audio:audio.codec_name,rate,channels:audio.channels,streamStart:[+video.start_time,+audio.start_time],streamDuration:[duration,+audio.duration]});
const graph=[
  (sheet?'[0:v:0]split=2[picture][preview];[picture]':'[0:v:0]')+'scale='+w+':'+h+',format=gray,showinfo=checksum=0[v]',
  '[0:a:0]ashowinfo,asplit=2[s][meter]','[meter]ebur128=peak=true:framelog=quiet,anullsink'
];
if(sheet){
  graph.push("[preview]select='eq(mod(n,"+stride+"),"+start+")',scale="+(portrait?'234:416':'384:216')+",setsar=1,tile="+cols+'x'+rows+':padding=2:margin=2[sheet]');
}
const args=['-hide_banner','-nostdin','-nostats','-xerror','-n','-loglevel','info','-i',src,'-filter_complex',graph.join(';'),
   '-map','[v]','-fps_mode','passthrough','-f','rawvideo','pipe:3',
   '-map','[s]','-f','f32le','pipe:4'];
if(sheet)args.push('-map','[sheet]','-frames:v','1','-q:v','2','-update','1',sheet);
const ff=spawn('ffmpeg',args,{stdio:['ignore','ignore','pipe','pipe','pipe']});
const done=new Promise((ok,fail)=>{ff.once('error',fail);ff.once('close',(code,signal)=>ok([code,signal]))});
const errors=[],messages=[];
let timeBase=fraction(video.time_base),vCount=0,aCount=0,aPackets=0,badV=0,badA=0,loudness,truePeak,range;
async function timestamps(){
  for await(const msg of createInterface({input:ff.stderr})){
    const m=msg.match(/\bn:\s*(\d+)\s+pts:\s*(-?\d+)\s+pts_time:/);
    if(m){
      if(msg.includes('Parsed_showinfo_')){
        if(+m[1]!==vCount||Math.abs(+m[2]*timeBase*fps-vCount)>.00001)badV++;
        vCount++;
      }else if(msg.includes('Parsed_ashowinfo_')){
        if(+m[1]!==aPackets||+m[2]!==aCount)badA++;
        aPackets++;aCount+=Number(msg.match(/nb_samples:(\d+)/)?.[1]??0);
      }
      continue;
    }
    if(msg.includes('config in time_base:'))timeBase=fraction(msg.match(/time_base: ([\d/]+)/)[1]);
    const pair=msg.match(/^\s*(I|LRA|Peak):\s+([^\s]+)/);
    if(pair){
      if(pair[1]==='I')loudness=+pair[2];
      if(pair[1]==='LRA')range=+pair[2];
      if(pair[1]==='Peak')truePeak=+pair[2];
    }
    if(/failed|error|invalid|corrupt/i.test(msg))errors.push(msg.slice(0,300));
    messages.push(msg.slice(0,270));if(messages.length>16)messages.shift();
  }
}

// 首帧和末帧需要跨文件边界比较，只保留两个完整参考帧。
const deltas=[],black=[],pixels=w*h;
const gray=Buffer.allocUnsafe(pixels),prev=Buffer.allocUnsafe(pixels),first=Buffer.allocUnsafe(pixels);
let frames=0;
function compare(a,b){
  let sum=0;
  for(let i=0;i<pixels;i++)sum+=Math.abs(a[i]-b[i]);
  return sum/pixels;
}
async function picture(){
  let fill=0;
  for await(const chunk of ff.stdio[3]){
    let pos=0;
    while(pos<chunk.length){
      const n=chunk.copy(gray,fill,pos,Math.min(chunk.length,pos+pixels-fill));
      fill+=n;pos+=n;
      if(fill<pixels)continue;
      let dark=0;
      for(let j=0;j<pixels;j++)if(gray[j]<18)dark++;
      black.push(dark/pixels);
      if(!frames)gray.copy(first);else deltas[frames]=compare(gray,prev);
      gray.copy(prev);frames++;fill=0;
    }
  }
  assert.equal(fill,0,'视频尾部未组成整帧');
  if(frames)deltas[0]=compare(first,prev);
}

// 每声道逐样本累加。每 10 毫秒记一次能量和最大跳变量，边界另留前后各 50 毫秒。
const hop=rate/100,radius=rate/20,expected=Math.round(duration*rate);
const edge=events.map(s=>({second:s,center:Math.round(s*rate),near:[[],[]]}));
const sum=[0,0],peak=[0,0],previous=[0,0],firstPCM=[0,0],power=[0,0],change=[0,0];
const windows=[],tail=[new Float32Array(radius),new Float32Array(radius)];
let samples=0,clip=0,quiet=0,maxQuiet=0,edgeIndex=0;
function windowStats(n){
  windows.push({rms:power.map(v=>Math.sqrt(v/n)),diff:change.slice()});
  power.fill(0);change.fill(0);
}
async function sound(){
  let rest=Buffer.alloc(0);
  for await(const bytes of ff.stdio[4]){
    const chunk=rest.length?Buffer.concat([rest,bytes]):bytes;
    const n=chunk.length-(chunk.length%8);
    for(let i=0;i<n;i+=8){
      while(edgeIndex<edge.length&&samples>=edge[edgeIndex].center+radius)edgeIndex++;
      const mark=edge[edgeIndex],around=mark&&samples>=mark.center-radius;
      let vol=0;
      for(let c=0;c<2;c++){
        const x=chunk.readFloatLE(i+c*4),energy=x*x;
        if(!Number.isFinite(x))throw Error('异常音频值 '+samples+' '+c);
        if(!samples)firstPCM[c]=x;
        const delta=samples?Math.abs(x-previous[c]):0;
        peak[c]=Math.max(peak[c],Math.abs(x));sum[c]+=energy;
        power[c]+=energy;change[c]=Math.max(change[c],delta);previous[c]=x;
        if(around)mark.near[c].push(x);
        tail[c][samples%radius]=x;vol=Math.max(vol,Math.abs(x));
      }
      if(vol>=1)clip++;
      quiet=vol<=10**(-65/20)?quiet+1:0;maxQuiet=Math.max(quiet,maxQuiet);
      if(++samples%hop===0)windowStats(hop);
    }
    rest=chunk.subarray(n);
  }
  assert.equal(rest.length,0,'音频尾部未组成整帧');
  if(samples%hop)windowStats(samples%hop);
}
try{
  const [[code,signal]]=await Promise.all([done,timestamps(),picture(),sound()]);
  assert.equal(code,0,['FFmpeg 失败',signal,...errors.slice(0,4),...messages].join('\n'));
} catch(e){ff.kill();throw e;}
assert.ok(frames>12&&samples>radius,'解码内容为空或不完整');
check(video.start_time==0&&audio.start_time==0&&duration===+audio.duration,'音视频起点或时长不齐');
check(frames===+video.nb_frames&&frames===Math.round(fps*duration)&&vCount===frames&&!badV,'视频帧数或时间戳异常');
check(samples===expected&&aCount===samples&&!badA,'音频样本数或时间戳异常');
check(!errors.length,'解码器有异常日志');
report('解码',{frames,perChannel:samples,expected,extraSamples:samples-expected,videoPTSBreaks:badV,audioPTSBreaks:badA,errors:errors.slice(0,5)});
const normal=deltas.slice(1).filter((v,i)=>!cutsAt.includes(i+1));
const near=i=>Array.from({length:7},(_,k)=>fmt(deltas[(i+k-3+frames)%frames],3));
const jump=[],localFrames=i=>Array.from({length:16},(_,k)=>deltas[(i+k-8+(k>=8?1:0)+frames)%frames]);
// 两支成片都要求首尾连续。
for(let i=link===0?0:1;i<frames;i++){
  if(cutsAt.includes(i))continue;
  const base=pct(localFrames(i),.5);
  if(deltas[i]>Math.max(3,base*3.5))jump.push([fmt(i/fps,3),fmt(deltas[i],3),fmt(base,3)]);
}
function runs(values,fn){
  let total=0,span=0,longest=0,at=0;
  for(let i=0;i<values.length;i++){
    if(!fn(values[i])){span=0;continue;}
    total++;
    if(++span>longest){longest=span;at=i-span+1;}
  }
  return {total,longest,at:longest?fmt(at/fps,3):null};
}
const same=runs(deltas,v=>v===0),still=runs(deltas,v=>v<.08),dark=runs(black,v=>v>=.95);
report('灰度帧差',{grid:[w,h],median:fmt(pct(normal,.5)),p95:fmt(pct(normal,.95)),max:fmt(Math.max(...normal)),cuts:cuts.map((t,i)=>[t,fmt(deltas[cutsAt[i]])]),jumps:jump.length,firstJumps:jump.slice(0,10)});
report('回环帧差',{centerIndex:3,tailToFirst:near(0),continuousAt:link,aroundLink:near(link*fps),linkVsLocalMedian:fmt(deltas[link*fps]/pct(localFrames(link*fps),.5))});
report('整段重复与黑帧',{identicalDelta:same,nearStillDelta:still,blackFrames:dark,maxBlackShare:fmt(Math.max(...black))});
check(!jump.length,'发现非剪辑点的突变，需核对相邻镜头');
check(!dark.total,'出现黑帧');check(still.longest<12,'画面连续低变化超过 0.4 秒');
report('声音',{integratedLUFS:loudness,truePeakDBTP:truePeak,loudnessRangeLU:range,peaksDBFS:peak.map(dB),rmsDBFS:sum.map(v=>dB(Math.sqrt(v/samples))),clipSamples:clip,maxSilenceMs:fmt(1000*maxQuiet/rate,2)});
check(Number.isFinite(loudness)&&truePeak<0&&!clip&&maxQuiet<.04*rate,'峰值、静音或响度表异常');
function energy(from,to){
  const a=windows.slice(Math.round(from*100),Math.round(to*100));
  return [from,to,...[0,1].map(c=>dB(Math.sqrt(a.reduce((s,w)=>s+w.rms[c]**2,0)/a.length)))];
}
const offset=[4,6];
const passage=[energy(train-offset[1],train-offset[0]),energy(train-1,train+1),energy(train+offset[0],train+offset[1])];
report('列车经过前中后，起止秒数与左右 RMS dBFS',passage);
check(passage[0][2]>passage[0][3]&&passage[2][2]<passage[2][3],'声像未明显从左移向右');
report('两声道头尾',{first:firstPCM.map(x=>fmt(x,7)),last:previous.map(x=>fmt(x,7)),headRMS:energy(0,.1),tailRMS:energy(fmt(duration-.1),duration)});
for(const {second,near} of edge){
  const result=near.map((part,c)=>{
    const seq=second?part:[...tail[c].slice(samples%radius),...tail[c].slice(0,samples%radius),...part];
    const delta=seq.slice(1).map((x,i)=>Math.abs(x-seq[i]));
    const cut=delta.splice(radius-1,1)[0],p95=pct(delta,.95);
    if(cut>Math.max(.01,4*p95))issues.push('音频在 '+second+' 秒声道 '+c+' 跳变');
    return {jump:fmt(cut,7),p95:fmt(p95,7),localMax:fmt(Math.max(...delta),7)};
  });
  report('声音接点 '+second+' 秒',result);
}
// 记录瞬态候选，列车过轨也会有短促冲击。仅此项不作为爆音结论。
for(const c of [0,1]){
  let large=0,top={diff:0},strongest={ratio:0};
  const values=windows.map(s=>s.diff[c]);
  for(let i=0;i<values.length;i++){
    const diff=values[i],m=pct(values.slice(Math.max(i-12,0),i+13),.5),ratio=diff/Math.max(1e-9,m);
    if(diff>.03&&ratio>8)large++;
    if(diff>top.diff)top={second:i/100,diff};
    if(diff>.01&&ratio>strongest.ratio)strongest={second:i/100,diff,ratio};
  }
  report('相邻采样最大差及局部瞬态候选，声道 '+c,{at:top.second,diff:fmt(top.diff,6),large,localAt:strongest.second,localRatio:fmt(strongest.ratio,3)});
}
if(sheet)report('联系表',{sheet,cols,rows,start:start/fps,step:stride/fps});
report('复核提示',issues);
console.log(lines.join('\n'));
if(issues.length)process.exitCode=2;
