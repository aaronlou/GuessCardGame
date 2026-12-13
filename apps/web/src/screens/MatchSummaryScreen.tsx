import confetti from "canvas-confetti";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, Flame, Home, Refresh, Sparkles, Trophy, X } from "../components/Icons";
import { matchTotals, teamScores, teamStats, teamWordReview, type MatchState } from "../game/engine";
import { sound } from "../lib/sound";
import type { LocalStats } from "../lib/storage";
import { cn } from "../lib/utils";

interface MatchSummaryScreenProps {
  match: MatchState;
  stats: LocalStats;
  onReplay: () => Promise<void>;
  onSetup: () => void;
  onHome: () => void;
}

const fireConfetti = () => {
  const colors = ["#D9542F", "#2E6D5C", "#E8B23C", "#F6EBD7", "#8C4A5E"];
  confetti({
    particleCount: 110,
    spread: 76,
    origin: { y: 0.35 },
    colors,
    scalar: 1.05,
    ticks: 180,
  });
  window.setTimeout(() => {
    void confetti({ particleCount: 55, angle: 60, spread: 55, origin: { x: 0, y: 0.65 }, colors });
    void confetti({ particleCount: 55, angle: 120, spread: 55, origin: { x: 1, y: 0.65 }, colors });
  }, 220);
};

