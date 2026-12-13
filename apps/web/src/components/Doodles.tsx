interface DoodlesProps {
  variant?: "hero" | "summary";
}

export const Doodles = ({ variant = "hero" }: DoodlesProps) => (
  <div className={`doodles doodles--${variant}`} aria-hidden>
    <svg className="doodle doodle--spark" viewBox="0 0 40 40">
      <path d="M20 2v8M20 30v8M2 20h8M30 20h8M7 7l6 6M27 27l6 6M33 7l-6 6M13 27l-6 6" />
    </svg>
    <svg className="doodle doodle--star" viewBox="0 0 48 48">
      <path d="m24 3 5.5 13.5L44 22l-14.5 5.5L24 41l-5.5-13.5L4 22l14.5-5.5L24 3Z" />
    </svg>
    <svg className="doodle doodle--squiggle" viewBox="0 0 120 32">
      <path d="M3 20c10-18 20 10 30-2s20 10 30-2 20 10 30-2 15 6 24 2" />
    </svg>
    <svg className="doodle doodle--loop" viewBox="0 0 90 60">
      <path d="M8 46c-6-18 20-32 36-22 13 8 2 26-9 20-9-5 0-18 14-21 15-3 28 5 32 20" />
    </svg>
    <span className="doodle doodle--dot" />
    <span className="doodle doodle--dot doodle--dot-alt" />
  </div>
);
