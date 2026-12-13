import type { PackMeta } from "@cibudayi/shared";
import { motion } from "motion/react";
import type { LocalStats } from "../lib/storage";
import { Doodles } from "../components/Doodles";
import { ArrowRight, Flame, Phone, Sparkles, Timer, Trophy, Users } from "../components/Icons";
import { PackCard } from "../components/PackCard";
import { SiteHeader } from "../components/SiteHeader";

interface HomeScreenProps {
  packs: PackMeta[];
  packsStatus: "loading" | "ready" | "error";
  packsError: string | null;
  stats: LocalStats;
  aiConfigured: boolean | null;
  soundOn: boolean;
  onToggleSound: () => void;
  onRetryPacks: () => void;
  onStart: () => void;
  onPickPack: (pack: PackMeta) => void;
  onAi: () => void;
  onRules: () => void;
}

const tickerWords = ["长颈鹿", "火锅", "守株待兔", "时光机", "抢红包", "摩天轮", "臭豆腐", "孙悟空", "全家福", "漂流瓶"];

export const HomeScreen = ({
  packs,
  packsStatus,
  packsError,
  stats,
  aiConfigured,
  soundOn,
  onToggleSound,
  onRetryPacks,
  onStart,
  onPickPack,
  onAi,
  onRules,
}: HomeScreenProps) => (
  <div className="home">
    <SiteHeader
      onHome={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      onAi={onAi}
      onRules={onRules}
      soundOn={soundOn}
      onToggleSound={onToggleSound}
    />

    <main>
      <section className="hero shell">
        <motion.div
          className="hero__copy"
          initial={{ opacity: 0, y: 22 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
        >
          <p className="eyebrow eyebrow--badge">
            <span className="eyebrow__dot" />
            家庭游戏夜 · 随时开局
          </p>
          <h1 className="hero__title">
            把话说歪，
            <br />
            <span className="hero__title-accent">
              把心猜近
              <svg className="hero__underline" viewBox="0 0 240 18" aria-hidden>
                <path d="M3 12c45-9 91-9 135-4 34 4 66 2 99-4" />
              </svg>
            </span>
          </h1>
          <p className="hero__lede">
            一个人描述，全家人抢答。九十秒里，看你们能猜中多少词，
            <br className="desktop-break" />
            又能把多少日常聊成段子。
          </p>

          <div className="hero__actions">
            <button type="button" className="btn btn--primary btn--xl" onClick={onStart}>
              今晚开一局
              <ArrowRight size={21} />
            </button>
            <button type="button" className="btn btn--plain btn--lg" onClick={onAi}>
              <Sparkles size={18} />
              让 AI 出个题
              {aiConfigured === false && <span className="btn__status">待配置</span>}
            </button>
          </div>

          <ul className="hero__meta">
            <li><Users size={17} /> 2-8 人</li>
            <li><Phone size={17} /> 一部手机</li>
            <li><Timer size={17} /> 90 秒一局</li>
          </ul>

          <div className="family-stats" aria-label="家庭累计战绩">
            <span className="family-stats__label">家庭账本</span>
            {stats.games === 0 ? (
              <span className="family-stats__empty">还空着，今晚开张。</span>
            ) : (
              <span className="family-stats__items">
                <strong>{stats.games}</strong> 局
                <i />
                <strong>{stats.totalCorrect}</strong> 个词
                <i />
                最高连击 <strong>{stats.bestStreak}</strong>
              </span>
            )}
          </div>
        </motion.div>

        <motion.div
          className="hero__stage"
          initial={{ opacity: 0, y: 26, rotate: 1 }}
          animate={{ opacity: 1, y: 0, rotate: 0 }}
          transition={{ duration: 0.7, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
          aria-hidden
        >
          <div className="stage-sun" />
          <div className="stage-ring" />
          <div className="card-fan">
            <div className="card-fan__back card-fan__back--a">
              <span>馋嘴食堂</span>
              <strong>火锅</strong>
            </div>
            <div className="card-fan__back card-fan__back--b">
              <span>家里那点事</span>
              <strong>抢红包</strong>
            </div>
            <div className="demo-card">
              <div className="demo-card__top">
                <span className="demo-card__category">动物世界 · 01</span>
                <span className="demo-card__dots" aria-hidden>● ● ○</span>
              </div>
              <p className="demo-card__pinyin">cháng jǐng lù</p>
              <p className="demo-card__word">长颈鹿</p>
              <div className="demo-card__rule">不能说：卡片上的字 · 谐音 · 英文直译</div>
              <div className="demo-card__foot">
                <span>描述者看这里</span>
                <span className="demo-card__stamp">第 1 棒</span>
              </div>
            </div>
            <div className="stage-stamp">
              <span>猜对啦</span>
              <strong>+1</strong>
            </div>
            <div className="stage-timer">
              <Timer size={16} />
              00:42
            </div>
          </div>
          <Doodles variant="hero" />
        </motion.div>
      </section>

      <div className="word-ticker" aria-hidden>
        <div className="word-ticker__track">
          {[0, 1].map((copy) => (
            <span key={copy} className="word-ticker__group">
              {tickerWords.map((word) => (
                <span key={`${copy}-${word}`}>
                  {word}
                  <i>✳</i>
                </span>
              ))}
            </span>
          ))}
        </div>
      </div>

      <section className="shelf shell" aria-labelledby="shelf-title">
        <div className="section-head">
          <div>
            <p className="eyebrow">PICK A DECK</p>
            <h2 id="shelf-title">今晚，聊哪个方向？</h2>
          </div>
          <button type="button" className="text-link" onClick={onAi}>
            没有想聊的？让 AI 造一个
            <ArrowRight size={17} />
          </button>
        </div>

        {packsStatus === "loading" && (
          <div className="pack-grid" aria-busy="true" aria-label="题库加载中">
            {Array.from({ length: 8 }).map((_, index) => (
              <div className="pack-card pack-card--skeleton" key={index}>
                <span className="skeleton skeleton--mark" />
                <span className="skeleton skeleton--line" />
                <span className="skeleton skeleton--line skeleton--short" />
              </div>
            ))}
          </div>
        )}

        {packsStatus === "error" && (
          <div className="inline-alert">
            <div>
              <strong>题库还没送到。</strong>
              <p>{packsError ?? "请确认后端 API 已经启动。"}</p>
            </div>
            <button type="button" className="btn btn--secondary btn--sm" onClick={onRetryPacks}>
              重新加载
            </button>
          </div>
        )}

        {packsStatus === "ready" && (
          <div className="pack-grid">
            {packs.map((pack, index) => (
              <motion.div
                key={pack.id}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.38, delay: Math.min(index * 0.045, 0.25) }}
              >
                <PackCard pack={pack} onClick={() => onPickPack(pack)} />
              </motion.div>
            ))}
          </div>
        )}
      </section>

      <section className="how shell" aria-labelledby="how-title">
        <div className="section-head section-head--center">
          <p className="eyebrow">THREE LITTLE STEPS</p>
          <h2 id="how-title">开局，只需要三步</h2>
        </div>
        <div className="how__grid">
          <article className="how-card">
            <span className="how-card__num">01</span>
            <Phone size={32} />
            <h3>把手机递给描述者</h3>
            <p>只有描述者能看词。其他人负责听、猜，以及起哄。</p>
            <span className="how-card__doodle" aria-hidden>↘</span>
          </article>
          <article className="how-card how-card--accent">
            <span className="how-card__num">02</span>
            <Flame size={32} />
            <h3>九十秒，能说多少说多少</h3>
            <p>不能说出词里的字。卡住了就跳过，猜对了就拍绿色的按钮。</p>
            <span className="how-card__doodle" aria-hidden>↘</span>
          </article>
          <article className="how-card">
            <span className="how-card__num">03</span>
            <Trophy size={32} />
            <h3>换队，再来一轮</h3>
            <p>两队轮流上，最后比分高的赢。战绩会留在你们家的账本上。</p>
            <span className="how-card__stamp" aria-hidden>FAMILY</span>
          </article>
        </div>
      </section>

      <section className="ai-band shell" aria-labelledby="ai-title">
        <div className="ai-band__paper">
          <div className="ai-band__copy">
            <p className="eyebrow eyebrow--light">
              <Sparkles size={15} />
              POWERED BY DEEPSEEK
            </p>
            <h2 id="ai-title">
              词穷了？
              <br />
              让 AI 现场造一个。
            </h2>
            <p>
              给一个主题，DeepSeek 会写出一整副家庭题库。比如「太空探险」「我家的猫」
              「办公室黑话」，越具体越好玩。
            </p>
            <div className="ai-band__chips">
              <span>太空探险</span>
              <span>春节回谁家</span>
              <span>恐龙时代</span>
              <span>办公室黑话</span>
            </div>
            <button type="button" className="btn btn--mustard btn--lg" onClick={onAi}>
              去造一副
              <ArrowRight size={19} />
            </button>
          </div>
          <div className="ai-band__demo" aria-hidden>
            <div className="ai-demo__top">
              <span className="ai-demo__dot" />
              <span>正在翻 DeepSeek 的词典…</span>
            </div>
            <div className="ai-demo__words">
              <span>月球</span>
              <span>失重</span>
              <span className="is-hot">外星人</span>
              <span>火箭</span>
              <span>银河系</span>
              <span>宇航员</span>
              <span>望远镜</span>
              <span className="is-hot">流星雨</span>
            </div>
            <div className="ai-demo__foot">
              <span>主题：太空探险</span>
              <strong>32 个词</strong>
            </div>
          </div>
        </div>
      </section>
    </main>

    <footer className="site-footer shell">
      <div className="site-footer__brand">
        <span className="brand__seal" aria-hidden>词</span>
        <div>
          <strong>词不达意</strong>
          <p>为每一个吵吵闹闹的晚饭后设计。</p>
        </div>
      </div>
      <div className="site-footer__meta">
        <button type="button" className="text-link" onClick={onRules}>玩法和规则</button>
        <span>© 2026 CI BU DA YI</span>
      </div>
    </footer>
  </div>
);
