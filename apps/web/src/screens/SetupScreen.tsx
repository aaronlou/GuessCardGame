import type { AiPack, GameDifficulty, PackMeta } from "@cibudayi/shared";
import { motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Check, Sparkles } from "../components/Icons";
import { PackCard } from "../components/PackCard";
import { PackMark } from "../components/PackMark";
import { SubHeader } from "../components/SiteHeader";
import { SoundToggle } from "../components/SoundToggle";
import type { MatchSettings } from "../game/engine";
import { loadPreferences, type Preferences } from "../lib/storage";
import { cn } from "../lib/utils";

interface SetupScreenProps {
  packs: PackMeta[];
  packsStatus: "loading" | "ready" | "error";
  packsError: string | null;
  customPack: AiPack | null;
  initialPackId: string;
  soundOn: boolean;
  onToggleSound: () => void;
  onRetryPacks: () => void;
  onBack: () => void;
  onAi: () => void;
  onStart: (settings: MatchSettings) => Promise<void>;
}

const difficultyOptions: Array<{
  id: GameDifficulty;
  title: string;
  note: string;
}> = [
  { id: "easy", title: "轻松入门", note: "都是日常词，小朋友也能描述" },
  { id: "classic", title: "经典混搭", note: "难易都有，全家都能接得住" },
  { id: "spicy", title: "烧脑挑战", note: "多来点成语、冷知识和大词" },
];

const durations = [60, 90, 120] as const;

