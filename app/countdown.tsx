"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  COUNTDOWN_SECONDS,
  FINAL_TITLE,
  FINALE_LAST_CLIP_PLAYS,
  MAX_CROP,
  OUTRO_CROSSFADE_MS,
  OUTRO_START_SECONDS,
  SUBLABEL,
  TRIVIA_INTRO_MAX_SECONDS,
  TRIVIA_INTRO_SECONDS,
  TRIVIA_START_SECONDS,
} from "./config";
import styles from "./countdown.module.css";
import Trivia, { type TriviaTheme } from "./trivia";

/**
 * How far ahead of its cue the outro starts buffering. The clips run to
 * hundreds of megabytes, and an unbuffered one shows a black frame while it
 * loads instead of a dissolve. Late enough that it is not competing for
 * bandwidth with the playlist for the whole service.
 */
const OUTRO_PRELOAD_LEAD_SECONDS = 30;

/**
 * Same idea for the first closing clip: it is small, but a cold start at zero
 * would still show a blank frame before it plays.
 */
const FINALE_PRELOAD_LEAD_SECONDS = 20;

/** A clip's length in seconds, read from its metadata alone; 0 if unreadable. */
function durationOf(src: string) {
  return new Promise<number>((resolve) => {
    const probe = document.createElement("video");
    probe.preload = "metadata";
    probe.onloadedmetadata = () => {
      resolve(Number.isFinite(probe.duration) ? probe.duration : 0);
      probe.removeAttribute("src");
      probe.load();
    };
    probe.onerror = () => resolve(0);
    probe.src = src;
  });
}

