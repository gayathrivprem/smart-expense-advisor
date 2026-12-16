import { useLocation } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { useTheme } from "../context/ThemeContext";
import cornerBouquet from "../assets/floral/corner-bouquet.svg";
import cornerVine from "../assets/floral/corner-vine.svg";
import edgeSprig from "../assets/floral/edge-sprig.svg";

const PUBLIC_FLORAL_PATHS = new Set(["/", "/login", "/register", "/admin/login"]);

/**
 * Non-interactive floral background built from bundled lightweight SVG assets
 * (works 100% offline). Faint (11-12%) in corners/edges behind app pages;
 * slightly richer with ultra-slow gentle drift on landing, login, and register.
 */
export default function FloralBackground() {
  const { pathname } = useLocation();
  const themeCtx = useTheme();
  const prefersReduced = useReducedMotion();

  const enabled = themeCtx?.effects?.floralBg ?? true;
  const animationsOn = themeCtx?.effects?.animations ?? true;

  if (!enabled) return null;

  const isPublicShowcase = PUBLIC_FLORAL_PATHS.has(pathname);
  const floatEnabled = isPublicShowcase && animationsOn && !prefersReduced;

  // Faint 8-15% opacity behind workspace pages; slightly stronger on landing/auth pages.
  const cornerOpacity = isPublicShowcase
    ? "opacity-[0.30] dark:opacity-[0.22]"
    : "opacity-[0.12] dark:opacity-[0.11]";
  const edgeOpacity = isPublicShowcase
    ? "opacity-[0.24] dark:opacity-[0.18]"
    : "opacity-[0.09] dark:opacity-[0.09]";

  const gentleDrift = (yOffset, rot) =>
    floatEnabled
      ? {
          animate: { y: [0, yOffset, 0], rotate: [0, rot, 0] },
          transition: { duration: 11, repeat: Infinity, ease: "easeInOut" },
        }
      : {};

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
    >
      {/* Top-right corner bouquet (always rendered, compact on phones) */}
      <motion.img
        src={cornerVine}
        alt=""
        draggable={false}
        {...gentleDrift(-7, 1.4)}
        className={`absolute -top-4 -right-4 sm:-top-6 sm:-right-6 w-44 h-44 sm:w-68 sm:h-68 lg:w-80 lg:h-80 object-contain ${cornerOpacity}`}
      />

      {/* Bottom-left corner bouquet (always rendered, compact on phones) */}
      <motion.img
        src={cornerBouquet}
        alt=""
        draggable={false}
        {...gentleDrift(7, -1.4)}
        className={`absolute -bottom-6 -left-6 sm:-bottom-8 sm:-left-8 w-44 h-44 sm:w-72 sm:h-72 lg:w-84 lg:h-84 object-contain ${cornerOpacity}`}
      />

      {/* Top-left corner blossom (tablet/desktop only so phones show fewer flowers) */}
      <motion.img
        src={cornerBouquet}
        alt=""
        draggable={false}
        {...gentleDrift(6, 1.2)}
        className={`hidden sm:block absolute -top-10 -left-10 w-56 h-56 lg:w-68 lg:h-68 object-contain rotate-180 ${edgeOpacity}`}
      />

      {/* Bottom-right corner vine (tablet/desktop only) */}
      <motion.img
        src={cornerVine}
        alt=""
        draggable={false}
        {...gentleDrift(-6, -1.2)}
        className={`hidden sm:block absolute -bottom-10 -right-10 w-56 h-56 lg:w-68 lg:h-68 object-contain rotate-180 ${edgeOpacity}`}
      />

      {/* Side edge sprigs on larger screens only */}
      <motion.img
        src={edgeSprig}
        alt=""
        draggable={false}
        {...gentleDrift(-5, 1)}
        className={`hidden md:block absolute top-1/3 -left-6 w-36 h-52 object-contain ${edgeOpacity}`}
      />
      <motion.img
        src={edgeSprig}
        alt=""
        draggable={false}
        {...gentleDrift(5, -1)}
        className={`hidden md:block absolute bottom-1/4 -right-6 w-36 h-52 object-contain -scale-x-100 ${edgeOpacity}`}
      />
    </div>
  );
}
