import {mkdir,writeFile} from 'node:fs/promises';
import {pages} from './tools/pages.mjs';

const dir=new URL('dist/',import.meta.url);
const {tour,fixed}=await pages();
await mkdir(dir,{recursive:true});
for(const [name,html] of [['tour.html',tour],['Kurekawa.html',fixed]]){
  await writeFile(new URL(name,dir),html);
  console.log('dist/'+name+' · '+Buffer.byteLength(html)+' 字节');
}
