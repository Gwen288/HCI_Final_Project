import type { EnemySpriteKey } from '../data/gameData';

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  freq: number,
  durationMs: number,
  type: OscillatorType = 'sine',
  gainPeak = 0.06,
  delayMs = 0
): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const startTime = ctx.currentTime + delayMs / 1000;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, startTime);

  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.exponentialRampToValueAtTime(gainPeak, startTime + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + durationMs / 1000);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(startTime);
  osc.stop(startTime + durationMs / 1000 + 0.02);
}

export const audioFx = {
  step(enabled: boolean) {
    if (!enabled) return;
    playTone(180, 55, 'triangle', 0.025);
  },
  cellEarned(enabled: boolean) {
    if (!enabled) return;
    playTone(587.33, 120, 'sine', 0.05, 0);
    playTone(880, 180, 'sine', 0.05, 70);
  },
  slash(enabled: boolean) {
    if (!enabled) return;
    playTone(260, 90, 'sawtooth', 0.04, 0);
    playTone(140, 110, 'triangle', 0.04, 30);
  },
  knifeSlash(enabled: boolean) {
    if (!enabled) return;
    playTone(540, 55, 'triangle', 0.038, 0);
    playTone(340, 65, 'sawtooth', 0.032, 20);
  },
  bowDraw(enabled: boolean) {
    if (!enabled) return;
    playTone(190, 95, 'triangle', 0.022, 0);
    playTone(245, 90, 'sine', 0.02, 55);
  },
  bowRelease(enabled: boolean) {
    if (!enabled) return;
    playTone(460, 75, 'triangle', 0.045, 0);
    playTone(690, 90, 'sine', 0.032, 25);
  },
  magicCast(enabled: boolean) {
    if (!enabled) return;
    playTone(523.25, 110, 'sine', 0.04, 0);
    playTone(783.99, 130, 'triangle', 0.038, 45);
  },
  magicImpact(enabled: boolean, weight: 'light' | 'medium' | 'heavy' = 'medium') {
    if (!enabled) return;
    const base = weight === 'heavy' ? 320 : 420;
    playTone(base, 140, 'sine', 0.055, 0);
    playTone(base * 1.5, 130, 'triangle', 0.04, 25);
    playTone(125, 120, 'sawtooth', 0.04, 15);
  },
  staffBlunt(enabled: boolean, weight: 'light' | 'medium' | 'heavy' = 'medium') {
    if (!enabled) return;
    const freq = weight === 'heavy' ? 105 : 135;
    playTone(freq, 140, 'triangle', 0.06, 0);
    playTone(freq * 1.6, 80, 'sawtooth', 0.035, 15);
  },
  whoosh(enabled: boolean, heavy = false) {
    if (!enabled) return;
    playTone(heavy ? 190 : 320, heavy ? 130 : 85, 'sine', 0.035, 0);
    playTone(heavy ? 120 : 210, heavy ? 120 : 75, 'triangle', 0.025, 35);
  },
  impact(enabled: boolean, weight: 'light' | 'medium' | 'heavy' = 'medium') {
    if (!enabled) return;
    const baseFreq = weight === 'heavy' ? 95 : weight === 'medium' ? 140 : 190;
    const dur = weight === 'heavy' ? 170 : weight === 'medium' ? 120 : 85;
    playTone(baseFreq, dur, 'sawtooth', weight === 'heavy' ? 0.065 : 0.045, 0);
    playTone(baseFreq * 2.1, 70, 'triangle', 0.035, 15);
  },
  growl(enabled: boolean) {
    if (!enabled) return;
    playTone(115, 180, 'sawtooth', 0.045, 0);
    playTone(88, 220, 'sawtooth', 0.04, 90);
  },
  playerHit(enabled: boolean) {
    if (!enabled) return;
    playTone(150, 140, 'square', 0.04, 0);
    playTone(95, 160, 'sawtooth', 0.04, 45);
  },
  victory(enabled: boolean) {
    if (!enabled) return;
    playTone(523.25, 140, 'triangle', 0.06, 0);
    playTone(659.25, 140, 'triangle', 0.06, 100);
    playTone(783.99, 260, 'triangle', 0.07, 200);
  },
  defeat(enabled: boolean) {
    if (!enabled) return;
    playTone(311.13, 180, 'sawtooth', 0.04, 0);
    playTone(233.08, 280, 'sawtooth', 0.04, 150);
  },
  levelUp(enabled: boolean) {
    if (!enabled) return;
    playTone(440, 140, 'sine', 0.06, 0);
    playTone(554.37, 140, 'sine', 0.06, 90);
    playTone(659.25, 140, 'sine', 0.06, 180);
    playTone(880, 320, 'sine', 0.07, 270);
  },
  chestUnlock(enabled: boolean) {
    if (!enabled) return;
    playTone(523.25, 120, 'sine', 0.05, 0);
    playTone(783.99, 140, 'sine', 0.05, 80);
    playTone(1046.5, 240, 'triangle', 0.06, 170);
  },
  woodCrack(enabled: boolean) {
    if (!enabled) return;
    playTone(220, 75, 'square', 0.045, 0);
    playTone(145, 95, 'sawtooth', 0.04, 25);
  },
  woodBreak(enabled: boolean) {
    if (!enabled) return;
    playTone(130, 120, 'sawtooth', 0.055, 0);
    playTone(92, 160, 'triangle', 0.05, 40);
    playTone(260, 80, 'square', 0.025, 70);
  },
  stoneImpact(enabled: boolean) {
    if (!enabled) return;
    playTone(110, 130, 'sawtooth', 0.06, 0);
    playTone(390, 65, 'triangle', 0.04, 15);
  },
  stoneBreak(enabled: boolean) {
    if (!enabled) return;
    playTone(88, 170, 'sawtooth', 0.065, 0);
    playTone(176, 120, 'square', 0.04, 35);
    playTone(72, 200, 'triangle', 0.05, 85);
  },
  jumpTakeoff(enabled: boolean) {
    if (!enabled) return;
    playTone(240, 85, 'sine', 0.04, 0);
    playTone(380, 95, 'triangle', 0.035, 35);
  },
  landThud(enabled: boolean) {
    if (!enabled) return;
    playTone(115, 95, 'triangle', 0.05, 0);
  },
  leavesRustle(enabled: boolean) {
    if (!enabled) return;
    playTone(460, 70, 'triangle', 0.02, 0);
    playTone(540, 65, 'sine', 0.018, 35);
  },
  magicBarrier(enabled: boolean) {
    if (!enabled) return;
    playTone(520, 140, 'sine', 0.045, 0);
    playTone(780, 160, 'triangle', 0.045, 60);
    playTone(1040, 210, 'sine', 0.04, 120);
  },
  alertChime(enabled: boolean) {
    if (!enabled) return;
    playTone(587.33, 90, 'triangle', 0.045, 0);
    playTone(783.99, 130, 'sine', 0.04, 55);
  },
  bushRustle(enabled: boolean) {
    if (!enabled) return;
    playTone(320, 70, 'triangle', 0.025, 0);
    playTone(250, 85, 'sine', 0.022, 40);
  },
  suspensePulse(enabled: boolean) {
    if (!enabled) return;
    playTone(98, 90, 'sine', 0.04, 0);
    playTone(110, 80, 'triangle', 0.025, 130);
  },
  spottedShock(enabled: boolean) {
    if (!enabled) return;
    playTone(220, 140, 'sawtooth', 0.06, 0);
    playTone(622.25, 180, 'square', 0.055, 20);
    playTone(466.16, 240, 'sawtooth', 0.05, 110);
  },
  shadowVeil(enabled: boolean) {
    if (!enabled) return;
    playTone(311.13, 180, 'sine', 0.036, 0);
    playTone(233.08, 230, 'triangle', 0.034, 55);
    playTone(174.61, 290, 'sine', 0.03, 130);
  },
  playSpeechCue(speakerKind: VoiceSpeakerKind, enabled: boolean) {
    startSpeechCue(speakerKind, enabled);
  },
  stopSpeech() {
    stopActiveSpeech();
  },
};

