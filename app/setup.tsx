"use client";

import { useEffect, useState } from "react";
import {
  MAX_GAP_SECONDS,
  MIN_GAP_SECONDS,
  SLIDESHOW_START_SECONDS,
  VERSES,
} from "./config";
import { IMAGE_CAPACITY, SLIDE_COUNT } from "./countdown";
import {
  FIELD_SECONDS,
  MONTH_NAMES,
  buildSchedule,
  monthOfFolder,
} from "./harvest";
import type { Media, Settings, Theme } from "./storage";
import styles from "./setup.module.css";

const VIDEO_EXT = /\.(mp4|webm|mov|m4v)$/i;
const IMAGE_EXT = /\.(jpe?g|png|webp|avif|gif)$/i;
const AUDIO_EXT = /\.(mp3|m4a|aac|wav|ogg|oga|flac)$/i;

/**
 * A clip named `outro` picked along with the playlist is moved to the closing
 * slot, so a folder laid out the old way still works.
 */
const OUTRO_NAME = /^outro\./i;

/** Shortest countdown that still leaves the slideshow its full minute. */
const MIN_COUNTDOWN_MINUTES = Math.ceil(SLIDESHOW_START_SECONDS / 60) + 1;
const MAX_COUNTDOWN_MINUTES = 180;

export type SaveState = "saving" | "saved" | "unsaved";

const byName = (a: File, b: File) =>
  a.name.localeCompare(b.name, undefined, { numeric: true });

/** Keeps the files a picker returned that the countdown can play, in order. */
function pick(list: FileList | null, pattern: RegExp) {
  return Array.from(list ?? [])
    .filter((file) => pattern.test(file.name))
    .sort(byName);
}

/**
 * Sorts a picked folder of month folders into twelve lists. Each photo goes to
 * the month of the folder directly holding it, so `Thanksgiving/03-March/x.jpg`
 * lands in March. Pictures in folders that name no month are counted, so setup
 * can say they were skipped rather than lose them silently.
 */
function sortIntoMonths(list: FileList | null) {
  const months: File[][] = Array.from({ length: 12 }, () => []);
  let skipped = 0;

  for (const file of pick(list, IMAGE_EXT)) {
    const parts = file.webkitRelativePath.split("/");
    const month = parts.length >= 2 ? monthOfFolder(parts[parts.length - 2]) : null;
    if (month === null) skipped++;
    else months[month].push(file);
  }
  return { months, skipped };
}

function formatBytes(bytes: number) {
  if (bytes < 1e6) return `${Math.max(1, Math.round(bytes / 1e3))} KB`;
  if (bytes < 1e9) return `${Math.round(bytes / 1e6)} MB`;
  return `${(bytes / 1e9).toFixed(1)} GB`;
}

