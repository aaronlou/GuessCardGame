import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Check, Flame, Pause, Play, Timer, Trophy, X } from "../components/Icons";
import { TimerRing } from "../components/TimerRing";
import {
  currentCard,
  currentSlot,
  teamScores,
  teamStats,
  type MatchState,
} from "../game/engine";
import { useTurnTimer } from "../game/useTurnTimer";
import { sound } from "../lib/sound";
import { cn } from "../lib/utils";

interface GameScreenProps {
  match: MatchState;
  onCorrect: () => void;
  onSkip: () => void;
  onEndTurn: (reason?: "timeout" | "manual") => void;
  onExit: () => void;
}

type Feedback = "correct" | "skip" | null;

export const GameScreen = ({ match, onCorrect, onSkip, onEndTurn, onExit }: GameScreenProps) => {
  const slot = currentSlot(match);
  const card = currentCard(match);
  const team = slot?.team ?? 0;
  const teamName = match.settings.teamNames[team];
  const teamColor = team === 0 ? "#D9542F" : "#2E6D5C";
  const scores = teamScores(match);
  const stats = teamStats(match);
  const [paused, setPaused] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [lastAction, setLastAction] = useState<Feedback>(null);
  const [feedbackKey, setFeedbackKey] = useState(0);
  const feedbackTimer = useRef<number | null>(null);
  const lastTickRef = useRef<number | null>(null);

  const durationMs = match.settings.duration * 1000;
  const handleExpire = useCallback(() => {
    sound.timeUp();
    onEndTurn("timeout");
  }, [onEndTurn]);
  const { remainingMs } = useTurnTimer({ durationMs, running: !paused, onExpire: handleExpire });

  const flash = useCallback((type: Exclude<Feedback, null>) => {
    setFeedback(type);
    setLastAction(type);
    setFeedbackKey((key) => key + 1);
    if (feedbackTimer.current) window.clearTimeout(feedbackTimer.current);
    feedbackTimer.current = window.setTimeout(() => setFeedback(null), 460);
  }, []);

  const correct = useCallback(() => {
    if (paused || match.phase !== "playing") return;
    sound.correct();
    flash("correct");
    onCorrect();
  }, [flash, match.phase, onCorrect, paused]);

  const skip = useCallback(() => {
    if (paused || match.phase !== "playing") return;
    sound.skip();
    flash("skip");
    onSkip();
  }, [flash, match.phase, onSkip, paused]);

  useEffect(() => {
    if (paused) return;
    const seconds = Math.ceil(remainingMs / 1000);
    if (seconds > 0 && seconds <= 10 && seconds !== lastTickRef.current) {
      lastTickRef.current = seconds;
      sound.tick(seconds <= 3);
    }
  }, [remainingMs, paused]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat) return;
      const target = event.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;

      const interactiveTarget = target?.closest("button, a, [role='button']");
      if (event.code === "Space" || event.key === " ") {
        if (interactiveTarget) return;
        event.preventDefault();
        if (!paused) correct();
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        if (!paused) skip();
      } else if (event.key === "Escape" || event.key.toLowerCase() === "p") {
        event.preventDefault();
        setPaused((value) => !value);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [correct, paused, skip]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === "hidden") setPaused(true);
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  useEffect(
    () => () => {
      if (feedbackTimer.current) window.clearTimeout(feedbackTimer.current);
    },
    [],
  );

  const endTurn = () => {
    setPaused(false);
    onEndTurn("manual");
  };

  const quit = () => {
    if (window.confirm("现在退出，本局不会计入战绩。确定吗？")) onExit();
  };

  return (
    <div
      className="game"
      style={{ "--team-color": teamColor } as React.CSSProperties}
    >
      <header className="game__top">
        <div className="game__identity">
          <span className={cn("team-dot", team === 0 ? "is-tomato" : "is-teal")} />
          <div>
            <strong>{teamName}</strong>
            <span>第 {slot?.round ?? 1} 轮 · 第 {slot?.index !== undefined ? slot.index + 1 : 1} / {match.schedule.length} 棒</span>
          </div>
        </div>

        <div className="game__progress">
          <div className="game__progress-track">
            {match.schedule.map((_, index) => (
              <span
                key={index}
                className={cn(
                  "game__progress-dot",
                  index < match.turnIndex && "is-done",
                  index === match.turnIndex && "is-current",
                )}
              />
            ))}
          </div>
          <span>{match.settings.pack.name}</span>
        </div>

        <div className="game__clock">
          <TimerRing remainingMs={remainingMs} totalMs={durationMs} paused={paused} />
          <button
            type="button"
            className="game__pause"
            onClick={() => setPaused((value) => !value)}
            aria-label={paused ? "继续本轮" : "暂停本轮"}
          >
            {paused ? <Play size={18} /> : <Pause size={18} />}
          </button>
        </div>
      </header>

      <main className="game__body">
        <div className="game__stage">
          <div className="game__card-holder">
            <AnimatePresence mode="popLayout" initial={false}>
              {card ? (
                <motion.article
                  key={`${match.cursor}-${card.id}`}
                  className={cn("word-card", feedback === "correct" && "is-correct")}
                  initial={{ opacity: 0, y: 26, scale: 0.97, rotate: -0.8 }}
                  animate={{ opacity: 1, y: 0, scale: 1, rotate: 0 }}
                  exit={{
                    opacity: 0,
                    y: lastAction === "correct" ? -58 : 30,
                    x: lastAction === "skip" ? 70 : 0,
                    rotate: lastAction === "correct" ? 2.5 : -3,
                    transition: { duration: 0.18 },
                  }}
                  transition={{ type: "spring", stiffness: 380, damping: 32 }}
                >
                  <div className="word-card__top">
                    <span className="word-card__eye">描述者看这里</span>
                    <span className={cn("word-card__pack", card.sourcePackName && "is-reserve")}>
                      {card.sourcePackName === "AI 现场出题"
                        ? card.sourcePackName
                        : card.sourcePackName
                          ? `加时补充 · ${card.sourcePackName}`
                          : match.settings.pack.name}
                    </span>
                  </div>
                  <div className="word-card__center">
                    <p className="word-card__pinyin">{card.pinyin || "\u00A0"}</p>
                    <h1
                      className={cn(
                        "word-card__word",
                        [...card.word].length >= 6 && "is-long",
                        [...card.word].length >= 8 && "is-xlong",
                      )}
                    >
                      {card.word}
                    </h1>
                    <span className="word-card__difficulty" aria-label={`难度 ${card.difficulty}`}>
                      {[1, 2, 3].map((dot) => (
                        <i key={dot} className={cn(dot <= card.difficulty && "is-on")} />
                      ))}
                    </span>
                  </div>
                  <div className="word-card__rules">
                    <span className="word-card__rule-label">不能说</span>
                    <span>卡片上的字</span>
                    <span>谐音</span>
                    <span>英文直译</span>
                  </div>
                  <div className="word-card__serial" aria-hidden>
                    NO. {String(match.cursor + 1).padStart(2, "0")}
                  </div>
                  <span className="word-card__corner word-card__corner--tl" aria-hidden />
                  <span className="word-card__corner word-card__corner--br" aria-hidden />
                </motion.article>
              ) : (
                <div className="word-card word-card--empty">
                  <p>本场题目都用完了</p>
                  <span>同一局不会重复出题，下一局再来。</span>
                  <button type="button" className="btn btn--secondary" onClick={endTurn}>
                    结束本轮
                  </button>
                </div>
              )}
            </AnimatePresence>

            <AnimatePresence>
              {feedback && (
                <motion.div
                  key={feedbackKey}
                  className={cn("game-feedback", `game-feedback--${feedback}`)}
                  initial={{ opacity: 0, scale: 0.7, y: 10, rotate: -5 }}
                  animate={{ opacity: 1, scale: 1, y: 0, rotate: feedback === "correct" ? -3 : 2 }}
                  exit={{ opacity: 0, y: -22, scale: 0.96 }}
                  transition={{ type: "spring", stiffness: 420, damping: 24 }}
                  aria-live="polite"
                >
                  {feedback === "correct" ? <Check size={26} /> : <X size={24} />}
                  {feedback === "correct" ? "猜对了 +1" : "跳过"}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div className="game__mobile-stats">
            <span><strong>{match.turnCorrect.length}</strong> 猜对</span>
            <span><strong>{match.turnSkipped.length}</strong> 跳过</span>
            <span><Flame size={15} /> 连击 <strong>{match.streak}</strong></span>
          </div>
        </div>

        <aside className="game__aside">
          <div className="live-score-card" style={{ "--team-color": teamColor } as React.CSSProperties}>
            <span className="live-score-card__label">本轮得分</span>
            <div className="live-score-card__row">
              <strong>{scores[team]}</strong>
              <span>分</span>
            </div>
            <p>{teamName}，{match.turnCorrect.length >= 5 ? "手感正热！" : "继续，别停！"}</p>
          </div>

          <div className="turn-stats-panel">
            <h3>这一棒</h3>
            <div className="turn-stats-panel__grid">
              <div>
                <span>猜对</span>
                <strong>{match.turnCorrect.length}</strong>
              </div>
              <div>
                <span>跳过</span>
                <strong>{match.turnSkipped.length}</strong>
              </div>
              <div>
                <span>连击</span>
                <strong>{match.streak}</strong>
              </div>
              <div>
                <span>最高连击</span>
                <strong>{match.bestStreak}</strong>
              </div>
            </div>
          </div>

          <div className="mini-scoreboard">
            <h3><Trophy size={15} /> 当前比分</h3>
            {match.settings.teamNames.map((name, index) => (
              <div
                key={index}
                className={cn("mini-scoreboard__row", index === team && "is-active")}
              >
                <span className={cn("team-dot", index === 0 ? "is-tomato" : "is-teal")} />
                <span>{name}</span>
                <strong>{index === 0 ? scores[0] : scores[1]}</strong>
                <em>{index === 0 ? stats[0].correct : stats[1].correct} 猜对</em>
              </div>
            ))}
          </div>

          <div className="shortcut-hints">
            <span><kbd>空格</kbd> 猜对了</span>
            <span><kbd>→</kbd> 跳过</span>
            <span><kbd>P</kbd> 暂停</span>
          </div>
        </aside>
      </main>

      <footer className="game__actions">
        <button type="button" className="action-btn action-btn--skip" onClick={skip} disabled={paused}>
          <X size={24} />
          <span>跳过</span>
          <kbd>→</kbd>
        </button>
        <button type="button" className="action-btn action-btn--correct" onClick={correct} disabled={paused}>
          <Check size={26} />
          <span>猜对了</span>
          <kbd>空格</kbd>
        </button>
      </footer>

      <AnimatePresence>
        {paused && (
          <motion.div
            className="pause-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              className="pause-overlay__card"
              initial={{ y: 18, scale: 0.97 }}
              animate={{ y: 0, scale: 1 }}
              exit={{ y: 10, scale: 0.98 }}
              transition={{ type: "spring", stiffness: 320, damping: 26 }}
            >
              <span className="pause-overlay__stamp">中场休息</span>
              <h2>先喘口气。</h2>
              <p>计时已经暂停，准备好再继续。</p>
              <div className="pause-overlay__time">
                <Timer size={18} /> 还剩 {Math.ceil(remainingMs / 1000)} 秒
              </div>
              <div className="pause-overlay__actions">
                <button type="button" className="btn btn--primary btn--lg" onClick={() => setPaused(false)}>
                  <Play size={18} /> 继续本轮
                </button>
                <button type="button" className="btn btn--secondary" onClick={endTurn}>
                  结束本轮
                </button>
              </div>
              <button type="button" className="text-link pause-overlay__quit" onClick={quit}>
                放弃整局，回到首页
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
