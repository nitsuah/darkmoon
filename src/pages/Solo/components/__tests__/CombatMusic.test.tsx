import { render } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import CombatMusic from "../CombatMusic";

const sound = {
  triggerCombatMusic: vi.fn(),
  updateCombatMusic: vi.fn(),
  stopCombatMusic: vi.fn(),
};
let frame: () => void = () => {};

vi.mock("@react-three/fiber", () => ({
  useFrame: (callback: () => void) => {
    frame = callback;
  },
}));
vi.mock("../../../../components/SoundManager", () => ({
  getSoundManager: () => sound,
}));

describe("CombatMusic", () => {
  beforeEach(() => vi.clearAllMocks());

  it("starts on firing or being hit, updates each frame and stops on exit", () => {
    const { unmount } = render(<CombatMusic />);

    window.dispatchEvent(new window.Event("weapon-fired"));
    window.dispatchEvent(new window.Event("player-damaged"));
    expect(sound.triggerCombatMusic).toHaveBeenCalledTimes(2);

    frame();
    expect(sound.updateCombatMusic).toHaveBeenCalledTimes(1);

    unmount();
    expect(sound.stopCombatMusic).toHaveBeenCalledTimes(1);
    window.dispatchEvent(new window.Event("weapon-fired"));
    expect(sound.triggerCombatMusic).toHaveBeenCalledTimes(2);
  });
});
