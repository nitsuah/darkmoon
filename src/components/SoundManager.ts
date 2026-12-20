/**
 * SoundManager - Handles all game audio
 *
 * @module src/components/SoundManager
 */

import SoundEngine from "./SoundEngine";
import { applyVolumes } from "./soundHelpers";
import { createOscillatorWithGain } from "./soundNodeFactory";
import { createBackgroundMusic } from "./musicLayers";
import { createLogger } from "../lib/utils/logger";
import {
  playWalkSound,
  playJumpSound,
  playLandSound,
  playTagSound,
  playWeaponFireSound,
  playHitSound,
  playJetpackActivateSound,
  playJetpackThrustSound,
  playSprintSound,
  playLandingSoundScaled,
  toggleMute,
  updateVolumes,
  getIsMuted,
  dispose
} from '../../server/modules/soundManager';

const log = createLogger("SoundManager");

/**
 * Secure random utility game mechanics (non-cryptographic).
 * Uses crypto.getRandomValues() to avoid CodeQL insecure-randomness alerts.
 * These for gameplay randomness only, not security-sensitive operations.
 */
function secureRandom(): number {
  const array = new Uint32Array(1);
  crypto.getRandomValues(array);
  return array[0] / 0x100000000;
}

class SoundManager {
  private audioContext: AudioContext | null = null;
  private backgroundMusic: OscillatorNode | null = null;
  private backgroundOscillators: OscillatorNode[] | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private engine: SoundEngine | null = null;
  private isMuted: boolean = false;
  private isMusicPlaying: boolean = false;
  private masterVolume: number = 0.3;
  private musicVolume: number = 0.15;
  private sfxVolume: number = 0.2;

  constructor() {
    if (typeof window !== "undefined") {
      this.initAudioContext();
      this.engine = new SoundEngine();
      this.engine.init();
    }
  }

  private getAudioContext(): AudioContext | null {
    return this.engine?.audioContext ?? this.audioContext;
  }

  private getMusicGain(): GainNode | null {
    return this.engine?.musicGain ?? this.musicGain;
  }

  private getSfxGain(): GainNode | null {
    return this.sfxGain;
  }

  private initAudioContext() {
    const WindowWithAudio = window as Window & { webkitAudioContext?: typeof AudioContext };
    this.audioContext = new (window.AudioContext || WindowWithAudio.webkitAudioContext!)();

    this.musicGain = this.audioContext.createGain();
    this.musicGain.gain.value = this.musicVolume;
    this.musicGain.connect(this.audioContext.destination);

    this.sfxGain = this.audioContext.createGain();
    this.sfxGain.gain.value = this.sfxVolume;
    this.sfxGain.connect(this.audioContext.destination);
  }

  public async resumeAudioContext() {
    const ctx = this.getAudioContext();
    if (ctx && ctx.state === "suspended") await ctx.resume();
  }

  public startBackgroundMusic() {
    const ctx = this.getAudioContext();
    const musicGain = this.getMusicGain();
    if (!ctx || !musicGain || this.isMusicPlaying || this.isMuted) return;

    try {
      this.resumeAudioContext();
      const { masterGain, oscillators } = createBackgroundMusic(ctx, musicGain);
      oscillators.forEach(osc => osc.start());
      masterGain.gain.setValueAtTime(0, ctx.currentTime);
      masterGain.gain.linearRampToValueAtTime(1.0, ctx.currentTime + 5.0);
      this.backgroundMusic = oscillators[0] ?? null;
      this.backgroundOscillators = oscillators;
      this.isMusicPlaying = true;
    } catch {
      // ignore
    }
  }

  public playWalkSound() {
    const ctx = this.getAudioContext();
    const sfxGain = this.getSfxGain();
    if (!ctx || !sfxGain || this.isMuted) return;
    try {
      playWalkSound(ctx, sfxGain, this.sfxVolume);
    } catch {
      // ignore
    }
  }

  public playJumpSound() {
    const ctx = this.getAudioContext();
    const sfxGain = this.getSfxGain();
    if (!ctx || !sfxGain || this.isMuted) return;
    try {
      playJumpSound(ctx, sfxGain, this.sfxVolume);
    } catch {
      // ignore
    }
  }

