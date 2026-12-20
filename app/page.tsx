import Countdown from "./countdown";
import { COUNTDOWN_SECONDS, TRIVIA_THEME } from "./config";
import { readFinale, readOutro, readVideos } from "./media";

// Media is read per request rather than baked in at build time, so dropping new
// clips into public/ takes effect on a refresh with no rebuild.
export const dynamic = "force-dynamic";

/** A day, past which an override is more likely a typo than an intent. */
const MAX_OVERRIDE_SECONDS = 24 * 60 * 60;

/**
 * `?seconds=360` shortens the countdown so the trivia can be rehearsed
 * without sitting through the whole thing. Anything unparseable is ignored in
 * favour of the configured duration rather than failing the page.
 */
function parseSeconds(raw: string | string[] | undefined) {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value) return null;

  const seconds = Number(value);
  if (!Number.isInteger(seconds)) return null;
  if (seconds < 1 || seconds > MAX_OVERRIDE_SECONDS) return null;

  return seconds;
}

const THEMES = ["blue", "green", "night"] as const;

/** `?theme=green` previews another trivia look without editing config.ts. */
function parseTheme(raw: string | string[] | undefined) {
  const value = Array.isArray(raw) ? raw[0] : raw;
  return THEMES.find((theme) => theme === value) ?? TRIVIA_THEME;
}

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { seconds, theme } = await searchParams;

  return (
    <Countdown
      videos={readVideos()}
      outro={readOutro()}
      finale={readFinale()}
      seconds={parseSeconds(seconds) ?? COUNTDOWN_SECONDS}
      theme={parseTheme(theme)}
    />
  );
}
