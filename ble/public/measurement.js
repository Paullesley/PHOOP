'use strict';
// Bluetooth Heart Rate Measurement (2A37). Do not infer contact if unsupported.
function heartRate(data) {
  if (!data || data.byteLength < 2) return null;
  const flags = data.getUint8(0);
  const wide = flags & 1;
  const size = (wide ? 3 : 2) + ((flags & 8) ? 2 : 0);
  const extra = data.byteLength - size;
  if ((flags & 6) === 4 || (flags & 224)) return null;
  if ((flags & 16) ? extra < 2 || extra % 2 : extra !== 0) return null;
  return (wide ? data.getUint16(1, true) : data.getUint8(1)) || null;
}

function gapSummary(points) {
  const gaps = points.slice(1).map((p,i) => p.t - points[i].t).sort((a,b) => a-b);
  const n = gaps.length;
  if (!n) return {};
  return {median:(gaps[Math.floor(n/2)] + gaps[Math.floor((n-1)/2)])/2, longest:gaps[n-1]};
}

if (typeof module !== 'undefined') module.exports = {heartRate,gapSummary};
