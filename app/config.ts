/**
 * Every dial for the countdown lives here. Nothing in this file needs code
 * knowledge to change — pick a number, save, refresh.
 *
 * How a service runs:
 *
 *   1. Click anywhere          → video starts (audio needs the click)
 *   2. Video plays             → big MM:SS timer, top right
 *   3. OUTRO_START_SECONDS     → closing clip crossfades in over the playlist
 *   4. SLIDESHOW_START_SECONDS → video fades out, split slideshow takes over
 *   5. Zero                    → last picture fills the screen, title fades in
 *
 * The slideshow is a vertical stack. Every slide is an even split, picture on
 * one side and the number on the other, holding for SLIDE_SECONDS before the
 * stack slides up to the next:
 *
 *   ┌─────┬──────┐  holds SLIDE_SECONDS, then slides up.
 *   │ IMG │  54  │  Sides alternate on each slide.
 *   └─────┴──────┘  Spare pictures pair up two to a slide — see SLIDE_SECONDS.
 *
 * To rehearse the last minute without waiting, add `?seconds=70` to the URL.
 *
 * Videos, pictures and the four values marked "setup default" below are chosen
 * on the setup screen and remembered by each browser. The values here are only
 * what a browser starts with before anyone has changed them.
 */

/**
 * Total countdown length, in seconds. Setup default.
 *
 * Higher → longer wait before the service starts.
 * Lower  → shorter.
 *
 * Written as `25 * 60` so it reads as minutes; `30 * 60` is half an hour.
 * A `?seconds=` in the URL overrides this for one page load.
 */
export const COUNTDOWN_SECONDS = 25 * 60;

/**
 * Seconds remaining when the video hands over to the split slideshow.
 *
 * Higher → slideshow starts earlier and runs for longer, video gets less time.
 * Lower  → video plays for longer, slideshow is a shorter finale.
 *
 * The video is not stopped, only faded out, so its audio carries through to
 * zero. Must be less than COUNTDOWN_SECONDS or the video never shows at all.
 */
export const SLIDESHOW_START_SECONDS = 60;

/**
 * Seconds remaining when the closing clip takes over from the playlist. Setup
 * default.
 *
 * Higher → the outro starts earlier, so it has to be a longer clip.
 * Lower  → more music video, shorter outro.
 *
 * The outro is the clip picked as the closing clip in setup — or any video
 * named `outro` picked with the playlist, which is moved there. It is cued by
 * the clock instead of queued, so it always lands last.
 *
 * Cut it to OUTRO_START_SECONDS − SLIDESHOW_START_SECONDS long and it finishes
 * exactly as the slideshow takes over: at 120 and 60, that is one minute. A
 * shorter clip holds on its last frame until then; a longer one is still
 * playing when the slideshow fades over it, which costs the tail but is not a
 * glitch. Must stay above SLIDESHOW_START_SECONDS, or the slideshow is already
 * running and the outro is never seen.
 */
export const OUTRO_START_SECONDS = 2 * 60;

/**
 * How long the handover to the outro takes, in milliseconds. The picture
 * dissolves and the playlist audio fades to silence over the same span.
 *
 * Higher → a longer, softer dissolve (2000 is a slow blend of the two clips).
 * Lower  → closer to a straight cut (0 is a hard cut, sound and all).
 */
export const OUTRO_CROSSFADE_MS = 800;

/**
 * How long a slide holds before the stack moves up to the next.
 *
 * Higher → slower, calmer slideshow, fewer slides, each picture gets longer.
 * Lower  → busier and more urgent, more slides, each picture gets a glance.
 *
 * Pictures play in filename order, read straight through the run. The number of
 * slides is
 *
 *     ⌈ SLIDESHOW_START_SECONDS ÷ SLIDE_SECONDS ⌉ + 1
 *
 * which at 60s and 4s is 16. The +1 is the strip peeking below the last slide,
 * which is on screen even though it never gets a turn of its own.
 *
 * How many pictures that takes depends on how many are in the folder:
 *
 *   under 16   one each, wrapping back to the first — the only way one repeats
 *   16         one each, no repeats
 *   17 to 31   the spares are paired onto slides, evenly spread through the
 *              run; a paired slide dissolves from one to the other mid-hold
 *              (see PAIR_FADE_MS). 24 pictures pairs up every other slide.
 *   over 31    the surplus is ignored — two on each of the 15 slides that get
 *              a turn, plus one on the peek slide, is all a minute holds
 */
