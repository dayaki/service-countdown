"use client";

import { useMemo, useState } from "react";
import {
  CENTRE_LABEL,
  CORNER_LABEL,
  INTRO_LINE,
  QUESTION_SECONDS,
  REVEAL_SECONDS,
  SHUFFLE_QUESTIONS,
  TRIVIA_END_SECONDS,
} from "./config";
import { QUESTIONS } from "./trivia-questions";
import styles from "./trivia.module.css";

export type TriviaTheme = "blue" | "green" | "night";

const LETTERS = ["A", "B", "C", "D"] as const;

const QUESTION_MS = QUESTION_SECONDS * 1000;
const ROUND_MS = (QUESTION_SECONDS + REVEAL_SECONDS) * 1000;

/**
 * How long before the end of a reveal the card starts fading, so the next
 * question arrives on a clear screen instead of cutting over the last one.
 */
const LEAVE_MS = 700;

const SNOWFLAKES = 70;

function formatTime(totalSeconds: number) {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins.toString().padStart(2, "0")}:${secs
    .toString()
    .padStart(2, "0")}`;
}

function shuffle<T>(items: T[]) {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Seeded, so the skyline and snow are the same on every load. */
function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * A low hillside town of flat-roofed houses along the bottom of the screen,
 * standing in for Bethlehem. Drawn once as SVG so it stays sharp at any size.
 */
function Skyline() {
  const { hills, houses, windows } = useMemo(() => {
    const rand = rng(25);
    const houses: { x: number; y: number; w: number; h: number }[] = [];
    const windows: { x: number; y: number }[] = [];

    // Ground line rises toward the middle like a town on a hill.
    const ground = (x: number) =>
      300 - 70 * Math.exp(-(((x - 620) / 420) ** 2)) - 25 * Math.sin(x / 140);

    for (let row = 0; row < 3; row++) {
      let x = -20 + rand() * 30;
      while (x < 1620) {
        const w = 26 + rand() * 46;
        const h = 18 + rand() * 34;
        const y = ground(x + w / 2) + row * 22 - h;
        if (rand() > 0.12) {
          houses.push({ x, y, w, h });
          if (rand() > 0.55) {
            windows.push({ x: x + w * (0.2 + rand() * 0.5), y: y + h * 0.35 });
          }
        }
        x += w + rand() * 8;
      }
    }

    let hills = "M0 360 L0 250";
    for (let x = 0; x <= 1600; x += 40) hills += ` L${x} ${ground(x) + 30}`;
    hills += " L1600 360 Z";

    return { hills, houses, windows };
  }, []);

  return (
    <svg
      className={styles.skyline}
      viewBox="0 0 1600 360"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden
    >
      <path d={hills} className={styles.hill} />
      {houses.map((h, i) => (
        <rect key={i} x={h.x} y={h.y} width={h.w} height={h.h + 60} className={styles.house} />
      ))}
      {windows.map((w, i) => (
        <rect key={i} x={w.x} y={w.y} width={4} height={5} className={styles.window} />
      ))}
    </svg>
  );
}

function Snow() {
  const flakes = useMemo(() => {
    const rand = rng(7);
    return Array.from({ length: SNOWFLAKES }, () => ({
      left: rand() * 100,
      size: 1.5 + rand() ** 3 * 6,
      duration: 14 + rand() * 18,
      delay: -rand() * 30,
      sway: (rand() - 0.5) * 8,
      opacity: 0.25 + rand() * 0.6,
    }));
  }, []);

  return (
    <div className={styles.snow} aria-hidden>
      {flakes.map((f, i) => (
        <span
          key={i}
          className={styles.flake}
          style={
            {
              left: `${f.left}%`,
              width: f.size,
              height: f.size,
              opacity: f.opacity,
              filter: f.size > 5 ? "blur(1.5px)" : undefined,
              animationDuration: `${f.duration}s`,
              animationDelay: `${f.delay}s`,
              "--sway": `${f.sway}vw`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}

function Star() {
  return (
    <svg className={styles.star} viewBox="-50 -50 100 100" aria-hidden>
      {/* Long cardinal rays, a shorter set on the diagonals. */}
      <path d="M0 -48 L3 -3 L48 0 L3 3 L0 48 L-3 3 L-48 0 L-3 -3 Z" />
      <path
        d="M0 -22 L1.6 -1.6 L22 0 L1.6 1.6 L0 22 L-1.6 1.6 L-22 0 L-1.6 -1.6 Z"
        transform="rotate(45)"
      />
      <circle r="3.2" />
    </svg>
  );
}

export default function Trivia({
  theme,
  visible,
  secondsLeft,
  msLeft,
  questionsSeconds,
  ended,
}: {
  theme: TriviaTheme;
  visible: boolean;
  secondsLeft: number;
  /** Milliseconds to zero. */
  msLeft: number;
  /** Seconds remaining when the first question appears. Anything shown
      before then is the intro, however long it turns out to be. */
  questionsSeconds: number;
  ended: boolean;
}) {
  // Picked once per run. This component only mounts after the click, so the
  // random order never has to match a server render.
  const [questions] = useState(() =>
    SHUFFLE_QUESTIONS ? shuffle(QUESTIONS) : QUESTIONS,
  );

  // Only whole rounds are asked, at their set length: a question that could not
  // get its full reveal before TRIVIA_END_SECONDS is left out, not squeezed.
  const windowMs =
    (questionsSeconds - Math.min(TRIVIA_END_SECONDS, questionsSeconds)) * 1000;
  const rounds = Math.floor(windowMs / ROUND_MS);

  const t = questionsSeconds * 1000 - msLeft;
  const round = t >= 0 ? Math.floor(t / ROUND_MS) : -1;
  const asking = round >= 0 && round < rounds && questions.length > 0;
  const intoRound = t - round * ROUND_MS;
  const revealed = intoRound >= QUESTION_MS;
  const leaving = intoRound >= ROUND_MS - LEAVE_MS;
  const q = asking ? questions[round % questions.length] : null;
  const inIntro = round < 0 && visible;

  const timeText = formatTime(secondsLeft);

  return (
    <div
      className={[
        styles.trivia,
        styles[theme],
        visible ? styles.visible : "",
      ].join(" ")}
    >
      <div className={styles.backdrop} />
      <div className={styles.glow} />
      <Skyline />
      <Snow />
      <div className={styles.grain} />

      <Star />

      <div
        className={[
          styles.timerBlock,
          asking ? styles.timerCorner : "",
          ended ? styles.timerGone : "",
        ].join(" ")}
      >
        <div className={styles.timerLabel}>
          {asking ? CORNER_LABEL : CENTRE_LABEL}
        </div>
        <div className={styles.timer}>
          {timeText.split("").map((char, i) => (
            <span key={i} className={char === ":" ? styles.colon : styles.digit}>
              {char}
            </span>
          ))}
        </div>
      </div>

      {INTRO_LINE.length > 0 && (
        <p className={`${styles.introLine} ${inIntro ? styles.introLineIn : ""}`}>
          {INTRO_LINE.map((line, i) => (
            <span key={i}>{line}</span>
          ))}
        </p>
      )}

      {q && (
        <div
          key={round}
          className={`${styles.card} ${leaving ? styles.leaving : ""}`}
        >
          <div className={styles.body}>
          <h2 className={styles.question}>{q.question}</h2>
          <div className={styles.options}>
            {q.options.map((option, i) => (
              <div
                key={i}
                className={`${styles.option} ${
                  revealed && LETTERS[i] !== q.answer ? styles.optionOut : ""
                }`}
              >
                {LETTERS[i]}. {option}
              </div>
            ))}
          </div>
          </div>
          <div className={`${styles.verse} ${revealed ? styles.verseIn : ""}`}>
            <div className={styles.reference}>{q.reference} NKJV</div>
            <p className={styles.verseText}>“{q.verse}”</p>
          </div>
        </div>
      )}
    </div>
  );
}
