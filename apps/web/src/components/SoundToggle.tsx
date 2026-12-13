import { cn } from "../lib/utils";
import { Volume, VolumeOff } from "./Icons";

interface SoundToggleProps {
  enabled: boolean;
  onToggle: () => void;
  className?: string;
  withLabel?: boolean;
}

export const SoundToggle = ({
  enabled,
  onToggle,
  className,
  withLabel = false,
}: SoundToggleProps) => (
  <button
    type="button"
    className={cn("sound-toggle", !withLabel && "sound-toggle--icon", className)}
    onClick={onToggle}
    aria-pressed={enabled}
    aria-label={enabled ? "关闭音效" : "打开音效"}
  >
    {enabled ? <Volume size={18} /> : <VolumeOff size={18} />}
    {withLabel && <span>{enabled ? "音效开" : "音效关"}</span>}
  </button>
);
