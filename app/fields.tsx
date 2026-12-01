"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MAX_CROP, REVIEW_YEAR, VERSES, VERSE_TRANSLATION } from "./config";
import FieldCanvas from "./field-canvas";
import {
  FIELD_SECONDS,
  MONTH_NAMES,
  type Segment,
  buildSchedule,
  pickPhotos,
  segmentAt,
} from "./harvest";
import styles from "./fields.module.css";

/** How long the music under the gaps takes to fade in or out, in ms. */
const BED_FADE_MS = 1500;

/** The music fades away more slowly at zero, under the title. */
const BED_END_FADE_MS = 6000;

/** The field is mounted a moment early so its first frame is ready to show. */
const FIELD_MOUNT_LEAD_SECONDS = 3;

/** Seeded once per mount, so the flecks don't jump about on every render. */
const FLECKS = Array.from({ length: 28 }, (_, i) => ({
  left: (i * 37.3) % 100,
  delay: -((i * 7.1) % 18),
  duration: 14 + ((i * 5.3) % 10),
  size: 2 + ((i * 3.7) % 4),
}));

function formatTime(totalSeconds: number) {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
}

/** Fill the screen unless that would crop more than MAX_CROP of the clip. */
function fitFor(video: HTMLVideoElement | null) {
  if (!video?.videoWidth || !video.videoHeight) return null;
  const videoAspect = video.videoWidth / video.videoHeight;
  const viewAspect = window.innerWidth / window.innerHeight;
  const crop =
    1 - Math.min(videoAspect, viewAspect) / Math.max(videoAspect, viewAspect);
  return crop <= MAX_CROP ? "cover" : "contain";
}

/** The most recent segment of a kind, so a layer fading out keeps its content. */
function lastOfKind<K extends Segment["kind"]>(
  segments: Segment[],
  elapsed: number,
  kind: K,
) {
  let found: Extract<Segment, { kind: K }> | null = null;
  for (const segment of segments) {
    if (segment.start > elapsed) break;
    if (segment.kind === kind) found = segment as Extract<Segment, { kind: K }>;
  }
  return found;
}

