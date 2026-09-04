/**
 * Som sintetizado, sem arquivo de audio no repositorio.
 *
 * Osciladores curtos bastam para o feedback que o jogo precisa: carta, ficha
 * e acusacao. A politica de autoplay exige um gesto do usuario, entao o
 * contexto so nasce no primeiro clique.
 */

const MUTE_KEY = "cardgame:muted";

export type Sfx = "card" | "chip" | "challenge" | "reveal" | "win";

export class Audio {
  private context: AudioContext | null = null;
  private muted = readMuted();

  /** Chamado no primeiro gesto do usuario. */
  unlock(): void {
    if (this.context) return;

    try {
      this.context = new AudioContext();
    } catch {
      // Sem audio disponivel: o jogo segue funcionando em silencio.
      this.context = null;
    }
  }

  get isMuted(): boolean {
    return this.muted;
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    writeMuted(this.muted);
    return this.muted;
  }

  play(sound: Sfx): void {
    if (this.muted || !this.context) return;

    switch (sound) {
      case "card":
        return this.blip(320, 0.06, "triangle", 0.16);
      case "chip":
        return this.sweep(660, 180, 0.28, 0.2);
      case "challenge":
        return this.chord([180, 214], 0.35, 0.22);
      case "reveal":
        return this.sweep(240, 700, 0.3, 0.18);
      case "win":
        return this.chord([392, 523, 659], 0.7, 0.18);
    }
  }

  private blip(freq: number, duration: number, type: OscillatorType, gain: number): void {
    const context = this.context;
    if (!context) return;

    const osc = context.createOscillator();
    const amp = context.createGain();

    osc.type = type;
    osc.frequency.value = freq;
    amp.gain.setValueAtTime(gain, context.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + duration);

    osc.connect(amp).connect(context.destination);
    osc.start();
    osc.stop(context.currentTime + duration);
  }

  private sweep(from: number, to: number, duration: number, gain: number): void {
    const context = this.context;
    if (!context) return;

    const osc = context.createOscillator();
    const amp = context.createGain();

    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(from, context.currentTime);
    osc.frequency.exponentialRampToValueAtTime(to, context.currentTime + duration);
    amp.gain.setValueAtTime(gain, context.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + duration);

    osc.connect(amp).connect(context.destination);
    osc.start();
    osc.stop(context.currentTime + duration);
  }

  private chord(freqs: readonly number[], duration: number, gain: number): void {
    for (const freq of freqs) this.blip(freq, duration, "square", gain / freqs.length);
  }
}

function readMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === "1";
  } catch {
    return false;
  }
}

function writeMuted(muted: boolean): void {
  try {
    localStorage.setItem(MUTE_KEY, muted ? "1" : "0");
  } catch {
    // Modo privativo ou storage bloqueado: a preferencia so nao persiste.
  }
}
