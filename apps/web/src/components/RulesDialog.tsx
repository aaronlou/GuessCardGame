import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { X } from "./Icons";

interface RulesDialogProps {
  open: boolean;
  onClose: () => void;
}

const rules = [
  {
    title: "一个人看词，全家人猜",
    body: "描述者拿着手机看词，只能用嘴说、用手比划，不能把卡片给猜的人看。",
  },
  {
    title: "不能说出词里的字",
    body: "同音字、谐音、英文直译、拆字都不行。说漏嘴了？这一分就当没看见。",
  },
  {
    title: "猜对点「猜对了」",
    body: "家人喊出正确答案，描述者点一下绿色按钮，立刻换下一张。卡住了就点「跳过」。",
  },
  {
    title: "时间到，换人",
    body: "每队轮流来描述。所有轮次结束后，猜对更多的队伍获胜。平局就抱一个，再来一局。",
  },
];

export const RulesDialog = ({ open, onClose }: RulesDialogProps) => {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          className="modal"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) onClose();
          }}
        >
          <motion.section
            className="modal__card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="rules-title"
            initial={{ y: 24, scale: 0.97, rotate: -0.5 }}
            animate={{ y: 0, scale: 1, rotate: 0 }}
            exit={{ y: 18, scale: 0.98, opacity: 0 }}
            transition={{ type: "spring", stiffness: 320, damping: 28 }}
          >
            <header className="modal__head">
              <div>
                <p className="eyebrow">HOW TO PLAY</p>
                <h2 id="rules-title">三分钟，学会把话说歪</h2>
              </div>
              <button ref={closeRef} type="button" className="icon-btn" onClick={onClose} aria-label="关闭规则">
                <X size={20} />
              </button>
            </header>
            <ol className="rules-list">
              {rules.map((rule, index) => (
                <li key={rule.title} className="rules-list__item">
                  <span className="rules-list__num">{String(index + 1).padStart(2, "0")}</span>
                  <div>
                    <h3>{rule.title}</h3>
                    <p>{rule.body}</p>
                  </div>
                </li>
              ))}
            </ol>
            <div className="modal__foot">
              <span className="hand-note">说歪了也没关系，开心最重要。</span>
              <button type="button" className="btn btn--primary" onClick={onClose}>
                知道啦，开玩
              </button>
            </div>
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
};
