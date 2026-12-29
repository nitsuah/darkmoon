import * as React from "react";
import { useState, useEffect } from "react";
import "../styles/Tutorial.css";
import { Button } from "./21st.dev/Button";
import "../styles/Button.css";
import ControlDiagram from "./ControlDiagram";
import PracticeCard from "./PracticeCard";
import {
  isTouchDevice,
  useDialogFocus,
  useEscapeToClose,
} from "../lib/hooks/useDialog";
import { useMobileDetection } from "../lib/hooks/useMobileDetection";

const DONE_KEY = "darkmoon-tutorial-complete";
const STEP_KEY = "darkmoon-tutorial-step";
const STEP_COUNT = 5;

/** Where a tutorial left unfinished carries on from. */
const savedStep = () => {
  const step = Number(window.localStorage.getItem(STEP_KEY));
  return Number.isInteger(step) && step > 0 && step < STEP_COUNT ? step : 0;
};

interface TutorialProps {
  onComplete?: () => void;
}

const Tutorial: React.FC<TutorialProps> = ({ onComplete }) => {
  const [isVisible, setIsVisible] = useState(false);
  const [step, setStep] = useState(savedStep);
  const [isPracticing, setIsPracticing] = useState(false);

  const isTouch = isTouchDevice();
  // The on-screen controls are only drawn on small touch screens.
  const hasTouchControls = useMobileDetection();
  const dialogRef = useDialogFocus(isVisible);

  const goTo = (next: number) => {
    setStep(next);
    try {
      window.localStorage.setItem(STEP_KEY, String(next));
    } catch {
      // Full or blocked storage only loses the place to resume from.
    }
  };

  const handleComplete = () => {
    window.localStorage.setItem(DONE_KEY, "true");
    window.localStorage.removeItem(STEP_KEY);
    setIsVisible(false);
    onComplete?.();
  };

  // Esc skips the tutorial instead of opening Pause on top of it.
  useEscapeToClose(isVisible, () => handleComplete());
  useEscapeToClose(isPracticing, () => setIsPracticing(false));

  const startPractice = () => {
    handleComplete();
    setIsPracticing(true);
  };

  useEffect(() => {
    // Check if user has seen the tutorial
    const hasSeenTutorial = window.localStorage.getItem(DONE_KEY);
    if (!hasSeenTutorial) {
      setIsVisible(true);
    }
  }, []);

  const steps = [
    {
      title: "Welcome to DARKMOON",
      content:
        "Solo play against bots. Pick a mode from the Game Modes menu; Shooting Gallery is a good place to start.",
    },
    {
      title: "Movement Controls",
      diagram: true,
      content: isTouch
        ? "Left stick moves, hold Sprint to run. Tap Jump to jump and double-tap it for the jetpack."
        : "W/A/S/D move, Q and E strafe, SHIFT runs, SPACE jumps. Press SPACE again in the air for the jetpack.",
    },
    {
      title: "Camera Control",
      diagram: true,
      content: isTouch
        ? "Drag the right stick to look and aim. Tap Fire to shoot."
        : "Click the game to lock the mouse, then move it to look. Click to fire, R reloads, and 1 to 5, TAB or the scroll wheel swap weapons.",
    },
    {
      title: "Theme Toggle",
      content:
        "Open the utility menu (☰) for the light or dark theme, sound and graphics quality.",
    },
    {
      title: "Need Help?",
      content: isTouch
        ? "Open Controls from the Game Modes menu at any time. Have fun!"
        : "Press H for controls, hold I for scores, and press ESC to pause. Have fun!",
    },
  ];

  const handleNext = () => {
    if (step < steps.length - 1) {
      goTo(step + 1);
    } else {
      handleComplete();
    }
  };

  const handleSkip = () => {
    handleComplete();
  };

  if (isPracticing) {
    return (
      <PracticeCard touch={hasTouchControls} onDone={() => setIsPracticing(false)} />
    );
  }

  if (!isVisible) return null;

  const currentStep = steps[step];

  return (
    <div className="tutorial-overlay">
      <div
        className="tutorial-content"
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tutorial-title"
        tabIndex={-1}
      >
        <div className="tutorial-header">
          <h2 id="tutorial-title">{currentStep.title}</h2>
          <div className="tutorial-progress">
            Step {step + 1} of {steps.length}
          </div>
        </div>
        <div className="tutorial-body">
          <p>{currentStep.content}</p>
          {currentStep.diagram && <ControlDiagram touch={isTouch} />}
        </div>
        <div className="tutorial-footer">
          <Button
            onClick={handleSkip}
            variant="secondary"
            className="tutorial-button"
          >
            Skip Tutorial
          </Button>
          {step > 0 && (
            <Button
              onClick={() => goTo(step - 1)}
              variant="secondary"
              className="tutorial-button"
            >
              Back
            </Button>
          )}
          {step === steps.length - 1 && (
            <Button
              onClick={startPractice}
              variant="secondary"
              className="tutorial-button"
            >
              Practice first
            </Button>
          )}
          <Button
            onClick={handleNext}
            variant="primary"
            className="tutorial-button"
          >
            {step < steps.length - 1 ? "Next" : "Get Started"}
          </Button>
        </div>
      </div>
    </div>
  );
};

export default Tutorial;