function formatTime(totalSeconds: number) {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins.toString().padStart(2, "0")}:${secs
    .toString()
    .padStart(2, "0")}`;
}

/**
 * Fraction of the frame `object-fit: cover` would crop for this pairing.
 * Symmetric: whichever axis overflows, it's the ratio of the smaller aspect to
 * the larger. 16:9 in a 16:9 window is 0; 4:3 in a 16:9 window is 0.25.
 */
function cropFraction(videoAspect: number, viewAspect: number) {
  return (
    1 - Math.min(videoAspect, viewAspect) / Math.max(videoAspect, viewAspect)
  );
}

/**
 * Whether a clip should fill the screen or be letterboxed, or null while its
 * dimensions are still unknown. Clips vary in shape (16:9, 4:3, ultrawide), so
 * this is decided per clip once its metadata lands rather than fixed in CSS.
 */
function fitFor(video: HTMLVideoElement | null) {
  if (!video?.videoWidth || !video.videoHeight) return null;

  const crop = cropFraction(
    video.videoWidth / video.videoHeight,
    window.innerWidth / window.innerHeight,
  );
  return crop <= MAX_CROP ? "cover" : "contain";
}

export default function Countdown({
  videos,
  outro,
  finale,
  seconds,
  theme,
}: {
  videos: string[];
  outro: string | null;
  finale: string[];
  seconds: number;
  theme: TriviaTheme;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const outroRef = useRef<HTMLVideoElement>(null);
  const finaleRef = useRef<HTMLVideoElement>(null);

  const [started, setStarted] = useState(false);
  /**
   * Where the playlist picks up: the first clip from the top on a full run, or
   * wherever a full run would be at this point when a `?seconds=` rehearsal
   * starts part way through. Null until worked out.
   */
  const [playlistStart, setPlaylistStart] = useState<{
    index: number;
    offset: number;
  } | null>(null);
  /** Seconds into the current clip to begin from; only the first clip of a
      rehearsal is ever non-zero. */
  const startOffsetRef = useRef(0);
  const [videoIndex, setVideoIndex] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(seconds);
  /** Milliseconds to zero, finer than secondsLeft; drives the questions. */
  const [msLeft, setMsLeft] = useState(seconds * 1000);
  /** The last music video has finished, so the intro can begin early. */
  const [playlistDone, setPlaylistDone] = useState(false);
  /** Which closing clip is up, and how many times the last one has played. */
  const [finaleIndex, setFinaleIndex] = useState(0);
  const [finalePlays, setFinalePlays] = useState(0);
  const [ended, setEnded] = useState(false);
  const [fit, setFit] = useState<"cover" | "contain">("cover");
  const [outroFit, setOutroFit] = useState<"cover" | "contain">("cover");

  // The backdrop comes in when the playlist runs out, or TRIVIA_INTRO_SECONDS
  // before the first question at the latest (see config.ts). Both are clamped
  // so a short `?seconds=` opens on the trivia rather than past it — at
  // `?seconds=300` there is no room for the intro, so the first question
  // shows straight away.
  const questionsStart = Math.min(TRIVIA_START_SECONDS, seconds);
  const latestIntro = Math.min(
    TRIVIA_START_SECONDS + TRIVIA_INTRO_SECONDS,
    seconds,
  );
  const earliestIntro = TRIVIA_START_SECONDS + TRIVIA_INTRO_MAX_SECONDS;
  const inTrivia = started && (secondsLeft <= latestIntro || playlistDone);

  // The outro follows the playlist into the intro, wherever that falls.
  const inOutro =
    started &&
    outro !== null &&
    (secondsLeft <= OUTRO_START_SECONDS || inTrivia);
  // An element with a src buffers on its own, so withholding the src is what
  // keeps the download out of the playlist's way until the lead comes round.
  const outroCued =
    started &&
    outro !== null &&
    secondsLeft <=
      Math.max(OUTRO_START_SECONDS, earliestIntro) + OUTRO_PRELOAD_LEAD_SECONDS;

  const hasFinale = finale.length > 0;
  const finaleCued =
    started && hasFinale && secondsLeft <= FINALE_PRELOAD_LEAD_SECONDS;

  const measureFit = useCallback(() => {
    const next = fitFor(videoRef.current);
    if (next) setFit(next);
  }, []);

  const measureOutroFit = useCallback(() => {
    const next = fitFor(outroRef.current);
    if (next) setOutroFit(next);
  }, []);

  // The viewport aspect is half the calculation, so re-measure when it changes.
  useEffect(() => {
    const remeasure = () => {
      measureFit();
      measureOutroFit();
    };

    window.addEventListener("resize", remeasure);
    document.addEventListener("fullscreenchange", remeasure);
    return () => {
      window.removeEventListener("resize", remeasure);
      document.removeEventListener("fullscreenchange", remeasure);
    };
  }, [measureFit, measureOutroFit]);

  // Videos carry audio, so playback can only begin from a user gesture.
  const handleStart = useCallback(() => {
    setStarted((wasStarted) => (wasStarted ? wasStarted : true));
  }, []);

  // A `?seconds=` shorter than the full countdown is a rehearsal: rather than
  // starting the playlist from the top, it picks up exactly where a full run
  // would be — same clip, same moment — so what's on screen at 5:40 in a
  // rehearsal is what will be on screen at 5:40 on the night. That needs every
  // clip's length, read from metadata only, which takes a moment after the
  // click. Clips load a second or two slower in a real run, so the match is
  // close rather than frame-exact.
  useEffect(() => {
    if (!started || playlistStart || videos.length === 0) return;
    if (seconds >= COUNTDOWN_SECONDS) {
      setPlaylistStart({ index: 0, offset: 0 });
      return;
    }

    const clickedAt = Date.now();
    let cancelled = false;
    Promise.all(videos.map(durationOf)).then((durations) => {
      if (cancelled) return;
      const total = durations.reduce((sum, d) => sum + d, 0);
      const elapsed =
        COUNTDOWN_SECONDS - seconds + (Date.now() - clickedAt) / 1000;

      // A full run would already be past the playlist: go straight to the
      // intro if it's inside its window, as the real ending would have.
      if (total > 0 && elapsed >= total) {
        if (seconds <= earliestIntro) {
          setPlaylistDone(true);
          setPlaylistStart({ index: videos.length - 1, offset: 0 });
          return;
        }
      }

      let into = total > 0 ? elapsed % total : 0;
      let index = 0;
      while (index < durations.length - 1 && into >= durations[index]) {
        into -= durations[index];
        index++;
      }
      startOffsetRef.current = into;
      setVideoIndex(index);
      setPlaylistStart({ index, offset: into });
    });
    return () => {
      cancelled = true;
    };
  }, [started, playlistStart, videos, seconds, earliestIntro]);

  // Drive playback off state so a paused/errored video never desyncs the index.
  useEffect(() => {
    if (!started || !playlistStart || playlistDone || videos.length === 0)
      return;
    const video = videoRef.current;
    if (!video) return;

    // A media fragment seeks as part of the load, so a rehearsal's first clip
    // opens on the right frame instead of flashing its first one.
    const offset = startOffsetRef.current;
    startOffsetRef.current = 0;
    video.src =
      offset > 0 ? `${videos[videoIndex]}#t=${offset.toFixed(2)}` : videos[videoIndex];
    video.play().catch((err) => {
      console.error("Error playing video:", err);
    });
    // playlistDone is read only to skip a rehearsal that starts past the end;
    // it must not restart the clip when it flips at the real end.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started, playlistStart, videoIndex, videos]);

  // The outro is cued by the clock, not by the playlist finishing, so it gets
  // its own element layered over the playlist and crossfaded in. One element
  // swapping its src would go black while the new clip loads.
  useEffect(() => {
    if (!inOutro) return;
    const outroVideo = outroRef.current;
    if (!outroVideo) return;

    outroVideo.play().catch((err) => {
      console.error("Error playing outro:", err);
    });
  }, [inOutro]);

  // The picture dissolves in CSS; sound has to be ramped by hand, or the music
  // would cut dead underneath it. Once silent the clip is paused outright —
  // the outro has the sound from here to zero.
  useEffect(() => {
    if (!inOutro) return;
    const video = videoRef.current;
    if (!video) return;

    const fadeFrom = Date.now();
    const id = setInterval(() => {
      const elapsed = Date.now() - fadeFrom;
      const progress = Math.min(1, elapsed / Math.max(1, OUTRO_CROSSFADE_MS));

      video.volume = 1 - progress;
      if (progress === 1) {
        clearInterval(id);
        video.pause();
      }
    }, 50);

    return () => clearInterval(id);
  }, [inOutro]);

  // Deadline-based so background-tab throttling can't make the clock drift.
  useEffect(() => {
    if (!started) return;

    const deadline = Date.now() + seconds * 1000;

    const tick = () => {
      const left = Math.max(0, deadline - Date.now());
      const remaining = Math.ceil(left / 1000);
      setSecondsLeft(remaining);
      setMsLeft(left);
      if (remaining === 0) setEnded(true);
    };

    tick();
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [started, seconds]);

  useEffect(() => {
    if (!ended) return;
    // Muted at once so nothing talks over the closing clips; paused outright
    // when there are clips, since nothing under them is ever seen again.
    for (const video of [videoRef.current, outroRef.current]) {
      if (!video) continue;
      video.muted = true;
      if (hasFinale) video.pause();
    }
  }, [ended, hasFinale]);

  // Zero: the closing clips take over, one after another. Driven off the
  // index so each src swap plays from the start; the element is already
  // buffering the first one by now (see FINALE_PRELOAD_LEAD_SECONDS).
  useEffect(() => {
    if (!ended || !hasFinale) return;
    const clip = finaleRef.current;
    if (!clip) return;

    clip.play().catch((err) => {
      console.error("Error playing closing clip:", err);
    });
  }, [ended, hasFinale, finaleIndex]);

  // Each clip once, then the last one FINALE_LAST_CLIP_PLAYS times in all. When
  // it is done the element is simply left alone, holding its final frame.
  const handleFinaleEnded = useCallback(() => {
    const clip = finaleRef.current;
    if (finaleIndex < finale.length - 1) {
      setFinaleIndex(finaleIndex + 1);
      return;
    }
    const plays = finalePlays + 1;
    setFinalePlays(plays);
    if (plays < FINALE_LAST_CLIP_PLAYS && clip) {
      clip.currentTime = 0;
      clip.play().catch((err) => {
        console.error("Error playing closing clip:", err);
      });
    }
  }, [finaleIndex, finale.length, finalePlays]);

  // At the end of the list the intro takes over — if it's late enough that the
  // intro would not run longer than TRIVIA_INTRO_MAX_SECONDS. Earlier than that
  // it wraps back to the first clip, so the screen is never left empty. A
  // single clip would not change the index, so that one is restarted by hand.
  const handleVideoEnded = useCallback(() => {
    if (ended || inOutro || videos.length === 0) return;
    const lastClip = videoIndex === videos.length - 1;
    if (lastClip && secondsLeft <= earliestIntro) {
      setPlaylistDone(true);
      return;
    }
    if (videos.length === 1) {
      const video = videoRef.current;
      if (!video) return;
      video.currentTime = 0;
      video.play().catch((err) => console.error("Error playing video:", err));
      return;
    }
    setVideoIndex((index) => (index + 1) % videos.length);
  }, [ended, inOutro, videos.length, videoIndex, secondsLeft, earliestIntro]);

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

  return (
    <>
      <div
        className={`${styles.videoContainer} ${
          inTrivia ? styles.hidden : ""
        }`}
        style={
          { "--outro-ms": `${OUTRO_CROSSFADE_MS}ms` } as React.CSSProperties
        }
      >
        <video
          ref={videoRef}
          className={styles.video}
          style={{ objectFit: fit }}
          playsInline
          onLoadedMetadata={measureFit}
          onEnded={handleVideoEnded}
        />

        {/* Loops: it is the last thing that plays, so a clip shorter than the
            time left starts again rather than leaving the trivia silent. */}
        {outro && (
          <video
            ref={outroRef}
            className={`${styles.video} ${styles.outro} ${
              inOutro ? styles.outroVisible : ""
            }`}
            style={{ objectFit: outroFit }}
            src={outroCued ? outro : undefined}
            preload="auto"
            loop
            playsInline
            onLoadedMetadata={measureOutroFit}
          />
        )}
      </div>

      {hasFinale && (
        <div
          className={`${styles.finale} ${ended ? styles.finaleVisible : ""}`}
        >
          <video
            ref={finaleRef}
            className={styles.video}
            src={finaleCued ? finale[finaleIndex] : undefined}
            preload="auto"
            playsInline
            onEnded={handleFinaleEnded}
          />
        </div>
      )}

      {started && (
        <Trivia
          theme={theme}
          visible={inTrivia}
          secondsLeft={secondsLeft}
          msLeft={msLeft}
          questionsSeconds={questionsStart}
          ended={ended}
        />
      )}

      <div
        className={[
          styles.overlay,
          started ? styles.started : "",
          ended && !hasFinale ? styles.final : "",
        ]
          .filter(Boolean)
          .join(" ")}
        onClick={started ? undefined : handleStart}
      >
        <button
          type="button"
          className={`${styles.fullscreenBtn} ${ended ? styles.hidden : ""}`}
          onClick={toggleFullscreen}
        >
          Fullscreen
        </button>

        <div
          className={`${styles.countdownWrapper} ${
            started && !inTrivia ? styles.visible : ""
          }`}
        >
          <div className={styles.countdownSublabel}>{SUBLABEL}</div>
          <div className={styles.countdownTimer}>
            {formatTime(secondsLeft)
              .split("")
              .map((char, i) => (
                <span
                  key={i}
                  className={char === ":" ? styles.colon : styles.digit}
                >
                  {char}
                </span>
              ))}
          </div>
        </div>

        <div
          className={`${styles.finalTitle} ${
            ended && !hasFinale ? styles.visible : ""
          }`}
        >
          {FINAL_TITLE}
        </div>
      </div>
    </>
  );
}
