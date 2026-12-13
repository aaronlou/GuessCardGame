import { motion } from "motion/react";
import { ArrowRight, Check, Flame, Trophy, X } from "../components/Icons";
import { teamScores, type MatchState } from "../game/engine";
import { cn } from "../lib/utils";

interface TurnSummaryScreenProps {
  match: MatchState;
  onNext: () => void;
  onReveal: () => void;
  onExit: () => void;
}

export const TurnSummaryScreen = ({ match, onNext, onReveal, onExit }: TurnSummaryScreenProps) => {
  const result = match.results[match.results.length - 1];
  const isLast = match.turnIndex >= match.schedule.length - 1;
  const nextSlot = match.schedule[match.turnIndex + 1];
  const scores = teamScores(match);
  const team = result?.team ?? 0;
  const teamName = match.settings.teamNames[team];
  const attempts = (result?.correct.length ?? 0) + (result?.skipped.length ?? 0);
  const accuracy = attempts === 0 ? 0 : Math.round(((result?.correct.length ?? 0) / attempts) * 100);
  const nextName = nextSlot ? match.settings.teamNames[nextSlot.team] : "";
  const feelGood = accuracy >= 70 && (result?.correct.length ?? 0) >= 4;

  const quit = () => {
    if (window.confirm("现在退出，本局不会计入战绩。确定吗？")) onExit();
  };

  return (
    <div
      className="turn-summary"
      style={{ "--team-color": team === 0 ? "#D9542F" : "#2E6D5C" } as React.CSSProperties}
    >
      <div className="turn-summary__wash" aria-hidden />
      <motion.main
        className="turn-summary__content"
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
      >
        <p className="turn-summary__kicker">
          第 {match.turnIndex + 1} / {match.schedule.length} 棒 ·{" "}
          {result?.reason === "manual" ? "提前收棒" : "时间到"}
        </p>
        <div className="turn-summary__scoreline">
          <span className="turn-summary__team">{teamName}</span>
          <strong>{result?.correct.length ?? 0}</strong>
          <span className="turn-summary__unit">分</span>
        </div>
        <p className="turn-summary__lede">
          {feelGood ? "这一棒，全家配合得像开了挂。" : "没关系，笑到了就算赢。"}
        </p>

        <div className="turn-summary__metrics">
          <div><Check size={18} /><span>猜对</span><strong>{result?.correct.length ?? 0}</strong></div>
          <div><X size={18} /><span>跳过</span><strong>{result?.skipped.length ?? 0}</strong></div>
          <div><Trophy size={18} /><span>命中率</span><strong>{accuracy}%</strong></div>
          <div><Flame size={18} /><span>最高连击</span><strong>{result?.bestStreak ?? 0}</strong></div>
        </div>

        <div className="turn-review">
          <section className="turn-review__panel turn-review__panel--correct">
            <header className="turn-review__head">
              <span className="turn-review__title">
                <span className="turn-review__icon"><Check size={14} /></span>
                答对了
              </span>
              <strong>{result?.correct.length ?? 0} 个</strong>
            </header>
            <div className="word-chips">
              {result?.correct.length ? (
                result.correct.map((item, index) => (
                  <span className="word-chip word-chip--correct" key={`${item.id}-${index}`}>
                    <Check size={13} /> {item.word}
                  </span>
                ))
              ) : (
                <span className="word-chips__empty">这一棒先欠着，下一棒再来。</span>
              )}
            </div>
          </section>

          <section className="turn-review__panel turn-review__panel--wrong">
            <header className="turn-review__head">
              <span className="turn-review__title">
                <span className="turn-review__icon"><X size={14} /></span>
                答错 / 跳过
              </span>
              <strong>{result?.skipped.length ?? 0} 个</strong>
            </header>
            <div className="word-chips">
              {result?.skipped.length ? (
                result.skipped.map((item, index) => (
                  <span className="word-chip word-chip--skip" key={`${item.id}-${index}`}>
                    <X size={11} /> {item.word}
                  </span>
                ))
              ) : (
                <span className="word-chips__empty">一个都没跳过，漂亮。</span>
              )}
            </div>
          </section>
        </div>

        <div className="turn-summary__scoreboard">
          {match.settings.teamNames.map((name, index) => (
            <div key={index} className={cn("summary-score", index === team && "is-current")}>
              <span className={cn("score-dot", index === 0 ? "is-tomato" : "is-teal")} />
              <span>{name}</span>
              <strong>{scores[index]}</strong>
            </div>
          ))}
        </div>

        <div className="turn-summary__actions">
          <button
            type="button"
            className="btn btn--primary btn--xl"
            onClick={isLast ? onReveal : onNext}
          >
            {isLast ? (
              <>看看谁赢了 <Trophy size={20} /></>
            ) : (
              <>交给 {nextName} <ArrowRight size={20} /></>
            )}
          </button>
          <button type="button" className="text-link turn-summary__quit" onClick={quit}>
            今天先玩到这
          </button>
        </div>
        <p className="turn-summary__fine">本轮成绩已经计入比分，继续下一棒吧。</p>
      </motion.main>
    </div>
  );
};
