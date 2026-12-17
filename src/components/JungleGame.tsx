'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  Flame,
  Play,
  RotateCcw,
  Timer,
  Trophy,
  User,
  Volume2,
  VolumeX,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import {
  buildGameRounds,
  ROUNDS_PER_GAME,
  SECONDS_PER_ROUND,
  type GameRound,
} from '@/data/characters';
import DistortedImage from '@/components/DistortedImage';
import {
  subscribeLeaderboard,
  submitScore,
  type LeaderboardEntry,
} from '@/lib/leaderboard';
import {
  playCorrectSound,
  playCountdownBeep,
  playFanfareSound,
  playWrongSound,
} from '@/lib/sound';

type Stage = 'lobby' | 'countdown' | 'playing' | 'reveal' | 'ranking';

const AVATARS = ['⚡', '🎸', '🦁', '🎪', '🎩', '🤡', '🤹'];

export default function JungleGame() {
  const [stage, setStage] = useState<Stage>('lobby');
  const [playerName, setPlayerName] = useState('');
  const [avatar, setAvatar] = useState('⚡');
  const [muted, setMuted] = useState(false);

  // Countdown state
  const [countdownVal, setCountdownVal] = useState<string>('3');

  // Game session state
  const [rounds, setRounds] = useState<GameRound[]>([]);
  const [roundIdx, setRoundIdx] = useState(0);
  const [timeLeft, setTimeLeft] = useState(SECONDS_PER_ROUND);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);

  // Reveal state
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [lastPoints, setLastPoints] = useState(0);
  const [lastOutcome, setLastOutcome] = useState<'correct' | 'wrong' | 'timeout'>('wrong');

  // Edge glow feedback
  const [edgeGlow, setEdgeGlow] = useState<'none' | 'danger' | 'success'>('none');

  // Leaderboard state
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [rankingMode, setRankingMode] = useState<'firestore' | 'local'>('local');
  const [submittedId, setSubmittedId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const revealTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const currentRound = rounds[roundIdx] ?? null;

  // Subscribe to real-time leaderboard
  useEffect(() => {
    const unsub = subscribeLeaderboard((entries, mode) => {
      setLeaderboard(entries);
      setRankingMode(mode);
    });
    return () => unsub();
  }, []);

  const triggerEdgeGlow = useCallback((type: 'danger' | 'success', duration = 450) => {
    setEdgeGlow(type);
    setTimeout(() => setEdgeGlow('none'), duration);
  }, []);

  const startNewGame = useCallback(() => {
    if (!playerName.trim()) return;
    const newRounds = buildGameRounds(ROUNDS_PER_GAME);
    setRounds(newRounds);
    setRoundIdx(0);
    setScore(0);
    setStreak(0);
    setMaxStreak(0);
    setCorrectCount(0);
    setSelectedOption(null);
    setLastPoints(0);
    setSubmittedId(null);
    setCountdownVal('3');
    setStage('countdown');
    playCountdownBeep(false, muted);
  }, [playerName, muted]);

  // Countdown sequence: 3 -> 2 -> 1 -> ¡A JUGAR!
  useEffect(() => {
    if (stage !== 'countdown') return;
    const timers: ReturnType<typeof setTimeout>[] = [];

    timers.push(
      setTimeout(() => {
        setCountdownVal('2');
        playCountdownBeep(false, muted);
      }, 750)
    );
    timers.push(
      setTimeout(() => {
        setCountdownVal('1');
        playCountdownBeep(false, muted);
      }, 1500)
    );
    timers.push(
      setTimeout(() => {
        setCountdownVal('¡A JUGAR!');
        playCountdownBeep(true, muted);
      }, 2250)
    );
    timers.push(
      setTimeout(() => {
        setTimeLeft(SECONDS_PER_ROUND);
        setStage('playing');
      }, 2950)
    );

    return () => timers.forEach(clearTimeout);
  }, [stage, muted]);

  const finishGameAndSubmit = useCallback(
    async (finalScore: number, finalCorrect: number, finalMaxStreak: number) => {
      setStage('ranking');
      playFanfareSound(muted);
      confetti({
        particleCount: 90,
        spread: 75,
        origin: { y: 0.6 },
        colors: ['#f1f50f', '#ffffff', '#b5aa05'],
      });
      setSubmitting(true);
      const res = await submitScore({
        name: playerName.trim(),
        avatar,
        score: finalScore,
        correctCount: finalCorrect,
        maxStreak: finalMaxStreak,
      });
      setSubmittedId(res.id);
      setRankingMode(res.mode);
      setSubmitting(false);
    },
    [playerName, avatar, muted]
  );

  const advanceRound = useCallback(
    (latestScore: number, latestCorrect: number, latestMaxStreak: number) => {
      if (revealTimeoutRef.current) {
        clearTimeout(revealTimeoutRef.current);
        revealTimeoutRef.current = null;
      }
      if (roundIdx + 1 < rounds.length) {
        setRoundIdx((prev) => prev + 1);
        setSelectedOption(null);
        setLastPoints(0);
        setTimeLeft(SECONDS_PER_ROUND);
        setStage('playing');
      } else {
        void finishGameAndSubmit(latestScore, latestCorrect, latestMaxStreak);
      }
    },
    [roundIdx, rounds.length, finishGameAndSubmit]
  );

  const handleAnswer = useCallback(
    (option: string | null) => {
      if (stage !== 'playing' || !currentRound) return;

      const isTimeout = option === null;
      const isCorrect = !isTimeout && option === currentRound.character.name;

      setSelectedOption(option);

      let earned = 0;
      let nextScore = score;
      let nextStreak = streak;
      let nextMaxStreak = maxStreak;
      let nextCorrect = correctCount;

      if (isCorrect) {
        const speedBonus = Math.round((timeLeft / SECONDS_PER_ROUND) * 500);
        const streakBonus = streak >= 1 ? streak * 100 : 0;
        earned = 500 + speedBonus + streakBonus;
        nextScore = score + earned;
        nextStreak = streak + 1;
        nextMaxStreak = Math.max(maxStreak, nextStreak);
        nextCorrect = correctCount + 1;

        setScore(nextScore);
        setStreak(nextStreak);
        setMaxStreak(nextMaxStreak);
        setCorrectCount(nextCorrect);
        setLastOutcome('correct');
        setLastPoints(earned);
        playCorrectSound(muted);
        triggerEdgeGlow('success');
        confetti({
          particleCount: 45,
          spread: 55,
          origin: { y: 0.65 },
          colors: ['#f1f50f', '#ffffff'],
        });
      } else {
        nextStreak = 0;
        setStreak(0);
        setLastOutcome(isTimeout ? 'timeout' : 'wrong');
        setLastPoints(0);
        playWrongSound(muted);
        triggerEdgeGlow('danger');
      }

      setStage('reveal');

      revealTimeoutRef.current = setTimeout(() => {
        advanceRound(nextScore, nextCorrect, nextMaxStreak);
      }, 2800);
    },
    [
      stage,
      currentRound,
      score,
      streak,
      maxStreak,
      correctCount,
      timeLeft,
      muted,
      triggerEdgeGlow,
      advanceRound,
    ]
  );

  // Round countdown timer
  useEffect(() => {
    if (stage !== 'playing') return;

    const interval = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [stage]);

  // Trigger timeout when timeLeft hits 0
  useEffect(() => {
    if (stage === 'playing' && timeLeft === 0) {
      handleAnswer(null);
    }
  }, [stage, timeLeft, handleAnswer]);

  // Cleanup reveal timeout on unmount
  useEffect(() => {
    return () => {
      if (revealTimeoutRef.current) clearTimeout(revealTimeoutRef.current);
    };
  }, []);

  const edgeShadowClass =
    edgeGlow === 'danger'
      ? 'shadow-[inset_0_0_70px_rgba(255,30,30,0.85)]'
      : edgeGlow === 'success'
      ? 'shadow-[inset_0_0_70px_rgba(241,245,15,0.7)]'
      : stage === 'playing' && timeLeft <= 4
      ? 'shadow-[inset_0_0_55px_rgba(255,0,0,0.55)]'
      : '';

  const playerRankPosition = submittedId
    ? leaderboard.findIndex((e) => e.id === submittedId) + 1
    : 0;

  return (
    <div className="relative min-h-screen w-full flex flex-col items-center justify-center p-4 sm:p-6 bg-black/60 backdrop-blur-[5px]">
      {/* Edge Glow Overlay */}
      <div
        className={`pointer-events-none fixed inset-0 z-50 transition-shadow duration-150 ${edgeShadowClass}`}
      />

      {/* Top Controls */}
      <div className="fixed top-4 right-4 z-40 flex items-center gap-2">
        <button
          type="button"
          onClick={() => setMuted((m) => !m)}
          aria-label={muted ? 'Activar sonido' : 'Silenciar sonido'}
          className="jungle-btn-secondary p-2.5 flex items-center justify-center"
        >
          {muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
        </button>
      </div>

      {/* STAGE 1: LOBBY */}
      {stage === 'lobby' && (
        <main className="jungle-panel w-full max-w-[430px] p-6 sm:p-8 text-center">
          <div className="flex flex-col items-center mb-5">
            <img
              src="/jungle/logo.png"
              alt="Jungle"
              className="w-16 h-16 object-contain mb-3 drop-shadow-[0_0_12px_rgba(241,245,15,0.4)]"
            />
            <h1 className="font-arcade text-xl sm:text-2xl text-[#f1f50f] leading-relaxed drop-shadow-[2px_2px_0_#000]">
              ¿QUIÉN ES?
            </h1>
            <p className="text-xs sm:text-sm text-neutral-300 mt-1">
              Desafío Jungle · 5 imágenes al azar
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              startNewGame();
            }}
            className="space-y-4 text-left"
          >
            <div>
              <label
                htmlFor="player-name"
                className="block font-arcade text-[10px] text-white mb-2 uppercase tracking-wider"
              >
                Tu nombre o apodo
              </label>
              <input
                id="player-name"
                type="text"
                maxLength={24}
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                placeholder="Ej. Camila"
                className="jungle-input w-full px-4 py-3.5 text-base font-bold capitalize"
                autoFocus
              />
            </div>

            <div>
              <span className="block font-arcade text-[10px] text-white mb-2 uppercase tracking-wider">
                Elige tu ícono
              </span>
              <div className="grid grid-cols-7 gap-1.5">
                {AVATARS.map((em) => {
                  const selected = avatar === em;
                  return (
                    <button
                      key={em}
                      type="button"
                      onClick={() => setAvatar(em)}
                      className={`h-11 rounded-lg text-xl flex items-center justify-center transition-all border-2 ${
                        selected
                          ? 'bg-[#f1f50f] border-[#f1f50f] scale-105 shadow-[0_0_12px_rgba(241,245,15,0.6)]'
                          : 'bg-[#111] border-[#333] hover:border-[#f1f50f]/60'
                      }`}
                    >
                      {em}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quick rules */}
            <div className="space-y-2 pt-1">
              <div className="flex items-center gap-3 text-xs text-neutral-200">
                <span className="w-8 h-8 shrink-0 rounded-lg bg-[#222] border border-[#f1f50f] flex items-center justify-center shadow-[0_0_10px_rgba(252,238,9,0.25)]">
                  🖼️
                </span>
                <span>Adivina 5 personajes con efecto arcade</span>
              </div>
              <div className="flex items-center gap-3 text-xs text-neutral-200">
                <span className="w-8 h-8 shrink-0 rounded-lg bg-[#222] border border-[#f1f50f] flex items-center justify-center shadow-[0_0_10px_rgba(252,238,9,0.25)]">
                  ⏱️
                </span>
                <span>15s por foto · Más velocidad y racha = más puntos</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={!playerName.trim()}
              className="jungle-btn-primary w-full py-4 font-arcade text-xs sm:text-sm uppercase flex items-center justify-center gap-2 mt-2"
            >
              <Play className="w-4 h-4 fill-black" />
              Entrar a jugar
            </button>
          </form>

          <button
            type="button"
            onClick={() => setStage('ranking')}
            className="jungle-btn-secondary w-full py-3 mt-4 font-arcade text-[11px] uppercase flex items-center justify-center gap-2"
          >
            <Trophy className="w-4 h-4" />
            Ver Ranking Global
          </button>
        </main>
      )}

      {/* STAGE 2: COUNTDOWN */}
      {stage === 'countdown' && (
        <div className="fixed inset-0 z-30 bg-black/90 flex flex-col items-center justify-center p-6 text-center">
          <p className="font-arcade text-xs text-neutral-300 mb-6 uppercase tracking-widest">
            {avatar} {playerName} · Prepárate
          </p>
          <div
            key={countdownVal}
            className={`font-arcade text-[#f1f50f] drop-shadow-[4px_4px_0_#000] animate-pop ${
              countdownVal === '¡A JUGAR!' ? 'text-3xl sm:text-5xl' : 'text-7xl sm:text-8xl'
            }`}
          >
            {countdownVal}
          </div>
        </div>
      )}

      {/* STAGE 3 & 4: PLAYING + REVEAL */}
      {(stage === 'playing' || stage === 'reveal') && currentRound && (
        <main className="jungle-panel w-full max-w-[540px] p-4 sm:p-6">
          {/* HUD */}
          <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b-2 border-[#f1f50f]/30">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-1 rounded bg-[#111] border border-[#f1f50f] font-arcade text-[10px] text-[#f1f50f]">
                {roundIdx + 1}/{ROUNDS_PER_GAME}
              </span>
              {streak >= 2 && (
                <span className="px-2 py-1 rounded bg-[#ff5500] text-white font-arcade text-[10px] flex items-center gap-1">
                  <Flame className="w-3.5 h-3.5 fill-white" />x{streak}
                </span>
              )}
            </div>

            <div className="font-arcade text-xs text-[#f1f50f]">
              {score.toLocaleString('es-CL')} PTS
            </div>

            <div
              className={`px-2.5 py-1 rounded border font-arcade text-xs flex items-center gap-1.5 ${
                stage === 'playing' && timeLeft <= 4
                  ? 'bg-red-950 border-red-500 text-red-400 animate-pulse'
                  : 'bg-[#111] border-[#f1f50f] text-[#f1f50f]'
              }`}
            >
              <Timer className="w-3.5 h-3.5" />
              {timeLeft}s
            </div>
          </div>

          {/* Timer Bar */}
          <div className="w-full h-2 bg-[#111] rounded-full overflow-hidden mb-4 border border-[#333]">
            <div
              className={`h-full transition-all duration-1000 ease-linear ${
                timeLeft <= 4 ? 'bg-red-500' : 'bg-[#f1f50f]'
              }`}
              style={{
                width:
                  stage === 'reveal'
                    ? '100%'
                    : `${(timeLeft / SECONDS_PER_ROUND) * 100}%`,
              }}
            />
          </div>

          {/* Character Image */}
          <DistortedImage
            characterId={currentRound.character.id}
            src={currentRound.character.image}
            alt={currentRound.character.name}
            distortion={currentRound.distortion}
            revealed={stage === 'reveal'}
          />

          {/* Category / Hint */}
          <div className="text-center mt-3 mb-4">
            <span className="inline-block px-3 py-1 rounded-full bg-[#111] border border-[#f1f50f]/50 text-xs font-semibold text-[#f1f50f]">
              Categoría: {currentRound.character.category}
            </span>
          </div>

          {/* Options (Playing) vs Result Banner (Reveal) */}
          {stage === 'playing' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {currentRound.options.map((opt, i) => {
                const letter = ['A', 'B', 'C', 'D'][i];
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => handleAnswer(opt)}
                    className="jungle-btn-secondary px-4 py-3.5 text-left flex items-center gap-3 group"
                  >
                    <span className="w-7 h-7 shrink-0 rounded bg-[#f1f50f] text-black font-arcade text-[10px] flex items-center justify-center group-hover:scale-105 transition-transform">
                      {letter}
                    </span>
                    <span className="font-bold text-sm sm:text-base text-white leading-tight">
                      {opt}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="space-y-3">
              <div
                className={`p-4 rounded-xl border-2 text-center ${
                  lastOutcome === 'correct'
                    ? 'bg-[#1a1c00] border-[#f1f50f]'
                    : 'bg-red-950/60 border-red-500'
                }`}
              >
                {lastOutcome === 'correct' ? (
                  <p className="font-arcade text-xs sm:text-sm text-[#f1f50f] flex items-center justify-center gap-2">
                    <Sparkles className="w-4 h-4" />
                    ¡CORRECTO! +{lastPoints} PTS
                  </p>
                ) : lastOutcome === 'timeout' ? (
                  <p className="font-arcade text-xs text-red-400">
                    ¡TIEMPO AGOTADO!
                  </p>
                ) : (
                  <p className="font-arcade text-xs text-red-400">
                    ¡CASI! ERA {currentRound.character.name.toUpperCase()}
                  </p>
                )}
                <p className="text-lg font-bold text-white mt-1.5">
                  {currentRound.character.name}
                </p>
                <p className="text-xs text-neutral-300 mt-0.5">
                  {currentRound.character.hint}
                </p>
                {selectedOption && lastOutcome === 'wrong' && (
                  <p className="text-[11px] text-red-300 mt-1">
                    Elegiste: {selectedOption}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => advanceRound(score, correctCount, maxStreak)}
                className="jungle-btn-primary w-full py-3.5 font-arcade text-xs uppercase flex items-center justify-center gap-2"
              >
                {roundIdx + 1 < rounds.length ? 'Siguiente Foto' : 'Ver Ranking Final'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </main>
      )}

      {/* STAGE 5: RANKING */}
      {stage === 'ranking' && (
        <main className="jungle-panel w-full max-w-[540px] p-5 sm:p-7">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2.5">
              <Trophy className="w-6 h-6 text-[#f1f50f]" />
              <h2 className="font-arcade text-sm sm:text-base text-[#f1f50f]">
                RANKING JUNGLE
              </h2>
            </div>
            <span className="px-2 py-1 rounded bg-[#111] border border-[#f1f50f]/50 font-arcade text-[8px] text-neutral-300 uppercase">
              {rankingMode === 'firestore' ? '● En Vivo' : '● Local'}
            </span>
          </div>

          {/* Personal Score Card (only if they just played) */}
          {rounds.length > 0 && (
            <div className="p-4 rounded-xl bg-[#111] border-2 border-[#f1f50f] mb-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="text-2xl">{avatar}</span>
                  <div>
                    <p className="font-bold text-white capitalize text-base">
                      {playerName}
                    </p>
                    <p className="text-xs text-neutral-400">
                      {correctCount}/{ROUNDS_PER_GAME} aciertos · Racha máx x{maxStreak}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-arcade text-base sm:text-lg text-[#f1f50f]">
                    {score.toLocaleString('es-CL')}
                  </p>
                  <p className="font-arcade text-[9px] text-neutral-400 mt-0.5">
                    {submitting
                      ? 'GUARDANDO...'
                      : playerRankPosition > 0
                      ? `PUESTO #${playerRankPosition}`
                      : 'PTS'}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Leaderboard List */}
          <div className="space-y-2 max-h-[320px] overflow-y-auto pr-1 mb-5">
            {leaderboard.length === 0 ? (
              <div className="py-10 text-center text-sm text-neutral-400 border border-dashed border-[#333] rounded-xl">
                Aún no hay puntajes registrados. ¡Sé el primero en jugar!
              </div>
            ) : (
              leaderboard.map((entry, idx) => {
                const isMe = entry.id === submittedId;
                const isFirst = idx === 0;
                return (
                  <div
                    key={entry.id}
                    className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border-2 transition-all ${
                      isMe
                        ? 'bg-[#252700] border-[#f1f50f] shadow-[0_0_14px_rgba(241,245,15,0.3)]'
                        : isFirst
                        ? 'bg-[#171804] border-[#f1f50f]/80'
                        : 'bg-[#111] border-[#262626]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-7 h-7 shrink-0 rounded-md font-arcade text-[10px] flex items-center justify-center ${
                          isFirst
                            ? 'bg-[#f1f50f] text-black'
                            : 'bg-[#222] text-neutral-300'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <span className="text-xl shrink-0">{entry.avatar}</span>
                      <div className="min-w-0">
                        <p className="font-bold text-sm text-white truncate capitalize">
                          {entry.name} {isMe && <span className="text-[#f1f50f]">(Tú)</span>}
                        </p>
                        <p className="text-[11px] text-neutral-400">
                          {entry.correctCount}/5 aciertos
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {entry.maxStreak >= 2 && (
                        <span className="px-1.5 py-0.5 rounded bg-[#ff5500] text-white font-arcade text-[9px]">
                          x{entry.maxStreak}
                        </span>
                      )}
                      <span className="font-arcade text-xs text-[#f1f50f]">
                        {entry.score.toLocaleString('es-CL')}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Actions */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {playerName.trim() ? (
              <button
                type="button"
                onClick={startNewGame}
                className="jungle-btn-primary py-3.5 font-arcade text-[11px] uppercase flex items-center justify-center gap-2"
              >
                <RotateCcw className="w-4 h-4" />
                Jugar de nuevo
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setStage('lobby')}
                className="jungle-btn-primary py-3.5 font-arcade text-[11px] uppercase flex items-center justify-center gap-2"
              >
                <Play className="w-4 h-4 fill-black" />
                Ir a jugar
              </button>
            )}

            <button
              type="button"
              onClick={() => setStage('lobby')}
              className="jungle-btn-secondary py-3.5 font-arcade text-[11px] uppercase flex items-center justify-center gap-2"
            >
              <User className="w-4 h-4" />
              Cambiar jugador
            </button>
          </div>
        </main>
      )}
    </div>
  );
}
