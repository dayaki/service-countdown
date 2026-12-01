// The Blessed Fields theme's running order, worked out from the clock and the
// measured length of every song. Shared by setup, which shows it, and the
// countdown, which plays it, so the two can never disagree.
import { useEffect, useState } from "react";
import { MONTH_PHOTO_SECONDS, VERSES, VERSE_SECONDS } from "./config";

/** The field ripens through the last minute, the same span as the slideshow. */
export const FIELD_SECONDS = 60;

export const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/** Times are seconds from the start of the countdown. */
export type Segment =
  | { kind: "song"; start: number; end: number; song: number }
  | { kind: "verse"; start: number; end: number; verse: number }
  | { kind: "month"; start: number; end: number; month: number }
  | { kind: "outro"; start: number; end: number }
  | { kind: "field"; start: number; end: number };

export type Schedule = {
  segments: Segment[];
  /** Seconds between one song and the next, shared by its verse and months. */
  gap: number;
  /** Seconds the songs and closing clip run past the field's cue, if any. */
  overrun: number;
};

/**
 * Lays out the whole countdown: each song, then a gap holding a verse and the
 * next months of the year, then the closing clip and the field.
 *
 * The songs are fixed length, so the gaps get whatever is left and share it
 * evenly. The months are dealt across the gaps in order, so with six songs
 * each gap carries two — and fewer songs simply means more months per gap.
 *
 * Songs that run long push everything after them back and the field cuts in
 * on its cue regardless; setup warns long before that, via `overrun`.
 */
export function buildSchedule({
  total,
  songs,
  outro,
  months,
}: {
  /** Countdown length in seconds. */
  total: number;
  /** Each song's length in seconds, in playing order. */
  songs: number[];
  /** Closing clip length in seconds, 0 if there is none. */
  outro: number;
  /** The months (0–11) that have pictures, in order. */
  months: number[];
}): Schedule {
  const fieldStart = Math.max(0, total - FIELD_SECONDS);
  const gaps = Math.max(1, songs.length);
  const spare = fieldStart - outro - songs.reduce((sum, d) => sum + d, 0);
  const gap = Math.max(0, spare / gaps);

  const segments: Segment[] = [];
  let t = 0;
  const push = (segment: Segment) => {
    if (segment.end > segment.start) segments.push(segment);
    t = segment.end;
  };

  for (let i = 0; i < gaps; i++) {
    if (i < songs.length) {
      push({ kind: "song", start: t, end: t + songs[i], song: i });
    }

    const gapMonths = months.slice(
      Math.floor((i * months.length) / gaps),
      Math.floor(((i + 1) * months.length) / gaps),
    );
    // A gap with no months is all verse; otherwise the verse gives way to the
    // photos when time is short, never taking more than a third.
    const verse =
      gapMonths.length === 0 ? gap : Math.min(VERSE_SECONDS, gap / 3);
    push({ kind: "verse", start: t, end: t + verse, verse: i % VERSES.length });

    const each = (gap - verse) / Math.max(1, gapMonths.length);
    for (const month of gapMonths) {
      push({ kind: "month", start: t, end: t + each, month });
    }
  }

  push({ kind: "outro", start: t, end: t + outro });

  // Anything still running at the field's cue is cut there.
  const fitted = segments
    .filter((segment) => segment.start < fieldStart)
    .map((segment) => ({ ...segment, end: Math.min(segment.end, fieldStart) }));
  fitted.push({ kind: "field", start: fieldStart, end: total });

  return { segments: fitted, gap, overrun: Math.max(0, -spare) };
}

/** The segment playing at `elapsed` seconds in, or null before the start. */
export function segmentAt(segments: Segment[], elapsed: number) {
  let found: Segment | null = null;
  for (const segment of segments) {
    if (segment.start <= elapsed) found = segment;
    else break;
  }
  return found;
}

/**
 * Which of a month's photos fit its time on screen. A folder with more than
 * fit is sampled evenly from first to last, so the whole month is represented
 * rather than only its first few days.
 */
export function pickPhotos(count: number, seconds: number) {
  const shown = Math.max(
    1,
    Math.min(count, Math.round(seconds / MONTH_PHOTO_SECONDS)),
  );
  return Array.from({ length: shown }, (_, i) =>
    Math.floor((i * count) / shown),
  );
}

/**
 * The month a folder is for, from a leading number (`01-January`, `3 March`)
 * or the month's name (`march`, `Mar 2026`). Null if it is neither.
 */
export function monthOfFolder(name: string) {
  const number = name.match(/^\s*(\d{1,2})(?!\d)/);
  if (number) {
    const n = Number(number[1]);
    return n >= 1 && n <= 12 ? n - 1 : null;
  }
  const lower = name.trim().toLowerCase();
  const index = MONTH_NAMES.findIndex((month) =>
    lower.startsWith(month.slice(0, 3).toLowerCase()),
  );
  return index === -1 ? null : index;
}

/**
 * Reads a file's length from its metadata alone. Resolves 0 for a file the
 * browser cannot read, so one bad clip shows up in the running order rather
 * than stalling it.
 */
function readDuration(file: File) {
  return new Promise<number>((resolve) => {
    const url = URL.createObjectURL(file);
    const media = document.createElement("video");
    const done = (seconds: number) => {
      media.removeAttribute("src");
      media.load();
      URL.revokeObjectURL(url);
      resolve(seconds);
    };
    media.preload = "metadata";
    media.onloadedmetadata = () => {
      if (Number.isFinite(media.duration)) return done(media.duration);
      // Recordings that never wrote their length report Infinity until the
      // browser is made to look for the end, which a seek far past it does.
      media.ondurationchange = () => {
        if (Number.isFinite(media.duration)) done(media.duration);
      };
      media.currentTime = 1e9;
    };
    media.onerror = () => done(0);
    media.src = url;
  });
}

/**
 * Each file's length in seconds, or null until every one has been measured —
 * a running order built from half the songs would be wrong, not just early.
 */
export function useDurations(files: File[]) {
  const [durations, setDurations] = useState<number[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    setDurations(null);
    Promise.all(files.map(readDuration)).then((measured) => {
      if (!cancelled) setDurations(measured);
    });
    return () => {
      cancelled = true;
    };
  }, [files]);

  return durations;
}
