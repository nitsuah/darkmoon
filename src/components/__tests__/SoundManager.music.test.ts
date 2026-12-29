import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// Create a minimal mock AudioContext and related nodes to observe start/stop and gain ramps

class MockOscillator {
  started = false;
  stopped = false;
  type: string = "sine";
  frequency = {
    value: 440,
    setValueAtTime: (_v: number, _t: number) => {
      void _v;
      void _t;
    },
    exponentialRampToValueAtTime: (_v: number, _t: number) => {
      void _v;
      void _t;
    },
  };
  start = vi.fn((t?: number) => {
    void t;
    this.started = true;
  });
  stop = vi.fn((t?: number) => {
    void t;
    this.stopped = true;
  });
  connect() {}
}

class MockGain {
  gain: {
    value: number;
    setValueAtTime: (v: number, t: number) => void;
    linearRampToValueAtTime: (v: number, t: number) => void;
    cancelScheduledValues: (t: number) => void;
    exponentialRampToValueAtTime: (v: number, t: number) => void;
  };
  constructor() {
    this.gain = {
      value: 1,
      setValueAtTime: (_v: number, _t: number) => {
        void _v;
        void _t;
      },
      linearRampToValueAtTime: (_v: number, _t: number) => {
        void _v;
        void _t;
      },
      exponentialRampToValueAtTime: (_v: number, _t: number) => {
        void _v;
        void _t;
      },
      cancelScheduledValues: (_t: number) => {
        void _t;
      },
    };
  }
  connect() {}
}

class MockBiquad {
  type = "lowpass";
  frequency = { value: 1000 };
  Q = { value: 1 };
  connect() {}
}

class MockAudioContext {
  destination = {};
  currentTime = 0;
  state: "closed" | "running" | "suspended" = "suspended";

  createGain() {
    return new MockGain();
  }

  createOscillator() {
    return new MockOscillator();
  }

  createBiquadFilter() {
    return new MockBiquad();
  }

  resume() {
    this.state = "running";
    return Promise.resolve();
  }

  close() {
    return Promise.resolve();
  }
}

type GlobalWithAudioContext = Record<string, unknown> & {
  window?: Record<string, unknown>;
};

let originalAudioContext: unknown;

beforeEach(() => {
  const globalWithAudioContext =
    globalThis as unknown as GlobalWithAudioContext;
  originalAudioContext = globalWithAudioContext.AudioContext;
  globalWithAudioContext.AudioContext = MockAudioContext;
  // Patch window for SoundManager browser checks
  if (!globalWithAudioContext.window) {
    globalWithAudioContext.window = {};
  }
  globalWithAudioContext.window.AudioContext = MockAudioContext;
  vi.useFakeTimers();
  vi.resetModules();
});

afterEach(() => {
  const globalWithAudioContext =
    globalThis as unknown as GlobalWithAudioContext;
  globalWithAudioContext.AudioContext = originalAudioContext;
  if (globalWithAudioContext.window) {
    delete globalWithAudioContext.window.AudioContext;
  }
  vi.useRealTimers();
});

describe("SoundManager background music lifecycle", () => {
  it("starts and stops background music with expected oscillator lifecycle", async () => {
    const mod = await import("../../components/SoundManager");
    const SoundManager = mod.default;

    const sm = new SoundManager();

    // start music
    sm.startBackgroundMusic();

    // internal flags should be set
    expect((sm as unknown as Record<string, unknown>).isMusicPlaying).toBe(
      true,
    );
    expect(
      (sm as unknown as Record<string, unknown>).backgroundMusic,
    ).not.toBeNull();

    // the created oscillators should have been started (we created many; check that at least one started)
    const osc = (sm as unknown as Record<string, unknown>).backgroundMusic as
      MockOscillator | undefined;
    expect(osc).toBeDefined();
    expect(osc!.started).toBe(true);

    // call stop and advance fake timers to simulate fade-out completion
    sm.stopBackgroundMusic();

    // fadeOutTime is 4s in implementation; advance timers
    vi.advanceTimersByTime(4500);

    // After timers, stop should have been invoked on the stored oscillator
    expect(osc!.stop).toHaveBeenCalled();
    expect((sm as unknown as Record<string, unknown>).isMusicPlaying).toBe(
      false,
    );
  });
});

describe("SoundManager combat music", () => {
  const setup = async () => {
    const { default: SoundManager } =
      await import("../../components/SoundManager");
    const sm = new SoundManager();
    const state = sm as unknown as {
      combatMusic: {
        masterGain: MockGain;
        oscillators: MockOscillator[];
      } | null;
      engine: { audioContext: MockAudioContext; musicGain: MockGain };
    };
    const ctx = state.engine.audioContext;
    return { sm, state, ctx };
  };

  it("fades in over 1.5s and fades out over 4s after 3s of quiet", async () => {
    const { sm, state, ctx } = await setup();
    sm.triggerCombatMusic();
    const layer = state.combatMusic!;
    const ramp = vi.spyOn(layer.masterGain.gain, "linearRampToValueAtTime");
    expect(layer.oscillators.every((osc) => osc.started)).toBe(true);

    ctx.currentTime = 2;
    sm.triggerCombatMusic(); // keeps it playing: no new ramp
    ctx.currentTime = 4.9;
    sm.updateCombatMusic();
    expect(ramp).not.toHaveBeenCalled();

    ctx.currentTime = 5;
    sm.updateCombatMusic();
    sm.updateCombatMusic();
    expect(ramp.mock.calls).toEqual([[0, 9]]);

    ctx.currentTime = 6;
    sm.triggerCombatMusic(); // fades back in on the same oscillators
    expect(ramp.mock.calls[1]).toEqual([1, 7.5]);
    expect(state.combatMusic).toBe(layer);
    expect(layer.oscillators[0].start).toHaveBeenCalledTimes(1);
  });

  it("stops its oscillators with the music, and stays silent when muted", async () => {
    const { sm, state } = await setup();
    sm.triggerCombatMusic();
    const { oscillators } = state.combatMusic!;
    sm.stopBackgroundMusic();
    expect(oscillators[0].stop).toHaveBeenCalledWith(4);
    expect(state.combatMusic).toBeNull();

    sm.toggleMute();
    sm.triggerCombatMusic();
    expect(state.combatMusic).toBeNull();
  });

  it("plays at the music volume and goes silent with mute", async () => {
    const { sm, state } = await setup();
    sm.triggerCombatMusic();
    const bus = state.engine.musicGain.gain;
    expect(bus.value).toBe(0.15);
    sm.toggleMute();
    expect(bus.value).toBe(0);
    sm.toggleMute();
    expect(bus.value).toBe(0.15);
  });
});
