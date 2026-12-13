import type { AiPack, GameWord, PackMeta } from "@cibudayi/shared";
import { MotionConfig } from "motion/react";
import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { RulesDialog } from "./components/RulesDialog";
import { gameDifficultyToAiLevel } from "@cibudayi/shared";
import {
  filterWordsForDifficulty,
  matchReducer,
  shuffleWords,
  type MatchSettings,
  type MatchState,
} from "./game/engine";
import { ApiError, fetchHealth, fetchPackWords, fetchPacks, generateAiPack } from "./lib/api";
import {
  loadSoundEnabled,
  loadStats,
  recordMatch,
  saveSoundEnabled,
  savePreferences,
  type LocalStats,
} from "./lib/storage";
import { sound } from "./lib/sound";
import { randomId } from "./lib/utils";
import { AiLabScreen } from "./screens/AiLabScreen";
import { GameScreen } from "./screens/GameScreen";
import { HandoffScreen } from "./screens/HandoffScreen";
import { HomeScreen } from "./screens/HomeScreen";
import { MatchSummaryScreen } from "./screens/MatchSummaryScreen";
import { SetupScreen } from "./screens/SetupScreen";
import { TurnSummaryScreen } from "./screens/TurnSummaryScreen";

type View = "home" | "setup" | "ai" | "battle";
type LoadStatus = "loading" | "ready" | "error";

