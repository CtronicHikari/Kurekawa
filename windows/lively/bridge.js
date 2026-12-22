// 宿主可能在壁纸模块就绪前就发送属性。换画质或恢复播放时不碰时钟和机位。
(() => {
  const prefs = {eco: true, paused: false, volume: 0};
  let hostPaused = false, lost = false, api, resumeTime, reloaded = 0;
  const checkpoint = 'kurekawa.fixed.v21';

  function syncClock() {
    if (!api) return;
    const playing = !(hostPaused || prefs.paused || document.hidden || lost);
    if (playing !== api.state().playing) api.apply({playing});
  }

  function syncAudio() {
    api.apply({volume: prefs.volume, sound: prefs.volume > 0});
  }

  function flag(value) {
    if ([true, 1, '1', 'true'].includes(value)) return true;
    if ([false, 0, '0', 'false'].includes(value)) return false;
  }

  window.livelyPropertyListener = (name, value) => {
    if (name === 'volume') {
      if (typeof value === 'string' && /^\d+$/.test(value)) value = Number(value);
      if (!Number.isInteger(value) || value < 0 || value > 100) return;
      prefs.volume = value;
      if (api) syncAudio();
    } else if (name === 'eco' || name === 'paused') {
      const next = flag(value);
      if (next === undefined) return;
      prefs[name] = next;
      if (api && name === 'eco') api.apply({eco: next});
      if (name === 'paused') syncClock();
    }
  };

  window.livelyWallpaperPlaybackChanged = data => {
    if (typeof data === 'string') {
      try { data = JSON.parse(data); } catch { return; }
    }
    const paused = flag(data?.IsPaused);
    if (paused === undefined) return;
    hostPaused = paused;
    syncClock();
  };

  // 仅供本窗口一次恢复使用，延迟到来的 Lively 设置仍可覆盖这里的值。
  try {
    const saved = JSON.parse(sessionStorage.getItem(checkpoint));
    sessionStorage.removeItem(checkpoint);
    if (saved && Math.abs(Date.now() - saved.when) < 60000) {
      reloaded = saved.when;
      resumeTime = saved.time;
      hostPaused = saved.hostPaused === true;
      for (const name of Object.keys(prefs))
        window.livelyPropertyListener(name, saved[name]);
    }
  } catch { /* 宿主禁用会话存储时沿用默认值。 */ }

  // Lively 桌面用自定义菜单统一控制，避免转发的键盘事件意外开声音或改画质。
  window.addEventListener('keydown', e => e.stopImmediatePropagation(), true);
  document.addEventListener('DOMContentLoaded', () => {
    api = window.kurekawa;
    if (!api) return;
    api.apply({clean: true, eco: prefs.eco});
    if (Number.isFinite(resumeTime)) api.apply({time: resumeTime});
    syncClock();
    syncAudio();
    document.addEventListener('visibilitychange', syncClock);
    const canvas = document.querySelector('canvas');
    canvas.addEventListener('webglcontextlost', () => {
      lost = true;
      canvas.hidden = true;
      syncClock();
    });
    canvas.addEventListener('webglcontextrestored', () => {
      // 云图在场景创建时才烘焙，恢复图形设备后重建整个页面。反复失效时保留静态图。
      const when = Date.now();
      if (when - reloaded < 10000) return;
      try {
        sessionStorage.setItem(checkpoint, JSON.stringify({...prefs, when, time: api.state().time, hostPaused}));
      } catch { /* 不能保存时也需重绘云和倒影。 */ }
      location.reload();
    });
  }, {once: true});
})();
