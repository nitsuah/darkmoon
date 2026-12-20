/**
 * SoundManager utilities - Handles all game audio
 *
 * @module server/modules/soundManager
 */

import SoundEngine from "./SoundEngine";
import { applyVolumes } from "../soundHelpers";
import { createOscillatorWithGain } from "../soundNodeFactory";
import * as soundEffects from "../soundEffects";
import { createBackgroundMusic } from "../musicLayers";
import { createLogger } from "../../lib/utils/logger";

const log = createLogger("SoundManager");

/**
 * Play walking sound effect
 */
export function playWalkSound(ctx: AudioContext, sfxGain: GainNode, volume: number) {
  if (!ctx || !sfxGain) return;
  try {
    soundEffects.playWalkSoundImpl(ctx, sfxGain, volume);
  } catch {
    // ignore
  }
}

/**
 * Play jump sound effect
 */
export function playJumpSound(ctx: AudioContext, sfxGain: GainNode, volume: number) {
  if (!ctx || !sfxGain) return;
  try {
    soundEffects.playJumpSoundImpl(ctx, sfxGain, volume);
  } catch {
    // ignore
  }
}

/**
 * Play landing sound effect
 */
export function playLandSound(ctx: AudioContext, sfxGain: GainNode, volume: number) {
  if (!ctx || !sfxGain) return;
  try {
    soundEffects.playLandSoundImpl(ctx, sfxGain, volume);
  } catch {
    // ignore
  }
}

/**
 * Play tag sound (when player tags another) - SUCCESS VERSION
 */
export function playTagSound(ctx: AudioContext, sfxGain: GainNode, volume: number) {
  if (!ctx || !sfxGain) return;
  try {
    soundEffects.playTagSoundImpl(ctx, sfxGain, volume);
  } catch {
    // ignore
  }
}

/**
 * Play tagged sound (when player gets tagged) - FAILURE VERSION
 */
export function playTaggedSound(ctx: AudioContext, sfxGain: GainNode, volume: number) {
  if (!ctx || !sfxGain) return;
  try {
    soundEffects.playTaggedSoundImpl(ctx, sfxGain, volume);
  } catch {
    // ignore
  }
}

/**
 * Play weapon fire sound (laser blaster discharge)
 */
export function playWeaponFireSound(ctx: AudioContext, sfxGain: GainNode, volume: number) {
  if (!ctx || !sfxGain) return;
  try {
    soundEffects.playWeaponFireSoundImpl(ctx, sfxGain, volume);
  } catch {
    // ignore
  }
}

/**
 * Play hit sound (projectile lands on a target)
 */
export function playHitSound(ctx: AudioContext, sfxGain: GainNode, volume: number) {
  if (!ctx || !sfxGain) return;
  try {
    soundEffects.playHitSoundImpl(ctx, sfxGain, volume);
  } catch {
    // ignore
  }
}

/**
 * Play jetpack activation sound (double-jump trigger)
 */
export function playJetpackActivateSound(ctx: AudioContext, sfxGain: GainNode, volume: number) {
  if (!ctx || !sfxGain) return;
  try {
    soundEffects.playJetpackActivateSoundImpl(ctx, sfxGain, volume);
  } catch {
    // ignore
  }
}

/**
 * Play jetpack thrust sound (sustained while holding space)
 * Returns the oscillator and gain node so they can be stopped
 */
export function playJetpackThrustSound(
  ctx: AudioContext,
  sfxGain: GainNode,
  volume: number
): {
  osc: OscillatorNode;
  gain: GainNode;
} | null {
  if (!ctx || !sfxGain) return null;
  try {
    return soundEffects.playJetpackThrustSoundImpl(
      ctx,
      sfxGain,
      volume
    );
  } catch {
    return null;
  }
}

/**
 * Stop jetpack thrust sound (called when space is released)
 */
