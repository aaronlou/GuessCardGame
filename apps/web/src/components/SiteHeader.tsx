import { Brand } from "./Brand";
import { SoundToggle } from "./SoundToggle";
import { Sparkles } from "./Icons";

interface SiteHeaderProps {
  onHome: () => void;
  onAi: () => void;
  onRules: () => void;
  soundOn: boolean;
  onToggleSound: () => void;
}

export const SiteHeader = ({
  onHome,
  onAi,
  onRules,
  soundOn,
  onToggleSound,
}: SiteHeaderProps) => (
  <header className="site-header shell">
    <Brand onClick={onHome} />
    <nav className="site-nav" aria-label="主导航">
      <button type="button" className="site-nav__link" onClick={onRules}>
        玩法
      </button>
      <button type="button" className="site-nav__link" onClick={onAi}>
        <Sparkles size={16} />
        AI 造词局
      </button>
      <SoundToggle enabled={soundOn} onToggle={onToggleSound} withLabel />
    </nav>
  </header>
);

interface SubHeaderProps {
  title: string;
  onBack: () => void;
  right?: React.ReactNode;
  backLabel?: string;
}

export const SubHeader = ({ title, onBack, right, backLabel = "返回" }: SubHeaderProps) => (
  <header className="sub-header shell">
    <button type="button" className="sub-header__back" onClick={onBack}>
      <span aria-hidden>←</span> {backLabel}
    </button>
    <p className="sub-header__title">{title}</p>
    <div className="sub-header__right">{right}</div>
  </header>
);