export const SetupScreen = ({
  packs,
  packsStatus,
  packsError,
  customPack,
  initialPackId,
  soundOn,
  onToggleSound,
  onRetryPacks,
  onBack,
  onAi,
  onStart,
}: SetupScreenProps) => {
  const prefs: Preferences = useMemo(() => loadPreferences(), []);

  const [teamNames, setTeamNames] = useState<[string, string]>([
    prefs.teamNames?.[0] || "番茄队",
    prefs.teamNames?.[1] || "青柠队",
  ]);
  const [roundsPerTeam, setRoundsPerTeam] = useState<1 | 2>(prefs.roundsPerTeam === 1 ? 1 : 2);
  const [duration, setDuration] = useState<60 | 90 | 120>(
    prefs.duration === 60 || prefs.duration === 120 ? prefs.duration : 90,
  );
  const [difficulty, setDifficulty] = useState<GameDifficulty>(prefs.difficulty ?? "classic");
  const [selectedPackId, setSelectedPackId] = useState(initialPackId);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);

  const allPacks = useMemo(
    () => (customPack ? [customPack, ...packs] : packs),
    [customPack, packs],
  );
  const selectedPack = allPacks.find((pack) => pack.id === selectedPackId) ?? allPacks[0];

  useEffect(() => {
    if (!selectedPack && allPacks.length > 0) {
      setSelectedPackId(allPacks[0].id);
    }
  }, [allPacks, selectedPack]);

  const totalTurns = roundsPerTeam * 2;
  const estimateMinutes = Math.max(3, Math.ceil((totalTurns * (duration + 26)) / 60));

  const updateTeamName = (index: 0 | 1, value: string) => {
    setTeamNames((current) => {
      const next: [string, string] = [...current];
      next[index] = value.slice(0, 8);
      return next;
    });
  };

  const handleStart = async () => {
    if (!selectedPack || starting) return;
    const cleanNames: [string, string] = [
      teamNames[0].trim() || "番茄队",
      teamNames[1].trim() || "青柠队",
    ];
    setTeamNames(cleanNames);
    setStarting(true);
    setStartError(null);
    try {
      await onStart({
        pack: selectedPack,
        teamNames: cleanNames,
        roundsPerTeam,
        duration,
        difficulty,
      });
    } catch (error) {
      setStartError(error instanceof Error ? error.message : "开局失败，请再试一次。");
      setStarting(false);
    }
  };

  return (
    <div className="setup-screen">
      <SubHeader
        title="开局清单"
        onBack={onBack}
        right={<SoundToggle enabled={soundOn} onToggle={onToggleSound} withLabel />}
      />

      <main className="setup shell">
        <div className="setup__intro">
          <p className="eyebrow">MATCH SETUP</p>
          <h1>把今晚的局，配好。</h1>
          <p>选个题库，给两队起名。剩下的交给你们的嘴皮子。</p>
        </div>

        <div className="setup__layout">
          <div className="setup__form">
            <motion.section
              className="panel setup-block"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35 }}
            >
              <div className="setup-block__head">
                <span className="step-chip">01</span>
                <div>
                  <h2>给两支队伍起名</h2>
                  <p>名字越损，赢得越狠。</p>
                </div>
              </div>
              <div className="team-name-grid">
                {teamNames.map((name, index) => (
                  <label
                    key={index}
                    className={cn("team-name-input", index === 0 ? "is-tomato" : "is-teal")}
                  >
                    <span className="team-name-input__dot" aria-hidden />
                    <span className="team-name-input__meta">
                      <span>队伍 {index === 0 ? "A" : "B"}</span>
                      <input
                        value={name}
                        onChange={(event) => updateTeamName(index as 0 | 1, event.target.value)}
                        maxLength={8}
                        placeholder={index === 0 ? "番茄队" : "青柠队"}
                        aria-label={`队伍 ${index === 0 ? "A" : "B"} 名称`}
                      />
                    </span>
                    <span className="team-name-input__edit" aria-hidden>✎</span>
                  </label>
                ))}
              </div>
            </motion.section>

            <motion.section
              className="panel setup-block"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.04 }}
            >
              <div className="setup-block__head">
                <span className="step-chip">02</span>
                <div>
                  <h2>今晚聊哪一题</h2>
                  <p>选一个题库，或者让 DeepSeek 现写一副。</p>
                </div>
              </div>

              {packsStatus === "loading" && (
                <div className="pack-grid pack-grid--setup" aria-busy="true">
                  {Array.from({ length: 4 }).map((_, index) => (
                    <div className="pack-card pack-card--compact pack-card--skeleton" key={index}>
                      <span className="skeleton skeleton--line" />
                      <span className="skeleton skeleton--line skeleton--short" />
                    </div>
                  ))}
                </div>
              )}

              {packsStatus === "error" && (
                <div className="inline-alert inline-alert--tight">
                  <div>
                    <strong>题库加载失败</strong>
                    <p>{packsError ?? "请检查后端 API。"}</p>
                  </div>
                  <button type="button" className="btn btn--secondary btn--sm" onClick={onRetryPacks}>
                    重试
                  </button>
                </div>
              )}

              {packsStatus !== "loading" && (
                <div className="pack-grid pack-grid--setup" role="radiogroup" aria-label="选择题库">
                  {customPack && (
                    <PackCard
                      pack={customPack}
                      compact
                      selected={selectedPack?.id === customPack.id}
                      onClick={() => setSelectedPackId(customPack.id)}
                    />
                  )}
                  {packs.map((pack) => (
                    <PackCard
                      key={pack.id}
                      pack={pack}
                      compact
                      selected={selectedPack?.id === pack.id}
                      onClick={() => setSelectedPackId(pack.id)}
                    />
                  ))}
                  <button type="button" className="pack-card pack-card--ai" onClick={onAi}>
                    <span className="pack-card__ai-badge"><Sparkles size={16} /> AI</span>
                    <span className="pack-card__title">
                      <strong>{customPack ? "再写一副" : "AI 造词局"}</strong>
                      <span>给一个主题，现场出题</span>
                    </span>
                  </button>
                </div>
              )}
            </motion.section>

            <motion.section
              className="panel setup-block"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.08 }}
            >
              <div className="setup-block__head">
                <span className="step-chip">03</span>
                <div>
                  <h2>调一下游戏难度</h2>
                  <p>从「奶奶也能秒懂」到「只有你俩懂」。</p>
                </div>
              </div>
              <div className="difficulty-grid" role="radiogroup" aria-label="难度">
                {difficultyOptions.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    role="radio"
                    aria-checked={difficulty === option.id}
                    className={cn("difficulty-option", difficulty === option.id && "is-selected")}
                    onClick={() => setDifficulty(option.id)}
                  >
                    <span className="difficulty-option__dots" aria-hidden>
                      {[1, 2, 3].map((dot) => (
                        <i
                          key={dot}
                          className={cn(
                            dot <= (option.id === "easy" ? 1 : option.id === "classic" ? 2 : 3) && "is-on",
                          )}
                        />
                      ))}
                    </span>
                    <strong>{option.title}</strong>
                    <span>{option.note}</span>
                    {difficulty === option.id && <Check size={16} className="difficulty-option__check" />}
                  </button>
                ))}
              </div>

              <div className="turn-config">
                <div className="turn-config__group">
                  <span className="turn-config__label">每一棒多久</span>
                  <div className="segmented">
                    {durations.map((seconds) => (
                      <button
                        key={seconds}
                        type="button"
                        className={cn("segmented__item", duration === seconds && "is-selected")}
                        onClick={() => setDuration(seconds)}
                        aria-pressed={duration === seconds}
                      >
                        {seconds} 秒
                      </button>
                    ))}
                  </div>
                </div>
                <div className="turn-config__group">
                  <span className="turn-config__label">每队几轮</span>
                  <div className="segmented">
                    {([1, 2] as const).map((rounds) => (
                      <button
                        key={rounds}
                        type="button"
                        className={cn("segmented__item", roundsPerTeam === rounds && "is-selected")}
                        onClick={() => setRoundsPerTeam(rounds)}
                        aria-pressed={roundsPerTeam === rounds}
                      >
                        {rounds} 轮
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </motion.section>

            <div className="setup-tip">
              <span className="hand-note">小提示：把手机横过来，卡片上的词会更大。</span>
            </div>
          </div>

          <aside className="setup__ticket-wrap">
            <div className="match-ticket">
              <div className="match-ticket__notch match-ticket__notch--left" />
              <div className="match-ticket__notch match-ticket__notch--right" />
              <div className="match-ticket__head">
                <span>本局小票</span>
                <span>NO. {String(new Date().getFullYear()).slice(-2)}—{String(new Date().getMonth() + 1).padStart(2, "0")}</span>
              </div>

              <div className="match-ticket__pack">
                {selectedPack ? (
                  <>
                    <PackMark pack={selectedPack} size="lg" />
                    <div>
                      <strong>{selectedPack.name}</strong>
                      <span>{selectedPack.tagline}</span>
                    </div>
                  </>
                ) : (
                  <div className="match-ticket__pack-empty">先选一个题库</div>
                )}
              </div>

              <div className="match-ticket__teams">
                {teamNames.map((name, index) => (
                  <div className={cn("ticket-team", index === 0 ? "is-tomato" : "is-teal")} key={index}>
                    <span className="ticket-team__dot" />
                    <strong>{name.trim() || (index === 0 ? "番茄队" : "青柠队")}</strong>
                    <span>队伍 {index === 0 ? "A" : "B"}</span>
                  </div>
                ))}
              </div>

              <div className="match-ticket__rule" />

              <dl className="match-ticket__stats">
                <div><dt>每棒</dt><dd>{duration} 秒</dd></div>
                <div><dt>轮次</dt><dd>每队 {roundsPerTeam} 轮</dd></div>
                <div><dt>总棒数</dt><dd>{totalTurns} 棒</dd></div>
                <div><dt>预估</dt><dd>约 {estimateMinutes} 分钟</dd></div>
              </dl>

              <div className="match-ticket__rule" />

              <div className="match-ticket__note">
                <span>描述者</span>
                <strong>只能动嘴，不能动手写</strong>
              </div>

              {startError && <div className="form-error" role="alert">{startError}</div>}

              <button
                type="button"
                className="btn btn--primary btn--full btn--xl"
                onClick={() => void handleStart()}
                disabled={!selectedPack || starting}
              >
                {starting ? (
                  <>
                    <span className="spinner" aria-hidden /> 正在发牌…
                  </>
                ) : (
                  <>
                    开猜！
                    <ArrowRight size={20} />
                  </>
                )}
              </button>
              <p className="match-ticket__fine">同场不重复 · AI 提前续题 · 一家人就该一起笑</p>
              <div className="barcode" aria-hidden />
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
};
