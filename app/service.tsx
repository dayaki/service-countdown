"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Countdown from "./countdown";
import Fields from "./fields";
import { useDurations } from "./harvest";
import Setup, { type SaveState } from "./setup";
import styles from "./setup.module.css";
import {
  DEFAULT_SETTINGS,
  EMPTY_MEDIA,
  type Media,
  type Settings,
  loadMedia,
  loadSettings,
  requestPersistentStorage,
  saveMedia,
  saveSettings,
} from "./storage";

type MediaUrls = {
  videos: string[];
  outro: string | null;
  images: string[];
  months: string[][];
  bed: string | null;
};

const NO_FILES: File[] = [];

/**
 * Setup until the operator is ready, then the countdown. Media and settings
 * are restored from this browser on load, so a refresh lands back on setup
 * with everything already chosen.
 */
export default function Service({
  secondsOverride,
}: {
  secondsOverride: number | null;
}) {
  // Null until storage has been read, so setup never flashes empty first.
  const [media, setMedia] = useState<Media | null>(null);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [saveState, setSaveState] = useState<SaveState>("saved");
  const [ready, setReady] = useState(false);
  const [urls, setUrls] = useState<MediaUrls | null>(null);
  const latestSave = useRef(0);

  // Measured here rather than in setup so the countdown plays the very
  // running order setup showed, without measuring everything a second time.
  const outroFiles = useMemo(
    () => (media?.outro ? [media.outro] : NO_FILES),
    [media?.outro],
  );
  const songDurations = useDurations(media?.videos ?? NO_FILES);
  const outroDurations = useDurations(outroFiles);
  const outroDuration = outroDurations?.[0] ?? null;

  useEffect(() => {
    setSettings(loadSettings());
    loadMedia().then(setMedia);
    requestPersistentStorage();
  }, []);

  // Saves can finish out of order with big files, so only the most recent one
  // gets to report.
  const changeMedia = useCallback((next: Media) => {
    setMedia(next);
    setSaveState("saving");
    const id = ++latestSave.current;
    saveMedia(next).then((saved) => {
      if (id === latestSave.current) setSaveState(saved ? "saved" : "unsaved");
    });
  }, []);

  const changeSettings = useCallback((next: Settings) => {
    setSettings(next);
    saveSettings(next);
  }, []);

  // Object URLs pin their file in memory until revoked, so they exist only
  // while the countdown is up and are released on the way back to setup.
  useEffect(() => {
    if (!ready || !media) return;

    const url = (file: File) => URL.createObjectURL(file);
    const made: MediaUrls = {
      videos: media.videos.map(url),
      outro: media.outro && url(media.outro),
      images: media.images.map(url),
      months: (media.months ?? EMPTY_MEDIA.months).map((files) =>
        files.map(url),
      ),
      bed: media.bed && url(media.bed),
    };
    setUrls(made);

    return () => {
      setUrls(null);
      for (const one of [
        ...made.videos,
        ...made.images,
        ...made.months.flat(),
        made.outro,
        made.bed,
      ]) {
        if (one) URL.revokeObjectURL(one);
      }
    };
  }, [ready, media]);

  const exit = useCallback(() => setReady(false), []);

  if (!media) {
    return <div className={styles.loading}>Loading…</div>;
  }

  if (ready) {
    if (!urls) return null;

    if (settings.theme === "fields") {
      return (
        <Fields
          songs={urls.videos}
          songDurations={songDurations ?? []}
          outro={urls.outro}
          outroDuration={outroDuration ?? 0}
          months={urls.months}
          bed={urls.bed}
          seconds={settings.countdownSeconds}
          startAt={Math.min(
            secondsOverride ?? settings.countdownSeconds,
            settings.countdownSeconds,
          )}
          sublabel={settings.sublabel}
          title={settings.fieldsTitle}
          subtitle={settings.fieldsSubtitle}
          onExit={exit}
        />
      );
    }

    return (
      <Countdown
        videos={urls.videos}
        outro={urls.outro}
        images={urls.images}
        seconds={secondsOverride ?? settings.countdownSeconds}
        outroStartSeconds={settings.outroStartSeconds}
        sublabel={settings.sublabel}
        finalTitle={settings.finalTitle}
        onExit={exit}
      />
    );
  }

  return (
    <Setup
      media={media}
      settings={settings}
      saveState={saveState}
      songDurations={songDurations}
      outroDuration={outroDuration}
      onMediaChange={changeMedia}
      onSettingsChange={changeSettings}
      onReady={() => setReady(true)}
    />
  );
}
