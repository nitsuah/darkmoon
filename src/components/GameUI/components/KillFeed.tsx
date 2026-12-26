import * as React from "react";
import { KillEvent } from "../../GameManager";
import { WEAPONS } from "../../combat/WeaponManager";

interface Props {
  kills: KillEvent[];
}

const KillFeed: React.FC<Props> = ({ kills }) => {
  if (kills.length === 0) return null;
  return (
    <div
      data-testid="kill-feed"
      style={{
        position: "fixed",
        bottom: "var(--mc-feed-bottom, 60px)",
        left: "var(--mc-feed-left, 10px)",
        fontFamily: "monospace",
        fontSize: "11px",
        pointerEvents: "none",
        zIndex: 999,
        // Touch layouts limit the box. Newest first from the bottom; an entry
        // that does not fit whole wraps into a second column, which is hidden.
        display: "var(--mc-feed-display, block)",
        flexDirection: "column-reverse",
        flexWrap: "wrap",
        alignContent: "flex-start",
        overflow: "hidden",
        width: "var(--mc-feed-max-width, auto)",
        maxHeight: "var(--mc-feed-max-height, none)",
      }}
    >
      {kills.map((k, i) => (
        <div
          key={`${k.killerId}-${k.targetId}-${k.timestamp}`}
          style={{
            backgroundColor: "rgba(0,0,0,0.7)",
            border: "1px solid rgba(255,255,255,0.15)",
            borderRadius: "3px",
            padding: "2px 6px",
            marginBottom: "2px",
            flexShrink: 0,
            order: -i, // newest is placed first
            width: "var(--mc-feed-entry-width, auto)",
            boxSizing: "border-box",
            color: "#ffdd88",
          }}
        >
          {k.weaponId === "tag" ? (
            <>
              🏃 {k.killerName} <span style={{ color: "#aaaaaa" }}>tagged</span>{" "}
              {k.targetName}
            </>
          ) : (
            <>
              💀 {k.killerName}{" "}
              <span style={{ color: "#aaaaaa" }}>
                [{WEAPONS[k.weaponId]?.name ?? k.weaponId}]
              </span>{" "}
              → {k.targetName}
            </>
          )}
        </div>
      ))}
    </div>
  );
};

export default KillFeed;
