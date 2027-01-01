import { useState, type ButtonHTMLAttributes, type ReactNode } from "react";

export type MetalVariant = "default" | "primary" | "success" | "error" | "gold" | "bronze";

interface MetalButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: MetalVariant;
  children: ReactNode;
}

const VARIANT_MAP: Record<
  MetalVariant,
  { outer: string; inner: string; btn: string; text: string }
> = {
  default: {
    outer: "bg-gradient-to-b from-white/25 to-slate-700/60",
    inner: "bg-gradient-to-b from-white/15 via-slate-900 to-slate-700/70",
    btn: "bg-gradient-to-b from-slate-800/95 to-slate-950/95",
    text: "text-slate-100",
  },
  primary: {
    outer: "bg-gradient-to-b from-blue-300/60 to-blue-950/80",
    inner: "bg-gradient-to-b from-blue-400/50 via-blue-800/80 to-slate-900",
    btn: "bg-gradient-to-b from-blue-600/90 to-blue-900/95",
    text: "text-white",
  },
  success: {
    outer: "bg-gradient-to-b from-emerald-400/50 to-emerald-950/80",
    inner: "bg-gradient-to-b from-emerald-300/30 via-emerald-950 to-emerald-900/80",
    btn: "bg-gradient-to-b from-emerald-700/80 to-emerald-950/95",
    text: "text-emerald-100",
  },
  error: {
    outer: "bg-gradient-to-b from-red-400/55 to-red-950/80",
    inner: "bg-gradient-to-b from-red-300/30 via-red-950 to-red-900/80",
    btn: "bg-gradient-to-b from-red-700/80 to-red-950/95",
    text: "text-red-100",
  },
  gold: {
    outer: "bg-gradient-to-b from-amber-300/60 to-amber-950/80",
    inner: "bg-gradient-to-b from-amber-200/35 via-amber-900/80 to-amber-950",
    btn: "bg-gradient-to-b from-amber-600/85 to-amber-900/95",
    text: "text-amber-50",
  },
  bronze: {
    outer: "bg-gradient-to-b from-orange-300/55 to-orange-950/80",
    inner: "bg-gradient-to-b from-orange-200/30 via-orange-950 to-orange-900/80",
    btn: "bg-gradient-to-b from-orange-700/85 to-orange-950/95",
    text: "text-orange-50",
  },
};

export function MetalButton({
  variant = "default",
  className = "",
  children,
  type = "button",
  ...props
}: MetalButtonProps) {
  const [pressed, setPressed] = useState(false);
  const [hovered, setHovered] = useState(false);
  const palette = VARIANT_MAP[variant];

  return (
    <div
      className={`relative inline-flex rounded-xl p-[1.25px] transition-all duration-200 ${palette.outer}`}
      style={{
        transform: pressed ? "translateY(2px) scale(0.99)" : "translateY(0) scale(1)",
        boxShadow: pressed
          ? "0 1px 2px rgba(0,0,0,0.28)"
          : hovered
            ? "0 6px 18px rgba(0,0,0,0.45)"
            : "0 3px 10px rgba(0,0,0,0.32)",
      }}
    >
      <div
        className={`pointer-events-none absolute inset-[1px] rounded-[11px] transition-all duration-200 ${palette.inner}`}
        style={{ filter: hovered && !pressed ? "brightness(1.08)" : "none" }}
      />
      <button
        type={type}
        onMouseDown={() => setPressed(true)}
        onMouseUp={() => setPressed(false)}
        onMouseLeave={() => {
          setPressed(false);
          setHovered(false);
        }}
        onMouseEnter={() => setHovered(true)}
        onTouchStart={() => setPressed(true)}
        onTouchEnd={() => setPressed(false)}
        onTouchCancel={() => setPressed(false)}
        className={`relative z-10 m-[1px] inline-flex cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-[10px] px-4 py-2 text-xs font-semibold leading-none outline-none transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-50 ${palette.btn} ${palette.text} ${className}`}
        style={{ transform: pressed ? "scale(0.97)" : "scale(1)" }}
        {...props}
      >
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 bg-gradient-to-r from-transparent via-white/25 to-transparent transition-opacity duration-300 ${
            pressed ? "opacity-30" : "opacity-0"
          }`}
        />
        {children}
      </button>
    </div>
  );
}
