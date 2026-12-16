import { forwardRef, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from "framer-motion";
import { useTheme } from "../context/ThemeContext";

/**
 * Returns true only on fine-pointer desktop devices when reduced motion is NOT enabled.
 * Automatically disables cursor-tracking effects on touch screens and reduced-motion setups.
 */
export function usePointerEffectsEnabled() {
  const prefersReduced = useReducedMotion();
  const [finePointer, setFinePointer] = useState(() => {
    if (typeof window === "undefined" || !window.matchMedia) return false;
    return window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  });

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(hover: hover) and (pointer: fine)");
    const update = () => setFinePointer(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  return Boolean(finePointer && !prefersReduced);
}

const MotionLink = motion.create(Link);

/**
 * Reusable MagneticButton with cursor spotlight hover.
 * - Moves up to ±2px toward the cursor and springs back on leave.
 * - Renders a soft blue spotlight glow inside the button.
 * - Respects Mode Settings toggles, touch devices, and reduced motion.
 */
export const MagneticButton = forwardRef(function MagneticButton(
  {
    children,
    className = "",
    to,
    disabled = false,
    spotlightColor,
    maxOffset = 2,
    onMouseMove,
    onMouseLeave,
    onMouseEnter,
    ...rest
  },
  ref
) {
  const pointerOk = usePointerEffectsEnabled() && !disabled;
  const themeCtx = useTheme();
  const isDark = themeCtx?.isDark ?? true;
  const magneticOn = pointerOk && (themeCtx?.effects?.magnetic ?? true);
  const spotlightOn = pointerOk && (themeCtx?.effects?.spotlight ?? true);

  const glowColor =
    spotlightColor || (isDark ? "rgba(96, 165, 250, 0.36)" : "rgba(96, 165, 250, 0.3)");

  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const x = useSpring(rawX, { stiffness: 280, damping: 20, mass: 0.4 });
  const y = useSpring(rawY, { stiffness: 280, damping: 20, mass: 0.4 });

  const spotX = useMotionValue(-200);
  const spotY = useMotionValue(-200);
  const spotOpacity = useSpring(0, { stiffness: 300, damping: 28 });

  const spotlightBg = useMotionTemplate`radial-gradient(120px circle at ${spotX}px ${spotY}px, ${glowColor}, transparent 75%)`;

  const handleMouseMove = (e) => {
    onMouseMove?.(e);
    if (!magneticOn && !spotlightOn) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = e.clientX - rect.left;
    const relY = e.clientY - rect.top;

    if (spotlightOn) {
      spotX.set(relX);
      spotY.set(relY);
    }

    if (magneticOn) {
      const centerX = rect.width / 2;
      const centerY = rect.height / 2;
      const dx = ((relX - centerX) / Math.max(centerX, 1)) * maxOffset;
      const dy = ((relY - centerY) / Math.max(centerY, 1)) * maxOffset;
      rawX.set(Math.max(-maxOffset, Math.min(maxOffset, dx)));
      rawY.set(Math.max(-maxOffset, Math.min(maxOffset, dy)));
    }
  };

  const handleMouseEnter = (e) => {
    onMouseEnter?.(e);
    if (spotlightOn) spotOpacity.set(1);
  };

  const handleMouseLeave = (e) => {
    onMouseLeave?.(e);
    rawX.set(0);
    rawY.set(0);
    spotOpacity.set(0);
  };

  const sharedProps = {
    ref,
    style: magneticOn ? { x, y } : undefined,
    onMouseMove: handleMouseMove,
    onMouseEnter: handleMouseEnter,
    onMouseLeave: handleMouseLeave,
    className: `relative overflow-hidden ${className}`,
    ...rest,
  };

  const content = (
    <>
      {spotlightOn && (
        <motion.span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{ background: spotlightBg, opacity: spotOpacity }}
        />
      )}
      <span className="relative z-10 inline-flex items-center justify-center gap-2">
        {children}
      </span>
    </>
  );

  if (to) {
    return (
      <MotionLink to={to} {...sharedProps}>
        {content}
      </MotionLink>
    );
  }

  return (
    <motion.button disabled={disabled} {...sharedProps}>
      {content}
    </motion.button>
  );
});

/**
 * Reusable InteractiveCard with soft blue cursor spotlight + gentle 3D tilt (max 4 deg).
 * Respects Mode Settings toggles, touch devices, and reduced motion.
 */
export function InteractiveCard({
  children,
  className = "",
  tilt = true,
  maxTilt = 4,
  spotlightColor,
}) {
  const pointerOk = usePointerEffectsEnabled();
  const themeCtx = useTheme();
  const isDark = themeCtx?.isDark ?? true;
  const tiltOn = pointerOk && tilt && (themeCtx?.effects?.tilt ?? true);
  const spotlightOn = pointerOk && (themeCtx?.effects?.spotlight ?? true);

  const glowColor =
    spotlightColor || (isDark ? "rgba(59, 130, 246, 0.22)" : "rgba(37, 99, 235, 0.12)");

  const rawRotateX = useMotionValue(0);
  const rawRotateY = useMotionValue(0);
  const rotateX = useSpring(rawRotateX, { stiffness: 240, damping: 24, mass: 0.5 });
  const rotateY = useSpring(rawRotateY, { stiffness: 240, damping: 24, mass: 0.5 });

  const spotX = useMotionValue(-300);
  const spotY = useMotionValue(-300);
  const spotOpacity = useSpring(0, { stiffness: 260, damping: 26 });

  const spotlightBg = useMotionTemplate`radial-gradient(240px circle at ${spotX}px ${spotY}px, ${glowColor}, transparent 75%)`;

  const handleMouseMove = (e) => {
    if (!tiltOn && !spotlightOn) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = e.clientX - rect.left;
    const relY = e.clientY - rect.top;

    if (spotlightOn) {
      spotX.set(relX);
      spotY.set(relY);
    }

    if (tiltOn) {
      const normX = (relX / Math.max(rect.width, 1)) * 2 - 1;
      const normY = (relY / Math.max(rect.height, 1)) * 2 - 1;
      rawRotateX.set(Math.max(-maxTilt, Math.min(maxTilt, -normY * maxTilt)));
      rawRotateY.set(Math.max(-maxTilt, Math.min(maxTilt, normX * maxTilt)));
    }
  };

  const handleMouseEnter = () => {
    if (spotlightOn) spotOpacity.set(1);
  };

  const handleMouseLeave = () => {
    rawRotateX.set(0);
    rawRotateY.set(0);
    spotOpacity.set(0);
  };

  return (
    <motion.div
      onMouseMove={handleMouseMove}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      style={tiltOn ? { rotateX, rotateY, transformPerspective: 850 } : undefined}
      className={`relative overflow-hidden ${className}`}
    >
      {spotlightOn && (
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0"
          style={{ background: spotlightBg, opacity: spotOpacity }}
        />
      )}
      <div className="relative z-10 h-full">{children}</div>
    </motion.div>
  );
}

/**
 * Global soft ring CursorFollower that trails the pointer and grows over clickable items.
 * Keeps the normal OS cursor visible; respects Mode Settings, touch devices, and reduced motion.
 */
export function CursorFollower() {
  const pointerOk = usePointerEffectsEnabled();
  const themeCtx = useTheme();
  const isDark = themeCtx?.isDark ?? true;
  const enabled = pointerOk && (themeCtx?.effects?.cursorRing ?? true);

  const mouseX = useMotionValue(-100);
  const mouseY = useMotionValue(-100);
  const ringX = useSpring(mouseX, { stiffness: 360, damping: 28, mass: 0.35 });
  const ringY = useSpring(mouseY, { stiffness: 360, damping: 28, mass: 0.35 });
  const ringScale = useSpring(1, { stiffness: 320, damping: 24 });
  const ringOpacity = useSpring(0, { stiffness: 260, damping: 26 });

  useEffect(() => {
    if (!enabled) {
      ringOpacity.set(0);
      return;
    }

    const handleMove = (e) => {
      mouseX.set(e.clientX - 14);
      mouseY.set(e.clientY - 14);
      ringOpacity.set(1);

      const target = e.target;
      const isClickable =
        target instanceof Element &&
        Boolean(target.closest("button, a, [role='button']")) &&
        !target.closest("input, select, textarea");

      ringScale.set(isClickable ? 1.55 : 1);
    };

    const handleLeave = () => {
      ringOpacity.set(0);
    };

    window.addEventListener("mousemove", handleMove, { passive: true });
    document.documentElement.addEventListener("mouseleave", handleLeave);

    return () => {
      window.removeEventListener("mousemove", handleMove);
      document.documentElement.removeEventListener("mouseleave", handleLeave);
    };
  }, [enabled, mouseX, mouseY, ringOpacity, ringScale]);

  if (!enabled) return null;

  return (
    <motion.div
      aria-hidden="true"
      className={`pointer-events-none fixed top-0 left-0 z-[9999] w-7 h-7 rounded-full border-2 ${
        isDark
          ? "border-blue-400/65 bg-blue-400/15 shadow-[0_0_16px_rgba(96,165,250,0.28)]"
          : "border-blue-500/45 bg-blue-400/10"
      }`}
      style={{
        x: ringX,
        y: ringY,
        scale: ringScale,
        opacity: ringOpacity,
      }}
    />
  );
}
