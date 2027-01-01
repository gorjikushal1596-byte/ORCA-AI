import { useEffect, useRef, type ReactNode } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

interface SideRevealPanelProps {
  from?: "left" | "right" | "bottom";
  className?: string;
  children: ReactNode;
}

/**
 * Scroll-scrubbed 3D camera fly-through panel:
 * approaches from deep left/right Z-space -> locks sharp in focus -> flies past camera on exit.
 * The "bottom" finale flies into focus and stays locked sharp for interactive map/chart controls.
 */
export function SideRevealPanel({
  from = "left",
  className = "",
  children,
}: SideRevealPanelProps) {
  const outerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const outer = outerRef.current;
    const inner = innerRef.current;
    if (!outer || !inner) return;

    const ctx = gsap.context(() => {
      if (from === "bottom") {
        gsap.fromTo(
          inner,
          {
            y: 110,
            z: -280,
            scale: 0.88,
            opacity: 0,
            filter: "blur(6px)",
            transformPerspective: 1400,
          },
          {
            y: 0,
            z: 0,
            scale: 1,
            opacity: 1,
            filter: "blur(0px)",
            ease: "power2.out",
            scrollTrigger: {
              trigger: outer,
              start: "top 92%",
              end: "top 38%",
              scrub: 0.65,
            },
          }
        );
        return;
      }

      const dir = from === "left" ? -1 : 1;
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: outer,
          start: "top 96%",
          end: "bottom 4%",
          scrub: 0.65,
        },
      });

      // Phase 1: Fly IN from deep horizon side space into crisp focus
      tl.fromTo(
        inner,
        {
          x: dir * 240,
          y: 36,
          z: -520,
          rotateY: dir * -24,
          scale: 0.68,
          opacity: 0,
          filter: "blur(10px)",
          transformPerspective: 1400,
        },
        {
          x: 0,
          y: 0,
          z: 0,
          rotateY: 0,
          scale: 1,
          opacity: 1,
          filter: "blur(0px)",
          duration: 0.42,
          ease: "power2.out",
        }
      );

      // Phase 2: Hold briefly in sharp focus for reading / clicking controls
      tl.to(inner, { duration: 0.28 });

      // Phase 3: Fly PAST the camera to the side on exit
      tl.to(inner, {
        x: dir * 160,
        y: -24,
        z: 260,
        rotateY: dir * 14,
        scale: 1.14,
        opacity: 0,
        filter: "blur(8px)",
        duration: 0.3,
        ease: "power2.in",
      });
    }, outer);

    return () => ctx.revert();
  }, [from]);

  return (
    <div
      ref={outerRef}
      className={className}
      style={{ perspective: "1400px", transformStyle: "preserve-3d" }}
    >
      <div ref={innerRef} className="will-change-transform">
        {children}
      </div>
    </div>
  );
}
