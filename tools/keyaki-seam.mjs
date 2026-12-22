// node tools/keyaki-seam.mjs 取景帧目录 新建报告.json
// 对照原始帧中水面的逐帧差。核对每一批取景的起点、导览的旧重置点和水波混合区两端。
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {strict as assert} from 'node:assert';
import {code,samples} from './frames.mjs';
const [dir,out]=process.argv.slice(2);
const {times,w,h,type}=JSON.parse(readFileSync(join(dir,'times.json')));
assert.deepEqual([w,h,type],[1920,1080,'loop']);
assert.deepEqual(times,samples([[72,144],[0,72]]));
const total=times.length, width=256, height=144, size=width*height;
const centers=[...new Set([0,4320,2310,1620,3360,...Array.from({length:14},(_,n)=>n*480)])];
const data=centers.map(center=>{
  const raw=Buffer.concat(Array.from({length:10},(_,k)=>
    readFileSync(join(dir,code((k+center-5+total)%total)+'.jpg'))));
  const pixels=execFileSync('ffmpeg',['-v','error','-f','image2pipe','-c:v','mjpeg','-i','pipe:0',
    '-vf','scale=256:144,format=gray','-f','rawvideo','pipe:1'],{input:raw});
  assert.equal(pixels.length,size*10);
  function delta(i,roi) {
    let sum=0,n=0;
    for(let j=0;j<size;j++){
      if(roi&&(j<width*92||j%width<94||j%width>=177))continue;
      sum+=Math.abs(pixels[j+size*i]-pixels[j+size*(i-1)]);n++;
    }
    return +(sum/n).toFixed(4);
  }
  return {second:center/30,source:times[center],centerIndex:4,all:Array.from({length:9},(_,i)=>delta(i+1,false)),river:Array.from({length:9},(_,i)=>delta(i+1,true))};
});
writeFileSync(out,JSON.stringify(data,null,2)+'\n',{flag:'wx'});
for (const {second,river} of data){
 const neighbors=river.filter((x,i)=>i!==4).sort((a,b)=>a-b);
 const ratio=river[4]/((neighbors[3]+neighbors[4])/2);
 console.log(second,river[4],ratio.toFixed(3));
}
