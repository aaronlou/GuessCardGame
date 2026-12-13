import { cn } from "../lib/utils";

interface BrandProps {
  onClick?: () => void;
  compact?: boolean;
}

export const Brand = ({ onClick, compact = false }: BrandProps) => (
  <button
    type="button"
    className={cn("brand", compact && "brand--compact")}
    onClick={onClick}
    aria-label="回到词不达意首页"
  >
    <span className="brand__seal" aria-hidden>
      词
    </span>
    <span className="brand__copy">
      <span className="brand__name">词不达意</span>
      {!compact && (
        <span className="brand__latin">
          CI&nbsp;BU&nbsp;DA&nbsp;YI
          <span className="brand__star">✳</span>
        </span>
      )}
    </span>
  </button>
);
