import {
  AI_DIFFICULTY_PROFILES,
  aiLevelToGameDifficulty,
  getAiDifficultyProfile,
  type AiDifficultyLevel,
  type AiPack,
  type Audience,
} from "@cibudayi/shared";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Eye, Lock, Refresh, Sparkles } from "../components/Icons";
import { PackMark } from "../components/PackMark";
import { SubHeader } from "../components/SiteHeader";
import { SoundToggle } from "../components/SoundToggle";
import { ApiError, generateAiPack } from "../lib/api";
import { cn } from "../lib/utils";

interface AiLabScreenProps {
  aiConfigured: boolean | null;
  soundOn: boolean;
  onToggleSound: () => void;
  onBack: () => void;
  onUsePack: (pack: AiPack) => void;
}

const themes = ["太空探险", "春节回谁家", "恐龙时代", "办公室黑话", "猫主子", "旅行翻车现场", "小时候的零食", "中年人的体检"];

const audiences: Array<{ id: Audience; title: string; note: string }> = [
  { id: "family", title: "全家一起", note: "老少咸宜" },
  { id: "kids", title: "小朋友", note: "具体好懂" },
  { id: "friends", title: "朋友局", note: "轻松一点" },
];

const loadingLines = [
  "正在翻 DeepSeek 的词典…",
  "在给词语量体温…",
  "把太难的词挑出去…",
  "正在想一个不土的名字…",
  "快好了，正在数页码…",
];

