import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

const base = (size: number): SVGProps<SVGSVGElement> => ({
  width: size,
  height: size,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.9,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
});

export const ArrowRight = ({ size = 20, ...props }: IconProps) => (
  <svg {...base(size)} {...props}>
    <path d="M4 12h14" />
    <path d="m13 6 6 6-6 6" />
  </svg>
);

export const ArrowLeft = ({ size = 20, ...props }: IconProps) => (
  <svg {...base(size)} {...props}>
    <path d="M20 12H6" />
    <path d="m11 18-6-6 6-6" />
  </svg>
);

export const Sparkles = ({ size = 20, ...props }: IconProps) => (
  <svg {...base(size)} {...props}>
    <path d="M12 3.5 13.6 9l5.4 1.7-5.4 1.8L12 18l-1.6-5.5L5 10.7 10.4 9 12 3.5Z" />
    <path d="M19 3.5v3M17.5 5h3M5 17v3M3.5 18.5h3" />
  </svg>
);

export const Volume = ({ size = 20, ...props }: IconProps) => (
  <svg {...base(size)} {...props}>
    <path d="M4 10v4h3l4 3V7L7 10H4Z" />
    <path d="M15 9.5a4 4 0 0 1 0 5M17.8 7a7.5 7.5 0 0 1 0 10" />
  </svg>
);

export const VolumeOff = ({ size = 20, ...props }: IconProps) => (
  <svg {...base(size)} {...props}>
    <path d="M4 10v4h3l4 3V7L7 10H4Z" />
    <path d="m15.5 10 4 4M19.5 10l-4 4" />
  </svg>
);

export const Users = ({ size = 20, ...props }: IconProps) => (
  <svg {...base(size)} {...props}>
    <circle cx="9" cy="8" r="3.2" />
    <path d="M3.5 19c.5-3.2 2.5-5 5.5-5s5 1.8 5.5 5" />
    <path d="M16 5.4a3 3 0 0 1 0 5.7M17.3 14.2c2 .5 3.2 2.1 3.5 4.8" />
  </svg>
);

export const Phone = ({ size = 20, ...props }: IconProps) => (
  <svg {...base(size)} {...props}>
    <rect x="6.5" y="2.5" width="11" height="19" rx="2.8" />
    <path d="M10.5 18.5h3" />
  </svg>
);

export const Timer = ({ size = 20, ...props }: IconProps) => (
  <svg {...base(size)} {...props}>
    <circle cx="12" cy="13.5" r="7.5" />
    <path d="M12 10v4l2.5 1.5M9.5 2.5h5M12 2.5V6" />
  </svg>
);

export const Trophy = ({ size = 20, ...props }: IconProps) => (
  <svg {...base(size)} {...props}>
    <path d="M8 4h8v4.5a4 4 0 0 1-8 0V4Z" />
    <path d="M8 5.5H4.5V7a4 4 0 0 0 4 4M16 5.5h3.5V7a4 4 0 0 1-4 4M12 12.5V17M8.5 21h7M10 21v-2.5h4V21" />
  </svg>
);

export const Check = ({ size = 20, ...props }: IconProps) => (
  <svg {...base(size)} {...props}>
    <path d="m4.5 12.5 5 5L20 6.5" />
  </svg>
);

export const X = ({ size = 20, ...props }: IconProps) => (
  <svg {...base(size)} {...props}>
    <path d="m6 6 12 12M18 6 6 18" />
  </svg>
);

export const Pause = ({ size = 20, ...props }: IconProps) => (
  <svg {...base(size)} {...props}>
    <path d="M8 5v14M16 5v14" />
  </svg>
);

export const Play = ({ size = 20, ...props }: IconProps) => (
  <svg {...base(size)} {...props}>
    <path d="M8 5.5v13l10-6.5-10-6.5Z" />
  </svg>
);

export const Refresh = ({ size = 20, ...props }: IconProps) => (
  <svg {...base(size)} {...props}>
    <path d="M20 7v5h-5M4 17v-5h5" />
    <path d="M6.2 8.2A7.5 7.5 0 0 1 19.8 12M4.2 12a7.5 7.5 0 0 0 13.6 3.8" />
  </svg>
);

export const Flame = ({ size = 20, ...props }: IconProps) => (
  <svg {...base(size)} {...props}>
    <path d="M12 21c3.8 0 6.2-2.3 6.2-5.6 0-2.5-1.4-4.3-3.2-6.2-.3 1.7-1.2 2.6-2.1 3.1.2-2.9-1.1-5.6-4-7.3.2 3-1.3 4.5-2.4 6.4-.9 1.4-1.5 2.6-1.5 4.2C5 18.7 8.2 21 12 21Z" />
    <path d="M9.5 16.7c0 1.4 1 2.3 2.4 2.3 1.5 0 2.6-1 2.6-2.4 0-1.1-.7-2-1.7-2.8-.2.8-.6 1.2-1 1.5 0-1.2-.6-2.2-1.6-2.9.1 1.4-.7 2.2-.7 4.3Z" />
  </svg>
);

export const Dice = ({ size = 20, ...props }: IconProps) => (
  <svg {...base(size)} {...props}>
    <rect x="4" y="4" width="16" height="16" rx="4" />
    <circle cx="9" cy="9" r="1" fill="currentColor" stroke="none" />
    <circle cx="15" cy="9" r="1" fill="currentColor" stroke="none" />
    <circle cx="12" cy="12" r="1" fill="currentColor" stroke="none" />
    <circle cx="9" cy="15" r="1" fill="currentColor" stroke="none" />
    <circle cx="15" cy="15" r="1" fill="currentColor" stroke="none" />
  </svg>
);

export const ChevronRight = ({ size = 20, ...props }: IconProps) => (
  <svg {...base(size)} {...props}>
    <path d="m9 5 7 7-7 7" />
  </svg>
);

export const Home = ({ size = 20, ...props }: IconProps) => (
  <svg {...base(size)} {...props}>
    <path d="m3.5 11 8.5-7 8.5 7" />
    <path d="M5.5 9.5V20h13V9.5M10 20v-5h4v5" />
  </svg>
);

export const Star = ({ size = 20, ...props }: IconProps) => (
  <svg {...base(size)} {...props}>
    <path d="m12 3 2.5 5.8 6.2.6-4.7 4.1 1.4 6.1L12 16.4l-5.4 3.2 1.4-6.1-4.7-4.1 6.2-.6L12 3Z" />
  </svg>
);

export const Rotate = ({ size = 20, ...props }: IconProps) => (
  <svg {...base(size)} {...props}>
    <path d="M20 4v6h-6" />
    <path d="M19 10a7.5 7.5 0 1 0-2 7.5" />
  </svg>
);

export const Lock = ({ size = 20, ...props }: IconProps) => (
  <svg {...base(size)} {...props}>
    <rect x="5" y="10" width="14" height="10" rx="2.5" />
    <path d="M8 10V7.5a4 4 0 0 1 8 0V10M12 14v2" />
  </svg>
);

export const Eye = ({ size = 20, ...props }: IconProps) => (
  <svg {...base(size)} {...props}>
    <path d="M2.5 12S6 6 12 6s9.5 6 9.5 6-3.5 6-9.5 6S2.5 12 2.5 12Z" />
    <circle cx="12" cy="12" r="2.7" />
  </svg>
);