  public playLandSound() {
    const ctx = this.getAudioContext();
    const sfxGain = this.getSfxGain();
    if (!ctx || !sfxGain || this.isMuted) return;
    try {
      playLandSound(ctx, sfxGain, this.sfxVolume);
    } catch {
      // ignore
    }
  }

  public playTagSound() {
    const ctx = this.getAudioContext();
    const sfxGain = this.getSfxGain();
    if (!ctx || !sfxGain || this.isMuted) return;
    try {
      playTagSound(ctx, sfxGain, this.sfxVolume);
    } catch {
      // ignore
    }
  }

  public playWeaponFireSound() {
    const ctx = this.getAudioContext();
    const sfxGain = this.getSfxGain();
    if (!ctx || !sfxGain || this.isMuted) return;
    try {
      playWeaponFireSound(ctx, sfxGain, this.sfxVolume);
    } catch {
      // ignore
    }
  }

  public playHitSound() {
    const ctx = this.getAudioContext();
    const sfxGain = this.getSfxGain();
    if (!ctx || !sfxGain || this.isMuted) return;
    try {
      playHitSound(ctx, sfxGain, this.sfxVolume);
    } catch {
      // ignore
    }
  }

  public playJetpackActivateSound() {
    const ctx = this.getAudioContext();
    const sfxGain = this.getSfxGain();
    if (!ctx || !sfxGain || this.isMuted) return;
    try {
      playJetpackActivateSound(ctx, sfxGain, this.sfxVolume);
    } catch {
      // ignore
    }
  }

  public playJetpackThrustSound(): { osc: OscillatorNode; gain: GainNode; } | null {
    const ctx = this.getAudioContext();
    const sfxGain = this.getSfxGain();
    if (!ctx || !sfxGain || this.isMuted) return null;
    try {
      return playJetpackThrustSoundImpl(ctx, sfxGain, this.sfxVolume);
    } catch {
      return null;
    }
  }

  public stopJetpackThrustSound(thrustSound: { osc: OscillatorNode; gain: GainNode; } | null, ctx: AudioContext) {
    if (!thrustSound || !ctx) return;
    try {
      stopJetpackThrustSoundImpl(thrustSound, ctx);
    } catch {
      // ignore
    }
  }

  public playSprintSound() {
    const ctx = this.getAudioContext();
    const sfxGain = this.getSfxGain();
    if (!ctx || !sfxGain || this.isMuted) return;
    try {
      playSprintSound(ctx, sfxGain, this.sfxVolume);
    } catch {
      // ignore
    }
  }

  public playLandingSoundScaled(velocity: number) {
    const ctx = this.getAudioContext();
    const sfxGain = this.getSfxGain();
    if (!ctx || !sfxGain || this.isMuted) return;
    try {
      playLandingSoundScaled(ctx, sfxGain, this.sfxVolume, velocity);
    } catch {
      // ignore
    }
  }

  public setMasterVolume(volume: number) {
    this.masterVolume = Math.max(0, Math.min(1, volume));
    this.updateVolumes();
  }

  public setMusicVolume(volume: number) {
    this.musicVolume = Math.max(0, Math.min(1, volume));
    this.updateVolumes();
  }

  public setSfxVolume(volume: number) {
    this.sfxVolume = Math.max(0, Math.min(1, volume));
    this.updateVolumes();
  }

  private updateVolumes() {
    applyVolumes(
      this.getMusicGain(),
      this.getSfxGain(),
      this.musicVolume,
      this.sfxVolume,
      this.masterVolume,
      this.isMuted,
    );
  }

  public getIsMuted(): boolean {
    return this.isMuted;
  }

  public dispose() {
    this.stopBackgroundMusic();
    if (this.audioContext) {
      this.audioContext.close();
      this.audioContext = null;
    }
  }
}

// Singleton instance
let soundManagerInstance: SoundManager | null = null;

export const getSoundManager = (): SoundManager => {
  if (!soundManagerInstance) {
    soundManagerInstance = new SoundManager();
  }
  return soundManagerInstance;
};

export default SoundManager;