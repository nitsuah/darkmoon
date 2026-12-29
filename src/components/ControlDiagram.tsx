import * as React from "react";

const TOUCH_CONTROLS = [
  ["move", "Move"],
  ["aim", "Look / aim"],
  ["fire", "Fire"],
  ["jump", "Jump ×2 = jetpack"],
  ["sprint", "Sprint (hold)"],
] as const;

const KEYS = [
  ["W A S D", "Move"],
  ["Q / E", "Strafe"],
  ["SHIFT", "Run"],
  ["SPACE", "Jump, again in the air for the jetpack"],
  ["Mouse", "Look (click the game to lock it)"],
  ["Click", "Fire"],
  ["R", "Reload"],
  ["1-5 / TAB", "Change weapon"],
  ["ESC", "Pause"],
] as const;

/** The controls as they sit on screen (touch), or a key map (desktop). */
const ControlDiagram: React.FC<{ touch: boolean }> = ({ touch }) =>
  touch ? (
    <div
      className="control-diagram"
      role="img"
      aria-label="Left side: move stick and sprint. Right side: look stick, fire and jump; double-tap jump for the jetpack."
    >
      {TOUCH_CONTROLS.map(([id, label]) => (
        <span key={id} className={`control-diagram-spot ${id}`}>
          {label}
        </span>
      ))}
    </div>
  ) : (
    <dl className="control-keys">
      {KEYS.map(([key, action]) => (
        <React.Fragment key={key}>
          <dt>
            <kbd>{key}</kbd>
          </dt>
          <dd>{action}</dd>
        </React.Fragment>
      ))}
    </dl>
  );

export default ControlDiagram;