export const SLIDE_SECONDS = 4;

/**
 * How long the dissolve between the two pictures of a paired slide takes, in
 * milliseconds.
 *
 * Higher → a longer, softer blend, less still time for each picture.
 * Lower  → closer to a straight cut between the two.
 *
 * It waits for the stack to finish gliding and then sits in the middle of the
 * stillness that follows, so nothing is moving underneath it — a dissolve run
 * during the travel reads as a jump rather than a blend. The room it has is
 * SLIDE_SECONDS × 1000 − SLIDE_TRANSITION_MS, which at 4s and 1800ms is 2.2s;
 * at 1000 that leaves each picture a still 600ms of its own. Fill the whole
 * 2.2s and the blend runs corner to corner with no still moment at all.
 *
 * Only ever seen when the folder holds more pictures than there are slides.
 */
export const PAIR_FADE_MS = 1000;

/**
 * How much of the screen height the active slide takes, as a percentage. The
 * remainder is the next slide showing below it.
 *
 * Higher → active slide dominates, thinner strip of the next one (88 = 12%).
 * Lower  → more of the next slide visible, stronger sense of a queue.
 *
 * 100 would fill the screen and remove the preview strip entirely, turning
 * each move into a hard cut. Below about 70 the strip starts competing with
 * the slide you actually want people looking at.
 */
export const SLIDE_HEIGHT_VH = 88;

/**
 * How long the upward move to the next slide takes, in milliseconds.
 *
 * Higher → slower, more graceful movement (2500 is a long, cinematic glide).
 * Lower  → snappier (300 feels like a jump cut).
 *
 * Keep this comfortably below SLIDE_SECONDS × 1000, or the next move starts
 * before the last one has settled.
 */
export const SLIDE_TRANSITION_MS = 1800;

/**
 * The shape of the slide movement — how it accelerates and slows.
 *
 * Any CSS easing works. Useful ones:
 *   cubic-bezier(0.37, 0, 0.63, 1)  gentle at both ends, no lunge   (current)
 *   cubic-bezier(0.76, 0, 0.24, 1)  slow away, fast middle, settles
 *   cubic-bezier(0.16, 1, 0.3, 1)   quick off the mark, long glide to a stop
 *   linear                          mechanical, constant speed
 */
export const SLIDE_EASING = "cubic-bezier(0.37, 0, 0.63, 1)";

/**
 * How long one slow push-in of a picture takes, in milliseconds. Keeps a slide
 * from ever looking completely frozen.
 *
 * Higher → drift is slower and subtler (40000 is barely perceptible).
 * Lower  → more obvious movement (8000 starts to feel restless).
 */
export const KEN_BURNS_MS = 24000;

/**
 * How dim a slide looks while it waits its turn, from 0 to 1. The active slide
 * is always full brightness; this is everything else.
 *
 * Higher → waiting slides are brighter, the stack looks flatter (1 = no dimming).
 * Lower  → stronger depth, more focus on the active slide (0 = black).
 */
export const SLIDE_DIM = 0.55;

/**
 * Backdrops for the number panel, picked at random per slide.
 *
 * More colours → more variety before one repeats.
 * Fewer        → a tighter, more branded look.
 *
 * Colours are drawn from a shuffled bag, so every colour appears once before
 * any repeats. The only rule for new entries: keep them mid-to-dark, since the
 * numerals are white. Every colour here clears 4.5:1 contrast against white
 * (worst is teal at 5.47:1). Pale colours will wash the numbers out.
 */
export const SLIDE_COLORS = [
  "#3273f2",
  "#ca6b71",
  "#14532D", // forest
  "#581C87", // royal purple
  "#5cc8bf",
  "#9A3412", // burnt orange
  "#155E75", // petrol
  "#3F3F46", // graphite
];

