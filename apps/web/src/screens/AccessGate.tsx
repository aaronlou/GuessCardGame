import { useEffect, useRef, useState } from "react";
import { Brand } from "../components/Brand";
import { ArrowRight, Lock } from "../components/Icons";
import { ApiError } from "../lib/api";
import { cn } from "../lib/utils";

interface AccessGateProps {
  checking: boolean;
  onUnlock: (code: string) => Promise<void>;
}

const CODE_LENGTH = 6;

export const AccessGate = ({ checking, onUnlock }: AccessGateProps) => {
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [shake, setShake] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const shakeTimer = useRef<number | null>(null);

  useEffect(() => {
    if (!checking) inputRef.current?.focus();
  }, [checking]);

  useEffect(
    () => () => {
      if (shakeTimer.current) window.clearTimeout(shakeTimer.current);
    },
    [],
  );

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (code.length !== CODE_LENGTH || submitting || checking) return;
    setSubmitting(true);
    setError(null);
    try {
      await onUnlock(code);
    } catch (requestError) {
      setError(
        requestError instanceof ApiError
          ? requestError.message
          : "暗号验证失败，请稍后再试。",
      );
      setCode("");
      setShake(true);
      if (shakeTimer.current) window.clearTimeout(shakeTimer.current);
      shakeTimer.current = window.setTimeout(() => setShake(false), 500);
      inputRef.current?.focus();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="gate-screen">
      <header className="gate-header shell">
        <Brand />
        <span className="gate-header__tag"><Lock size={13} /> FAMILY ONLY</span>
      </header>

      <main className="gate">
        <section className={cn("gate__card", shake && "is-shaking")}>
          <span className="gate__stamp">仅限家人</span>
          <span className="gate__icon"><Lock size={26} /></span>
          <p className="eyebrow">A QUIET DOOR</p>
          <h1>
            对个暗号，
            <br />
            <span>再开席。</span>
          </h1>
          <p className="gate__lede">
            为了不让陌生人乱造题、消耗家里的 AI 额度，进门前请先对上家庭暗号。
          </p>

          {checking ? (
            <div className="gate__checking">
              <span className="spinner" aria-hidden />
              正在确认门禁…
            </div>
          ) : (
            <form className="gate__form" onSubmit={submit}>
              <label className="sr-only" htmlFor="gate-code">六位家庭暗号</label>
              <div className="gate-code" onClick={() => inputRef.current?.focus()}>
                {Array.from({ length: CODE_LENGTH }).map((_, index) => (
                  <span
                    key={index}
                    className={cn(
                      "gate-code__cell",
                      code[index] && "is-filled",
                      index === code.length && "is-active",
                    )}
                  >
                    {code[index] ?? ""}
                  </span>
                ))}
                <input
                  id="gate-code"
                  ref={inputRef}
                  className="gate-code__input"
                  value={code}
                  onChange={(event) => {
                    setCode(event.target.value.replace(/\D/g, "").slice(0, CODE_LENGTH));
                    setError(null);
                  }}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={CODE_LENGTH}
                  disabled={submitting}
                  aria-label="六位家庭暗号"
                />
              </div>
              <p className="gate__hint">六位数字 · 输入完按回车</p>
              {error && <p className="gate__error" role="alert">{error}</p>}
              <button
                type="submit"
                className="btn btn--primary btn--xl gate__submit"
                disabled={code.length !== CODE_LENGTH || submitting}
              >
                {submitting ? <><span className="spinner" aria-hidden /> 正在验证…</> : <>进入游戏 <ArrowRight size={20} /></>}
              </button>
            </form>
          )}

          <p className="gate__note">验证通过后，这台设备会记住 30 天。</p>
        </section>

        <aside className="gate__note-card" aria-hidden>
          <span className="gate__note-line" />
          <p>今晚的暗号，<br />只留给自家人。</p>
          <span className="gate__note-mark">✳</span>
        </aside>
      </main>

      <footer className="gate-footer shell">
        <span>词不达意 · 家庭猜词局</span>
        <span>CI BU DA YI · 2026</span>
      </footer>
    </div>
  );
};
