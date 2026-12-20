import { createLogger } from "../../src/lib/utils/logger";

const logger = createLogger("soundManager");

/**
 * Manages all sound effects for the game
 * Provides unified audio playback with scaling for different sound types
 */
export class SoundManager {
  private soundMap: Map<string, HTMLAudioElement> = new Map();

  constructor() {
    this.setupDefaultSounds();
  }

  private setupDefaultSounds() {
    // Create default audio elements with proper cleanup
    const sounds = [
      "sprint",
      "rcs",
      "velocityScaledLanding",
      "jetpack",
      "thrust",
      "landing",
      "select",
    ];

    sounds.forEach((soundName) => {
      const audio = new Audio(`/sounds/${soundName}.mp3`);
      audio.preload = "auto";
      this.soundMap.set(soundName, audio);
      logger.info(`Initialized sound: ${soundName}`);
    });
  }

  /**
   * Plays a sound effect with optional scaling
   * @param soundName - The name of the sound effect (must match keys in soundMap)
   * @param scaleFactor - Optional factor to scale volume (0.0-1.0)
   */
  playSound(soundName: string, scaleFactor = 1.0) {
    const audio = this.soundMap.get(soundName);
    if (!audio) {
      logger.warn(`Attempted to play unknown sound: ${soundName}`);
      return;
    }

    // Reset audio if it's still playing from previous use
    audio.currentTime = 0;
    audio.volume = scaleFactor;

    try {
      audio.play().catch((error) => {
        logger.error(`Audio playback failed for ${soundName}:`, error);
      });
    } catch (error) {
      logger.error(`Error playing ${soundName}:`, error);
    }
  }

  /**
   * Plays landing sound with velocity-based scaling
   * @param velocity - Current velocity magnitude (0-100+ range)
   */
  playLandingSound(velocity: number) {
    const scaledFactor = Math.min(1.0, velocity / 100);
    this.playSound("landing", scaledFactor);
  }
}
