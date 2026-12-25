export class ForgeAudio {
  constructor() {
    this.enabled = true;
    this.ctx = null;
  }

  unlock() {
    if (!this.enabled) return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
  }

  toggle() {
    this.enabled = !this.enabled;
    if (this.enabled) this.unlock();
    return this.enabled;
  }

  playTone(freqStart, freqEnd, duration, type = "triangle", gainPeak = 0.08) {
    if (!this.enabled || !this.ctx || this.ctx.state !== "running") return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(25, freqEnd), now + duration);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  forgeClang() {
    this.playTone(640, 290, 0.28, "triangle", 0.11);
    this.playTone(1290, 920, 0.18, "sine", 0.06);
  }

  deploy() {
    this.playTone(210, 95, 0.16, "triangle", 0.1);
  }

  knockback() {
    this.playTone(185, 58, 0.15, "sawtooth", 0.055);
  }

  ringOut() {
    this.playTone(460, 820, 0.16, "triangle", 0.075);
    setTimeout(() => this.playTone(690, 1080, 0.18, "sine", 0.06), 70);
  }

  laser() {
    this.playTone(760, 340, 0.11, "sine", 0.04);
  }

  hitForge() {
    this.playTone(130, 48, 0.24, "sawtooth", 0.085);
  }

  bossSlam() {
    this.playTone(95, 32, 0.34, "sawtooth", 0.11);
  }

  victory() {
    const notes = [440, 554, 659, 880];
    notes.forEach((n, idx) => {
      setTimeout(() => this.playTone(n, n * 1.01, 0.35, "triangle", 0.08), idx * 110);
    });
  }
}
