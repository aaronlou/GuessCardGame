import type { PackMeta } from "@cibudayi/shared";

interface PackMarkProps {
  pack: Pick<PackMeta, "mark" | "color" | "ink">;
  size?: "sm" | "md" | "lg";
}

export const PackMark = ({ pack, size = "md" }: PackMarkProps) => (
  <span
    className={`pack-mark pack-mark--${size}`}
    style={{ backgroundColor: pack.color, color: pack.ink }}
    aria-hidden
  >
    {pack.mark}
  </span>
);
