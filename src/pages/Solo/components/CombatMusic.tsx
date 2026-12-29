import { useEffect } from "react";
import { useFrame } from "@react-three/fiber";
import { getSoundManager } from "../../../components/SoundManager";

/**
 * Drives the combat music from match events: the player firing
 * ("weapon-fired") or being hit ("player-damaged"). Renders nothing.
 */
export default function CombatMusic() {
  useEffect(() => {
    const onCombat = () => getSoundManager().triggerCombatMusic();
    window.addEventListener("weapon-fired", onCombat);
    window.addEventListener("player-damaged", onCombat);
    return () => {
      window.removeEventListener("weapon-fired", onCombat);
      window.removeEventListener("player-damaged", onCombat);
      // Nothing would fade it out once the match is gone.
      getSoundManager().stopCombatMusic();
    };
  }, []);

  useFrame(() => getSoundManager().updateCombatMusic());

  return null;
}