export default function App() {
  const [view, setView] = useState<View>("home");
  const [packs, setPacks] = useState<PackMeta[]>([]);
  const [packsStatus, setPacksStatus] = useState<LoadStatus>("loading");
  const [packsError, setPacksError] = useState<string | null>(null);
  const [aiConfigured, setAiConfigured] = useState<boolean | null>(null);
  const [soundOn, setSoundOn] = useState(loadSoundEnabled);
  const [stats, setStats] = useState<LocalStats>(loadStats);
  const [customPack, setCustomPack] = useState<AiPack | null>(null);
  const [setupPackId, setSetupPackId] = useState("daily");
  const [rulesOpen, setRulesOpen] = useState(false);
  const [match, dispatch] = useReducer(matchReducer, null);
  const recordedMatches = useRef(new Set<string>());
  const refillStartedRef = useRef<string | null>(null);

  useEffect(() => {
    sound.setEnabled(soundOn);
  }, [soundOn]);

  const loadLibrary = useCallback(async () => {
    setPacksStatus("loading");
    setPacksError(null);
    const [packsResult, healthResult] = await Promise.allSettled([fetchPacks(), fetchHealth()]);

    if (packsResult.status === "rejected") {
      const reason = packsResult.reason;
      setPacksStatus("error");
      setPacksError(
        reason instanceof ApiError
          ? reason.message
          : "题库加载失败了，请确认后端 API 已经启动。",
      );
      return;
    }

    setPacks(packsResult.value);
    setPacksStatus("ready");
    setSetupPackId((current) =>
      packsResult.value.some((pack) => pack.id === current)
        ? current
        : (packsResult.value[0]?.id ?? "daily"),
    );
    if (healthResult.status === "fulfilled") {
      setAiConfigured(healthResult.value.aiConfigured);
    }
  }, []);

  useEffect(() => {
    void loadLibrary();
  }, [loadLibrary]);

  useEffect(() => {
    if (!match || match.phase !== "matchResult") return;
    if (recordedMatches.current.has(match.id)) return;
    recordedMatches.current.add(match.id);
    setStats(recordMatch(match));
  }, [match]);

  const startMatch = useCallback(
    async (settings: MatchSettings): Promise<void> => {
      let words: GameWord[];
      if (settings.pack.source === "ai") {
        if (!customPack || customPack.id !== settings.pack.id) {
          throw new Error("这个 AI 题库已经过期了，回到造词局再来一副吧。");
        }
        words = shuffleWords(filterWordsForDifficulty(customPack.words, settings.difficulty));
      } else {
        const response = await fetchPackWords(settings.pack.id, settings.difficulty);
        words = shuffleWords(response.words);
      }

      if (words.length < 12) {
        throw new Error("这个题库的可用词不够开一局，换个难度或题库试试。");
      }

      dispatch({ type: "start", id: randomId(), settings, words });
      savePreferences({
        teamNames: settings.teamNames,
        roundsPerTeam: settings.roundsPerTeam,
        duration: settings.duration,
        difficulty: settings.difficulty,
      });
      setSetupPackId(settings.pack.id);
      setView("battle");
      window.scrollTo(0, 0);
    },
    [customPack],
  );

  /**
   * Keep the deck fresh without blocking play: when the deck is running low,
   * ask DeepSeek for more words in the background. If AI is unavailable, fall
   * back to same-difficulty words from the other curated packs.
   */
  const prefetchExtras = useCallback(
    async (matchId: string, settings: MatchSettings, currentWords: GameWord[]) => {
      const seen = new Set(currentWords.map((word) => word.word));

      if (aiConfigured) {
        try {
          const theme =
            settings.pack.source === "ai" && customPack?.id === settings.pack.id
              ? customPack.theme
              : `${settings.pack.name}：${settings.pack.tagline}`;
          const extraPack = await generateAiPack(
            {
              theme,
              audience: "family",
              difficulty: settings.difficulty,
              difficultyLevel: gameDifficultyToAiLevel(settings.difficulty),
              count: 48,
              fresh: true,
              exclude: [...seen].slice(0, 80),
            },
            AbortSignal.timeout(25_000),
          );
          const extras: GameWord[] = [];
          for (const word of extraPack.words) {
            if (seen.has(word.word)) continue;
            seen.add(word.word);
            extras.push({
              ...word,
              sourcePackId: "ai-live",
              sourcePackName: "AI 现场续题",
            });
          }
          if (extras.length > 0) {
            dispatch({ type: "appendWords", matchId, words: extras });
          }
        } catch {
          // AI is best-effort; the curated reserve below keeps the game moving.
        }
      }

      const reservePacks = packs.filter((pack) => pack.id !== settings.pack.id);
      const reserveResults = await Promise.allSettled(
        reservePacks.map((pack) => fetchPackWords(pack.id, settings.difficulty)),
      );
      const fallback: GameWord[] = [];
      for (const result of reserveResults) {
        if (result.status !== "fulfilled") continue;
        for (const word of result.value.words) {
          if (seen.has(word.word)) continue;
          seen.add(word.word);
          fallback.push({
            ...word,
            sourcePackId: result.value.pack.id,
            sourcePackName: result.value.pack.name,
          });
        }
      }
      if (fallback.length > 0) {
        dispatch({ type: "appendWords", matchId, words: fallback });
      }
    },
    [aiConfigured, customPack, packs],
  );

  useEffect(() => {
    if (!match || match.phase === "matchResult") return;
    const remaining = match.words.length - match.cursor;
    if (remaining > 24 || refillStartedRef.current === match.id) return;
    refillStartedRef.current = match.id;
    void prefetchExtras(match.id, match.settings, match.words);
  }, [match, prefetchExtras]);

  const goHome = useCallback(() => {
    dispatch({ type: "reset" });
    setView("home");
    window.scrollTo(0, 0);
  }, []);

  const beginTurn = useCallback(() => dispatch({ type: "begin" }), []);
  const handleCorrect = useCallback(() => dispatch({ type: "correct" }), []);
  const handleSkip = useCallback(() => dispatch({ type: "skip" }), []);
  const handleEndTurn = useCallback(
    (reason: "timeout" | "manual" = "manual") => dispatch({ type: "endTurn", reason }),
    [],
  );
  const handleNextTurn = useCallback(() => dispatch({ type: "nextTurn" }), []);
  const handleReveal = useCallback(() => dispatch({ type: "reveal" }), []);

  const toggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    saveSoundEnabled(next);
    sound.setEnabled(next);
    if (next) sound.handoff();
  };

  const openSetup = () => {
    setView("setup");
    window.scrollTo(0, 0);
  };

  const openAi = () => {
    setView("ai");
    window.scrollTo(0, 0);
  };

  const pickPack = (pack: PackMeta) => {
    setSetupPackId(pack.id);
    setView("setup");
    window.scrollTo(0, 0);
  };

  const useAiPack = (pack: AiPack) => {
    setCustomPack(pack);
    setSetupPackId(pack.id);
    setView("setup");
    window.scrollTo(0, 0);
  };

  const backToSetupFromSummary = () => {
    if (match) setSetupPackId(match.settings.pack.id);
    dispatch({ type: "reset" });
    setView("setup");
    window.scrollTo(0, 0);
  };

  const closeRules = useCallback(() => setRulesOpen(false), []);

  const renderHome = () => (
    <HomeScreen
      packs={packs}
      packsStatus={packsStatus}
      packsError={packsError}
      stats={stats}
      aiConfigured={aiConfigured}
      soundOn={soundOn}
      onToggleSound={toggleSound}
      onRetryPacks={() => void loadLibrary()}
      onStart={openSetup}
      onPickPack={pickPack}
      onAi={openAi}
      onRules={() => setRulesOpen(true)}
    />
  );

  const renderBattle = () => {
    if (!match) return renderHome();
    switch (match.phase) {
      case "handoff":
        return <HandoffScreen match={match} onBegin={beginTurn} onExit={goHome} />;
      case "playing":
        return (
          <GameScreen
            key={`${match.id}-${match.turnIndex}`}
            match={match}
            onCorrect={handleCorrect}
            onSkip={handleSkip}
            onEndTurn={handleEndTurn}
            onExit={goHome}
          />
        );
      case "turnResult":
        return (
          <TurnSummaryScreen
            match={match}
            onNext={handleNextTurn}
            onReveal={handleReveal}
            onExit={goHome}
          />
        );
      case "matchResult":
        return (
          <MatchSummaryScreen
            match={match}
            stats={stats}
            onReplay={() => startMatch(match.settings)}
            onSetup={backToSetupFromSummary}
            onHome={goHome}
          />
        );
      default:
        return renderHome();
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="app" data-view={view}>
        {view === "home" && renderHome()}
        {view === "setup" && (
          <SetupScreen
            packs={packs}
            packsStatus={packsStatus}
            packsError={packsError}
            customPack={customPack}
            initialPackId={setupPackId}
            soundOn={soundOn}
            onToggleSound={toggleSound}
            onRetryPacks={() => void loadLibrary()}
            onBack={goHome}
            onAi={openAi}
            onStart={startMatch}
          />
        )}
        {view === "ai" && (
          <AiLabScreen
            aiConfigured={aiConfigured}
            soundOn={soundOn}
            onToggleSound={toggleSound}
            onBack={goHome}
            onUsePack={useAiPack}
          />
        )}
        {view === "battle" && renderBattle()}
        <RulesDialog open={rulesOpen} onClose={closeRules} />
      </div>
    </MotionConfig>
  );
}
