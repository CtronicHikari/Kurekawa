import test from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {readFileSync,writeFileSync,existsSync,mkdtempSync,rmSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const here=fileURLToPath(new URL('../windows/lively/',import.meta.url));
const source=file=>readFileSync(join(here,file),'utf8');
const bridge=source('bridge.js');
const props=JSON.parse(source('LivelyProperties.json'));

function harness(storage=new Map()){
  const window=new EventTarget(),document=new EventTarget(),canvas=new EventTarget();
  const s={playing:true,eco:false,clean:false,sound:false,volume:72,time:93};
  const patches=[];
  document.hidden=false;
  document.querySelector=key=>key==='canvas'?canvas:null;
  window.kurekawa={
    state:()=>({...s}),
    apply:patch=>{patches.push({...patch});Object.assign(s,patch);}
  };
  let reloads=0;
  const location={reload(){reloads++;}};
  const sessionStorage={
    getItem:k=>storage.get(k)??null,
    setItem:(k,v)=>storage.set(k,v),
    removeItem:k=>storage.delete(k)
  };
  runInNewContext(bridge,{window,document,location,sessionStorage});
  return {
    s,patches,canvas,reloads:()=>reloads,
    set:window.livelyPropertyListener,
    play:window.livelyWallpaperPlaybackChanged,
    boot:()=>document.dispatchEvent(new Event('DOMContentLoaded')),
    hide:hidden=>{document.hidden=hidden;document.dispatchEvent(new Event('visibilitychange'));}
  };
}

test('Lively 定点壁纸仅在自定义中提供低功耗、手动暂停和环境音量',()=>{
  const metadata=JSON.parse(source('LivelyInfo.json'));
  assert.equal(metadata.Type,1);
  assert.equal(metadata.Version,21);
  assert.equal(metadata.IsAbsolutePath,false);
  assert.equal(metadata.Arguments,'--pause-event true');
  assert.deepEqual(Object.keys(props),['eco','paused','volume']);
  const {s,set,boot,patches}=harness();
  boot();
  assert.deepEqual(s,{playing:true,eco:true,clean:true,sound:false,volume:0,time:93});
  for(const [key,{value}] of Object.entries(props))set(key,value);
  set('eco','false');set('volume','38');
  assert.equal(s.sound,true);assert.equal(s.volume,38);assert.equal(s.eco,false);
  set('volume',0);
  assert.equal(s.sound,false);assert.equal(s.volume,0);
  const n=patches.length;
  for(const [key,bad] of Object.entries({scene:4,route:1,still:3,paused:'no',volume:101,eco:null}))set(key,bad);
  assert.equal(patches.length,n);
  assert.ok(patches.every(p=>!('route' in p||'still' in p||'time' in p)));
});

test('Lively 可在加载前恢复设置，宿主恢复播放时尊重手动暂停和隐藏状态',()=>{
  const {s,set,play,boot,hide,patches}=harness();
  play('{"IsPaused":true}');
  set('volume',13);set('volume',27);set('eco',false);
  assert.equal(patches.length,0);
  boot();
  assert.deepEqual(s,{playing:false,eco:false,clean:true,sound:true,volume:27,time:93});
  set('paused',true);play({IsPaused:false});
  assert.equal(s.playing,false);
  hide(true);set('paused',false);
  assert.equal(s.playing,false);
  hide(false);assert.equal(s.playing,true);
  play('{"IsPaused":true}');play('invalid');
  hide(true);hide(false);assert.equal(s.playing,false);
  play('{"IsPaused":false}');assert.equal(s.playing,true);
  assert.equal(s.time,93);
});

test('Lively 在图形上下文丢失时停住并显示兜底图，重载恢复只读取一次原有设置和时刻',()=>{
  const store=new Map();
  const {s,canvas,boot,set,reloads}=harness(store);
  boot();s.time=103.25;
  set('volume',40);set('eco',false);
  canvas.dispatchEvent(new Event('webglcontextlost'));
  assert.equal(s.playing,false);
  assert.equal(canvas.hidden,true);
  set('paused',true);
  canvas.dispatchEvent(new Event('webglcontextrestored'));
  assert.equal(reloads(),1);
  const next=harness(store);
  next.boot();
  assert.deepEqual(next.s,{playing:false,eco:false,clean:true,sound:true,volume:40,time:103.25});
  assert.equal(store.size,0);
  next.set('paused',false);
  assert.equal(next.s.playing,true);
  next.canvas.dispatchEvent(new Event('webglcontextlost'));
  next.canvas.dispatchEvent(new Event('webglcontextrestored'));
  assert.equal(next.reloads(),0);
});

test('Lively 导入 ZIP 直接包含根目录元数据、原页面和实拍封面，既有同名包不会覆盖',()=>{
  const dir=mkdtempSync(join(tmpdir(),'kurekawa-lively-test-'));
  const py=process.env.PYTHON|| (process.platform==='win32'?'python':'python3');
  const app=join(dir,'壁纸.html'),out=join(dir,'导入.zip');
  const cover=join(here,'thumbnail.jpg');
  const input='<!doctype html><html><head><script type="importmap">{"imports":{"kurekawa/frame.js":"data:,"}}</script></head><body><script type="module">window.kurekawa={}</script></body></html>';
  writeFileSync(app,input);
  try{
    const args=[join(here,'build.py'),app,out];
    const built=spawnSync(py,args,{encoding:'utf8'});
    assert.equal(built.status,0,built.error?.message??built.stderr);
    assert(existsSync(out));
    const archive=readFileSync(out);
    const check=spawnSync(py,['-c',[
      'from zipfile import ZipFile',
      'from pathlib import Path',
      'import sys,json',
      'with ZipFile(sys.argv[1]) as z:',
      '    assert z.testzip() is None',
      '    assert set(z.namelist())=={"LivelyInfo.json","LivelyProperties.json","index.html","README.txt","thumbnail.jpg"}',
      '    info=json.loads(z.read("LivelyInfo.json"))',
      '    assert z.read(info["Thumbnail"])==Path(sys.argv[2]).read_bytes()',
      '    html=z.read(info["FileName"]).decode()',
      '    assert "livelyPropertyListener" in html and "livelyWallpaperPlaybackChanged" in html',
      '    assert "<body><script type=\\"module\\">window.kurekawa={}</script></body>" in html'
    ].join('\n'),out,cover],{encoding:'utf8'});
    assert.equal(check.status,0,check.stderr);
    assert.notEqual(spawnSync(py,args).status,0);
    assert.deepEqual(readFileSync(out),archive);
    assert.equal(readFileSync(app,'utf8'),input);
  }finally{
    rmSync(dir,{recursive:true,force:true});
  }
});