function formatClock(totalSeconds: number) {
  const rounded = Math.round(totalSeconds);
  const mins = Math.floor(rounded / 60);
  const secs = rounded % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

function totalSize(files: File[]) {
  return formatBytes(files.reduce((sum, file) => sum + file.size, 0));
}

/**
 * A whole-number input that lets the field sit empty or out of range while it
 * is being typed in, and only reports values that are usable. Leaving the
 * field puts back the last good value.
 */
function NumberField({
  id,
  value,
  min,
  max,
  onChange,
}: {
  id: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}) {
  const [draft, setDraft] = useState(String(value));

  useEffect(() => setDraft(String(value)), [value]);

  return (
    <input
      id={id}
      className={styles.number}
      type="number"
      inputMode="numeric"
      min={min}
      max={max}
      step={1}
      value={draft}
      onChange={(e) => {
        const raw = e.target.value;
        setDraft(raw);
        const n = Number(raw);
        if (raw !== "" && Number.isInteger(n) && n >= min && n <= max) {
          onChange(n);
        }
      }}
      onBlur={() => setDraft(String(value))}
    />
  );
}

/**
 * A button that opens the file picker. The input is reset after each pick so
 * choosing the same files again still registers as a change.
 */
function Picker({
  label,
  accept,
  multiple = false,
  folder = false,
  secondary = false,
  onPick,
}: {
  label: string;
  accept?: string;
  multiple?: boolean;
  folder?: boolean;
  secondary?: boolean;
  onPick: (files: FileList | null) => void;
}) {
  return (
    <label className={secondary ? styles.buttonSecondary : styles.button}>
      <input
        type="file"
        hidden
        accept={accept}
        multiple={multiple}
        // Not in React's types, but every current browser supports it.
        {...(folder ? { webkitdirectory: "" } : {})}
        onChange={(e) => {
          onPick(e.currentTarget.files);
          e.currentTarget.value = "";
        }}
      />
      {label}
    </label>
  );
}

function FileOrder({ files }: { files: File[] }) {
  if (files.length === 0) return null;
  return (
    <details className={styles.fileList}>
      <summary>Show order</summary>
      <ol>
        {files.map((file, i) => (
          <li key={`${i}-${file.name}`}>{file.name}</li>
        ))}
      </ol>
    </details>
  );
}

const THEMES: { id: Theme; name: string; description: string }[] = [
  {
    id: "standard",
    name: "Standard",
    description: "Videos, then a split slideshow of pictures in the last minute.",
  },
  {
    id: "fields",
    name: "The Blessed Fields",
    description:
      "Thanksgiving. Songs take turns with scripture and the year in pictures, then a field ripens through the last minute.",
  },
];

/**
 * The Blessed Fields' running order as setup shows it: each song, each gap
 * with what it holds, then the closing clip and the field. Built by the same
 * function the countdown plays from.
 */
function RunningOrder({
  media,
  settings,
  songDurations,
  outroDuration,
}: {
  media: Media;
  settings: Settings;
  songDurations: number[];
  outroDuration: number | null;
}) {
  const withPhotos = media.months.flatMap((files, month) =>
    files.length > 0 ? [month] : [],
  );
  const { segments, gap, overrun } = buildSchedule({
    total: settings.countdownSeconds,
    songs: songDurations,
    outro: media.outro ? (outroDuration ?? 0) : 0,
    months: withPhotos,
  });

  // Folds each gap's verse and months into one line.
  const rows: { label: string; seconds: number; muted?: boolean }[] = [];
  for (const segment of segments) {
    const seconds = segment.end - segment.start;
    if (segment.kind === "song") {
      rows.push({
        label: `Song ${segment.song + 1} · ${media.videos[segment.song]?.name ?? ""}`,
        seconds,
      });
    } else if (segment.kind === "verse") {
      rows.push({
        label: VERSES[segment.verse].reference,
        seconds,
        muted: true,
      });
    } else if (segment.kind === "month") {
      const last = rows[rows.length - 1];
      last.label += `${last.label.includes(" · ") ? ", " : " · "}${MONTH_NAMES[segment.month]}`;
      last.seconds += seconds;
    } else if (segment.kind === "outro") {
      rows.push({ label: `Closing clip · ${media.outro?.name ?? ""}`, seconds });
    } else {
      rows.push({ label: "The field ripens", seconds, muted: true });
    }
  }

  const songsCount = media.videos.length;
  const missing = 12 - withPhotos.length;

  return (
    <>
      <ol className={styles.order}>
        {rows.map((row, i) => (
          <li key={i} className={row.muted ? styles.orderGap : undefined}>
            <span>{row.label}</span>
            <span className={styles.meta}>{formatClock(row.seconds)}</span>
          </li>
        ))}
      </ol>
      {overrun > 0 && (
        <p className={styles.warning}>
          The songs{media.outro ? " and closing clip" : ""} run{" "}
          {formatClock(overrun)} past the start of the field, so the end gets
          cut off and there is no room for verses or the year in pictures.
          Remove a song or lengthen the countdown.
        </p>
      )}
      {overrun === 0 && songsCount > 0 && gap < MIN_GAP_SECONDS && (
        <p className={styles.warning}>
          Only {formatClock(gap)} between songs: too short for a verse and the
          months to breathe. Remove a song or lengthen the countdown.
        </p>
      )}
      {songsCount > 0 && gap > MAX_GAP_SECONDS && (
        <p className={styles.warning}>
          {formatClock(gap)} between songs is a long stretch without one. Add a
          song or shorten the countdown.
        </p>
      )}
      {songsCount === 0 && (
        <p className={styles.warning}>
          No songs yet: the whole countdown will be one verse and the year in
          pictures.
        </p>
      )}
      {missing > 0 && withPhotos.length > 0 && (
        <p className={styles.help}>
          {missing === 1 ? "One month has" : `${missing} months have`} no
          pictures and will be left out.
        </p>
      )}
    </>
  );
}

export default function Setup({
  media,
  settings,
  saveState,
  songDurations,
  outroDuration,
  onMediaChange,
  onSettingsChange,
  onReady,
}: {
  media: Media;
  settings: Settings;
  saveState: SaveState;
  /** Null while the songs are still being measured. */
  songDurations: number[] | null;
  outroDuration: number | null;
  onMediaChange: (media: Media) => void;
  onSettingsChange: (settings: Settings) => void;
  onReady: () => void;
}) {
  const [skipped, setSkipped] = useState(0);
  const fields = settings.theme === "fields";
  const set = (patch: Partial<Settings>) =>
    onSettingsChange({ ...settings, ...patch });

  const chooseVideos = (list: FileList | null) => {
    const picked = pick(list, VIDEO_EXT);
    if (picked.length === 0) return;
    const outro = picked.find((file) => OUTRO_NAME.test(file.name));
    onMediaChange({
      ...media,
      videos: picked.filter((file) => file !== outro),
      outro: outro ?? media.outro,
    });
  };

  const chooseOutro = (list: FileList | null) => {
    const [outro] = pick(list, VIDEO_EXT);
    if (outro) onMediaChange({ ...media, outro });
  };

  const chooseImages = (list: FileList | null) => {
    const images = pick(list, IMAGE_EXT);
    if (images.length > 0) onMediaChange({ ...media, images });
  };

  const chooseMonths = (list: FileList | null) => {
    const sorted = sortIntoMonths(list);
    setSkipped(sorted.skipped);
    if (sorted.months.some((files) => files.length > 0)) {
      onMediaChange({ ...media, months: sorted.months });
    }
  };

  const chooseBed = (list: FileList | null) => {
    const [bed] = pick(list, AUDIO_EXT);
    if (bed) onMediaChange({ ...media, bed });
  };

  // Started so that the clip ends just as the slideshow takes over.
  const matchedOutroStart =
    outroDuration === null
      ? null
      : SLIDESHOW_START_SECONDS + Math.ceil(outroDuration);

  const monthPhotos = media.months.reduce((sum, files) => sum + files.length, 0);
  const hasMedia =
    media.videos.length > 0 ||
    media.outro !== null ||
    media.images.length > 0 ||
    monthPhotos > 0 ||
    media.bed !== null;

  // The running order needs every song's length; going on before that would
  // start a countdown laid out for no songs at all.
  const measuring =
    fields && (songDurations === null || (media.outro && outroDuration === null));

  return (
    <main className={styles.page}>
      <div className={styles.column}>
        <header className={styles.header}>
          <h1 className={styles.title}>Service Countdown</h1>
          <p className={styles.lede}>
            Choose your videos and pictures. They play straight from this
            computer and are never uploaded.
          </p>
        </header>

        <section className={styles.section}>
          <div className={styles.sectionHead}>
            <h2>Theme</h2>
          </div>
          <div className={styles.themes} role="radiogroup" aria-label="Theme">
            {THEMES.map((theme) => (
              <button
                key={theme.id}
                type="button"
                role="radio"
                aria-checked={settings.theme === theme.id}
                className={`${styles.theme} ${settings.theme === theme.id ? styles.themeChosen : ""}`}
                onClick={() => set({ theme: theme.id })}
              >
                <span className={styles.themeName}>{theme.name}</span>
                <span className={styles.themeDescription}>
                  {theme.description}
                </span>
              </button>
            ))}
          </div>
        </section>

        <section className={styles.section}>
          <div className={styles.sectionHead}>
            <h2>{fields ? "Songs" : "Videos"}</h2>
            <span className={styles.meta}>
              {media.videos.length > 0
                ? `${media.videos.length} · ${totalSize(media.videos)}`
                : "None chosen"}
            </span>
          </div>
          <p className={styles.help}>
            {fields
              ? "Each plays in full, with a verse and the year in pictures between one song and the next. "
              : "Played one after another while the timer counts down, in filename order. "}
            Number the files (01, 02…) to set the order.
          </p>
          <div className={styles.actions}>
            <Picker
              label={fields ? "Choose songs" : "Choose videos"}
              accept="video/*"
              multiple
              onPick={chooseVideos}
            />
            {media.videos.length > 0 && (
              <button
                type="button"
                className={styles.buttonSecondary}
                onClick={() => onMediaChange({ ...media, videos: [] })}
              >
                Clear
              </button>
            )}
          </div>
          <FileOrder files={media.videos} />
        </section>

        <section className={styles.section}>
          <div className={styles.sectionHead}>
            <h2>
              Closing clip <span className={styles.optional}>optional</span>
            </h2>
            <span className={styles.meta}>
              {media.outro
                ? `${media.outro.name} · ${formatBytes(media.outro.size)}`
                : "None chosen"}
            </span>
          </div>
          <p className={styles.help}>
            {fields
              ? "Plays after the last month of pictures, ending as the field begins."
              : "Fades in over the videos at a set time, so it always plays last."}
          </p>
          <div className={styles.actions}>
            <Picker label="Choose clip" accept="video/*" onPick={chooseOutro} />
            {media.outro && (
              <button
                type="button"
                className={styles.buttonSecondary}
                onClick={() => onMediaChange({ ...media, outro: null })}
              >
                Remove
              </button>
            )}
          </div>

          {media.outro && !fields && (
            <div className={styles.field}>
              <label htmlFor="outro-start">
                Starts with this many seconds left
              </label>
              <div className={styles.inline}>
                <NumberField
                  id="outro-start"
                  value={settings.outroStartSeconds}
                  min={SLIDESHOW_START_SECONDS + 1}
                  max={24 * 60 * 60}
                  onChange={(outroStartSeconds) => set({ outroStartSeconds })}
                />
                <span className={styles.meta}>
                  {formatClock(settings.outroStartSeconds)} on the clock
                </span>
              </div>
              {matchedOutroStart !== null && outroDuration !== null && (
                <p className={styles.help}>
                  The clip is {formatClock(outroDuration)} long. Starting it at{" "}
                  {formatClock(matchedOutroStart)} ends it just as the
                  slideshow begins.{" "}
                  {settings.outroStartSeconds !== matchedOutroStart && (
                    <button
                      type="button"
                      className={styles.link}
                      onClick={() =>
                        set({ outroStartSeconds: matchedOutroStart })
                      }
                    >
                      Use {formatClock(matchedOutroStart)}
                    </button>
                  )}
                </p>
              )}
            </div>
          )}
        </section>

        {fields ? (
          <>
            <section className={styles.section}>
              <div className={styles.sectionHead}>
                <h2>Year in pictures</h2>
                <span className={styles.meta}>
                  {monthPhotos > 0 ? `${monthPhotos} pictures` : "None chosen"}
                </span>
              </div>
              <p className={styles.help}>
                Choose the folder that holds one folder per month, named like
                01-January, 02-February… Months run in order between the songs.
              </p>
              <div className={styles.actions}>
                <Picker
                  label="Choose the folder"
                  folder
                  onPick={chooseMonths}
                />
                {monthPhotos > 0 && (
                  <button
                    type="button"
                    className={styles.buttonSecondary}
                    onClick={() =>
                      onMediaChange({
                        ...media,
                        months: Array.from({ length: 12 }, () => []),
                      })
                    }
                  >
                    Clear
                  </button>
                )}
              </div>
              {skipped > 0 && (
                <p className={styles.warning}>
                  {skipped} {skipped === 1 ? "picture was" : "pictures were"}{" "}
                  skipped: they weren&apos;t in a folder named after a month.
                </p>
              )}
              <ul className={styles.months}>
                {MONTH_NAMES.map((name, month) => (
                  <li
                    key={name}
                    className={
                      media.months[month].length === 0
                        ? styles.monthEmpty
                        : undefined
                    }
                  >
                    <span>{name.slice(0, 3)}</span>
                    <span className={styles.meta}>
                      {media.months[month].length}
                    </span>
                  </li>
                ))}
              </ul>
            </section>

            <section className={styles.section}>
              <div className={styles.sectionHead}>
                <h2>
                  Music between songs{" "}
                  <span className={styles.optional}>optional</span>
                </h2>
                <span className={styles.meta}>
                  {media.bed
                    ? `${media.bed.name} · ${formatBytes(media.bed.size)}`
                    : "None chosen"}
                </span>
              </div>
              <p className={styles.help}>
                A soft track that fades in under the verses and pictures, and
                through the field. It loops if it runs out. Without one, the
                gaps between songs are silent.
              </p>
              <div className={styles.actions}>
                <Picker
                  label="Choose music"
                  accept="audio/*"
                  onPick={chooseBed}
                />
                {media.bed && (
                  <button
                    type="button"
                    className={styles.buttonSecondary}
                    onClick={() => onMediaChange({ ...media, bed: null })}
                  >
                    Remove
                  </button>
                )}
              </div>
            </section>
          </>
        ) : (
          <section className={styles.section}>
            <div className={styles.sectionHead}>
              <h2>Pictures</h2>
              <span className={styles.meta}>
                {media.images.length > 0
                  ? `${media.images.length} · ${totalSize(media.images)}`
                  : "None chosen"}
              </span>
            </div>
            <p className={styles.help}>
              Shown in the final minute beside the countdown, in filename
              order. {SLIDE_COUNT} fills it with one each; up to{" "}
              {IMAGE_CAPACITY} get used.
            </p>
            <div className={styles.actions}>
              <Picker
                label="Choose pictures"
                accept="image/*"
                multiple
                onPick={chooseImages}
              />
              <Picker
                label="Choose a folder"
                folder
                secondary
                onPick={chooseImages}
              />
              {media.images.length > 0 && (
                <button
                  type="button"
                  className={styles.buttonSecondary}
                  onClick={() => onMediaChange({ ...media, images: [] })}
                >
                  Clear
                </button>
              )}
            </div>
            {media.images.length > IMAGE_CAPACITY && (
              <p className={styles.warning}>
                Only the first {IMAGE_CAPACITY} will be shown.
              </p>
            )}
            {media.images.length > 0 && media.images.length < SLIDE_COUNT && (
              <p className={styles.warning}>
                Fewer than {SLIDE_COUNT}, so some will repeat.
              </p>
            )}
            <FileOrder files={media.images} />
          </section>
        )}

        <section className={styles.section}>
          <div className={styles.sectionHead}>
            <h2>Words and timing</h2>
          </div>

          <div className={styles.field}>
            <label htmlFor="minutes">Countdown length, in minutes</label>
            <NumberField
              id="minutes"
              value={Math.round(settings.countdownSeconds / 60)}
              min={MIN_COUNTDOWN_MINUTES}
              max={MAX_COUNTDOWN_MINUTES}
              onChange={(minutes) => set({ countdownSeconds: minutes * 60 })}
            />
          </div>

          <div className={styles.field}>
            <label htmlFor="sublabel">Line above the timer</label>
            <input
              id="sublabel"
              className={styles.text}
              value={settings.sublabel}
              onChange={(e) => set({ sublabel: e.target.value })}
            />
          </div>

          {fields ? (
            <>
              <div className={styles.field}>
                <label htmlFor="fields-title">Title at zero</label>
                <input
                  id="fields-title"
                  className={styles.text}
                  value={settings.fieldsTitle}
                  onChange={(e) => set({ fieldsTitle: e.target.value })}
                />
              </div>
              <div className={styles.field}>
                <label htmlFor="fields-subtitle">Line beneath the title</label>
                <input
                  id="fields-subtitle"
                  className={styles.text}
                  value={settings.fieldsSubtitle}
                  onChange={(e) => set({ fieldsSubtitle: e.target.value })}
                />
              </div>
            </>
          ) : (
            <div className={styles.field}>
              <label htmlFor="final-title">Title at zero</label>
              <input
                id="final-title"
                className={styles.text}
                value={settings.finalTitle}
                onChange={(e) => set({ finalTitle: e.target.value })}
              />
            </div>
          )}
        </section>

        {fields && (
          <section className={styles.section}>
            <div className={styles.sectionHead}>
              <h2>Running order</h2>
              <span className={styles.meta}>
                {formatClock(settings.countdownSeconds)}
              </span>
            </div>
            {measuring ? (
              <p className={styles.help}>Measuring the songs…</p>
            ) : (
              <RunningOrder
                media={media}
                settings={settings}
                songDurations={songDurations ?? []}
                outroDuration={outroDuration}
              />
            )}
            <p className={styles.help}>
              The last {FIELD_SECONDS} seconds are always the field. To
              rehearse the end, add <code>?seconds=150</code> to the address:
              the countdown starts at 2:30 in this same running order.
            </p>
          </section>
        )}

        <footer className={styles.footer}>
          {hasMedia && (
            <p
              className={
                saveState === "unsaved" ? styles.warning : styles.status
              }
              role="status"
            >
              {saveState === "saving" && "Saving to this browser…"}
              {saveState === "saved" &&
                "Saved in this browser, so it will be here next time."}
              {saveState === "unsaved" &&
                "Too large to keep in this browser. It all works now, but you will need to choose the files again next visit."}
            </p>
          )}
          <button
            type="button"
            className={styles.primary}
            onClick={onReady}
            disabled={Boolean(measuring)}
          >
            {measuring ? "Measuring songs…" : "Go to countdown →"}
          </button>
          <p className={styles.help}>
            The screen goes black and waits. Go fullscreen with the button in
            the top-right corner, then click anywhere to start. Press Esc
            before starting to come back here.
          </p>
        </footer>
      </div>
    </main>
  );
}
