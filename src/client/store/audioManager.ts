export type SoundEffect =
  | 'dice'
  | 'hop'
  | 'coinGain'
  | 'coinPay'
  | 'buy'
  | 'build'
  | 'gavel'
  | 'jail'
  | 'card'
  | 'turn'
  | 'win';

class AudioManager {
  private ctx: AudioContext | null = null;
  private muted = false;

  unlock() {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(muted: boolean) {
    this.muted = muted;
  }

  isMuted(): boolean {
    return this.muted;
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainVal = 0.14,
    delay = 0,
    slideTo?: number
  ) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainVal, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playChargeTick(power: number) {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    this.tone(280 + power * 420, 0.04, 'sine', 0.055);
  }

  play(sfx: SoundEffect) {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;

    switch (sfx) {
      case 'dice':
        this.tone(240, 0.06, 'triangle', 0.12, 0, 380);
        this.tone(320, 0.06, 'triangle', 0.12, 0.07, 460);
        this.tone(420, 0.08, 'triangle', 0.13, 0.14, 280);
        break;
      case 'hop':
        this.tone(340, 0.075, 'sine', 0.11, 0, 520);
        break;
      case 'coinGain':
        this.tone(880, 0.09, 'sine', 0.13, 0);
        this.tone(1318, 0.18, 'sine', 0.13, 0.08);
        break;
      case 'coinPay':
        this.tone(440, 0.09, 'triangle', 0.12, 0, 260);
        break;
      case 'buy':
        this.tone(523, 0.09, 'triangle', 0.14, 0);
        this.tone(659, 0.09, 'triangle', 0.14, 0.08);
        this.tone(784, 0.16, 'triangle', 0.15, 0.16);
        break;
      case 'build':
        this.tone(260, 0.08, 'square', 0.08, 0, 390);
        this.tone(520, 0.12, 'triangle', 0.14, 0.06);
        break;
      case 'gavel':
        this.tone(190, 0.09, 'square', 0.1, 0, 110);
        this.tone(190, 0.11, 'square', 0.1, 0.13, 95);
        break;
      case 'jail':
        this.tone(220, 0.18, 'sawtooth', 0.09, 0, 140);
        this.tone(145, 0.25, 'sawtooth', 0.09, 0.16, 110);
        break;
      case 'card':
        this.tone(600, 0.08, 'sine', 0.11, 0, 900);
        break;
      case 'turn':
        this.tone(587, 0.08, 'sine', 0.1, 0);
        this.tone(784, 0.12, 'sine', 0.1, 0.07);
        break;
      case 'win':
        this.tone(523, 0.12, 'triangle', 0.16, 0);
        this.tone(659, 0.12, 'triangle', 0.16, 0.12);
        this.tone(784, 0.12, 'triangle', 0.16, 0.24);
        this.tone(1046, 0.35, 'triangle', 0.18, 0.36);
        break;
    }
  }
}

export const audioManager = new AudioManager();
