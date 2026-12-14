import type { GameWord, PackMeta } from "@cibudayi/shared";
import { MotionConfig } from "motion/react";
import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { RulesDialog } from "./components/RulesDialog";
import { matchReducer, type MatchSettings, type MatchState } from "./game/engine";
import {
  ApiError,
  dealGameWords,
  fetchAccessSession,
  fetchPacks,
  unlockAccess,
} from "./lib/api";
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
import { AccessGate } from "./screens/AccessGate";
import { GameScreen } from "./screens/GameScreen";
import { HandoffScreen } from "./screens/HandoffScreen";
import { HomeScreen } from "./screens/HomeScreen";
import { MatchSummaryScreen } from "./screens/MatchSummaryScreen";
import { SetupScreen } from "./screens/SetupScreen";
import { TurnSummaryScreen } from "./screens/TurnSummaryScreen";

type View = "home" | "setup" | "battle";
type LoadStatus = "loading" | "ready" | "error";
type AccessState = "checking" | "locked" | "unlocked";

export default function App() {
  const [view, setView] = useState<View>("home");
  const [access, setAccess] = useState<AccessState>("checking");
  const [packs, setPacks] = useState<PackMeta[]>([]);
  const [packsStatus, setPacksStatus] = useState<LoadStatus>("loading");
  const [packsError, setPacksError] = useState<string | null>(null);
  const [soundOn, setSoundOn] = useState(loadSoundEnabled);
  const [stats, setStats] = useState<LocalStats>(loadStats);
  const [setupPackId, setSetupPackId] = useState("daily");
  const [rulesOpen, setRulesOpen] = useState(false);
  const [match, dispatch] = useReducer(matchReducer, null);
  const recordedMatches = useRef(new Set<string>());
  const refillInFlight = useRef(false);
  const refillExhausted = useRef(false);

  useEffect(() => {
    sound.setEnabled(soundOn);
  }, [soundOn]);

  const loadLibrary = useCallback(async () => {
    setPacksStatus("loading");
    setPacksError(null);
    try {
      const library = await fetchPacks();
      setPacks(library);
      setPacksStatus("ready");
      setSetupPackId((current) =>
        library.some((pack) => pack.id === current)
          ? current
          : (library[0]?.id ?? "daily"),
      );
    } catch (reason) {
      setPacksStatus("error");
      setPacksError(
        reason instanceof ApiError
          ? reason.message
          : "题库加载失败了，请确认后端 API 已经启动。",
      );
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    void fetchAccessSession()
      .then((session) => {
        if (!cancelled) setAccess(session.unlocked ? "unlocked" : "locked");
      })
      .catch(() => {
        if (!cancelled) setAccess("locked");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (access === "unlocked") void loadLibrary();
  }, [access, loadLibrary]);

  useEffect(() => {
    if (!match || match.phase !== "matchResult") return;
    if (recordedMatches.current.has(match.id)) return;
    recordedMatches.current.add(match.id);
    setStats(recordMatch(match));
  }, [match]);

  const handleUnlock = useCallback(async (code: string) => {
    await unlockAccess(code);
    setAccess("unlocked");
  }, []);

  const startMatch = useCallback(async (settings: MatchSettings): Promise<void> => {
    const deal = await dealGameWords({
      packId: settings.pack.id,
      difficulty: settings.difficulty,
      audience: "family",
      count: 24,
    });

    if (deal.words.length < 8) {
      throw new Error("AI 正在备题，暂时没有足够的新题，请稍后再试。");
    }

    refillInFlight.current = false;
    refillExhausted.current = false;
    dispatch({ type: "start", id: randomId(), settings, words: deal.words });
    savePreferences({
      teamNames: settings.teamNames,
      roundsPerTeam: settings.roundsPerTeam,
      duration: settings.duration,
      difficulty: settings.difficulty,
    });
    setSetupPackId(settings.pack.id);
    setView("battle");
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    if (!match || match.phase === "matchResult") return;
    if (refillInFlight.current || refillExhausted.current) return;

    const remaining = match.words.length - match.cursor;
    if (remaining > 8) return;

    refillInFlight.current = true;
    void dealGameWords({
      packId: match.settings.pack.id,
      difficulty: match.settings.difficulty,
      audience: "family",
      count: 16,
    })
      .then((deal) => {
        if (deal.words.length > 0) {
          dispatch({ type: "appendWords", matchId: match.id, words: deal.words });
        } else {
          refillExhausted.current = true;
        }
      })
      .catch(() => {
        refillExhausted.current = true;
      })
      .finally(() => {
        refillInFlight.current = false;
      });
  }, [match]);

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

  const pickPack = (pack: PackMeta) => {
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
      soundOn={soundOn}
      onToggleSound={toggleSound}
      onRetryPacks={() => void loadLibrary()}
      onStart={openSetup}
      onPickPack={pickPack}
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

  if (access !== "unlocked") {
    return (
      <MotionConfig reducedMotion="user">
        <AccessGate checking={access === "checking"} onUnlock={handleUnlock} />
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="app" data-view={view}>
        {view === "home" && renderHome()}
        {view === "setup" && (
          <SetupScreen
            packs={packs}
            packsStatus={packsStatus}
            packsError={packsError}
            initialPackId={setupPackId}
            soundOn={soundOn}
            onToggleSound={toggleSound}
            onRetryPacks={() => void loadLibrary()}
            onBack={goHome}
            onStart={startMatch}
          />
        )}
        {view === "battle" && renderBattle()}
        <RulesDialog open={rulesOpen} onClose={closeRules} />
      </div>
    </MotionConfig>
  );
}
