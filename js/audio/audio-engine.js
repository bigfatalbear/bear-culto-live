// Áudio local: microfone, VU meter, mute, volume, teste de alto-falante.
import { meterFromAnalyser } from './audio-meter.js?v=7';

export class AudioEngine {
  constructor() {
    this.context = null;
    this.stream = null;
    this.source = null;
    this.analyser = null;
    this.gain = null;
    this.buffer = null;
    this.frame = 0;
    this.deviceId = null;
    this.muted = false;
    this.onMeter = null;
  }

  ensureContext() {
    if (!this.context) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) throw new Error('Web Audio indisponível');
      this.context = new Ctx();
      this.analyser = this.context.createAnalyser();
      this.analyser.fftSize = 1024;
      this.buffer = new Float32Array(this.analyser.fftSize);
      this.gain = this.context.createGain();
      this.gain.gain.value = 1;
    }
    return this.context;
  }

  async start(deviceId = null) {
    const ctx = this.ensureContext();
    await ctx.resume();
    this.stop();
    this.deviceId = deviceId || null;
    const constraints = {
      audio: {
        deviceId: this.deviceId ? { exact: this.deviceId } : undefined,
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: false,
      },
      video: false,
    };
    this.stream = await navigator.mediaDevices.getUserMedia(constraints);
    this.source = ctx.createMediaStreamSource(this.stream);
    this.source.connect(this.analyser);
    this.analyser.connect(this.gain);
    this.muted = false;
    this.loop();
    return this.stream;
  }

  stop() {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.source?.disconnect();
    this.source = null;
    this.stream?.getTracks().forEach((track) => track.stop());
    this.stream = null;
    this.onMeter?.(null);
  }

  loop = () => {
    if (!this.analyser) return;
    const value = meterFromAnalyser(this.analyser, this.buffer);
    this.onMeter?.(value);
    this.frame = requestAnimationFrame(this.loop);
  };

  setMuted(muted) {
    this.muted = Boolean(muted);
    this.stream?.getAudioTracks().forEach((track) => { track.enabled = !this.muted; });
    return this.muted;
  }

  setVolume(value) {
    if (this.gain) this.gain.gain.value = Math.min(1, Math.max(0, value));
  }

  async playTestTone(frequency = 440, ms = 500) {
    const ctx = this.ensureContext();
    await ctx.resume();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = frequency;
    gain.gain.value = 0.08;
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + ms / 1000);
  }
}

export const audio = new AudioEngine();
