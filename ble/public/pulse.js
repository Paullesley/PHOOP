'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const standard = '0000180d-0000-1000-8000-00805f9b34fb';
  const air = '4eee1c00-4133-479b-8663-02c84bdc14be';
  const measure = '00002a37-0000-1000-8000-00805f9b34fb';
  const duration = 60000, stale = 5000;
  const supported = window.isSecureContext && typeof navigator.bluetooth?.requestDevice === 'function';
  let session;

  function status(label,hint) {
    if ($('state').textContent !== label) $('state').textContent = label;
    $('state').classList.toggle('live',label === 'Live');
    if ($('hint').textContent !== hint) $('hint').textContent = hint;
  }
  function controls(active, label) {
    $('action').textContent = label;
    $('action').disabled = !supported;
    $('scan').disabled = active || !supported;
  }
  const seconds = ms => ms === undefined ? '—' : (ms/1000).toFixed(2)+' s';

  function plot(s) {
    const values = s.points.map(p => p.bpm);
    const {median,longest} = gapSummary(s.points);
    $('count').textContent = values.length;
    $('median').textContent = seconds(median);
    $('longest').textContent = seconds(longest);
    $('bad').textContent = s.bad;
    const low = Math.min(...values), high = Math.max(...values);
    $('range').textContent = values.length ? low+'–'+high+' bpm' : '—';
    const scale = 54 / Math.max(20,high-low);
    $('trend').setAttribute('d',s.points.map(({t,bpm},i) =>
      (i && t-s.points[i-1].t <= stale ? 'L' : 'M') +
      (2+296*t/duration).toFixed(1)+' '+(34-((bpm-low)-(high-low)/2)*scale).toFixed(1)
    ).join(' '));
  }

  function finish(s,label,hint) {
    if (session !== s) return;
    session = null;
    clearInterval(s.timer);
    clearTimeout(s.timeout);
    s.device?.removeEventListener('gattserverdisconnected',s.lost);
    s.ch?.removeEventListener('characteristicvaluechanged',s.read);
    s.device?.gatt?.disconnect();
    const last = s.points[s.points.length-1];
    $('age').textContent = last ? 'Last reading · '+(last.t/1000).toFixed(1)+'s into test' : 'No reading';
    $('bpm').textContent = last?.bpm ?? '—';
    status(label,hint);
    controls(false,'Start new test');
  }

  function tick(s) {
    if (s !== session || !s.points.length) return;
    const elapsed = performance.now()-s.start;
    const last = s.points[s.points.length-1];
    const age = elapsed-last.t;
    $('time').textContent = Math.min(60,Math.floor(elapsed/1000))+' / 60 seconds';
    if (elapsed >= duration) {
      const sparse = age >= stale || s.points.length < 2 || gapSummary(s.points).longest >= stale;
      finish(s, sparse ? 'Gaps detected' : 'Complete',sparse
        ? 'The minute ended with gaps or too few readings. Check the connection and try again.'
        : 'Test complete. Bluetooth disconnected. Save a screenshot of the results before closing this tab.');
      return;
    }
    $('bpm').textContent = age >= stale ? '—' : last.bpm;
    $('age').textContent = 'Received '+(age/1000).toFixed(1)+'s ago';
    if (age >= stale) status('Signal paused','No fresh reading for 5 seconds. Keep your band nearby and check heart rate sharing.');
    else status('Live','Keep this screen open. Tempo will disconnect automatically after one minute.');
  }

  async function start(broad) {
    if (!supported || session) return;
    const s = session = {points:[],bad:0};
    controls(true,'Cancel');
    plot(s);
    $('bpm').textContent = $('service').textContent = '—';
    $('time').textContent = '0 / 60 seconds';
    $('age').textContent = 'Waiting for a reading';
    status('Choose device','Select Google Fitbit Air in the Bluetooth picker.');
    s.lost = () => finish(s,'Disconnected','Bluetooth dropped. Partial results are shown. Restart heart rate sharing and try again.');
    s.read = event => {
      if (s !== session) return;
      const now = performance.now();
      if (s.points.length && now-s.start >= duration) return tick(s);
      const bpm = heartRate(event.target.value);
      if (bpm === null) {
        $('bad').textContent = ++s.bad;
        return;
      }
      if (!s.points.length) {
        clearTimeout(s.timeout);
        s.start = now;
        s.timer = setInterval(() => tick(s),250);
        controls(true,'Stop test');
      }
      s.points.push({t:now-s.start,bpm});
      plot(s);
      tick(s);
    };
    try {
      const options = broad ? {acceptAllDevices:true} : {filters:[
        {services:[standard]}, {namePrefix:'Google Fitbit Air'}, {namePrefix:'Fitbit Air'}
      ]};
      options.optionalServices = [standard,air];
      const device = await navigator.bluetooth.requestDevice(options);
      if (s !== session) return;
      s.device = device;
      device.addEventListener('gattserverdisconnected',s.lost);
      status('Connecting','Looking for the heart rate service on your band.');
      const timeout = message => setTimeout(() => finish(s,'Timed out',message),20000);
      s.timeout = timeout('Connection timed out. Disconnect other heart rate apps and try again.');
      const server = await device.gatt.connect();
      if (s !== session) {
        if (session?.device !== device) device.gatt.disconnect();
        return;
      }
      // The band advertises 180D but iOS can expose 2A37 under the Air service.
      let failure;
      for (const service of [air,standard]) {
        try {
          const primary = await server.getPrimaryService(service);
          if (s !== session) return;
          const ch = await primary.getCharacteristic(measure);
          if (s !== session) return;
          s.ch = ch;
          $('service').textContent = service === air ? 'Fitbit · 4EEE1C00' : 'Standard · 180D';
          ch.addEventListener('characteristicvaluechanged',s.read);
          await ch.startNotifications();
          if (s !== session || s.points.length) return;
          clearTimeout(s.timeout);
          s.timeout = timeout('No usable heart rate arrived. Check the fit of your band and restart Share heart rate.');
          status('Listening','Connected. The timer starts with the first valid heart rate.');
          return;
        } catch (e) {
          if (s !== session) return;
          if (s.points.length) return finish(s,'Interrupted','The stream stopped during setup. Try another test.');
          s.ch?.removeEventListener('characteristicvaluechanged',s.read);
          failure = e;
        }
      }
      finish(s,'Unavailable','Could not subscribe to 2A37 on either service ('+(failure?.name || 'error')+'). Check Share heart rate and choose your Fitbit Air.');
    } catch (err) {
      const cancelled = !s.device && err.name === 'NotFoundError';
      finish(s,cancelled ? 'No selection' : 'Connection failed',cancelled
        ? 'No band selected. Check Share heart rate or use the broader scan under Having trouble connecting.'
        : 'Check Bluetooth permissions and disconnect other heart rate apps. Try again ('+err.name+').');
    }
  }
  $('action').onclick = () => session ? finish(session,'Stopped','Test stopped early. Any readings shown are partial.') : start(false);
  $('scan').onclick = () => {
    window.scrollTo(0,0);
    start(true);
  };
  function interrupt() {
    if (session) finish(session,'Interrupted','This screen was closed or hidden. Run another test with the screen open.');
  }
  document.addEventListener('visibilitychange',() => {
    if (document.hidden && session?.device) interrupt();
  });
  window.addEventListener('pagehide',interrupt);
  if (supported) controls(false,'Connect Fitbit Air');
  else status('Unsupported','Open this HTTPS page in Bluefy on iPhone or in Chrome or Edge on Windows. This browser does not offer Web Bluetooth here.');
})();