export const AiLabScreen = ({
  aiConfigured,
  soundOn,
  onToggleSound,
  onBack,
  onUsePack,
}: AiLabScreenProps) => {
  const [theme, setTheme] = useState("");
  const [audience, setAudience] = useState<Audience>("family");
  const [difficultyLevel, setDifficultyLevel] = useState<AiDifficultyLevel>(3);
  const [pack, setPack] = useState<AiPack | null>(null);
  const [resultMeta, setResultMeta] = useState<{ audience: Audience; level: AiDifficultyLevel } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<{ code: string; message: string } | null>(null);
  const [peek, setPeek] = useState(false);
  const [loadingLine, setLoadingLine] = useState(0);
  const abortRef = useRef<AbortController | null>(null);
  const profile = getAiDifficultyProfile(difficultyLevel);

  useEffect(() => {
    if (!loading) return;
    setLoadingLine(0);
    const interval = window.setInterval(() => {
      setLoadingLine((line) => (line + 1) % loadingLines.length);
    }, 1800);
    return () => window.clearInterval(interval);
  }, [loading]);

  useEffect(
    () => () => {
      abortRef.current?.abort();
    },
    [],
  );

  const generate = async (options: { theme?: string; fresh?: boolean } = {}) => {
    const nextTheme = (options.theme ?? theme).trim();
    if (nextTheme.length < 2) {
      setPack(null);
      setError({ code: "INVALID_REQUEST", message: "先给 AI 一个主题，至少两个字。" });
      return;
    }
    if (loading) return;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setTheme(nextTheme);
    setLoading(true);
    setError(null);
    setPack(null);
    setPeek(false);

    try {
      const result = await generateAiPack(
        {
          theme: nextTheme,
          audience,
          difficulty: aiLevelToGameDifficulty(difficultyLevel),
          difficultyLevel,
          count: 32,
          fresh: options.fresh ?? Boolean(pack),
        },
        controller.signal,
      );
      setPack(result);
      setResultMeta({ audience, level: difficultyLevel });
      setPeek(false);
    } catch (requestError) {
      if (controller.signal.aborted) return;
      if (requestError instanceof ApiError) {
        setError({ code: requestError.code, message: requestError.message });
      } else {
        setError({ code: "UNKNOWN", message: "造词的时候走神了，再试一次吧。" });
      }
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  };

  const usePack = () => {
    if (pack) onUsePack(pack);
  };

  const difficultyCounts = pack
    ? [1, 2, 3].map((level) => pack.words.filter((word) => word.difficulty === level).length)
    : [0, 0, 0];

  const startPeek = () => setPeek(true);
  const stopPeek = () => setPeek(false);

  return (
    <div className="ai-screen">
      <SubHeader
        title="AI 造词局"
        onBack={onBack}
        right={<SoundToggle enabled={soundOn} onToggle={onToggleSound} withLabel />}
      />

      <main className="ai-lab shell">
        <div className="ai-lab__intro">
          <p className="eyebrow"><Sparkles size={15} /> DEEPSEEK WORD LAB</p>
          <h1>给一个主题，<br /><em>还你一副新词。</em></h1>
          <p className="ai-lab__lede">
            不用再翻别人的题库。说个你们家才懂的主题，DeepSeek 会现场写出 30 多个可以描述的词语。
          </p>
          <div className="ai-lab__status">
            <span className={cn("status-dot", aiConfigured === false ? "is-off" : aiConfigured ? "is-on" : "")} />
            {aiConfigured === null
              ? "正在连接服务端…"
              : aiConfigured
                ? "DeepSeek 已连接 · deepseek-chat"
                : "AI 尚未配置 · 可在本地填入 API Key"}
          </div>
        </div>

        <div className="ai-lab__grid">
          <section className="ai-form">
            <div className="ai-form__field">
              <label htmlFor="ai-theme">这局的主题是？</label>
              <div className="ai-input-wrap">
                <input
                  id="ai-theme"
                  type="text"
                  value={theme}
                  onChange={(event) => setTheme(event.target.value.slice(0, 40))}
                  placeholder="比如：太空探险、我家的猫、过年"
                  maxLength={40}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") void generate();
                  }}
                  disabled={loading}
                />
                <span className="ai-input-wrap__count">{theme.length}/40</span>
              </div>
              <div className="ai-theme-chips">
                {themes.map((item) => (
                  <button
                    key={item}
                    type="button"
                    className={cn("chip", theme === item && "is-selected")}
                    onClick={() => setTheme(item)}
                    disabled={loading}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>

            <div className="ai-form__field">
              <span className="ai-form__label">谁来玩</span>
              <div className="ai-choice-row">
                {audiences.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={cn("ai-choice", audience === item.id && "is-selected")}
                    onClick={() => setAudience(item.id)}
                    aria-pressed={audience === item.id}
                    disabled={loading}
                  >
                    <strong>{item.title}</strong>
                    <span>{item.note}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="ai-form__field">
              <div className="ai-form__label-row">
                <label className="ai-form__label" htmlFor="ai-difficulty">想要多难</label>
                <span className="ai-difficulty-badge">
                  第 {difficultyLevel} 档 · {profile.label}
                </span>
              </div>
              <div className="difficulty-slider">
                <input
                  id="ai-difficulty"
                  type="range"
                  min={1}
                  max={5}
                  step={1}
                  value={difficultyLevel}
                  onChange={(event) => {
                    setDifficultyLevel(Number(event.target.value) as AiDifficultyLevel);
                  }}
                  disabled={loading}
                  aria-valuetext={`第 ${difficultyLevel} 档，${profile.label}`}
                />
                <div className="difficulty-slider__ticks" aria-hidden>
                  {AI_DIFFICULTY_PROFILES.map((item) => (
                    <span key={item.level} className={cn(item.level === difficultyLevel && "is-active")}>
                      {item.level}
                    </span>
                  ))}
                </div>
              </div>
              <p className="difficulty-slider__desc">{profile.description}</p>
              <div
                className="difficulty-mix"
                aria-label={`题目难度比例：简单 ${profile.mix[0]}%，中等 ${profile.mix[1]}%，较难 ${profile.mix[2]}%`}
              >
                <div className="difficulty-mix__bar" aria-hidden>
                  <span className="is-easy" style={{ width: `${profile.mix[0]}%` }} />
                  <span className="is-medium" style={{ width: `${profile.mix[1]}%` }} />
                  <span className="is-hard" style={{ width: `${profile.mix[2]}%` }} />
                </div>
                <div className="difficulty-mix__legend">
                  <span><i className="is-easy" />简单 {profile.mix[0]}%</span>
                  <span><i className="is-medium" />中等 {profile.mix[1]}%</span>
                  <span><i className="is-hard" />较难 {profile.mix[2]}%</span>
                </div>
                <p className="difficulty-mix__hint">三个难度都会出现，滑杆只改变它们的比例。</p>
              </div>
            </div>

            <button
              type="button"
              className="btn btn--mustard btn--lg btn--full ai-generate"
              onClick={() => void generate()}
              disabled={loading}
            >
              {loading ? (
                <><span className="spinner" aria-hidden /> 正在造词…</>
              ) : (
                <><Sparkles size={19} /> 让 DeepSeek 出题</>
              )}
            </button>
            <p className="ai-form__fine">所有题目按 12 岁以下儿童可理解的标准生成，不满意可重写；每分钟最多 6 次。</p>

            {aiConfigured === false && (
              <details className="ai-config-note">
                <summary>本地怎么配置 DeepSeek？</summary>
                <pre>{`cp apps/server/.env.example apps/server/.env
# 填入 DEEPSEEK_API_KEY=sk-...
pnpm dev`}</pre>
              </details>
            )}
          </section>

          <section className="ai-preview" aria-live="polite">
            <div className="ai-preview__top">
              <span className="ai-preview__label">预览</span>
              <span className="ai-preview__model">{pack ? pack.model : "deepseek-chat"}</span>
            </div>

            <AnimatePresence mode="wait">
              {loading ? (
                <motion.div
                  key="loading"
                  className="ai-loading"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                >
                  <div className="ai-orb" aria-hidden>
                    <span /><span /><span />
                  </div>
                  <p>{loadingLines[loadingLine]}</p>
                  <div className="ai-loading__words" aria-hidden>
                    {["月球", "失重", "外星人", "火箭", "银河系", "宇航员"].map((word, index) => (
                      <span key={word} style={{ animationDelay: `${index * 0.12}s` }}>{word}</span>
                    ))}
                  </div>
                </motion.div>
              ) : pack ? (
                <motion.div
                  key={pack.id}
                  className="ai-result"
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                >
                  <div className="ai-result__head">
                    <PackMark pack={pack} size="lg" />
                    <div>
                      <h2>{pack.name}</h2>
                      <p>{pack.tagline}</p>
                    </div>
                  </div>
                  <div className="ai-result__meta">
                    <span>主题：{pack.theme}</span>
                    <span>{pack.wordCount} 个词</span>
                    <span>
                      {audiences.find((item) => item.id === (resultMeta?.audience ?? audience))?.title}
                    </span>
                    <span>
                      第 {resultMeta?.level ?? difficultyLevel} 档 ·{" "}
                      {getAiDifficultyProfile(resultMeta?.level ?? difficultyLevel).label}
                    </span>
                  </div>
                  <div className="ai-result__mix">
                    <span className="is-easy">简单 {difficultyCounts[0]}</span>
                    <span className="is-medium">中等 {difficultyCounts[1]}</span>
                    <span className="is-hard">较难 {difficultyCounts[2]}</span>
                  </div>

                  <div className="ai-result__sealed">
                    <span className="ai-result__sealed-icon"><Lock size={19} /></span>
                    <h3>词单已封好</h3>
                    <p>
                      这 {pack.wordCount} 个词只会在开局后逐张出现在描述者屏幕上。
                      默认封存，避免猜的人提前看到；需要检查时按住下方按钮，松开即隐藏。
                    </p>
                    <div className="ai-result__curtain" aria-hidden>
                      {Array.from({ length: 8 }).map((_, index) => (
                        <span key={index} />
                      ))}
                    </div>
                    <div className="ai-result__peek-row">
                      <button
                        type="button"
                        className={cn("ai-peek-btn", peek && "is-peeking")}
                        onPointerDown={startPeek}
                        onPointerUp={stopPeek}
                        onPointerLeave={stopPeek}
                        onPointerCancel={stopPeek}
                        onKeyDown={(event) => {
                          if (event.key === " " || event.key === "Enter") {
                            event.preventDefault();
                            startPeek();
                          }
                        }}
                        onKeyUp={(event) => {
                          if (event.key === " " || event.key === "Enter") {
                            event.preventDefault();
                            stopPeek();
                          }
                        }}
                        onBlur={stopPeek}
                        onContextMenu={(event) => event.preventDefault()}
                        aria-pressed={peek}
                      >
                        {peek ? <><Lock size={15} /> 松开，封回去</> : <><Eye size={15} /> 按住偷看词单</>}
                      </button>
                      <span>{peek ? "偷看中" : "仅主办人查看"}</span>
                    </div>
                    {peek && (
                      <div className="ai-result__words" aria-live="polite">
                        {pack.words.map((word) => (
                          <span
                            key={word.id}
                            className={cn("ai-word", `ai-word--d${word.difficulty}`)}
                          >
                            {word.word}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="ai-result__actions">
                    <button type="button" className="btn btn--paper btn--lg" onClick={usePack}>
                      用这组词开一局
                      <ArrowRight size={19} />
                    </button>
                    <button
                      type="button"
                      className="btn btn--ghost-paper"
                      onClick={() => void generate({ fresh: true })}
                    >
                      <Refresh size={17} /> 换一副
                    </button>
                  </div>
                </motion.div>
              ) : error ? (
                <motion.div
                  key="error"
                  className="ai-error"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                >
                  <span className="ai-error__mark">!</span>
                  <h2>{error.code === "AI_NOT_CONFIGURED" ? "还差一把钥匙" : "AI 卡壳了"}</h2>
                  <p>{error.message}</p>
                  <button type="button" className="btn btn--paper" onClick={() => void generate()}>
                    <Refresh size={17} /> 再试一次
                  </button>
                </motion.div>
              ) : (
                <motion.div
                  key="empty"
                  className="ai-empty"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                >
                  <div className="ai-empty__cards" aria-hidden>
                    <span>太空探险</span>
                    <span>我家的猫</span>
                    <span>过年</span>
                  </div>
                  <h2>词会长在这里</h2>
                  <p>写一个主题，或者点一个现成的，AI 会现场写一副 32 个词的题库。</p>
                  <div className="ai-empty__samples" aria-hidden>
                    <span>月球</span><span>失重</span><span>外星人</span><span>火箭</span>
                    <span>银河系</span><span>宇航员</span><span>望远镜</span><span>流星雨</span>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </section>
        </div>
      </main>
    </div>
  );
};
