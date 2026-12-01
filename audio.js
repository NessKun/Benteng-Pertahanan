// Procedural Web Audio API sound effects (no external assets required)
class SoundFX {
  constructor() {
    this.enabled = true;
    this.ctx = null;
  }

  ensureContext() {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  playTone(freq, duration, type = 'sine', volume = 0.08, slideTo = null) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    }

    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  shoot(towerType) {
    if (towerType === 'archer') this.playTone(620, 0.07, 'triangle', 0.05, 320);
    else if (towerType === 'cannon') this.playTone(150, 0.16, 'sawtooth', 0.09, 55);
    else if (towerType === 'frost') this.playTone(880, 0.12, 'sine', 0.05, 520);
    else if (towerType === 'tesla') this.playTone(440, 0.1, 'square', 0.04, 980);
  }

  build() {
    this.playTone(340, 0.08, 'triangle', 0.07, 520);
  }

  upgrade() {
    this.playTone(440, 0.08, 'sine', 0.08, 660);
    setTimeout(() => this.playTone(660, 0.12, 'sine', 0.08, 880), 70);
  }

  sell() {
    this.playTone(520, 0.1, 'triangle', 0.07, 300);
  }

  enemyKill() {
    this.playTone(260, 0.09, 'sine', 0.05, 480);
  }

  baseHit() {
    this.playTone(130, 0.22, 'sawtooth', 0.11, 65);
  }

  waveStart() {
    this.playTone(330, 0.12, 'triangle', 0.08, 440);
    setTimeout(() => this.playTone(440, 0.18, 'triangle', 0.08, 554), 110);
  }
}

window.soundFX = new SoundFX();
