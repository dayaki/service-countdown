/**
 * Every dial for the countdown lives here. Nothing in this file needs code
 * knowledge to change — pick a number, save, refresh.
 *
 * How a carol service runs:
 *
 *   1. Click anywhere            → video starts (audio needs the click)
 *   2. Video plays               → big MM:SS timer, top right
 *   3. Last music video ends     → video fades, carol backdrop comes in with a
 *      (between 6:45 and 6:10)     big centred timer and INTRO_LINE; the outro
 *                                  takes the sound and loops to zero
 *   4. TRIVIA_START_SECONDS      → timer moves to the corner, Bible trivia
 *                                  begins
 *   5. TRIVIA_END_SECONDS        → questions stop, timer back in the centre
 *   6. Zero                      → closing clips play full screen (any video
 *                                  named `carol-…`), then it all stops; with
 *                                  none in the folder, FINAL_TITLE fades in
 *
 * To rehearse without sitting through the whole thing, add `?seconds=` to the
 * URL: `?seconds=600` starts at 10:00, `?seconds=360` at 6:00. The music
 * videos pick up exactly where a full run would be at that point — same clip,
 * same moment — so the hand-over into the trivia plays out as it will on the
 * night. (It takes a second after the click to work that out.)
 */

/**
 * Total countdown length, in seconds.
 *
 * Higher → longer wait before the service starts.
 * Lower  → shorter.
 *
 * Written as `25 * 60` so it reads as minutes; `30 * 60` is half an hour.
 * A `?seconds=` in the URL overrides this for one page load.
 */
export const COUNTDOWN_SECONDS = 25 * 60;

/**
 * How long the handover to the outro takes, in milliseconds. The picture
 * dissolves and the playlist audio fades to silence over the same span.
 *
 * Higher → a longer, softer blend (2000 is slow).
 * Lower  → closer to a straight cut (0 is a hard cut, sound and all).
 */
export const OUTRO_CROSSFADE_MS = 800;

/**
 * How much of a video may be cropped before it gets letterboxed instead.
 *
 * Higher → videos fill the screen more often, accepting more crop off the
 *          edges (0.3 fills almost always).
 * Lower  → letterboxes sooner, black bars but never a lost edge (0 always
 *          shows the whole frame).
 *
 * 0.15 sits in the gap between the two cases that actually occur: a 16:9 clip
 * on a 16:10-ish laptop crops 10–14% (worth absorbing, the alternative is bars
 * on every clip), while a genuinely different shape — 4:3 or ultrawide — costs
 * 17% or more, which is real picture and better letterboxed.
 */
export const MAX_CROP = 0.15;

/** Small line above the big timer during the video phase. */
export const SUBLABEL = "Carol Service Starts:";

/**
 * Shown once the countdown reaches zero — but only if there are no closing
 * clips in the folder; when there are, they take that moment instead.
 */
export const FINAL_TITLE = "Merry Christmas";

/**
 * Closing clips are any videos in public/videos named `carol-…`, e.g.
 * carol-01.mp4 and carol-02.mp4. At zero they play full screen, with sound,
 * in filename order; the last one plays this many times, then holds on its
 * final frame and everything stops.
 *
 * 1 plays it once. 3 plays it three times in a row.
 */
export const FINALE_LAST_CLIP_PLAYS = 3;

/* --- carol service trivia --------------------------------------------------

   From TRIVIA_START_SECONDS the screen becomes a quiz card: question in the
   middle, four options in a 2×2 grid, timer in the top right. After
   QUESTION_SECONDS the wrong options fade and the verse that answers it comes
   up underneath for REVEAL_SECONDS, then the next question.

   The questions themselves live in trivia-questions.ts.
*/

/**
 * Seconds remaining when the first question appears.
 *
 * Higher → more questions, less video.
 * Lower  → fewer questions.
 */
export const TRIVIA_START_SECONDS = 6 * 60;

