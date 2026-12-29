/**
 * SoundManager - Handles all game audio
 * Uses Web Audio API for sound effects and background music
 */

/* eslint-disable no-undef */
import SoundEngine from "./SoundEngine";
import { applyVolumes } from "./soundHelpers";
import * as soundEffects from "./soundEffects";
import { createBackgroundMusic, createCombatMusic } from "./musicLayers";
import { createLogger } from "../lib/utils/logger";

const log = createLogger("SoundManager");

const COMBAT_FADE_IN_S = 1.5;
const COMBAT_IDLE_S = 3;
const COMBAT_FADE_OUT_S = 4;

// Ramp from wherever the gain is now, dropping any ramp still in progress.
const rampGain = (
  gain: GainNode["gain"],
  target: number,
  ctx: AudioContext,
  seconds: number,
) => {
  const now = ctx.currentTime;
  const current = gain.value;
  gain.cancelScheduledValues(now);
  gain.setValueAtTime(current, now);
  gain.linearRampToValueAtTime(target, now + seconds);
};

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
  private combatMusic: ReturnType<typeof createCombatMusic> | null = null;
  private inCombat: boolean = false;
  private lastCombatEventAt: number = 0;

  constructor() {
    // Initialize audio context on first user interaction
    if (typeof window !== "undefined") {
      this.initAudioContext();
      this.engine = new SoundEngine();
      this.engine.init();
    }
  }

  // Prefer engine-managed audio objects when available (engine.init creates them)
  private getAudioContext(): AudioContext | null {
    return this.engine?.audioContext ?? this.audioContext;
  }

  private getMusicGain(): GainNode | null {
    return this.engine?.musicGain ?? this.musicGain;
  }

  private getSfxGain(): GainNode | null {
    return this.engine?.sfxGain ?? this.sfxGain;
  }

  private initAudioContext() {
    try {
      // Check if AudioContext is available (won't be in test environment)
      if (
        typeof window === "undefined" ||
        (!window.AudioContext &&
          !(window as Window & { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext)
      ) {
        return;
      }

      const WindowWithAudio = window as Window & {
        webkitAudioContext?: typeof AudioContext;
      };
      this.audioContext = new (
        window.AudioContext || WindowWithAudio.webkitAudioContext!
      )();

      // Create gain nodes for volume control
      this.musicGain = this.audioContext.createGain();
      this.musicGain.gain.value = this.musicVolume;
      this.musicGain.connect(this.audioContext.destination);

      this.sfxGain = this.audioContext.createGain();
      this.sfxGain.gain.value = this.sfxVolume;
      this.sfxGain.connect(this.audioContext.destination);
    } catch (error) {
      log.error("Failed to initialize audio context:", error);
    }
  }

  /**
   * Ensure audio context is running (required after user interaction on some browsers)
   */
  public async resumeAudioContext() {
    const ctx = this.getAudioContext();
    if (ctx && ctx.state === "suspended") await ctx.resume();
  }

  /**
   * Start background music (ambient space-themed procedural music)
   */
  public startBackgroundMusic() {
    const ctx = this.getAudioContext();
    const musicGain = this.getMusicGain();
    if (!ctx || !musicGain || this.isMusicPlaying || this.isMuted) return;

    try {
      this.resumeAudioContext();

      // Use helper to build music layers and get oscillators
      const { masterGain, oscillators } = createBackgroundMusic(
        ctx,
        musicGain!,
      );

      // Start oscillators
      oscillators.forEach((osc) => osc.start());

      // Fade in music
      masterGain.gain.setValueAtTime(0, ctx.currentTime);
      masterGain.gain.linearRampToValueAtTime(1.0, ctx.currentTime + 5.0);

      // Store reference to first oscillator and the oscillator list
      this.backgroundMusic = oscillators[0] ?? null;
      this.backgroundOscillators = oscillators;
      this.isMusicPlaying = true;
    } catch (error) {
      console.error("Failed to start background music:", error);
    }
  }

  /**
   * Stop background music (with fade out)
   */
  public stopBackgroundMusic() {
    this.stopCombatMusic();
    const ctx = this.getAudioContext();
    const musicGain = this.getMusicGain();
    if (this.backgroundOscillators && ctx && musicGain) {
      try {
        // Fade out over 4 seconds - increased from 2s for smoother end
        const fadeOutTime = 4.0;
        musicGain.gain.linearRampToValueAtTime(
          0,
          ctx.currentTime + fadeOutTime,
        );

        // Stop after fade completes
        setTimeout(() => {
          // Stop all created oscillators
          if (this.backgroundOscillators) {
            this.backgroundOscillators.forEach((osc) => {
              try {
                osc.stop();
              } catch {
                // ignore
              }
            });
            this.backgroundOscillators = null;
          }
          this.backgroundMusic = null;
          this.isMusicPlaying = false;

          // Restore music gain for next time
          if (this.musicGain && !this.isMuted) {
            this.musicGain.gain.value = this.musicVolume;
          }
        }, fadeOutTime * 1000);
      } catch (error) {
        console.error("Error stopping music:", error);
      }
    }
  }

  /**
   * Note a combat event (the player fired or was hit): fade the combat layer
   * in, or keep it playing.
   */
  public triggerCombatMusic() {
    const ctx = this.getAudioContext();
    const musicGain = this.getMusicGain();
    if (!ctx || !musicGain || this.isMuted) return;

    try {
      this.resumeAudioContext();
      this.lastCombatEventAt = ctx.currentTime;
      if (!this.combatMusic) {
        // The engine's music bus starts at full gain: set the music volume.
        musicGain.gain.value = this.musicVolume;
        this.combatMusic = createCombatMusic(ctx, musicGain);
        this.combatMusic.oscillators.forEach((osc) => osc.start());
      }
      if (!this.inCombat) {
        rampGain(this.combatMusic.masterGain.gain, 1, ctx, COMBAT_FADE_IN_S);
        this.inCombat = true;
      }
    } catch (error) {
      log.error("Failed to start combat music:", error);
    }
  }

  /**
   * Call every frame: fades the combat layer out once combat has gone quiet.
   */
  public updateCombatMusic() {
    const ctx = this.getAudioContext();
    if (!ctx || !this.combatMusic || !this.inCombat) return;
    if (ctx.currentTime - this.lastCombatEventAt < COMBAT_IDLE_S) return;

    rampGain(this.combatMusic.masterGain.gain, 0, ctx, COMBAT_FADE_OUT_S);
    this.inCombat = false;
  }

  /** Fade the combat layer out for good, e.g. when the match is left. */
  public stopCombatMusic() {
    const ctx = this.getAudioContext();
    if (!ctx || !this.combatMusic) return;

    const { masterGain, oscillators } = this.combatMusic;
    this.combatMusic = null;
    this.inCombat = false;
    try {
      rampGain(masterGain.gain, 0, ctx, COMBAT_FADE_OUT_S);
      oscillators.forEach((osc) =>
        osc.stop(ctx.currentTime + COMBAT_FADE_OUT_S),
      );
    } catch (error) {
      log.error("Failed to stop combat music:", error);
    }
  }

  /**
   * Play walking sound effect
   */
  public playWalkSound() {
    const ctx = this.getAudioContext();
    const sfxGain = this.getSfxGain();
    if (!ctx || !sfxGain || this.isMuted) return;
    try {
      this.resumeAudioContext();
      soundEffects.playWalkSoundImpl(ctx, sfxGain, this.sfxVolume);
    } catch {
      // ignore
    }
  }

  /**
   * Play jump sound effect
   */
  public playJumpSound() {
    const ctx = this.getAudioContext();
    const sfxGain = this.getSfxGain();
    if (!ctx || !sfxGain || this.isMuted) return;
    try {
      this.resumeAudioContext();
      soundEffects.playJumpSoundImpl(ctx, sfxGain, this.sfxVolume);
    } catch {
      // ignore
    }
  }

  /**
   * Play landing sound effect
   */
  public playLandSound() {
    const ctx = this.getAudioContext();
    const sfxGain = this.getSfxGain();
    if (!ctx || !sfxGain || this.isMuted) return;
    try {
      this.resumeAudioContext();
      soundEffects.playLandSoundImpl(ctx, sfxGain, this.sfxVolume);
    } catch {
      // ignore
    }
  }

  /**
   * Play tag sound (when player tags another) - SUCCESS VERSION
   */
  public playTagSound() {
    const ctx = this.getAudioContext();
    const sfxGain = this.getSfxGain();
    if (!ctx || !sfxGain || this.isMuted) return;
    try {
      this.resumeAudioContext();
      soundEffects.playTagSoundImpl(ctx, sfxGain, this.sfxVolume);
    } catch {
      // ignore
    }
  }

  /**
   * Play tagged sound (when player gets tagged) - FAILURE VERSION
   */
  public playTaggedSound() {
    const ctx = this.getAudioContext();
    const sfxGain = this.getSfxGain();
    if (!ctx || !sfxGain || this.isMuted) return;
    try {
      this.resumeAudioContext();
      soundEffects.playTaggedSoundImpl(ctx, sfxGain, this.sfxVolume);
    } catch {
      // ignore
    }
  }

  /**
   * Play weapon fire sound (laser blaster discharge)
   */
  public playWeaponFireSound() {
    const ctx = this.getAudioContext();
    const sfxGain = this.getSfxGain();
    if (!ctx || !sfxGain || this.isMuted) return;
    try {
      this.resumeAudioContext();
      soundEffects.playWeaponFireSoundImpl(ctx, sfxGain, this.sfxVolume);
    } catch {
      // ignore
    }
  }

  /**
   * Play hit sound (projectile lands on a target)
   */
  public playHitSound() {
    const ctx = this.getAudioContext();
    const sfxGain = this.getSfxGain();
    if (!ctx || !sfxGain || this.isMuted) return;
    try {
      this.resumeAudioContext();
      soundEffects.playHitSoundImpl(ctx, sfxGain, this.sfxVolume);
    } catch {
      // ignore
    }
  }

  /**
   * Play jetpack activation sound (double-jump trigger)
   */
  public playJetpackActivateSound() {
    const ctx = this.getAudioContext();
    const sfxGain = this.getSfxGain();
    if (!ctx || !sfxGain || this.isMuted) return;
    try {
      this.resumeAudioContext();
      soundEffects.playJetpackActivateSoundImpl(ctx, sfxGain, this.sfxVolume);
    } catch {
      // ignore
    }
  }

  /**
   * Play jetpack thrust sound (sustained while holding space)
   * Returns the oscillator and gain node so they can be stopped
   */
  public playJetpackThrustSound(): {
    osc: OscillatorNode;
    gain: GainNode;
  } | null {
    const ctx = this.getAudioContext();
    const sfxGain = this.getSfxGain();
    if (!ctx || !sfxGain || this.isMuted) return null;
    try {
      this.resumeAudioContext();
      return soundEffects.playJetpackThrustSoundImpl(
        ctx,
        sfxGain,
        this.sfxVolume,
      );
    } catch {
      return null;
    }
  }

  /**
   * Stop jetpack thrust sound (called when space is released)
   */
  public stopJetpackThrustSound(
    thrustSound: {
      osc: OscillatorNode;
      gain: GainNode;
    } | null,
  ) {
    const ctx = this.getAudioContext();
    if (!thrustSound || !ctx) return;
    try {
      soundEffects.stopJetpackThrustSoundImpl(thrustSound, ctx);
    } catch {
      // ignore
    }
  }

  /**
   * Play RCS jet burst sound
   */
  public playRCSSound() {
    const ctx = this.getAudioContext();
    const sfxGain = this.getSfxGain();
    if (!ctx || !sfxGain || this.isMuted) return;

    try {
      this.resumeAudioContext();
      soundEffects.playRCSSoundImpl(ctx, sfxGain, this.sfxVolume);
    } catch {
      // Silently fail
    }
  }

  /**
   * Play sprint footstep sound (faster, higher pitch than walk)
   */
  public playSprintSound() {
    const ctx = this.getAudioContext();
    const sfxGain = this.getSfxGain();
    if (!ctx || !sfxGain || this.isMuted) return;

    try {
      this.resumeAudioContext();
      soundEffects.playSprintSoundImpl(ctx, sfxGain, this.sfxVolume);
    } catch {
      // Silently fail
    }
  }

  /**
   * Play landing thud sound (scaled by velocity)
   */
  public playLandingSoundScaled(velocity: number) {
    const ctx = this.getAudioContext();
    const sfxGain = this.getSfxGain();
    if (!ctx || !sfxGain || this.isMuted) return;

    try {
      this.resumeAudioContext();
      soundEffects.playLandingSoundScaledImpl(
        ctx,
        sfxGain,
        this.sfxVolume,
        velocity,
      );
    } catch {
      // Silently fail
    }
  }

  /**
   * Toggle mute
   */
  public toggleMute() {
    this.isMuted = !this.isMuted;

    const sfxGain = this.getSfxGain();
    const musicGain = this.getMusicGain();
    if (sfxGain && musicGain) {
      sfxGain.gain.value = this.isMuted ? 0 : this.sfxVolume;
      musicGain.gain.value = this.isMuted ? 0 : this.musicVolume;
    }

    return this.isMuted;
  }

  /**
   * Set master volume (0-1)
   */
  public setMasterVolume(volume: number) {
    this.masterVolume = Math.max(0, Math.min(1, volume));
    this.updateVolumes();
  }

  /**
   * Set music volume (0-1)
   */
  public setMusicVolume(volume: number) {
    this.musicVolume = Math.max(0, Math.min(1, volume));
    this.updateVolumes();
  }

  /**
   * Set SFX volume (0-1)
   */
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

  /**
   * Get mute state
   */
  public getIsMuted(): boolean {
    return this.isMuted;
  }

  /**
   * Cleanup
   */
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
