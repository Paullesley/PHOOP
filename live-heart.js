'use strict';
// Foreground-only. No connection to the account store, activity log or cloud probes.
const liveHeart = (() => {
  const air = '4eee1c00-4133-479b-8663-02c84bdc14be';
  const standard = '0000180d-0000-1000-8000-00805f9b34fb';
  const measure = '00002a37-0000-1000-8000-00805f9b34fb';
  const supported = !!(window.isSecureContext && navigator.bluetooth?.requestDevice);
  const initial = 'Close other heart rate viewers. In Google Health, tap Connections → Fitbit Air → Share heart rate → Get started.';
  let current, message = initial;
  const changed = () => window.dispatchEvent(new Event('tempo-heart'));
  function state() {
    const last = current?.points.at(-1);
    const fresh = last && performance.now()-last.t < 5000;
    return {supported, active:!!current, message:last ? (fresh?'Live via Bluetooth':'Signal paused · no fresh reading') : message,
      point:fresh ? last : null, points:current?.points || [], count:current?.count || 0};
  }
  function end(s,reason) {
    if (!s || current !== s) return;
    current = null;
    clearTimeout(s.timeout);
    clearTimeout(s.stale);
    s.device?.removeEventListener('gattserverdisconnected',s.lost);
    s.ch?.removeEventListener('characteristicvaluechanged',s.read);
    try { s.device?.gatt?.disconnect(); } finally {
      message = reason;
      changed();
    }
  }
  async function connect(broad=false) {
    if (!supported || current || document.hidden) return;
    const s = current = {points:[],count:0};
    const announce = text => {message=text;changed()};
    s.lost = () => end(s,'Bluetooth disconnected. Keep your band nearby and reconnect.');
    s.read = event => {
      if (s !== current || document.hidden) return;
      const v = heartRate(event.target.value);
      if (v === null) return;
      clearTimeout(s.timeout);
      clearTimeout(s.stale);
      s.count++;
      s.points.push({v,t:performance.now(),received:Date.now()});
      if (s.points.length>60) s.points.shift();
      s.stale = setTimeout(changed,5000);
      changed();
    };
    announce(broad?'Showing all nearby devices. Select only your Fitbit Air.':'Select Google Fitbit Air in the Bluetooth picker.');
    try {
      const options = broad ? {acceptAllDevices:true} : {
        filters:[{services:[standard]},{namePrefix:'Google Fitbit Air'},{namePrefix:'Fitbit Air'}]
      };
      options.optionalServices = [standard,air];
      const device = await navigator.bluetooth.requestDevice(options);
      if (s !== current) return;
      if (document.hidden) return end(s,'Keep Tempo visible while connecting.');
      s.device = device;
      device.addEventListener('gattserverdisconnected',s.lost);
      announce('Connecting to Fitbit Air…');
      const timeout = () => setTimeout(()=>end(s,'No reading received. Restart Share heart rate and reconnect.'),30000);
      s.timeout = timeout();
      const server = await device.gatt.connect();
      if (s !== current) {
        if(current?.device !== device) device.gatt.disconnect();
        return;
      }
      for (const service of [air,standard]) {
        try {
          const primary = await server.getPrimaryService(service);
          if (s !== current) return;
          const ch = await primary.getCharacteristic(measure);
          if (s !== current) return;
          s.ch = ch;
          ch.addEventListener('characteristicvaluechanged',s.read);
          await ch.startNotifications();
          if (s !== current || s.count) return;
          clearTimeout(s.timeout);
          s.timeout = timeout();
          announce('Connected · waiting for heart rate');
          return;
        } catch {
          if (s !== current) return;
          if (s.count) return end(s,'Stream interrupted. Reconnect to try again.');
          s.ch?.removeEventListener('characteristicvaluechanged',s.read);
        }
      }
      end(s,'Heart rate unavailable. Restart sharing and select your Fitbit Air.');
    } catch (e) {
      end(s,!s.device && e.name==='NotFoundError'?'No band selected. Restart Share heart rate, then try Show all nearby devices.':
        'Connection failed. Check Bluetooth permissions and disconnect other heart rate viewers.');
    }
  }
  const stop = () => end(current,'Disconnected. Connect again for live heart rate.');
  window.addEventListener('pagehide',stop);
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden && current?.device) stop();
  });
  return {state,connect,stop};
})();