/**
 * How much of a video may be cropped before it gets letterboxed instead.
 *
 * Higher → videos fill the screen more often, accepting more crop off the
 *          edges (0.3 fills almost always).
 * Lower  → letterboxes sooner, black bars but never a lost edge (0 always
 *          shows the whole frame).
 *
 * Every clip is measured against the screen shape on load, so this works for
 * whatever videos get picked in setup.
 *
 * 0.15 sits in the gap between the two cases that actually occur: a 16:9 clip
 * on a 16:10-ish laptop crops 10–14% (worth absorbing, the alternative is bars
 * on every clip), while a genuinely different shape — 4:3 or ultrawide — costs
 * 17% or more, which is real picture and better letterboxed.
 */
export const MAX_CROP = 0.15;

/** Small line above the big timer during the video phase. Setup default. */
export const SUBLABEL = "Service starts:";

/** Shown over the last picture once the countdown reaches zero. Setup default. */
export const FINAL_TITLE = "Welcome to Church";

/* --- The Blessed Fields --------------------------------------------------------

   The thanksgiving theme, picked at the top of setup. Instead of a video then
   a slideshow, the half hour takes turns:

     song → verse card → two months of the year in pictures → next song → …
     → closing clip → the field ripens through the last minute → title

   The clock decides everything. Setup measures the songs, and whatever time
   they leave is shared out evenly between the gaps, so December always lands
   just before the field however many songs there are. Setup shows the running
   order and warns when the gaps come out too short or too long.

   To rehearse, `?seconds=150` starts the real running order with 2:30 left —
   the end of the year in review, then the field.
*/

/** Shown large at zero, over the ripe field. Setup default. */
export const FIELDS_TITLE = "The Blessed Fields";

/** The smaller line beneath it. Setup default. */
export const FIELDS_SUBTITLE = "Thanksgiving Service 2026";

/**
 * Scripture for the cards between songs, used in this order, one per gap.
 * Six songs use the first six; more songs than verses start the list again.
 *
 * NKJV. Check the wording against a printed copy before the service — a typo
 * on a projector is read by everyone in the room.
 */
export const VERSES = [
  {
    text: "Enter into His gates with thanksgiving, and into His courts with praise. Be thankful to Him, and bless His name.",
    reference: "Psalm 100:4",
  },
  {
    text: "Blessed shall you be in the city, and blessed shall you be in the country.",
    reference: "Deuteronomy 28:3",
  },
  {
    text: "You crown the year with Your goodness, and Your paths drip with abundance.",
    reference: "Psalm 65:11",
  },
  {
    text: "The pastures are clothed with flocks; the valleys also are covered with grain; they shout for joy, they also sing.",
    reference: "Psalm 65:13",
  },
  {
    text: "Lift up your eyes and look at the fields, for they are already white for harvest!",
    reference: "John 4:35",
  },
  {
    text: "Then the earth shall yield her increase; God, our own God, shall bless us.",
    reference: "Psalm 67:6",
  },
  {
    text: "Oh, give thanks to the LORD, for He is good! For His mercy endures forever.",
    reference: "Psalm 107:1",
  },
];

/** The year the month pictures are from, shown above each month's name. */
export const REVIEW_YEAR = 2026;

/** Shown after each reference, so the translation is credited on screen. */
export const VERSE_TRANSLATION = "NKJV";

/**
 * How long each verse card holds, in seconds, when the gap has room for it.
 * Short gaps shrink it so the photos still get most of the time.
 */
export const VERSE_SECONDS = 15;

/**
 * Roughly how long each photo of a month stays up, in seconds.
 *
 * Higher → fewer photos per month, each lingers.
 * Lower  → more of each month's folder gets shown, each a glance.
 *
 * A month with more photos than fit shows an even spread through its folder.
 */
export const MONTH_PHOTO_SECONDS = 5;

/**
 * Gaps between songs shorter than this get a warning in setup — under about
 * 45 seconds, a verse and two months each feel rushed.
 */
export const MIN_GAP_SECONDS = 45;

/** Gaps longer than this get a warning in setup suggesting another song. */
export const MAX_GAP_SECONDS = 4 * 60;
