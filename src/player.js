// Web Audio 负责精确播放，画面仍由 promenade 决定。离线和实时走相同的合成器。
import {sampleRate,blockSize,cycleSamples,createSound} from './sound.js';

const fade=.024,chunk=blockSize*25;
export function transport(ctx,render){
  const master=ctx.createGain();
  master.connect(ctx.destination);
  let run=null;
  function volume(v){
    master.gain.setTargetAtTime(v,ctx.currentTime,.014);
  }
  function stop(){
    if(!run)return;
    const {bus,sources}=run,now=ctx.currentTime;
    // 切段时先消掉现有响度，连预排且未开始的声源一起撤销。
    const amount=Math.min(1,Math.max(0,(now-run.start)/fade));
    bus.gain.cancelScheduledValues(now);
    bus.gain.setValueAtTime(amount,now);
    bus.gain.linearRampToValueAtTime(0,now+fade);
    for(const source of sources)source.stop(now+fade);
    run=null;
  }
  function schedule(state){
    const buffer=ctx.createBuffer(2,chunk,sampleRate);
    const l=buffer.getChannelData(0),r=buffer.getChannelData(1);
    for(let i=0;i<chunk;i+=blockSize){
      const frame=(state.frame+i)%cycleSamples;
      render(l.subarray(i,i+blockSize),r.subarray(i,i+blockSize),frame,state.aspect,state.pin);
    }
    const node=ctx.createBufferSource();
    node.buffer=buffer;
    node.connect(state.bus);
    state.sources.add(node);
    node.onended=()=>{
      node.disconnect();
      state.sources.delete(node);
      if(!state.sources.size&&run!==state)state.bus.disconnect();
    };
    node.start(state.next);
    state.frame+=chunk;
    state.next=state.start+(state.frame-state.first)/sampleRate;
  }
  // 用已排好的音频作为连续播放时的参考。误差经过低通再缓慢拉回，
  // 避免瞬时输出延迟变化反复撤销未来的车轮声，暂停和跳转仍由导览决定。
  function step(elapsed,dt){
    if(!run||ctx.state!=='running'||!dt)return dt;
    const audio=run.first/sampleRate+ctx.currentTime-run.start-run.latency;
    const error=audio-(elapsed+dt);
    const drift=Math.min(.035,Math.max(-.035,error*1.6));
    run.adjust+=(drift-run.adjust)*(1-Math.exp(-dt*6));
    return dt*(1+run.adjust);
  }
  function sync(elapsed,aspect,pin){
    if(ctx.state!=='running'){stop();return;}
    const now=ctx.currentTime;
    // 用完整的环境时钟检查漂移，机位换圈不重启音轨。10 ms 网格同时对齐离线采样。
    const output=Math.min(.18,(ctx.baseLatency||0)+(ctx.outputLatency||0));
    const latency=run?run.latency:output;
    const slip=run?elapsed+latency-(run.first/sampleRate+now-run.start):0;
    if(run&&(Math.abs(slip)>.32||run.next<=now||pin!==run.pin||aspect!==run.aspect))stop();
    if(!run){
      const start=now+.038;
      const first=Math.round((elapsed+output+.038)*sampleRate/blockSize)*blockSize;
      const bus=ctx.createGain();
      bus.gain.setValueAtTime(0,start);
      bus.gain.linearRampToValueAtTime(1,start+fade);
      bus.connect(master);
      run={start,first,next:start,frame:first,aspect,pin,bus,sources:new Set(),latency:output,adjust:0};
    }
    while(run.next<now+.39)schedule(run);
  }
  return {volume,stop,sync,step};
}

// 第一次明确的听音操作才建立上下文。即使设备不能出声，静音导览仍可用。
export function installSound(guide,camera,getRoute){
  const el=id=>document.getElementById(id);
  const mute=el('mute'),slider=el('volume'),dock=el('audio'),note=el('soundNote');
  let ctx,player,enabled=false,previous=slider.valueAsNumber,notice;
  function refresh(){
    const value=slider.valueAsNumber;
    const on=enabled&&value>0;
    dock.classList.toggle('listening',on);
    dock.classList.toggle('expanded',enabled);
    mute.setAttribute('aria-pressed',String(on));
    mute.setAttribute('aria-label',on?'关闭环境音':'开启环境音');
    mute.title=(on?'静音':'开启声音')+' (M)';
    slider.style.setProperty('--fill',value+'%');
    slider.setAttribute('aria-valuetext',value+'%');
    player?.volume(on?value/100:0);
  }
  function failed(){
    enabled=false;player?.stop();refresh();
    note.hidden=false;
    clearTimeout(notice);
    notice=setTimeout(()=>note.hidden=true,4500);
  }
  function enable(){
    if(!slider.valueAsNumber)slider.value=previous;
    enabled=true;
    try{
      if(!ctx){
        const Context=window.AudioContext||window.webkitAudioContext;
        try{ctx=new Context({latencyHint:'interactive',sampleRate});}
        catch{ctx=new Context();}
      }
      // resume 必须与用户手势同一轮调用。先排好解锁，再在本机生成声音。
      if(ctx.state!=='running')ctx.resume().catch(failed);
      player??=transport(ctx,createSound(getRoute));
      note.hidden=true;
      refresh();
    }catch{failed();}
  }
  function toggle(){
    if(!enabled||!slider.valueAsNumber||ctx?.state!=='running'){enable();return;}
    disable();
  }
  function disable(){
    enabled=false;
    player?.stop();refresh();
  }
  slider.oninput=()=>{
    if(slider.valueAsNumber){
      previous=slider.valueAsNumber;
      if(!enabled||ctx?.state!=='running')enable();
    }else player?.stop();
    refresh();
  };
  function sync(scrubbing){
    if(!player)return;
    if(!enabled||!slider.valueAsNumber||scrubbing||document.hidden||!guide.playing)player.stop();
    else player.sync(guide.elapsed,camera.aspect,guide.pinned?guide.cameraTime:null);
  }
  refresh();
  return {enable,disable,toggle,sync,step:dt=>player?.step(guide.elapsed,dt)??dt,stop:()=>player?.stop()};
}