export type VoiceSpeakerKind =
  | 'kaelen'
  | 'lyra'
  | 'orin'
  | EnemySpriteKey;

export interface VoiceSynthesisProfile {
  speaker: VoiceSpeakerKind;
  baseHz: number;
  pitchOffsets: number[];
  syllableMs: number;
  gapMs: number;
  wave: OscillatorType;
  harmonicWave: OscillatorType;
  harmonicRatio: number;
  gainPeak: number;
}

const VOICE_PROFILES: Record<VoiceSpeakerKind, VoiceSynthesisProfile> = {
  kaelen: {
    speaker: 'kaelen',
    baseHz: 258,
    pitchOffsets: [0, 26, -12, 18, -6],
    syllableMs: 115,
    gapMs: 42,
    wave: 'triangle',
    harmonicWave: 'sine',
    harmonicRatio: 1.5,
    gainPeak: 0.042,
  },
  lyra: {
    speaker: 'lyra',
    baseHz: 348,
    pitchOffsets: [0, 38, 18, 52, 14],
    syllableMs: 95,
    gapMs: 36,
    wave: 'sine',
    harmonicWave: 'triangle',
    harmonicRatio: 2.0,
    gainPeak: 0.038,
  },
  orin: {
    speaker: 'orin',
    baseHz: 192,
    pitchOffsets: [0, 14, -18, 8, -10],
    syllableMs: 135,
    gapMs: 48,
    wave: 'sine',
    harmonicWave: 'triangle',
    harmonicRatio: 1.5,
    gainPeak: 0.044,
  },
  owl: {
    speaker: 'owl',
    baseHz: 470,
    pitchOffsets: [0, -45, 32, -28],
    syllableMs: 145,
    gapMs: 55,
    wave: 'sine',
    harmonicWave: 'sine',
    harmonicRatio: 1.498,
    gainPeak: 0.036,
  },
  wolf: {
    speaker: 'wolf',
    baseHz: 114,
    pitchOffsets: [0, -16, 12, -24, -10],
    syllableMs: 125,
    gapMs: 40,
    wave: 'sawtooth',
    harmonicWave: 'triangle',
    harmonicRatio: 0.5,
    gainPeak: 0.036,
  },
  guardian: {
    speaker: 'guardian',
    baseHz: 88,
    pitchOffsets: [0, -8, 10, -14],
    syllableMs: 185,
    gapMs: 64,
    wave: 'triangle',
    harmonicWave: 'sine',
    harmonicRatio: 1.5,
    gainPeak: 0.052,
  },
  mushroom: {
    speaker: 'mushroom',
    baseHz: 515,
    pitchOffsets: [0, 65, -25, 85, 15],
    syllableMs: 82,
    gapMs: 38,
    wave: 'triangle',
    harmonicWave: 'sine',
    harmonicRatio: 2.0,
    gainPeak: 0.034,
  },
  spider: {
    speaker: 'spider',
    baseHz: 580,
    pitchOffsets: [0, 48, -32, 62, -18],
    syllableMs: 68,
    gapMs: 32,
    wave: 'square',
    harmonicWave: 'triangle',
    harmonicRatio: 1.75,
    gainPeak: 0.026,
  },
  vine_plant: {
    speaker: 'vine_plant',
    baseHz: 260,
    pitchOffsets: [0, -18, 28, -12, 16],
    syllableMs: 118,
    gapMs: 46,
    wave: 'triangle',
    harmonicWave: 'sine',
    harmonicRatio: 1.5,
    gainPeak: 0.034,
  },
  rune_beast: {
    speaker: 'rune_beast',
    baseHz: 102,
    pitchOffsets: [0, -14, 18, -22, -8],
    syllableMs: 140,
    gapMs: 48,
    wave: 'sawtooth',
    harmonicWave: 'triangle',
    harmonicRatio: 0.75,
    gainPeak: 0.038,
  },
  crystal_scorpion: {
    speaker: 'crystal_scorpion',
    baseHz: 640,
    pitchOffsets: [0, 74, -40, 92, 24],
    syllableMs: 74,
    gapMs: 34,
    wave: 'sine',
    harmonicWave: 'triangle',
    harmonicRatio: 2.25,
    gainPeak: 0.032,
  },
  fiery_boar: {
    speaker: 'fiery_boar',
    baseHz: 126,
    pitchOffsets: [0, 22, -18, 14, -26],
    syllableMs: 115,
    gapMs: 38,
    wave: 'sawtooth',
    harmonicWave: 'triangle',
    harmonicRatio: 0.5,
    gainPeak: 0.04,
  },
  flame_drake: {
    speaker: 'flame_drake',
    baseHz: 142,
    pitchOffsets: [0, 34, -12, 46, -20],
    syllableMs: 155,
    gapMs: 52,
    wave: 'sawtooth',
    harmonicWave: 'sine',
    harmonicRatio: 1.498,
    gainPeak: 0.04,
  },
  hooded_wraith: {
    speaker: 'hooded_wraith',
    baseHz: 335,
    pitchOffsets: [0, -28, 16, -42, -18],
    syllableMs: 165,
    gapMs: 60,
    wave: 'sine',
    harmonicWave: 'sine',
    harmonicRatio: 1.25,
    gainPeak: 0.032,
  },
  swamp_horror: {
    speaker: 'swamp_horror',
    baseHz: 78,
    pitchOffsets: [0, -10, 8, -16],
    syllableMs: 195,
    gapMs: 68,
    wave: 'triangle',
    harmonicWave: 'sawtooth',
    harmonicRatio: 0.5,
    gainPeak: 0.044,
  },
  lavender_stag: {
    speaker: 'lavender_stag',
    baseHz: 390,
    pitchOffsets: [0, 26, -14, 38, -8],
    syllableMs: 148,
    gapMs: 54,
    wave: 'sine',
    harmonicWave: 'triangle',
    harmonicRatio: 1.498,
    gainPeak: 0.034,
  },
  serpent_dragon: {
    speaker: 'serpent_dragon',
    baseHz: 168,
    pitchOffsets: [0, -22, 30, -16, 24],
    syllableMs: 138,
    gapMs: 46,
    wave: 'sawtooth',
    harmonicWave: 'sine',
    harmonicRatio: 1.33,
    gainPeak: 0.038,
  },
};

