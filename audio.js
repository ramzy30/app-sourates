// Fabrique une piste WAV exacte (extraits + pauses). La boucle est assurée par le lecteur natif (audio.loop).
export const RATE = 44100;

export async function decode(url) {
  const saved = 'caches' in globalThis && await caches.open('audio').then(c => c.match(url)).catch(() => null);
  const r = saved || await fetch(url);
  if (!r.ok) throw new Error('audio ' + r.status);
  const buf = await new OfflineAudioContext(1, 1, RATE).decodeAudioData(await r.arrayBuffer());
  const out = new Float32Array(buf.getChannelData(0));
  for (let c = 1; c < buf.numberOfChannels; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < out.length; i++) out[i] += d[i];
  }
  if (buf.numberOfChannels > 1) for (let i = 0; i < out.length; i++) out[i] /= buf.numberOfChannels;
  return out;
}

// parts : [{pcm, from, to, pause, …}] en secondes. Rend le WAV et la correspondance temps de piste / temps du verset.
export function buildTrack(parts) {
  const cuts = parts.map(p => {
    const a = Math.max(0, Math.round(p.from * RATE));
    const b = Math.min(p.pcm.length, Math.round(p.to * RATE));
    return { p, a, b, gap: Math.round(p.pause * RATE) };
  });
  const total = cuts.reduce((n, c) => n + c.b - c.a + c.gap, 0);
  const view = new DataView(new ArrayBuffer(44 + total * 2));
  const str = (o, s) => [...s].forEach((c, i) => view.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF'); view.setUint32(4, 36 + total * 2, true); str(8, 'WAVEfmt ');
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, RATE, true); view.setUint32(28, RATE * 2, true);
  view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  str(36, 'data'); view.setUint32(40, total * 2, true);
  const pcm = new Int16Array(view.buffer, 44);
  const map = [];
  let o = 0;
  for (const { p, a, b, gap } of cuts) {
    const len = b - a;
    const fade = Math.min(Math.round(0.02 * RATE), len >> 1); // évite un claquement aux coupes
    for (let i = 0; i < len; i++) {
      const g = Math.min(1, i / fade, (len - i) / fade);
      pcm[o + i] = Math.max(-1, Math.min(1, p.pcm[a + i] * g)) * 32767;
    }
    map.push({ at: o / RATE, end: (o + len) / RATE, from: a / RATE, p });
    o += len + gap;
  }
  return { blob: new Blob([view.buffer], { type: 'audio/wav' }), map, duration: total / RATE };
}
