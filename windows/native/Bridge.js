// 仅在独立播放器内加载。消息是状态和有限的控制项，不传递脚本或本机路径。
(() => {
  'use strict';
  const host = window.chrome?.webview;
  if (!host || window.top !== window || location.protocol !== 'file:') return;
  let desktop = false, suspended = false, wanted = true, saved, ready = false;
  const send = (type, payload = {}) => host.postMessage({type, ...payload});
  const fail = message => send('error', {message});
  const sync = (type = 'state') => {
    if (!ready) return;
    const state = window.kurekawa.state();
    if (!suspended) wanted = state.playing;
    send(type, {state: {...state, desktop, suspended, wanted}});
  };
  function apply(request) {
    const api = window.kurekawa;
    const before = api.state();
    const patch = {};
    for (const k of ['sound','eco','clean','pinned']) {
      if (typeof request[k] === 'boolean') patch[k] = request[k];
    }
    if ([1,2].includes(request.route)) patch.route = request.route;
    if (Number.isInteger(request.still) && request.still >= 0 && request.still <= 6)
      patch.still = request.still;
    if (Number.isFinite(request.time)) patch.time = Math.max(0, Math.min(216, request.time));
    if (typeof request.desktop === 'boolean' && request.desktop !== desktop) {
      desktop = request.desktop;
      if (desktop) {
        saved = {eco:before.eco, clean:before.clean, sound:before.sound};
        Object.assign(patch, {eco:true, clean:true, sound:false});
      } else Object.assign(patch, saved);
    }
    if (desktop) patch.clean = true;
    if (!suspended) wanted = before.playing;
    if (typeof request.playing === 'boolean') wanted = request.playing;
    if (typeof request.suspended === 'boolean') suspended = request.suspended;
    patch.playing = wanted && !suspended;
    api.apply(patch);
    sync();
  }
  host.addEventListener('message', ({data}) => {
    if (!ready || !data) return;
    if (data.type === 'apply' && data.patch) apply(data.patch);
    if (data.type === 'query') sync();
  });
  const report = () => requestAnimationFrame(() => sync());
  for (const name of ['keyup','change','click']) addEventListener(name, report);
  addEventListener('keydown', e => {
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
    const command = {KeyF:'fullscreen', F8:'desktop', Escape:'escape'}[e.code];
    if (command) {
      e.stopImmediatePropagation();e.preventDefault();send(command);
    }
  }, true);
  addEventListener('click', e => {
    if (e.target.closest?.('#full')) {
      e.preventDefault();e.stopImmediatePropagation();send('fullscreen');
    }
  }, true);
  addEventListener('webglcontextlost', () => fail('图形设备已中断，请重新打开观赏窗口。'),true);
  addEventListener('error', e => {
    if (e.message && !ready) fail('场景初始化失败，请检查图形驱动与 WebGL 2。');
  });
  const wait = () => {
    if (!window.kurekawa || !document.body?.classList.contains('ready')) {
      requestAnimationFrame(wait); return;
    }
    ready = true;
    sync('ready');
  };
  requestAnimationFrame(wait);
})();