/**
 * The intro — big centred timer and INTRO_LINE on the carol backdrop — starts
 * the moment the last music video ends, so the playlist never has to be padded
 * with a clip that would only get half a minute. It always finishes on
 * TRIVIA_START_SECONDS, so the first question lands there regardless.
 *
 * These two set the window it may start in:
 *
 *   TRIVIA_INTRO_SECONDS      the shortest it can be. A playlist still playing
 *                             this long before the questions is cut off here.
 *   TRIVIA_INTRO_MAX_SECONDS  the longest it can be. A playlist that runs out
 *                             earlier than this loops back to its first clip
 *                             until the window opens.
 *
 * The current videos (02, 03, 05, 06 on a 25-minute countdown) end at about
 * 6:15, giving roughly 15 seconds of intro before the 6:00 start.
 * Clips load a second or two slower on some runs, which is why that moves
 * about — the intro follows the playlist, not the clock, so it doesn't matter.
 */
export const TRIVIA_INTRO_SECONDS = 10;
export const TRIVIA_INTRO_MAX_SECONDS = 45;

/**
 * Seconds remaining when the closing clip takes over the sound.
 *
 * The outro is `public/videos/outro.mp4` — any file in that folder named
 * `outro` is held back from the playlist and cued by the clock instead, so the
 * numbered clips play in order and this one always comes last. It loops until
 * zero, so a clip shorter than the time left simply starts again.
 *
 * It also starts the moment the intro screen comes in, whenever that is, so
 * it's the music under the intro and the questions — never seen, only heard.
 * Add to this (say `+ 60`) and it shows on screen first instead.
 */
export const OUTRO_START_SECONDS = TRIVIA_START_SECONDS + TRIVIA_INTRO_SECONDS;

/**
 * Seconds remaining when the questions stop and the timer returns to the
 * centre under CENTRE_LABEL. 0 runs them right to the end.
 */
export const TRIVIA_END_SECONDS = 60;

/**
 * How long each question shows with all four options before the answer.
 *
 * Higher → more time to think and talk it over with a neighbour.
 * Lower  → snappier, more questions fit.
 */
export const QUESTION_SECONDS = 10;

/**
 * How long the answer and its verse stay up before the next question.
 *
 * Higher → time to read a long verse.
 * Lower  → straight on to the next one.
 *
 * Questions per run is
 *     ⌊ (TRIVIA_START − TRIVIA_END) ÷ (QUESTION + REVEAL) ⌋
 * which at 360, 60, 12 and 8 is exactly 15, the last answer ending on 1:00.
 * Timings that don't divide evenly leave the spare seconds on the centred
 * timer before TRIVIA_END — a question is never cut short.
 */
export const REVEAL_SECONDS = 8;

/**
 * Whether each run asks the questions in a fresh random order or as listed.
 *
 * true  → a different set every time; the whole list gets used across runs.
 * false → the first ones in trivia-questions.ts, in that order, every time.
 */
export const SHUFFLE_QUESTIONS = true;

/**
 * The look of the trivia screens.
 *
 *   "blue"   snowy night sky, white serif           (current)
 *   "green"  misty green, gold serif
 *   "night"  black grain, gold bold sans, white timer
 *
 * A `?theme=` in the URL overrides this for one page load, handy for
 * comparing them side by side.
 */
export const TRIVIA_THEME: "blue" | "green" | "night" = "blue";

/** Above the small timer in the top-right corner while questions are up. */
export const CORNER_LABEL = "Carol Service starts in";

/**
 * Under the big centred timer while the intro holds, before the first question.
 * Each line is shown on its own line; leave the list empty ([]) to show nothing.
 */
export const INTRO_LINE = [
  "Put the phone down and warm up the brain.",
  "Bible trivia, starting now.",
];

/** Above the big centred timer, before the first question and after the last. */
export const CENTRE_LABEL = "Carol Service Begins in";
