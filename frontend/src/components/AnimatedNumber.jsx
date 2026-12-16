import { useEffect, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { useTheme } from "../context/ThemeContext";

/**
 * Smoothly animates a numeric value (under 1s) and respects reduced motion & Mode Settings.
 */
export default function AnimatedNumber({ value, formatter, duration = 650 }) {
  const target = Number(value ?? 0);
  const prefersReduced = useReducedMotion();
  const themeCtx = useTheme();
  const animationsOn = (themeCtx?.effects?.animations ?? true) && !prefersReduced;
  const [displayValue, setDisplayValue] = useState(animationsOn ? 0 : target);

  useEffect(() => {
    if (Number.isNaN(target)) {
      setDisplayValue(0);
      return;
    }
    if (!animationsOn) {
      setDisplayValue(target);
      return;
    }

    let frameId;
    const startTime = performance.now();

    const step = (now) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayValue(target * eased);
      if (progress < 1) {
        frameId = requestAnimationFrame(step);
      } else {
        setDisplayValue(target);
      }
    };

    frameId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frameId);
  }, [target, duration, animationsOn]);

  return <>{formatter ? formatter(displayValue) : Math.round(displayValue)}</>;
}
