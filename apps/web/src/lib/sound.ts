type ToneOptions = {
  frequency: number;
  duration?: number;
  delay?: number;
  type?: OscillatorType;
  volume?: number;
};

/** Tiny synthesized sound board: no audio assets, no external requests. */
class SoundBoard {
  private context: AudioContext | null = null;
  private enabled = true;

  setEnabled(enabled: boolean) {
    this.enabled = enabled;
    if (!enabled && this.context) {
      void this.context.close();
      this.context = null;
    }
  }

  private getContext(): AudioContext | null {
    if (!this.enabled || typeof window === "undefined") return null;
    if (!this.context) {
      const AudioCtx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        this.context = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (this.context.state === "suspended") void this.context.resume();
    return this.context;
  }

  private tone({ frequency, duration = 0.12, delay = 0, type = "sine", volume = 0.11 }: ToneOptions) {
    const ctx = this.getContext();
    if (!ctx) return;
    const start = ctx.currentTime + delay;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain);
    gain.connect(ctx.destination);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.02);
  }

  correct() {
    this.tone({ frequency: 659.25, duration: 0.1, type: "triangle", volume: 0.12 });
    this.tone({ frequency: 987.77, duration: 0.18, delay: 0.07, type: "triangle", volume: 0.1 });
  }

  skip() {
    this.tone({ frequency: 392, duration: 0.09, type: "sine", volume: 0.08 });
    this.tone({ frequency: 261.63, duration: 0.12, delay: 0.05, type: "sine", volume: 0.06 });
  }

  tick(urgent = false) {
    this.tone({
      frequency: urgent ? 1174.66 : 880,
      duration: 0.045,
      type: "square",
      volume: urgent ? 0.035 : 0.02,
    });
  }

  countdown(isFinal: boolean) {
    this.tone({
      frequency: isFinal ? 880 : 440,
      duration: isFinal ? 0.22 : 0.09,
      type: "triangle",
      volume: 0.1,
    });
  }

  timeUp() {
    this.tone({ frequency: 659.25, duration: 0.16, type: "triangle", volume: 0.1 });
    this.tone({ frequency: 523.25, duration: 0.18, delay: 0.13, type: "triangle", volume: 0.1 });
    this.tone({ frequency: 392, duration: 0.3, delay: 0.27, type: "triangle", volume: 0.09 });
  }

  win() {
    [523.25, 659.25, 783.99, 1046.5].forEach((frequency, index) => {
      this.tone({
        frequency,
        duration: index === 3 ? 0.4 : 0.16,
        delay: index * 0.1,
        type: "triangle",
        volume: 0.11,
      });
    });
  }

  handoff() {
    this.tone({ frequency: 523.25, duration: 0.1, type: "sine", volume: 0.07 });
    this.tone({ frequency: 783.99, duration: 0.14, delay: 0.08, type: "sine", volume: 0.07 });
  }
}

export const sound = new SoundBoard();
