import { renderHook, act } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import CollisionSystem from "../components/CollisionSystem";
import { GameState } from "../components/GameManager";
import { useBotAI, BotConfig } from "../components/characters/useBotAI";

// Mock @react-three/fiber's useFrame
vi.mock("@react-three/fiber", () => ({
  useFrame: vi.fn(),
}));

// Mock Date.now() for consistent time in tests
const MOCK_START_TIME = 1000000;
let mockNow = MOCK_START_TIME;
vi.spyOn(Date, "now").mockImplementation(() => mockNow);

describe("useBotAI", () => {
  let mockMeshRef: { current: THREE.Group };
  let mockTargetPositionRef: { current: [number, number, number] };
  let mockOnTagTarget: () => void;
  let mockOnFireAtTarget: () => void;
  let mockOnPositionUpdate: (position: [number, number, number]) => void;
  let mockCollisionSystem: { current: CollisionSystem | null };
  let mockGameState: GameState;
  let defaultBotConfig: BotConfig;
  let randomSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    mockNow = MOCK_START_TIME; // Reset time for each test
    mockMeshRef = { current: new THREE.Group() };
    mockMeshRef.current.position.set(0, 0, 0); // Default bot position
    mockTargetPositionRef = { current: [0, 0, 0] }; // Default target position
    mockOnTagTarget = vi.fn(() => undefined) as () => void;
    mockOnFireAtTarget = vi.fn(() => undefined) as () => void;
    mockOnPositionUpdate = vi.fn(() => undefined) as (
      position: [number, number, number],
    ) => void;
    mockCollisionSystem = {
      current: {
        checkCollision: vi.fn(
          (_curr: THREE.Vector3, next: THREE.Vector3) => next,
        ),
        checkPlayerCollision: vi.fn(() => false),
        checkProjectileHit: vi.fn(() => null),
        hasLineOfSight: vi.fn(() => true),
        resolveCollision: vi.fn((_, next) => next),
        initializeBoundaries: vi.fn(),
        boundaries: [],
        playerRadius: 0.25,
        projectileHitRadius: 0.6,
        getBoundaryGeometry: vi.fn(() => []),
      } as unknown as CollisionSystem,
    };
    mockGameState = {
      mode: "tag",
      isActive: true,
      timeRemaining: 60000,
      scores: {},
      flags: [],
      killFeed: [],
      players: new Map(),
    };
    defaultBotConfig = {
      botSpeed: 1,
      sprintSpeed: 2,
      fleeSpeed: 1, // FLEE_SPEED_MULTIPLIER (0.7) will be applied in the hook
      tagCooldown: 0,
      tagDistance: 0.5,
      pauseAfterTag: 1000,
      sprintDuration: 500,
      sprintCooldown: 2000,
      chaseRadius: 5,
      initialPosition: [0, 0, 0],
      label: "TestBot",
      missChance: 0, // Ensure no miss chance for predictable firing
      fireRange: 10, // Default fire range for tests
    };

    // Reset useFrame mock before each test
    (useFrame as ReturnType<typeof vi.fn>).mockClear();
    vi.clearAllMocks(); // Clear mocks for consistency
    randomSpy = vi.spyOn(Math, "random").mockReturnValue(0.5); // Default mock for Math.random
  });

  afterEach(() => {
    vi.clearAllMocks();
    randomSpy.mockRestore(); // Restore Math.random after each test
  });

  const advanceTime = (ms: number) => {
    mockNow += ms;
  };

  const simulateFrame = (delta: number = 0.016) => {
    const frameHandler = (useFrame as ReturnType<typeof vi.fn>).mock.calls[
      (useFrame as ReturnType<typeof vi.fn>).mock.calls.length - 1
    ][0];
    act(() => frameHandler(null, delta));
  };

  describe("Collision and Obstacle Avoidance", () => {
    it("should call checkCollision on movement", () => {
      mockMeshRef.current!.position.set(0, 0, 0);
      mockTargetPositionRef.current = [10, 0, 0];
      mockGameState.mode = "tag";
      mockGameState.isActive = true;

      renderHook(() =>
        useBotAI({
          targetPositionRef: mockTargetPositionRef,
          isPaused: false,
          isIt: true,
          targetIsIt: false,
          onTagTarget: mockOnTagTarget,
          onPositionUpdate: mockOnPositionUpdate,
          gameState: mockGameState,
          collisionSystem: mockCollisionSystem,
          config: defaultBotConfig,
          meshRef: mockMeshRef,
        }),
      );

      simulateFrame();
      expect(mockCollisionSystem.current?.checkCollision).toHaveBeenCalled();
    });

    it("should trigger obstacle avoidance if stuck", () => {
      mockMeshRef.current!.position.set(0, 0, 0);
      mockTargetPositionRef.current = [10, 0, 0];
      mockGameState.mode = "tag";
      mockGameState.isActive = true;

      // Mock checkCollision to always return the current position, simulating being stuck
      (
        mockCollisionSystem.current!.checkCollision as ReturnType<typeof vi.fn>
      ).mockImplementation((current) => current);

      renderHook(() =>
        useBotAI({
          targetPositionRef: mockTargetPositionRef,
          isPaused: false,
          isIt: true,
          targetIsIt: false,
          onTagTarget: mockOnTagTarget,
          onPositionUpdate: mockOnPositionUpdate,
          gameState: mockGameState,
          collisionSystem: mockCollisionSystem,
          config: { ...defaultBotConfig, botSpeed: 5 },
          meshRef: mockMeshRef,
        }),
      );

      const initialRotationY = mockMeshRef.current!.rotation.y;
      const initialPosition = mockMeshRef.current!.position.clone();

      // Simulate being stuck for multiple frames
      simulateFrame(0.1); // Stuck frame 1
      simulateFrame(0.1); // Stuck frame 2
      simulateFrame(0.1); // Stuck frame 3 - should trigger steering

      // Bot should have changed its rotation to steer around the obstacle
      expect(mockMeshRef.current!.rotation.y).not.toBeCloseTo(initialRotationY);

      // After steering, movement should attempt to resolve
      (
        mockCollisionSystem.current!.checkCollision as ReturnType<typeof vi.fn>
      ).mockImplementation(
        (_curr, next) => next, // Allow movement again
      );
      simulateFrame(0.1);
      expect(mockMeshRef.current!.position.x).not.toBeCloseTo(0); // Should have moved
    });
  });

  describe("Sprint Bursts", () => {
    it("IT bot should sprint periodically", () => {
      mockMeshRef.current!.position.set(0, 0, 0);
      mockTargetPositionRef.current = [10, 0, 0];
      mockGameState.mode = "tag";
      mockGameState.isActive = true;

      const { result } = renderHook(() =>
        useBotAI({
          targetPositionRef: mockTargetPositionRef,
          isPaused: false,
          isIt: true, // Bot is IT
          targetIsIt: false,
          onTagTarget: mockOnTagTarget,
          onPositionUpdate: mockOnPositionUpdate,
          gameState: mockGameState,
          collisionSystem: mockCollisionSystem,
          config: {
            ...defaultBotConfig,
            botSpeed: 1,
            sprintSpeed: 5,
            sprintDuration: 500,
            sprintCooldown: 1000,
          },
          meshRef: mockMeshRef,
        }),
      );

      // Sprint starts immediately (nextSprintTime=0)
      simulateFrame(0.016);
      expect(result.current.isSprinting.current).toBe(true);

      // Advance time past sprint duration (500ms) — sprint ends
      advanceTime(defaultBotConfig.sprintDuration + 1);
      simulateFrame(0.016);
      expect(result.current.isSprinting.current).toBe(false);

      // Advance time less than sprint cooldown
      advanceTime(400);
      simulateFrame(0.016);
      expect(result.current.isSprinting.current).toBe(false);

      // Advance time past sprint cooldown — sprint starts again
      advanceTime(601);
      simulateFrame(0.016);
      expect(result.current.isSprinting.current).toBe(true);
    });
  });
});
