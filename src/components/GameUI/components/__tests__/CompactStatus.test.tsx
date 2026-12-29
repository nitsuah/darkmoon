import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import CompactStatus from "../CompactStatus";
import type { GameState, Player } from "../../../GameManager";

const show = (
  state: Partial<GameState>,
  player: Partial<Player> = {},
  combo = 0,
) =>
  render(
    <CompactStatus
      gameState={{ scores: { me: 3 }, ...state } as GameState}
      currentPlayer={{ id: "me", ...player } as Player}
      itPlayer={{ id: "bot", name: "Bot1" } as Player}
      currentPlayerId="me"
      galleryCombo={combo}
      galleryMultiplier={2}
    />,
  );

describe("CompactStatus", () => {
  it("shows health, ammo and kills in deathmatch", () => {
    show(
      { mode: "deathmatch", killLimit: 10 },
      { health: 80, equippedWeaponId: "smg", currentAmmo: 12 },
    );
    expect(screen.getByText(/❤️ 80 🔫 12/)).toBeInTheDocument();
    expect(screen.getByText("💀 3 / 10")).toBeInTheDocument();
  });

  it("says who is IT in tag", () => {
    show({ mode: "tag" });
    expect(screen.getByText("Bot1 is IT")).toBeInTheDocument();
  });

  it("shows the CTF score and a carried flag", () => {
    show({
      mode: "ctf",
      scores: { a: 1, b: 2 },
      flags: [{ carrierId: "me" }] as GameState["flags"],
    });
    expect(screen.getByText("🔵 1 - 2 🔴")).toBeInTheDocument();
    expect(screen.getByText("🚩 RETURN IT")).toBeInTheDocument();
  });

  it("shows gallery points and combo, without health", () => {
    show({ mode: "shooting_gallery" }, { health: 100 }, 3);
    expect(screen.getByText("🎯 3 pts")).toBeInTheDocument();
    expect(screen.getByText("COMBO x2")).toBeInTheDocument();
    expect(screen.queryByText(/❤️/)).not.toBeInTheDocument();
  });
});
