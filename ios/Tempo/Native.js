// Bundled inside the app. Install after the hosted deferred scripts have initialized.
(() => {
  function install() {
    if (location.origin !== 'https://tempo-circle.paullesley123.workers.dev' ||
        !['/','/index.html'].includes(location.pathname) || !document.documentElement.dataset.account ||
        typeof liveHeart === 'undefined' || typeof bluetoothPanel !== 'function' ||
        typeof paintBluetooth !== 'function') return;
    const bridge = window.webkit?.messageHandlers?.tempoPulse;
    if (!bridge) return;
    let state = {active:false, message:'In Google Health, start Share heart rate. Close other heart rate viewers first.'};
    let version = 0, timer;
    const paint = () => window.dispatchEvent(new Event('tempo-heart'));
    async function send(command) {
      const id = ++version;
      clearTimeout(timer);
      try {
        const next = await bridge.postMessage(command);
        if (id !== version) return;
        state = next;
      } catch {
        if (id !== version) return;
        state = {active:true,message:'Bluetooth status unknown. Retry Disconnect or close Tempo.'};
      }
      paint();
      if (id === version && state.active && !document.hidden) timer = setTimeout(()=>send('status'),750);
    }
    const basePanel = bluetoothPanel;
    const basePaint = paintBluetooth;
    liveHeart.state = () => {
      const age = Date.now() - state.received;
      const fresh = !document.hidden && state.active && state.bpm > 0 && age >= 0 && age < 5000;
      return {supported:true,active:state.active,point:fresh ? {v:state.bpm,received:state.received} : null,
        message:!fresh && state.bpm ? 'Waiting for a fresh reading' : state.message,points:[],count:state.count||0};
    };
    liveHeart.connect = () => send('connect');
    liveHeart.stop = () => send('stop');
    bluetoothPanel = r => {
      const html = basePanel(r);
      if (!html) return state.active
        ? '<section id="blePanel"><strong>Bluetooth session</strong><p id="bleState" role="status"></p><button class="primary" id="bleConnect">Disconnect Bluetooth</button><button hidden id="bleScan"></button></section>'
        : '';
      const wrap = document.createElement('div');
      wrap.innerHTML = html;
      const panel = wrap.querySelector('#blePanel');
      if (!panel) return html;
      const scan = panel.querySelector('#bleScan');
      if (scan) scan.hidden = true;
      panel.querySelector('p:last-child').textContent =
        'iPhone Bluetooth · Keep tracking when locked for up to 3 hours. Disconnect here to stop. Readings stay in memory.';
      return wrap.innerHTML;
    };
    paintBluetooth = r => {
      if (!document.getElementById('bleValue')) {
        document.getElementById('bleState').textContent = state.active ? 'Return to Today for live readings.' : 'Disconnected.';
        document.getElementById('bleConnect').disabled = !state.active;
        return;
      }
      basePaint(r);
      const scan = document.getElementById('bleScan');
      if (scan) scan.hidden = true;
      const metrics = document.getElementById('bleMetrics');
      if (!metrics || !state.count) return;
      const zone = zoneFor(r,liveHeart.state().point);
      metrics.textContent = [zone,state.count+' readings',state.background+' in background',
        state.median != null && 'Median gap '+state.median.toFixed(2)+'s',
        state.count > 1 && 'Longest gap '+state.longest.toFixed(2)+'s'].filter(Boolean).join(' · ');
    };
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden){clearTimeout(timer);paint()}
      else if(state.active) send('status');
    });
    window.addEventListener('pagehide',()=>{clearTimeout(timer);version++});
  }
  if(document.readyState==='complete') install();
  else window.addEventListener('load',install,{once:true});
})();
