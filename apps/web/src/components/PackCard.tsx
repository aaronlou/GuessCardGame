import type { PackMeta } from "@cibudayi/shared";
import { cn } from "../lib/utils";
import { PackMark } from "./PackMark";

interface PackCardProps {
  pack: PackMeta;
  selected?: boolean;
  compact?: boolean;
  onClick?: () => void;
}

export const PackCard = ({ pack, selected = false, compact = false, onClick }: PackCardProps) => (
  <button
    type="button"
    className={cn("pack-card", compact && "pack-card--compact", selected && "is-selected")}
    style={{ "--pack-color": pack.color, "--pack-ink": pack.ink } as React.CSSProperties}
    onClick={onClick}
    aria-pressed={selected}
  >
    <span className="pack-card__top">
      <PackMark pack={pack} size={compact ? "sm" : "md"} />
      <span className="pack-card__title">
        <strong>{pack.name}</strong>
        <span>{pack.wordCount} 个词</span>
      </span>
      {selected && <span className="pack-card__check" aria-hidden>✓</span>}
    </span>
    {!compact && <span className="pack-card__tagline">{pack.tagline}</span>}
    <span className="pack-card__sample">
      {pack.sampleWords.map((word) => (
        <span key={word}>{word}</span>
      ))}
      <span className="pack-card__more">…</span>
    </span>
  </button>
);