export const MatchSummaryScreen = ({
  match,
  stats,
  onReplay,
  onSetup,
  onHome,
}: MatchSummaryScreenProps) => {
  const totals = matchTotals(match);
  const scores = teamScores(match);
  const teamDetails = teamStats(match);
  const winner = totals.winner;
  const reducedMotion = useReducedMotion();
  const firedRef = useRef(false);
  const [replaying, setReplaying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const winnerName = winner === null ? null : match.settings.teamNames[winner];
  const wordReview = [0, 1].map((team) => ({
    name: match.settings.teamNames[team],
    team,
    ...teamWordReview(match, team as 0 | 1),
  }));
  const bestTurn = [...match.results].sort(
    (a, b) => b.correct.length - a.correct.length || b.bestStreak - a.bestStreak,
  )[0];

  useEffect(() => {
    if (firedRef.current) return;
    firedRef.current = true;
    sound.win();
  }, []);

  useEffect(() => {
    if (reducedMotion) return;
    const timer = window.setTimeout(fireConfetti, 320);
    return () => window.clearTimeout(timer);
  }, [reducedMotion]);

  const replay = async () => {
    if (replaying) return;
    setReplaying(true);
    setError(null);
    try {
      await onReplay();
    } catch (replayError) {
      setError(replayError instanceof Error ? replayError.message : "再来一局失败，请重试。");
      setReplaying(false);
    }
  };

  return (
    <div
      className="match-summary"
      style={{
        "--winner-color": winner === null ? "#8C4A5E" : winner === 0 ? "#D9542F" : "#2E6D5C",
      } as React.CSSProperties}
    >
      <div className="match-summary__sun" aria-hidden />
      <div className="match-summary__star match-summary__star--a" aria-hidden>✳</div>
      <div className="match-summary__star match-summary__star--b" aria-hidden>✳</div>

      <motion.main
        className="match-summary__content"
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      >
        <p className="match-summary__eyebrow">
          <Sparkles size={15} />
          本局结束 · 已记入家庭账本
        </p>

        <div className="winner-banner">
          <span className="winner-banner__stamp">FINAL</span>
          <h1>
            {winnerName ? (
              <>
                <span>{winnerName}</span>，今晚的嘴替！
              </>
            ) : (
              <>谁也不服谁，<span>平局！</span></>
            )}
          </h1>
          <p>
            {winnerName
              ? `以 ${Math.max(scores[0], scores[1])} 分拿下这一局。输的队伍，洗碗还是再来一局？`
              : `两边都是 ${scores[0]} 分。这种默契，建议直接加赛。`}
          </p>
        </div>

        <div className="final-teams">
          {match.settings.teamNames.map((name, index) => {
            const detail = teamDetails[index];
            const isWinner = winner === index;
            return (
              <div
                key={index}
                className={cn(
                  "final-team",
                  index === 0 ? "is-tomato" : "is-teal",
                  isWinner && "is-winner",
                )}
              >
                <div className="final-team__head">
                  <span className="final-team__dot" />
                  <span>{name}</span>
                  {isWinner && <span className="final-team__crown"><Trophy size={15} /> WIN</span>}
                </div>
                <div className="final-team__score">
                  <strong>{scores[index]}</strong>
                  <span>分</span>
                </div>
                <div className="final-team__stats">
                  <span>猜对 <strong>{detail.correct}</strong></span>
                  <span>跳过 <strong>{detail.skipped}</strong></span>
                  <span>最高连击 <strong>{detail.bestStreak}</strong></span>
                </div>
              </div>
            );
          })}
        </div>

        <div className="final-metrics">
          <div><span>全场猜对</span><strong>{totals.correct}</strong><em>个词</em></div>
          <div><span>命中率</span><strong>{totals.accuracy}</strong><em>%</em></div>
          <div><span>最高连击</span><strong>{totals.bestStreak}</strong><em>个</em></div>
          <div><span>家庭总战绩</span><strong>{stats.games}</strong><em>局</em></div>
        </div>

        {bestTurn && bestTurn.correct.length > 0 && (
          <div className="final-highlight">
            <span className="final-highlight__label"><Flame size={16} /> 本场高光</span>
            <p>
              {match.settings.teamNames[bestTurn.team]} 在第 {bestTurn.round} 轮一口气猜对
              <strong> {bestTurn.correct.length} </strong>个词，连击到 <strong>{bestTurn.bestStreak}</strong>。
            </p>
          </div>
        )}

        <section className="final-review" aria-labelledby="final-review-title">
          <div className="final-review__head">
            <div>
              <p className="eyebrow">WORD RECAP</p>
              <h2 id="final-review-title">答对的和答错的，都在这里。</h2>
            </div>
            <span className="final-review__note">完整词单</span>
          </div>
          <div className="final-review__teams">
            {wordReview.map((team) => (
              <article
                className={cn("final-review__team", team.team === 0 ? "is-tomato" : "is-teal")}
                key={team.team}
              >
                <header className="final-review__team-head">
                  <span className="final-team__dot" />
                  <strong>{team.name}</strong>
                  <span>{team.correct.length} 对 · {team.skipped.length} 跳过</span>
                </header>

                <div className="final-review__group">
                  <div className="final-review__group-head">
                    <span className="final-review__group-icon is-correct"><Check size={12} /></span>
                    答对了
                  </div>
                  <div className="word-chips final-review__words">
                    {team.correct.length ? (
                      team.correct.map((item, index) => (
                        <span className="word-chip word-chip--correct" key={`${item.id}-${index}`}>
                          <Check size={12} /> {item.word}
                        </span>
                      ))
                    ) : (
                      <span className="word-chips__empty">没有答对的词。</span>
                    )}
                  </div>
                </div>

                <div className="final-review__group final-review__group--wrong">
                  <div className="final-review__group-head">
                    <span className="final-review__group-icon is-wrong"><X size={12} /></span>
                    答错 / 跳过 <em>没猜出来</em>
                  </div>
                  <div className="word-chips final-review__words">
                    {team.skipped.length ? (
                      team.skipped.map((item, index) => (
                        <span className="word-chip word-chip--skip" key={`${item.id}-${index}`}>
                          <X size={11} /> {item.word}
                        </span>
                      ))
                    ) : (
                      <span className="word-chips__empty">一个都没跳过，漂亮。</span>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        {error && <div className="form-error" role="alert">{error}</div>}

        <div className="match-summary__actions">
          <button
            type="button"
            className="btn btn--primary btn--xl"
            onClick={() => void replay()}
            disabled={replaying}
          >
            {replaying ? <><span className="spinner" aria-hidden /> 正在洗牌…</> : <><Refresh size={20} /> 再来一局</>}
          </button>
          <button type="button" className="btn btn--secondary btn--lg" onClick={onSetup}>
            换个题库
            <ArrowRight size={18} />
          </button>
          <button type="button" className="btn btn--plain" onClick={onHome}>
            <Home size={17} /> 回首页
          </button>
        </div>

        <p className="match-summary__fine">
          累计猜对 {stats.totalCorrect} 个词 · 最佳单轮 {stats.bestTurnScore} 分 · 最佳连击 {stats.bestStreak}
        </p>
      </motion.main>
    </div>
  );
};