export function stopJetpackThrustSound(
  thrustSound: {
    osc: OscillatorNode;
    gain: GainNode;
  } | null,
  ctx: AudioContext
) {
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
export function playRCSSound(
  ctx: AudioContext,
  sfxGain: GainNode,
  volume: number
) {
  if (!ctx || !sfxGain) return;

  try {
    const { osc, gain } = createOscillatorWithGain(ctx, "square", 150);

    // Short burst
    gain.gain.value = 0;
    gain.gain.linearRampToValueAtTime(
      volume * 0.25,
      ctx.currentTime + 0.01,
    );
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08);

    osc.connect(gain);
    gain.connect(sfxGain!);

    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.08);
  } catch {
    // Silently fail
  }
}

/**
 * Play sprint footstep sound (faster, higher pitch than walk)
 */
export function playSprintSound(
  ctx: AudioContext,
  sfxGain: GainNode,
  volume: number
) {
  if (!ctx || !sfxGain) return;

  try {
    const { osc, gain } = createOscillatorWithGain(
      ctx,
      "sine",
      120 + Math.floor(Math.random() * 30),
    );

    gain.gain.value = 0;
    gain.gain.linearRampToValueAtTime(
      volume * 0.35,
      ctx.currentTime + 0.01,
    );
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);

    osc.connect(gain);
    gain.connect(sfxGain!);

    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.12);
  } catch {
    // Silently fail
  }
}

/**
 * Play landing thud sound (scaled by velocity)
 */
export function playLandingSoundScaled(
  ctx: AudioContext,
  sfxGain: GainNode,
  volume: number,
  velocity: number
) {
  if (!ctx || !sfxGain) return;

  try {
    // Scale impact by velocity (clamp between 0.1 and 1.0)
    const impact = Math.min(1.0, Math.max(0.1, velocity * 2));

    const { osc, gain } = createOscillatorWithGain(ctx, "sine", 180);
    osc.frequency.setValueAtTime(180, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(40, ctx.currentTime + 0.2);

    gain.gain.value = 0;
    gain.gain.linearRampToValueAtTime(
      volume * 0.6 * impact,
      ctx.currentTime + 0.01,
    );
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.2);

    osc.connect(gain);
    gain.connect(sfxGain!);

    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.2);
  } catch {
    // Silently fail
  }
}

/**
 * Toggle mute
 */
export function toggleMute(
  ctx: AudioContext,
  sfxGain: GainNode,
  musicGain: GainNode,
  isMuted: boolean,
  sfxVolume: number,
  musicVolume: number
): boolean {
  const newIsMuted = !isMuted;

  sfxGain.gain.value = newIsMuted ? 0 : sfxVolume;
  musicGain.gain.value = newIsMuted ? 0 : musicVolume;

  return newIsMuted;
}

/**
 * Set master volume (0-1)
 */
export function setMasterVolume(volume: number) {
  // Volume should be handled in updateVolumes, not here
  // This is kept for backward compatibility
  return volume;
}

/**
 * Set music volume (0-1)
 */
export function setMusicVolume(volume: number) {
  // Volume should be handled in updateVolumes, not here
  // This is kept for backward compatibility
  return volume;
}

/**
 * Set SFX volume (0-1)
 */
export function setSfxVolume(volume: number) {
  // Volume should be handled in updateVolumes, not here
  // This is kept for backward compatibility
  return volume;
}

/**
 * Update volume levels for music and SFX
 */
export function updateVolumes(
  musicGain: GainNode | null,
  sfxGain: GainNode | null,
  musicVolume: number,
  sfxVolume: number,
  masterVolume: number,
  isMuted: boolean
) {
  if (musicGain && sfxGain) {
    const finalMusicVolume = isMuted ? 0 : musicVolume * masterVolume;
    const finalSfxVolume = isMuted ? 0 : sfxVolume * masterVolume;

    musicGain.gain.value = finalMusicVolume;
    sfxGain.gain.value = finalSfxVolume;
  }
}

/**
 * Get mute state
 */
export function getIsMuted(isMuted: boolean): boolean {
  return isMuted;
}

/**
 * Cleanup
 */
export function dispose() {
  // Cleanup handled in SoundManager.dispose()
}