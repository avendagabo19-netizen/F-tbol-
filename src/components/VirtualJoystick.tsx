import React, { useEffect, useRef } from "react";

interface VirtualJoystickProps {
  onChange: (dx: number, dy: number, autoSprint: boolean) => void;
  visible?: boolean;
}

const MAX_RADIUS = 48;
const SPRINT_THRESHOLD = 0.82;
const DEADZONE = 0.08;

/**
 * FC Mobile-style floating/dynamic multi-touch virtual joystick.
 * Uses direct DOM transforms (translate3d) and pointerId tracking so steering
 * never re-renders React, never smears on mobile GPUs, and never conflicts with
 * simultaneous button presses on the right side of the screen.
 */
export const VirtualJoystick: React.FC<VirtualJoystickProps> = ({
  onChange,
  visible = true,
}) => {
  const zoneRef = useRef<HTMLDivElement | null>(null);
  const baseRef = useRef<HTMLDivElement | null>(null);
  const knobRef = useRef<HTMLDivElement | null>(null);
  const arrowRef = useRef<HTMLDivElement | null>(null);
  const sprintRingRef = useRef<HTMLDivElement | null>(null);
  const labelRef = useRef<HTMLSpanElement | null>(null);

  const activePointerId = useRef<number | null>(null);
  const originRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const restingRef = useRef<{ x: number; y: number }>({ x: 84, y: 84 });
  const onChangeRef = useRef(onChange);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const applyVisual = (
    offsetX: number,
    offsetY: number,
    normLen: number,
    isSprint: boolean,
    isActive: boolean,
    baseX?: number,
    baseY?: number
  ) => {
    const base = baseRef.current;
    const knob = knobRef.current;
    const arrow = arrowRef.current;
    const sprintRing = sprintRingRef.current;
    const label = labelRef.current;

    if (base && baseX !== undefined && baseY !== undefined) {
      base.style.transform = `translate3d(${baseX}px, ${baseY}px, 0) translate(-50%, -50%)`;
    }
    if (base) {
      base.style.opacity = isActive ? "1" : "0.72";
    }
    if (knob) {
      knob.style.transform = `translate3d(${offsetX}px, ${offsetY}px, 0) scale(${
        isActive ? (isSprint ? 1.08 : 1.03) : 1
      })`;
      knob.style.borderColor = isSprint
        ? "rgba(251, 191, 36, 0.95)"
        : isActive
        ? "rgba(52, 211, 153, 0.95)"
        : "rgba(255, 255, 255, 0.55)";
      knob.style.background = isSprint
        ? "radial-gradient(circle at 35% 30%, #FDE68A 0%, #F59E0B 55%, #B45309 100%)"
        : isActive
        ? "radial-gradient(circle at 35% 30%, #A7F3D0 0%, #10B981 55%, #047857 100%)"
        : "radial-gradient(circle at 35% 30%, rgba(255,255,255,0.45) 0%, rgba(16,185,129,0.55) 70%, rgba(6,78,59,0.85) 100%)";
    }
    if (arrow) {
      if (isActive && normLen > DEADZONE) {
        const angleDeg = (Math.atan2(offsetY, offsetX) * 180) / Math.PI;
        arrow.style.opacity = "1";
        arrow.style.transform = `rotate(${angleDeg}deg)`;
      } else {
        arrow.style.opacity = "0";
      }
    }
    if (sprintRing) {
      sprintRing.style.opacity = isSprint ? "1" : "0";
      sprintRing.style.transform = isSprint ? "scale(1.06)" : "scale(0.96)";
    }
    if (label) {
      label.textContent = isSprint ? "SPRINT" : "";
      label.style.opacity = isSprint ? "1" : "0";
    }
  };

  useEffect(() => {
    if (!visible) return;
    const zone = zoneRef.current;
    if (!zone) return;

    const resetVisual = () => {
      const rect = zone.getBoundingClientRect();
      const restX = Math.min(96, Math.max(74, rect.width * 0.34));
      const restY = Math.max(78, rect.height - 138);
      restingRef.current = { x: restX, y: restY };
      applyVisual(0, 0, 0, false, false, restX, restY);
    };

    resetVisual();
    window.addEventListener("resize", resetVisual);

    const handlePointerDown = (e: PointerEvent) => {
      if (activePointerId.current !== null) return;
      if (e.button !== 0 && e.pointerType === "mouse") return;
      e.preventDefault();
      e.stopPropagation();

      activePointerId.current = e.pointerId;
      try {
        zone.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if capture is unsupported
      }

      const rect = zone.getBoundingClientRect();
      const localX = e.clientX - rect.left;
      const localY = e.clientY - rect.top;

      // Clamp dynamic origin so the full outer ring stays comfortably inside screen
      const pad = MAX_RADIUS + 18;
      const ox = Math.min(rect.width - pad, Math.max(pad, localX));
      const oy = Math.min(rect.height - pad, Math.max(pad, localY));

      originRef.current = { x: rect.left + ox, y: rect.top + oy };
      applyVisual(0, 0, 0, false, true, ox, oy);
      onChangeRef.current(0, 0, false);
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerId !== activePointerId.current) return;
      e.preventDefault();

      const rawX = e.clientX - originRef.current.x;
      const rawY = e.clientY - originRef.current.y;
      const dist = Math.hypot(rawX, rawY);

      let clampedX = rawX;
      let clampedY = rawY;
      if (dist > MAX_RADIUS) {
        const ratio = MAX_RADIUS / dist;
        clampedX = rawX * ratio;
        clampedY = rawY * ratio;
      }

      const normLen = Math.min(1, dist / MAX_RADIUS);
      const isSprint = normLen >= SPRINT_THRESHOLD;

      applyVisual(clampedX, clampedY, normLen, isSprint, true);

      if (normLen < DEADZONE) {
        onChangeRef.current(0, 0, false);
      } else {
        // Smooth progressive response curve (fine dribble control near center, full pace at edge)
        const scaled = (normLen - DEADZONE) / (1 - DEADZONE);
        const curved = Math.pow(scaled, 1.15);
        const inv = dist > 0.001 ? 1 / dist : 0;
        onChangeRef.current(rawX * inv * curved, rawY * inv * curved, isSprint);
      }
    };

    const handlePointerEnd = (e: PointerEvent) => {
      if (e.pointerId !== activePointerId.current) return;
      activePointerId.current = null;
      try {
        if (zone.hasPointerCapture(e.pointerId)) {
          zone.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore release errors
      }
      applyVisual(0, 0, 0, false, false, restingRef.current.x, restingRef.current.y);
      onChangeRef.current(0, 0, false);
    };

    zone.addEventListener("pointerdown", handlePointerDown);
    zone.addEventListener("pointermove", handlePointerMove);
    zone.addEventListener("pointerup", handlePointerEnd);
    zone.addEventListener("pointercancel", handlePointerEnd);

    return () => {
      window.removeEventListener("resize", resetVisual);
      zone.removeEventListener("pointerdown", handlePointerDown);
      zone.removeEventListener("pointermove", handlePointerMove);
      zone.removeEventListener("pointerup", handlePointerEnd);
      zone.removeEventListener("pointercancel", handlePointerEnd);
      onChangeRef.current(0, 0, false);
    };
  }, [visible]);

  if (!visible) return null;

  return (
    <div
      ref={zoneRef}
      aria-label="Joystick virtual"
      className="pointer-events-auto fixed left-0 bottom-0 top-20 w-[40vw] max-w-[300px] touch-none select-none z-20"
    >
      {/* Dynamic floating base positioned exclusively via translate3d */}
      <div
        ref={baseRef}
        className="absolute top-0 left-0 w-[124px] h-[124px] rounded-full flex items-center justify-center pointer-events-none"
        style={{
          background:
            "radial-gradient(circle, rgba(6,15,24,0.42) 0%, rgba(6,15,24,0.68) 72%, rgba(16,185,129,0.22) 100%)",
          border: "2px solid rgba(255,255,255,0.26)",
          transform: "translate3d(84px, 240px, 0) translate(-50%, -50%)",
          willChange: "transform, opacity",
        }}
      >
        {/* Outer Sprint Ring indicator */}
        <div
          ref={sprintRingRef}
          className="absolute -inset-2 rounded-full border-2 border-amber-400/90 opacity-0 transition-opacity duration-100 pointer-events-none"
        />

        {/* Subtle 8-way compass tick marks */}
        <svg
          className="absolute inset-0 w-full h-full pointer-events-none opacity-45"
          viewBox="0 0 120 120"
        >
          <circle
            cx="60"
            cy="60"
            r="46"
            fill="none"
            stroke="rgba(255,255,255,0.25)"
            strokeWidth="1"
            strokeDasharray="3 7"
          />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
            <line
              key={deg}
              x1="60"
              y1="6"
              x2="60"
              y2={deg % 90 === 0 ? "13" : "10"}
              stroke={deg % 90 === 0 ? "#34D399" : "rgba(255,255,255,0.6)"}
              strokeWidth={deg % 90 === 0 ? "2.4" : "1.5"}
              strokeLinecap="round"
              transform={`rotate(${deg} 60 60)`}
            />
          ))}
        </svg>

        {/* Directional indicator wedge pointing toward stick angle */}
        <div
          ref={arrowRef}
          className="absolute inset-0 pointer-events-none opacity-0"
          style={{ willChange: "transform, opacity" }}
        >
          <svg className="w-full h-full" viewBox="0 0 120 120">
            <polygon points="118,60 105,52 105,68" fill="#34D399" />
          </svg>
        </div>

        {/* Inner sprint label */}
        <span
          ref={labelRef}
          className="absolute -top-6 font-display text-[10px] font-extrabold tracking-widest text-amber-300 opacity-0 pointer-events-none"
        />

        {/* Thumb Knob */}
        <div
          ref={knobRef}
          className="w-[50px] h-[50px] rounded-full border-2 flex items-center justify-center pointer-events-none"
          style={{
            borderColor: "rgba(255,255,255,0.55)",
            background:
              "radial-gradient(circle at 35% 30%, rgba(255,255,255,0.45) 0%, rgba(16,185,129,0.55) 70%, rgba(6,78,59,0.85) 100%)",
            willChange: "transform",
          }}
        >
          <div className="w-4 h-4 rounded-full border border-white/50 bg-white/15" />
        </div>
      </div>
    </div>
  );
};
