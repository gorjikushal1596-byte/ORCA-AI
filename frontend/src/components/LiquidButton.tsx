import type { ButtonHTMLAttributes, ReactNode } from "react";

interface LiquidButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean;
  tone?: "neutral" | "primary" | "success";
  children: ReactNode;
}

export function LiquidGlassFilter() {
  return (
    <svg className="hidden" aria-hidden="true">
      <defs>
        <filter
          id="container-glass"
          x="0%"
          y="0%"
          width="100%"
          height="100%"
          colorInterpolationFilters="sRGB"
        >
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.05 0.05"
            numOctaves="1"
            seed="1"
            result="turbulence"
          />
          <feGaussianBlur in="turbulence" stdDeviation="2" result="blurredNoise" />
          <feDisplacementMap
            in="SourceGraphic"
            in2="blurredNoise"
            scale="70"
            xChannelSelector="R"
            yChannelSelector="B"
            result="displaced"
          />
          <feGaussianBlur in="displaced" stdDeviation="4" result="finalBlur" />
          <feComposite in="finalBlur" in2="finalBlur" operator="over" />
        </filter>
      </defs>
    </svg>
  );
}

export function LiquidButton({
  active = false,
  tone = "neutral",
  className = "",
  children,
  type = "button",
  ...props
}: LiquidButtonProps) {
  const toneClasses =
    tone === "primary"
      ? "bg-gradient-to-b from-white/20 via-blue-500/30 to-blue-900/40 border-white/40 text-white hover:from-white/25 hover:via-blue-500/40"
      : tone === "success"
        ? "bg-emerald-500/10 border-emerald-400/45 text-emerald-300"
        : active
          ? "bg-white/15 border-white/40 text-white"
          : "bg-white/5 border-white/20 text-slate-300 hover:bg-white/10 hover:text-white";

  return (
    <button
      type={type}
      className={`relative inline-flex cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-full border transition-all duration-200 hover:scale-[1.02] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 liquid-glass-btn ${
        active || tone === "primary" ? "liquid-glass-btn-active" : ""
      } ${toneClasses} ${className}`}
      {...props}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 rounded-full"
        style={{ backdropFilter: 'url("#container-glass")' }}
      />
      <span className="relative z-10 inline-flex items-center gap-2">{children}</span>
    </button>
  );
}
