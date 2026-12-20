import { getSoundManager } from "../../server/modules/soundManager";

/**
 * SoundManager - Delegates all audio functionality to server/modules SoundManager
 * This file serves as a bridge between the client-side components and the server-side audio implementation
 */

export class SoundManager {
  private soundManager: any;

  constructor() {
    this.soundManager = getSoundManager();
  }

  playSound(soundName: string, scaleFactor = 1.0) {
    this.soundManager.playSound(soundName, scaleFactor);
  }

  playLandingSound(velocity: number) {
    this.soundManager.playLandingSound(velocity);
  }

  playJetpackSound(throttle: number) {
    this.soundManager.playJetpackSound(throttle);
  }

  playSprintSound(speed: number) {
    this.soundManager.playSprintSound(speed);
  }

  playRcsSound(rotationSpeed: number) {
    this.soundManager.playRcsSound(rotationSpeed);
  }

  playVelocityScaledLanding(velocity: number) {
    this.soundManager.playVelocityScaledLanding(velocity);
  }
}
