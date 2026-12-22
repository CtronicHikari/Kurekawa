// node tools/screen.mjs 取景目录 [输出目录]。只接受完整影片的取景清单。
import {once} from 'node:events';
import {execFileSync,spawn} from 'node:child_process';
import {readFileSync,existsSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {endianness} from 'node:os';
import {code} from './frames.mjs';
import {capturePlan} from './capture-plan.mjs';
import {sampleRate,blockSize,cycleSamples} from '../src/sound.js';
import {mix} from '../wallpaper/mix.mjs';

const [dir,out='dist']=process.argv.slice(2);
assert.ok(dir,'用法 node tools/screen.mjs 取景目录 [输出目录]');
const info=JSON.parse(readFileSync(join(dir,'times.json')));
const {manifest,profile}=capturePlan(info.type);
assert.ok(profile.file,'请先用 loop 或 one 取景');
assert.deepEqual(info,manifest,'取景清单与当前场景不一致');
const image=i=>join(dir,code(i)+'.jpg');
for(let k=0;k<info.times.length;k++)assert.ok(existsSync(image(k)),'缺帧 '+k);
mkdirSync(out,{recursive:true});
const file=join(out,profile.file);
assert.ok(!existsSync(file),file+' 已存在');
const loop=profile.fixed;
const [width,height]=loop?[1920,1080]:[1080,1920];

// 壁纸从场景 72 秒开始，竖片从 69 秒开始。声音和列车经过同一座桥。
const frames=info.times.length,span=frames*sampleRate/30;
assert.equal(span%1024,0);
assert.equal(span%blockSize,0);
const data=new Float32Array(span*2),l=new Float32Array(blockSize),r=l.slice(),render=mix(loop);
for(let i=0;i<span;i+=blockSize){
  render(l.fill(0),r.fill(0),(profile.start*sampleRate+i)%cycleSamples);
  for(let j=0;j<blockSize;j++){
    data[2*(i+j)]=l[j];
    data[2*(i+j)+1]=r[j];
  }
}
const edge=144;
for(let i=0;i<edge;i++)for(let c=0;c<2;c++){
  const gain=.5-.5*Math.cos(Math.PI*i/edge);
  data[2*i+c]*=gain;
  data[data.length-2-2*i+c]*=gain;
}
assert.ok(data.every(Number.isFinite));
const audio='volume='+(loop?'3':'5.5')+'dB,alimiter=limit=0.80:attack=4:release=110:level=false:latency=1';
const video=['-c:v','libx264','-crf',loop?'16':'15','-preset','fast','-threads','8',
  '-maxrate',loop?'16M':'22M','-bufsize',loop?'30M':'36M','-profile:v','high','-level:v','4.1'];
const credit='画面灵感参考抖音作者 plan 的作品 https://www.douyin.com/video/7720097718802140459 。暮川町场景与音景由代码生成。';
const config=['-v','error','-xerror','-n','-f','image2pipe','-c:v','mjpeg','-framerate','30','-i','pipe:0',
  '-f','f32'+endianness().toLowerCase(),'-ar',String(sampleRate),'-ac','2','-i','pipe:3','-map','0:v','-map','1:a',
  '-vf','scale='+width+':'+height+(loop?'':':flags=lanczos+accurate_rnd')+':in_range=full:out_range=tv:out_color_matrix=bt709,setsar=1,format=yuv420p',
  ...video,'-g',loop?'90':'30','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709',
  '-af',audio,'-c:a','aac','-b:a','256k','-movflags','+faststart',
  '-metadata',loop?'title=暮川町 · 榉树下':'title=暮川町｜把晚霞听完','-metadata','comment='+credit,file];
const child=spawn('ffmpeg',config,{stdio:['pipe','inherit','inherit','pipe']});
const done=once(child,'close');
let error=null;
for(const sink of [child.stdin,child.stdio[3]])sink.on('error',e=>{error=e});
child.stdio[3].end(Buffer.from(data.buffer));
try{
  for(let k=0;k<frames;k++){
    if(error)throw error;
    const frame=readFileSync(image(k));
    assert.ok(frame.length>40000&&frame.readUInt16BE(0)===0xffd8&&frame.readUInt16BE(frame.length-2)===0xffd9,'JPEG 不完整 '+k);
    if(!child.stdin.write(frame))await once(child.stdin,'drain');
    if(k%360===0)console.log('编码',k);
  }
  child.stdin.end();
  assert.equal((await done)[0],0);
}catch(e){child.kill();throw e}
const [a,b]=JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-of','json',file])).streams;
assert.deepEqual([a.width,a.height,+a.nb_frames,+a.duration,a.avg_frame_rate,b.channels,+b.sample_rate,+b.duration,+a.start_time,+b.start_time],[width,height,frames,span/sampleRate,'30/1',2,sampleRate,span/sampleRate,0,0]);
console.log(file,a.width,a.height,a.nb_frames,a.duration,b.channels);
