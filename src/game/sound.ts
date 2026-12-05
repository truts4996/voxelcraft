class SoundEngine {
  private ctx: AudioContext | null = null;
  public enabled = true;

  private ensure(): AudioContext | null {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private playNoise(duration: number, freq: number, gainVal: number, type: BiquadFilterType = 'lowpass'): void {
    const c = this.ensure();
    if (!c) return;
    const len = Math.floor(c.sampleRate * duration);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
    const src = c.createBufferSource();
    src.buffer = buf;
    const filter = c.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    const g = c.createGain();
    g.gain.setValueAtTime(gainVal, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + duration);
    src.connect(filter);
    filter.connect(g);
    g.connect(c.destination);
    src.start();
  }

  private playTone(freq1: number, freq2: number, dur: number, gainVal = 0.08, wave: OscillatorType = 'sine'): void {
    const c = this.ensure();
    if (!c) return;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq1, c.currentTime);
    osc.frequency.exponentialRampToValueAtTime(freq2, c.currentTime + dur);
    g.gain.setValueAtTime(gainVal, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    osc.connect(g);
    g.connect(c.destination);
    osc.start();
    osc.stop(c.currentTime + dur);
  }

  public breakBlock(): void {
    this.playNoise(0.11, 700, 0.16);
    this.playTone(180, 75, 0.09, 0.08, 'triangle');
  }

  public placeBlock(): void {
    this.playTone(240, 140, 0.06, 0.1, 'triangle');
    this.playNoise(0.05, 500, 0.08);
  }

  public step(): void {
    this.playNoise(0.045, 340, 0.045);
  }

  public pickup(): void {
    this.playTone(520, 880, 0.09, 0.07, 'sine');
  }

  public craft(): void {
    this.playTone(400, 700, 0.12, 0.08, 'triangle');
  }
}

export const Sound = new SoundEngine();
