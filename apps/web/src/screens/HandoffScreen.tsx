import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { ArrowRight, Timer, Trophy, Users } from "../components/Icons";
import { currentSlot, teamScores, type MatchState } from "../game/engine";
import { sound } from "../lib/sound";
import { cn } from "../lib/utils";

interface HandoffScreenProps {
  match: MatchState;
  onBegin: () => void;
  onExit: () => void;
}

export const HandoffScreen = ({ match, onBegin, onExit }: HandoffScreenProps) => {
  const slot = currentSlot(match);
  const [count, setCount] = useState<number | null>(null);
  const team = slot?.team ?? 0;
  const teamColor = team === 0 ? "#D9542F" : "#2E6D5C";
  const scores = teamScores(match);
  const totalTurns = match.schedule.length;

  useEffect(() => {
    if (count === null) return;
    if (count === 0) {
      sound.countdown(true);
      const timer = window.setTimeout(onBegin, 380);
      return () => window.clearTimeout(timer);
    }
    sound.countdown(count === 1);
    const timer = window.setTimeout(() => setCount((value) => (value ?? 1) - 1), 720);
    return () => window.clearTimeout(timer);
  }, [count, onBegin]);

  const ready = () => {
    if (count !== null) return;
    sound.handoff();
    setCount(3);
  };

  const exit = () => {
    if (window.confirm("退出后本局不会计入战绩，确定要先不玩了吗？")) onExit();
  };

  return (
    <div
      className="handoff"
      style={{ "--team-color": teamColor } as React.CSSProperties}
    >
      <div className="handoff__noise" aria-hidden />
      <button type="button" className="handoff__quit" onClick={exit}>
        先不玩了
      </button>

      <motion.main
        className="handoff__content"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="handoff__top">
          <span className="handoff__round">
            第 {slot?.index !== undefined ? slot.index + 1 : 1} 棒 / 共 {totalTurns} 棒
          </span>
          <span className="handoff__round-dot" aria-hidden>✳</span>
          <span className="handoff__round">第 {slot?.round ?? 1} 轮</span>
        </div>

        <p className="handoff__kicker">把手机交给</p>
        <h1 className="handoff__team">
          {match.settings.teamNames[team]}
          <span>的描述者</span>
        </h1>
        <p className="handoff__desc">
          其他人先别偷看。接下来的 {match.settings.duration} 秒，你负责说，全队负责猜。
        </p>

        <div className="handoff__rules">
          <span><Users size={16} /> 描述者看词</span>
          <span><Timer size={16} /> {match.settings.duration} 秒倒计时</span>
          <span><Trophy size={16} /> 猜对得分</span>
        </div>

        <div className="handoff__scoreboard">
          {match.settings.teamNames.map((name, index) => (
            <div
              key={index}
              className={cn("handoff__score", index === team && "is-current")}
            >
              <span className={cn("score-dot", index === 0 ? "is-tomato" : "is-teal")} />
              <span>{name}</span>
              <strong>{scores[index]}</strong>
            </div>
          ))}
        </div>

        <div className="handoff__rule-card">
          <span className="handoff__rule-stamp">规则</span>
          <p>不能说出词里的任何一个字，不能谐音、不能英文直译。卡住了就跳过。</p>
        </div>

        <button type="button" className="btn btn--paper btn--xl handoff__cta" onClick={ready}>
          我准备好了
          <ArrowRight size={21} />
        </button>
        <p className="handoff__hint">按下按钮后，有 3 秒准备时间</p>
      </motion.main>

      <AnimatePresence>
        {count !== null && (
          <motion.div
            className="countdown-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.span
              key={count}
              initial={{ scale: 0.4, opacity: 0, rotate: -8 }}
              animate={{ scale: 1, opacity: 1, rotate: 0 }}
              exit={{ scale: 1.4, opacity: 0 }}
              transition={{ type: "spring", stiffness: 300, damping: 22 }}
              className="countdown-overlay__num"
            >
              {count === 0 ? "开始！" : count}
            </motion.span>
            <span className="countdown-overlay__note">
              {count === 0 ? "描述者，开讲！" : "深呼吸，准备好"}
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
