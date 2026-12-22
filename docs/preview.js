'use strict';
const byId = id => document.getElementById(id);
const scene = byId('scene');
let frame, monitor, shareTimer;

function renderControls() {
  const api = frame?.contentWindow.kurekawa;
  if (!api) return;
  const {playing,sound} = api.state();
  byId('pause').textContent = playing ? '暂停' : '继续';
  byId('sound').textContent = sound ? '关闭声音' : '开启声音';
  byId('sound').setAttribute('aria-pressed', String(sound));
}

function patch(settings) {
  frame?.contentWindow.kurekawa?.apply(settings);
  renderControls();
}

function exitFullscreen() {
  if (document.fullscreenElement === scene) document.exitFullscreen().catch(()=>{});
  scene.classList.remove('expanded');
  byId('expand').setAttribute('aria-label','全屏');
}

function back() {
  clearInterval(monitor);
  exitFullscreen();
  frame?.remove();
  frame = null;
  scene.classList.remove('ready');
  for (const id of ['tools','back','message']) byId(id).hidden = true;
  byId('welcome').hidden = false;
  byId('enter').focus({preventScroll:true});
}

function unavailable() {
  clearInterval(monitor);
  frame?.remove();
  frame = null;
  scene.classList.remove('ready');
  byId('tools').hidden = true;
  const box = byId('message');
  box.hidden = false;
  box.textContent = '实景加载遇到问题。请用支持 WebGL 2 的浏览器打开，或';
  const link = document.createElement('a');
  link.href = 'https://github.com/CtronicHikari/Kurekawa/releases/download/v21.0.0/Kurekawa-Short.mp4';
  link.textContent = '下载竖屏短片';
  box.append(link);
}

byId('enter').onclick = event => {
  if (event.ctrlKey || event.metaKey || location.protocol === 'file:') return;
  event.preventDefault();
  if (frame) return;
  byId('welcome').hidden = true;
  byId('back').hidden = false;
  byId('message').hidden = false;
  byId('message').textContent = '正在准备河岸实景…';
  byId('back').focus({preventScroll:true});
  const start = performance.now();
  frame = document.createElement('iframe');
  frame.title = '暮川町 · 榉树下';
  frame.tabIndex = -1;
  frame.allow = 'autoplay; fullscreen';
  frame.src = 'wallpaper.html';
  scene.prepend(frame);
  monitor = setInterval(() => {
    if (!frame) return;
    try {
      if (frame.contentWindow.kurekawa && frame.contentDocument.body?.classList.contains('ready')) {
        clearInterval(monitor);
        scene.classList.add('ready');
        byId('tools').hidden = false;
        byId('message').hidden = true;
        frame.contentDocument.addEventListener('webglcontextlost',unavailable,{once:true,capture:true});
        renderControls();
      } else if (performance.now()-start > 30000) unavailable();
    } catch {unavailable();}
  }, 120);
};
byId('back').onclick = back;
byId('pause').onclick = () => patch({playing:!frame.contentWindow.kurekawa.state().playing});
byId('train').onclick = () => patch({time:84,playing:true});
byId('sound').onclick = () => {
  patch({sound:!frame.contentWindow.kurekawa.state().sound, playing:true});
  setTimeout(renderControls,500);
};
byId('expand').onclick = async () => {
  if (scene.classList.contains('expanded') || document.fullscreenElement) return exitFullscreen();
  try {await scene.requestFullscreen();}
  catch {scene.classList.add('expanded');}
  byId('expand').setAttribute('aria-label','退出全屏');
};
document.addEventListener('fullscreenchange',()=>{
  if (!document.fullscreenElement) byId('expand').setAttribute('aria-label','全屏');
});
document.addEventListener('keydown',event=>{
  if (event.altKey || event.ctrlKey || event.metaKey || event.repeat || !frame) return;
  if (event.key==='Escape' && !document.fullscreenElement) {
    if (scene.classList.contains('expanded')) exitFullscreen();
    else back();
    return;
  }
  if (byId('tools').hidden) return;
  const key = {KeyT:'train', KeyM:'sound', KeyF:'expand', Space:'pause'}[event.code];
  if (!key || (key==='pause' && event.target.matches('button,a'))) return;
  event.preventDefault();
  byId(key).click();
});
byId('share').onclick = async () => {
  const url='https://ctronichikari.github.io/Kurekawa/';
  const label=byId('share').querySelector('span');
  try {
    await navigator.clipboard.writeText(url);
    label.textContent='链接已复制';
    clearTimeout(shareTimer);
    shareTimer=setTimeout(()=>{label.textContent='复制链接';},2200);
  } catch {
    window.prompt('复制暮川町的分享链接',url);
  }
};
