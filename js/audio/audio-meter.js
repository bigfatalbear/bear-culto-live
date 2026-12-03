export function meterFromAnalyser(analyser, buffer) {
  analyser.getFloatTimeDomainData(buffer);
  let sum = 0;
  let peak = 0;
  for (let i = 0; i < buffer.length; i += 1) {
    const v = buffer[i];
    sum += v * v;
    if (Math.abs(v) > peak) peak = Math.abs(v);
  }
  const rms = Math.sqrt(sum / buffer.length);
  const db = 20 * Math.log10(Math.max(1e-6, rms));
  let level = 'SEM SINAL';
  if (peak >= 0.99) level = 'CLIPPING';
  else if (db > -12) level = 'ALTO';
  else if (db > -30) level = 'NORMAL';
  else if (db > -55) level = 'BAIXO';
  return { rms, peak, db, level, clipping: peak >= 0.99 };
}