export function getVoiceProfile(speaker: VoiceSpeakerKind): VoiceSynthesisProfile {
  return VOICE_PROFILES[speaker];
}

let activeSpeechSessionId = 0;
let currentSpeechSpeaker: VoiceSpeakerKind | null = null;
const activeSpeechTimers = new Set<ReturnType<typeof setTimeout>>();
const activeSpeechCleanups = new Set<() => void>();

function stopActiveSpeech(): void {
  activeSpeechSessionId += 1;
  currentSpeechSpeaker = null;
  activeSpeechTimers.forEach((id) => clearTimeout(id));
  activeSpeechTimers.clear();
  activeSpeechCleanups.forEach((cleanup) => {
    try {
      cleanup();
    } catch {
      // ignore already-stopped oscillator nodes
    }
  });
  activeSpeechCleanups.clear();
}

function startSpeechCue(speaker: VoiceSpeakerKind, enabled: boolean): void {
  // Always halt any ongoing speech cue immediately so voices never overlap
  stopActiveSpeech();
  if (!enabled) return;

  const sessionId = activeSpeechSessionId;
  currentSpeechSpeaker = speaker;
  const profile = VOICE_PROFILES[speaker];
  const ctx = getAudioContext();

  const totalStepMs = profile.syllableMs + profile.gapMs;
  const totalCueDurationMs = profile.pitchOffsets.length * totalStepMs + 60;

  if (!ctx) {
    // Headless/non-WebAudio fallback timer still tracks active speaker cleanly for state guards
    const endTimer = setTimeout(() => {
      activeSpeechTimers.delete(endTimer);
      if (activeSpeechSessionId === sessionId) {
        currentSpeechSpeaker = null;
      }
    }, totalCueDurationMs);
    activeSpeechTimers.add(endTimer);
    return;
  }

  profile.pitchOffsets.forEach((offsetHz, index) => {
    const startDelayMs = index * totalStepMs;
    const timer = setTimeout(() => {
      activeSpeechTimers.delete(timer);
      if (activeSpeechSessionId !== sessionId) return;

      const nowTime = ctx.currentTime;
      const durSec = profile.syllableMs / 1000;
      const primaryFreq = Math.max(48, profile.baseHz + offsetHz);

      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();

      osc1.type = profile.wave;
      osc1.frequency.setValueAtTime(primaryFreq, nowTime);
      osc1.frequency.exponentialRampToValueAtTime(
        Math.max(45, primaryFreq * (index % 2 === 0 ? 1.045 : 0.965)),
        nowTime + durSec
      );

      osc2.type = profile.harmonicWave;
      osc2.frequency.setValueAtTime(primaryFreq * profile.harmonicRatio, nowTime);

      gain.gain.setValueAtTime(0.0001, nowTime);
      gain.gain.exponentialRampToValueAtTime(profile.gainPeak, nowTime + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, nowTime + durSec);

      const harmonicGain = ctx.createGain();
      harmonicGain.gain.setValueAtTime(0.32, nowTime);

      osc1.connect(gain);
      osc2.connect(harmonicGain);
      harmonicGain.connect(gain);
      gain.connect(ctx.destination);

      const cleanupNode = () => {
        try {
          const stopAt = ctx.currentTime + 0.025;
          gain.gain.cancelScheduledValues(ctx.currentTime);
          gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), ctx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.0001, stopAt);
          osc1.stop(stopAt + 0.01);
          osc2.stop(stopAt + 0.01);
        } catch {
          // already stopped
        }
      };

      activeSpeechCleanups.add(cleanupNode);
      osc1.onended = () => {
        activeSpeechCleanups.delete(cleanupNode);
      };

      osc1.start(nowTime);
      osc2.start(nowTime);
      osc1.stop(nowTime + durSec + 0.02);
      osc2.stop(nowTime + durSec + 0.02);
    }, startDelayMs);

    activeSpeechTimers.add(timer);
  });

  const endTimer = setTimeout(() => {
    activeSpeechTimers.delete(endTimer);
    if (activeSpeechSessionId === sessionId) {
      currentSpeechSpeaker = null;
    }
  }, totalCueDurationMs);
  activeSpeechTimers.add(endTimer);
}

export function getSpeechAudioDebugState(): {
  activeSpeaker: VoiceSpeakerKind | null;
  pendingTimerCount: number;
  activeNodeCount: number;
  sessionId: number;
} {
  return {
    activeSpeaker: currentSpeechSpeaker,
    pendingTimerCount: activeSpeechTimers.size,
    activeNodeCount: activeSpeechCleanups.size,
    sessionId: activeSpeechSessionId,
  };
}