export default function Fields({
  songs,
  songDurations,
  outro,
  outroDuration,
  months,
  bed,
  seconds,
  startAt,
  sublabel,
  title,
  subtitle,
  onExit,
}: {
  songs: string[];
  songDurations: number[];
  outro: string | null;
  outroDuration: number;
  /** Twelve lists of photo URLs, January first. */
  months: string[][];
  bed: string | null;
  /** Countdown length; the running order is built for this. */
  seconds: number;
  /** Seconds left at the click — less than `seconds` to rehearse the end. */
  startAt: number;
  sublabel: string;
  title: string;
  subtitle: string;
  onExit: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const bedRef = useRef<HTMLAudioElement>(null);

  const [started, setStarted] = useState(false);
  const [endsAt, setEndsAt] = useState(0);
  const [now, setNow] = useState(0);
  const [fit, setFit] = useState<"cover" | "contain">("cover");

  const schedule = useMemo(
    () =>
      buildSchedule({
        total: seconds,
        songs: songDurations,
        outro: outro ? outroDuration : 0,
        months: months.flatMap((photos, month) =>
          photos.length > 0 ? [month] : [],
        ),
      }),
    [seconds, songDurations, outro, outroDuration, months],
  );
  const { segments } = schedule;

  const remainingMs = started ? Math.max(0, endsAt - now) : startAt * 1000;
  const secondsLeft = Math.ceil(remainingMs / 1000);
  const elapsed = seconds - remainingMs / 1000;
  const ended = started && remainingMs === 0;
  const fieldStart = seconds - FIELD_SECONDS;

  const current = started ? segmentAt(segments, elapsed) : null;
  const kind = ended ? "field" : current?.kind;
  const playing = kind === "song" || kind === "outro";
  // Identifies the clip that should be on screen, so a change of song (and
  // only that) reloads the video element.
  const clipKey =
    current?.kind === "song"
      ? `song-${current.song}`
      : current?.kind === "outro"
        ? "outro"
        : null;

  // Deadline-based so background-tab throttling can't make the clock drift.
  useEffect(() => {
    if (!started) return;
    const tick = () => setNow(Date.now());
    tick();
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [started]);

  const handleStart = useCallback(() => {
    if (started) return;
    const at = Date.now();
    setEndsAt(at + startAt * 1000);
    setNow(at);
    setStarted(true);
  }, [started, startAt]);

  // A new clip joins at the right point: the start for a song arriving on cue,
  // part-way through for a rehearsal that begins mid-song.
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !clipKey || !current) return;
    if (current.kind !== "song" && current.kind !== "outro") return;

    video.src = current.kind === "song" ? songs[current.song] : (outro ?? "");
    const offset = elapsed - current.start;
    if (offset > 0.5) video.currentTime = offset;
    video.play().catch((err) => console.error("Error playing video:", err));
    // Only on a change of clip; `elapsed` moves every tick.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clipKey]);

  useEffect(() => {
    if (!playing) videoRef.current?.pause();
  }, [playing]);

  // The music under the gaps comes in as a song ends and goes as the next
  // begins. Ramped by hand: a cut under a crossfading picture sounds broken.
  const bedOn = started && !playing && !ended;
  useEffect(() => {
    const audio = bedRef.current;
    if (!audio || !started) return;

    const target = bedOn ? 1 : 0;
    const from = audio.volume;
    const span = ended ? BED_END_FADE_MS : BED_FADE_MS;
    if (target > 0 && audio.paused) {
      audio.volume = 0;
      audio.play().catch((err) => console.error("Error playing music:", err));
    }

    const begun = Date.now();
    const id = setInterval(() => {
      const progress = Math.min(1, (Date.now() - begun) / span);
      audio.volume = from + (target - from) * progress;
      if (progress === 1) {
        clearInterval(id);
        if (target === 0) audio.pause();
      }
    }, 50);
    return () => clearInterval(id);
  }, [bedOn, started, ended]);

  useEffect(() => {
    if (ended && videoRef.current) videoRef.current.muted = true;
  }, [ended]);

  useEffect(() => {
    const remeasure = () => {
      const next = fitFor(videoRef.current);
      if (next) setFit(next);
    };
    window.addEventListener("resize", remeasure);
    document.addEventListener("fullscreenchange", remeasure);
    return () => {
      window.removeEventListener("resize", remeasure);
      document.removeEventListener("fullscreenchange", remeasure);
    };
  }, []);

  useEffect(() => {
    if (started) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.fullscreenElement) onExit();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [started, onExit]);

  const toggleFullscreen = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch((err) => {
        console.error("Error entering fullscreen:", err);
      });
    } else {
      document.exitFullscreen();
    }
  }, []);

  const verse = lastOfKind(segments, elapsed, "verse");
  const month = lastOfKind(segments, elapsed, "month");
  const photos = month ? months[month.month] : [];
  const picks = month ? pickPhotos(photos.length, month.end - month.start) : [];
  const photoIndex = month
    ? Math.min(
        picks.length - 1,
        Math.floor(
          ((elapsed - month.start) / (month.end - month.start)) * picks.length,
        ),
      )
    : 0;

  const showField =
    started && (ended || elapsed >= fieldStart - FIELD_MOUNT_LEAD_SECONDS);

  return (
    <div className={styles.stage}>
      <video
        ref={videoRef}
        className={`${styles.layer} ${styles.video} ${playing ? styles.shown : ""}`}
        style={{ objectFit: fit }}
        playsInline
        onLoadedMetadata={() => {
          const next = fitFor(videoRef.current);
          if (next) setFit(next);
        }}
      />

      {bed && <audio ref={bedRef} src={bed} loop preload="auto" />}

      <div
        className={`${styles.layer} ${styles.verse} ${kind === "verse" ? styles.shown : ""}`}
      >
        <div className={styles.flecks} aria-hidden>
          {FLECKS.map((fleck, i) => (
            <span
              key={i}
              style={{
                left: `${fleck.left}%`,
                width: fleck.size,
                height: fleck.size,
                animationDelay: `${fleck.delay}s`,
                animationDuration: `${fleck.duration}s`,
              }}
            />
          ))}
        </div>
        {verse && (
          <figure className={styles.verseBody} key={verse.start}>
            <div className={styles.eyebrow}>{title}</div>
            <blockquote className={styles.verseText}>
              {VERSES[verse.verse].text}
            </blockquote>
            <figcaption className={styles.reference}>
              {VERSES[verse.verse].reference} · {VERSE_TRANSLATION}
            </figcaption>
          </figure>
        )}
      </div>

      <div
        className={`${styles.layer} ${styles.month} ${kind === "month" ? styles.shown : ""}`}
      >
        {month &&
          picks.map((pick, i) => (
            <div
              key={`${month.month}-${pick}`}
              className={`${styles.photo} ${i === photoIndex ? styles.photoShown : ""}`}
            >
              <div
                className={styles.photoDrift}
                style={{
                  backgroundImage: `url("${photos[pick]}")`,
                  animationDirection: i % 2 === 0 ? "normal" : "reverse",
                }}
              />
            </div>
          ))}
        {month && (
          <div className={styles.monthLabel} key={month.month}>
            <span className={styles.year}>{REVIEW_YEAR}</span>
            <span className={styles.monthName}>{MONTH_NAMES[month.month]}</span>
          </div>
        )}
      </div>

      <div
        className={`${styles.layer} ${styles.field} ${kind === "field" ? styles.shown : ""}`}
      >
        {showField && <FieldCanvas endsAt={endsAt} ended={ended} />}
        <div
          className={`${styles.fieldNumber} ${ended ? styles.gone : ""}`}
          aria-live="off"
        >
          {secondsLeft}
        </div>
        <div className={`${styles.finalTitle} ${ended ? styles.titleShown : ""}`}>
          <div className={styles.titleMain}>{title}</div>
          <div className={styles.titleSub}>{subtitle}</div>
        </div>
      </div>

      <div
        className={`${styles.timer} ${started && kind !== "field" ? styles.shown : ""}`}
      >
        <div className={styles.timerLabel}>{sublabel}</div>
        <div className={styles.timerDigits}>
          {formatTime(secondsLeft)
            .split("")
            .map((char, i) => (
              <span key={i} className={char === ":" ? styles.colon : styles.digit}>
                {char}
              </span>
            ))}
        </div>
      </div>

      <div
        className={`${styles.overlay} ${started ? styles.overlayStarted : ""}`}
        onClick={handleStart}
      >
        <button
          type="button"
          className={`${styles.fullscreenBtn} ${ended ? styles.gone : ""}`}
          onClick={toggleFullscreen}
        >
          Fullscreen
        </button>
        {!started && (
          <>
            <button
              type="button"
              className={styles.setupBtn}
              onClick={(e) => {
                e.stopPropagation();
                onExit();
              }}
            >
              ← Setup
            </button>
            <div className={styles.startHint}>Click anywhere to start</div>
          </>
        )}
      </div>
    </div>
  );
}
