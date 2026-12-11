# Bancroft's – homepage concept

Plain HTML + CSS, no build step. Open `index.html` through any local server
(e.g. `python3 -m http.server`) so the Adobe Fonts kit loads.

```
index.html        page markup, sections in Figma order
css/site.css      all styles: tokens → type → buttons → sections (in page order)
images/           photos, illustrations, logo/crest SVGs, badges, icons
```

## Notes
- **Design source:** Figma "Homepage" – Desktop/Mobile v1 Scene 3 (1600px / 375px frames).
- **Fonts:** Adobe Fonts kit `abe8zlk` – Minion Pro (headings/body), Proxima Nova (buttons/eyebrows).
- **Tokens:** colours, type scale and spacing are CSS variables at the top of `site.css`.
  Sizes scale fluidly between the mobile and desktop frames with `clamp()`.
- **Breakpoints:** `768px` (tablet) and `1024px` (desktop 4-column grid, 32px gaps).
- **Buttons:** labels are trimmed to cap height (`text-box: trim-both cap alphabetic`) so
  the capitals sit centred; browsers without support get a padding nudge instead.
- **Hero:** `.hero` is a static placeholder. The fly-through (tower → gates → entry points)
  will replace its backdrop later; nothing else depends on it.
- **Animation hooks:** sections carry `data-animate` for adding reveal animations later.

## Menu

- Markup sits straight after the header in `index.html` (`#site-menu`). Section labels follow Figma ("Desktop - Navigation v1" / "Mobile - Menu v1"); the pages under each section come from the wireframe.
- Static for now: no reveal animation. `js/site.js` opens and closes it, swaps the sub-menus, handles Back on small screens and closes on Esc. Page scrolling (and Lenis) is paused while it's open.
- Layout: under 1024px the chosen section replaces the list, with a Back button. From 1024px the pages sit beside the list. From 1280px the "Get to know Alex" card shows on the right.
- The header turns Royal Blue while the menu is open (`html.menu-open`), using `images/logo-strapline-oats.svg`.

## Hero scroll story (the fly-through)

- **Sequence:** the tower video plays as before. Scrolling then zooms into the gatehouse arch, which hands over to the archway illustration. Six illustrations then crossfade in order. The last one fades back under the Oats veil and Scene 3 (the entry points) plays in.
- **Frames:** `images/story/frame-2.webp` to `frame-7.webp`, about 1.3MB in total. They're web versions, 1600px wide, of the originals in `images/scrollytelling/`. `0001` isn't used, because the tower video's end frame plays that part.
- **Mobile crops:** phones (under 768px) get portrait versions, `images/story/frame-N-mobile.webp` (900 × 1800, 1:2), through a `<picture>` `<source>`. Their editable masters are in `images/scrollytelling/mobile/` (`0002`–`0007`). To update one, edit the master at 900 × 1800, then regenerate its web copy (WebP quality 72) and bump the `?v` on its `<source>`.
- **Loading:** only `frame-7` loads with the page, since it's also the no-JS fallback. The rest load from `data-src` once the page has finished loading.
- **Stacking:** each frame fades in over the one before, which stays on underneath, so there's no dip to Oats between them. Frames fully covered by a later one are hidden.
- **Zoom:** `--pz` (0–1) zooms the tower up to 2×, easing in. It's anchored to the bottom centre (`transform-origin: 50% 100%`), so it grows upwards and outwards without lifting off the bottom of the screen. It fades into `frame-2` over the last 40% of the zoom.
- **Timing settings,** at the top of the hero story code in `js/site.js`:
  - `STORY_ZOOM_END` (0.12): the zoom takes the first 12% of the scroll.
  - `STORY_FRAMES_END` (0.78): the last frame is fully in by here. The frames share the scroll in between.
  - `STORY_HOLD` (0.35): the share of each frame's turn it holds still before the next fades in.
  - `STORY_VEIL` ([0.8, 0.9]): the veil fades on between these, then Scene 3 plays.
- **Scroll length:** set by `.story.is-scrolly` in `css/site.css` (600svh). Longer makes the whole fly-through slower.
- **Fallbacks:** without JS the hero shows Scene 3. With reduced motion there's no zoom or fading; each frame swaps at the midpoint of its fade.
- **Blending:** multiply sits on the layers (`.hero__backdrop`, `.hero__tower`), not the images, so the paper white drops into the Oats even while they fade.

## Image reveal + parallax

- **Reveal:** add `data-reveal` to an image frame. It triggers once the image's top is half way up the screen; `data-reveal-line="0.4"` makes a large image wait a little longer (used on the large media photo). It opens out from its centre line to the left and right like a book while the photo settles from 115% to 100%. It replays once the image has gone off the bottom of the screen. Stagger with `data-reveal-delay="250"` (ms).
- **Parallax:** add `data-parallax` to a frame whose direct child `<img>` should drift. The image is made 120% of the frame's height and moves ±10% as the frame crosses the screen. `data-parallax="soft"` keeps the image's own positioning and moves it ±5% (used on the promo).
- **Script setup:** a one-line script in `<head>` adds `.reveal` to `<html>`, so nothing is hidden if JS doesn't run. Both effects are off with reduced motion.
- **Gotchas:**
  - Put `mix-blend-mode` on the frame, not the image. The clip and movement would otherwise stop the image blending with the Oats.
  - The reveal is checked on scroll (each image's own position), not with IntersectionObserver. Chrome treats a fully clipped element as invisible. The default trigger point is `REVEAL_LINE` in `js/site.js`.
  - The promo image is offset with `translate`, not `transform`, so the reveal zoom doesn't slide it sideways.

- The mortarboard and books illustrations have no reveal. They're placeholders for short paint-in videos (mp4).

## Heading reveal

- **What animates:** only the H1 and H2 headings carry `data-split`. All other text is static.
- **How:** `js/site.js` wraps each word in `.w`, so a word never breaks across lines, and each letter in a mask (`.c` > `.c__i`). The letters are numbered in reading order (`--i`), and each rises from below its mask 28ms after the one before, after Studio RHE's headline. Inline `<em>`/`<br>` is kept.
- **Accessibility:** the heading gets an `aria-label` with the full text, and the letter spans are hidden from screen readers.
- **Fonts:** splitting waits for the web fonts, or 2s at most.
- **Trigger:** the same trigger and replay as the images, once the top is 15% up the screen (`TEXT_LINE`). `data-split-delay` (ms) holds a heading back. The opening heading plays on load.
- **Kerning:** letters are separate boxes, so pairs lose their kerning slightly. This is usually invisible at heading sizes.
- **Unused option:** `data-fade` (fade + rise 18px, as on Widgit) is still supported if you want it on other text later.
- **Reduced motion:** headings just appear.

## Scroll-driven reveals (current)

The reveals for images and headings follow the scroll position, rather than playing once a trigger point is passed. This replaces the trigger notes above.

- **How:** `js/site.js` gives each element `--rp`, going from 0 to 1 as it moves up the screen. The CSS turns that into the image opening or the letters rising. Scrolling back up plays it in reverse.
- **Ranges** (where the element's top is on screen, as a fraction of the screen height):
  - **Images:** from 0.85 to 0.35 (`IMAGE_START` / `IMAGE_END` at the top of the reveal code in `js/site.js`). `data-reveal-line` sets a different finish point; the large media photo uses 0.25.
  - **Headings and `data-fade`:** these are triggered, not scroll-driven. They play once the top passes 0.8 (`TEXT_TRIGGER`), with letters 28ms apart, and reset once back off the bottom of the screen.
- **Delays:** `data-reveal-delay` (ms) moves an image's range a little further up the screen, so images side by side open one after the other.
- **Opening heading:** it uses `data-split="load"`, so it still plays on page load, because it has no room to scroll.
- **Reduced motion:** everything is shown straight away.

## Hero Scene 3 reveal

- **Scrolling in:** the Scene 3 content (`.hero__content[data-story-reveal]`) no longer fades with the scroll. Only the Oats veil follows the scroll (`--p2`, set by `STORY_VEIL`).
- **Playing:** once the veil is full, `js/site.js` adds `.is-on` and `.is-revealed`. The heading writes in letter by letter (`data-split="story"`). The intro and rule fade up (`data-fade`, 500ms and 650ms). The three buttons (`.entry[data-open]`) open from their centre lines, at 700ms, 850ms and 1000ms (set in `css/site.css`).
- **Pinning:** the last 10% of the story holds the hero still while this plays.
- **Scrolling back:** scrolling back until the veil is under 90% resets it, so it plays again next time.
- **Fast-scroll catch:** the first time someone reaches Scene 3 while scrolling down fast, Lenis settles the page on Scene 3 (`CATCH_AT`, 0.93 of the story, checked from `CATCH_FROM`, 0.74) and holds it for `CATCH_HOLD` (1200ms) while the buttons open. Scrolling then carries on as normal.
  - "Fast" means over `CATCH_SPEED` (2px per ms).
  - It happens once per visit, never at normal scrolling speed, and never with reduced motion.
  - The settings are at the top of the hero story code in `js/site.js`.

## Reduce site motion (footer switch)

- **Markup:** `.motion-toggle` in the footer is a `role="switch"` button.
  - **Off:** faint Oats track with the knob on the left.
  - **On:** Gold track with the knob on the right.
- **One class:** all motion checks one class, `html.reduce-motion`.
  - **Where it's set:** a small script in `<head>` sets it before the page draws.
  - **What decides it:** the saved choice (`localStorage`, key `bancrofts-reduce-motion`, `on`/`off`). If the switch has never been used, the device's reduced-motion setting decides instead.
- **When it's on:**
  - Lenis smooth scrolling stops.
  - Image reveals, zoom and parallax stop.
  - The heading letter reveals stop.
  - The hero scenes swap at the same points without fading or zooming, and Scene 3 appears straight away.
  - The fast-scroll catch is off.
  - The news image hover zoom and the play button hover grow are off.
  - Hover colours stay.
- **Updating:** changing it fires a `motionchange` event, so everything updates without a reload. In `js/site.js`, ask `motionReduced()`. In CSS, prefix rules with `html.reduce-motion`. The CSS no longer uses `@media (prefers-reduced-motion)`.

## Menu animation

See "Menu animation" in `css/site.css` and the Menu code in `js/site.js`.

- **Opening (`.is-open`, about 1.2s):**
  1. The panel draws down from under the header, and the header turns blue with it.
  2. The main links rise from behind a hidden edge, 60ms apart, and their arrows fade in.
  3. The divider draws left to right, then the small links fade up.
  4. The Alex card opens from its centre line, with the photo settling from 115%, then its text fades up.
- **Choosing a section:** its pages rise in line by line (35ms apart), and replay each time a section is shown. On small screens, Back replays the main list.
- **Closing (`.is-closing`, about 0.45s):** the contents fade, then the panel draws back up. The menu is hidden at the end (`MENU_CLOSE_MS`). Smooth scrolling restarts straight away, so "Visit us" scrolls while the menu closes.
- **Order:** `--k` numbers the items in each list, which sets the order they follow one another. `.is-settled` stops the masks clipping focus outlines once opening has finished.
- **Reduced motion:** the menu opens and closes instantly.

## Menu rollover

- **Resting state:** menu links sit knocked back at 70% Oats (`--oats-70`).
- **Hover and focus:** the link you point at, or tab to, comes up to full Oats, with a 0.25s colour fade.
- **Contrast on Royal Blue:** 70% Oats is 5.4:1 and full Oats is 9.1:1, so both pass WCAG AA. Gold, the old hover, was 3.8:1.
- **Open section:** it stays gold. Back underlines on hover.

## Tower paint-in video

- **What it is:** Scene 1's tower is `images/Bancrofts-Watercolour-Reveal-V2.mp4` (1440 × 958, 5s, H.264, about 0.9MB). It plays once on load (autoplay, muted, playsinline) and holds on its last frame.
- **Blending:** the multiply blend is on `.hero__tower`, the layer, so the video's white paper drops into the Oats. It also keeps working while the layer fades and zooms in the scroll story.
- **Reduced motion:** the video is paused and hidden, and `images/hero-tower.jpg` shows instead. Turning motion back on shows the finished frame rather than replaying the paint-in.

## 11+ Senior page (`senior.html`)

- **Built from:** Figma "11+ Senior Overview" (desktop 1600 / mobile 375). It's static for now, with animation to follow.
- **Shared parts:** it uses the same `css/site.css` and `js/site.js` as the homepage. The header, menu and footer are copied in, since there's no build step, so keep them in step when they change.
- **Links:** the homepage's "11+ Senior" entry point and the menu's "11+ Senior Overview" link go to this page.
- **New components** (in "INNER PAGES – 11+ Senior" at the end of `site.css`):
  - `.breadcrumb` and `.page-head`: the breadcrumb, H1 and intro.
  - `.large-media`: the hero image across the grid, 652px tall on mobile and 800px on desktop.
  - `.text-media`: five rule-and-text sections beside one square image.
    - **Under 1024px:** the image comes first and the sections stack.
    - **From 1024px:** the sections sit on the left and the image on the right, with the first section lined up with the bottom of the image. The pinned image comes later.
  - `.promo--photo` and `.btn--light`: the Results & Destinations promo, a photo with a Royal Blue fade from the top and an Oats button.
  - `.welcome--sunrise`: the Head's welcome layout in Sun Rise, used for Learning Support.
  - `.timeline`: four steps on a central gold line.
    - **Desktop:** photos | number | text, swapping sides on `--flip` steps.
    - **Mobile:** centred, with number, text, then photos.
    - **Line:** `js/site.js` sets the line's ends (`--line-top` / `--line-bottom`) from the first and last numbers.
    - **Sticky numbers (desktop):** each number is `position: sticky` within its step, held 40px below the header while that step scrolls past. The end of the step then pushes it up and away as the next number arrives, as on the Visit Us page. Each step's text is centred against its photos, as in Figma. The number starts level with the text, because `js/site.js` sets `--num-top` to the text's offset.
  - `.key-dates` and `.data-table`: the rule, heading and table, with gold borders, a Gold 60% header and every other row tinted.
- **Images:** `images/senior-hero.jpg`, `senior-results.jpg` and `senior-learning.jpg` are new. The text & media and timeline photos reuse the homepage's `media-small.jpg` and `media-main.jpg`, as in the Figma.

### Text & media: pinned image swaps (11+ Senior)

- **Pinning (desktop, 1024+):** the square image (`.text-media__media`) is `position: sticky`, centred in the space below the header, while the five sections scroll past.
  - **Photo stack:** it holds one photo per section (`data-i` 0–4).
  - **Alignment:** each section's text lines up with the top of the image once its photo is fully in.
  - **Room at the end:** the last section has a minimum height equal to the image, so the image is still pinned when its photo finishes.
- **Swap modes:** choose with `TM_SWAP` at the top of the text & media code in `js/site.js`.
  - **`"scroll"` (current):** the swap follows the scroll. As a section rises from the bottom of the image to its top, its photo slides up with it. Every photo also drifts up slowly the whole time it's showing, at `TM_DRIFT_RATE` (12%) of the scroll speed, up to `TM_DRIFT_MAX` (25% of the frame), so there's always gentle movement. Photos are 125% tall, so no gap ever shows at the bottom. It stops when you stop scrolling.
  - **`"trigger"`:** plays once a section reaches the top of the image, as a slow eased slide (1.8s, ease-in-out, in `css/site.css`). Photos are marked `.is-past` / `.is-current` / `.is-next`.
  - **Either mode:** scrolling back reverses it. With reduced motion, photos swap straight over.
- **Spacing:** sections are spaced at twice the usual section gap (`--space-xl` × 2, 384px on desktop).
- **Smaller screens:** each section shows its own photo (`.text-media__item-media`) above its text, and the pinned stack is hidden.
- **Photos:** the five are placeholders from the homepage until the real ones arrive. Replace them in both places, the pinned stack and each section.

## Images (web versions)

- **Where:** the pages use WebP copies in `images/web/`, named `name-800.webp` and `name-1600.webp`. Images narrower than 1600px keep their own width as the larger size. The original JPEGs stay in `images/` as masters.
- **Sizes:** each `<img>` lists both in `srcset`, with `sizes="(max-width: 767px) 70vw, 60vw"`. The 70vw on phones is deliberately a little low, so phones pick the 800px file. That's about 2× sharpness on a 375px screen, which is plenty for photos.
- **Replacing an image:** update the JPEG master, then regenerate its two WebP sizes. WebP at quality 74 is about 15–80KB each.
- **Fade-in:** images still downloading are hidden (`.img-wait`) and fade in once loaded (`.img-in`), using `filter`, so they don't clash with reveals that use opacity. The fly-through frames are left out.
- **Tower still:** `hero-tower` is `loading="lazy"`, so it only downloads when Reduce site motion shows it.

## Menu focus

- **Keyboard:** opening the menu from the keyboard moves focus to the first link (and to Back / the section button within sections).
- **Tap or click:** focus goes to the menu panel itself (`#site-menu`, `tabindex="-1"`, no outline), so phones don't draw a focus ring on Admissions.

## Reveals play once

- **Images (`data-reveal`):** the opening still follows the scroll on the way down, but `--rp` only ever goes up, so scrolling back up never closes an image.
- **Headings and fades (`data-split`, `data-fade`):** they play the first time they pass `TEXT_TRIGGER`, then stay revealed.
- **Landing partway down:** anything already above the screen (a reload or a link partway down the page) shows revealed straight away.
- **Still follow the scroll both ways:** image parallax, the homepage hero story (including the Scene 3 reset) and the 11+ hero opening.
- **Reload:** a page reload starts everything fresh.

## Touch screens and loading

- **Image reveal on touch screens** (`hover: none` and `pointer: coarse`, so phones and tablets): the page scrolls natively there, and scroll-linked JS runs slightly behind it, so a reveal that follows the scroll judders.
  - Instead, `html.touch-reveal` is set and each image opens as a 1.1s CSS transition once its top passes `IMAGE_TRIGGER` (0.85).
  - `data-reveal-delay` still staggers images side by side.
  - Desktop keeps the scroll-linked reveal.
- **Loading:** images in the page load straight away (no `loading="lazy"`). At the phone sizes, the whole 11+ page is about 330KB.
  - Only images that are hidden on phones stay lazy: the menu card, the pinned text & media set (`data-i`) and the tower still.
  - Safari starts lazy images very late, which showed as empty pastel frames.

## Loading

- **Lenis:** self-hosted at `js/lenis.min.js` (1.3.27), so `site.js` never waits on a CDN before it shows the hidden (`html.reveal`) content.
- **Adobe Fonts:** the kit stylesheet loads without blocking (`rel="preload"` then a swap to stylesheet, with a `<noscript>` fallback). Pages draw straight away in Georgia, and Minion Pro / Proxima Nova swap in when they arrive.
  - When fonts land, `site.js` fires a `resize`, so measured layouts (timeline line, pinned images, hero story) update.
  - Setting the kit's Font display to "swap" in Adobe Fonts also helps.
- **Images:**
  - Every page image has `decoding="async"`.
  - Below-the-fold images are `fetchpriority="low"`, and the 11+ hero is `high`.
  - The fade-in is 0.3s.
- **Fly-through frames:** they load as you scroll towards them: the frame showing plus `STORY_LOAD_AHEAD` (2) more. The first ones wait until the page has loaded or you start scrolling.
- **11+ hero on touch screens:** where the browser supports scroll timelines (Safari 26, Chrome), the opening runs as a CSS scroll-driven animation (`animation-timeline: scroll(root)`, over the first 60vh). The browser keeps it in step with native scrolling. Other browsers, and desktop, use the JS `--hp` version. If you change `HERO_OPEN_DISTANCE`, change the `60vh` ranges to match.
- **Fallback fonts:** `minion-fallback` (Times New Roman at 98.65%, italic at 96.66%) and `proxima-fallback` (Arial at 98.08%) are measured to match the brand fonts' widths. Lines wrap the same before and after Adobe Fonts arrives, so the page doesn't jump (within 1px on the 11+ page at 375px; Georgia moved it 20px).
- **Parallax layers:** an image gets `will-change` only while its frame is on or near the screen (`.is-onscreen`, from the parallax IntersectionObserver), so phones aren't holding 15 large photo layers at once.
- **`decoding="async"`:** removed again; it was suspected of leaving images unpainted on iOS.
- **Inner-page opening waits for fonts:** the `<head>` script sets `html.fonts-pending`. On inner pages, the heading, intro and hero image (`.page-head`, `.large-media`) stay hidden until Minion Pro (regular and italic) and Proxima Nova have loaded, at most 1.5s. They then fade in (0.4s) already in their final layout, so nothing jumps.
  - The split headings also wait for this before animating.
  - The homepage doesn't need it, because its opening text sits in a fixed-height hero.

## Quote carousel (homepage)

- **Markup:** `[data-quotes]` holds three `figure[data-quote]`. Each quote is in a `<p data-split="carousel" aria-hidden="true">` (the animated letters) plus a `.sr-only` copy for screen readers. To add a quote, copy a figure.
- **Layout:** the quotes share one grid cell, so the section is as tall as the longest and nothing below moves.
- **Sequence:**
  - Once the carousel is 40% on screen, the first quote writes in, using the same letter rise as the headings (28ms per letter).
  - The gold bar (`.timer--fill`) fills as the countdown. Its length is the write-in time plus `QUOTE_READ` (6000ms).
  - When the bar is full, the quote fades out (`QUOTE_FADE`, 300ms) while the bar slides back to the start (0.6s, `timer-rewind`). The next quote then writes in, and its caption fades up.
- **Pausing:** it pauses on mouse hover, on keyboard focus (the carousel is a tab stop), off screen and in a background tab. On phones a tap doesn't pause it.
- **Reduce site motion:** quotes show without the letter rise, and the bar fills in three steps.
- **Settings:** `QUOTE_READ` and `QUOTE_FADE` are at the top of the carousel code in `js/site.js`.

## Typeface switch (trial)

A small "Aa  Minion | Ivy" pill sits at the bottom right of every page (and over the menu). Ivy puts `font-ivy` on `<html>`, set by the `<head>` script before the page draws and remembered in `localStorage` (`bancrofts-font`), so the choice carries across pages.

Ivy (Figma "Desktop - Homepage v1 - Ivy Font"):
- `--serif` becomes IvyOra Display, so headings, menu, footer links and quotes switch with it.
- No italics in headings (`em` is upright); the quotes stay italic.
- Serif letter spacing -0.5px (entry-point names -0.2px).
- Body copy (`.t-body`, tables), small print and the motion switch move to Proxima Nova (body 16/1.3, -0.2px).
- The welcome titles ("A welcome from our Head", "Learning Support") become eyebrows.
- Mobile keeps the Minion sizes. All rules are in the "Ivy typeface" block at the end of `css/site.css`.

## Tower style switch (trial, homepage)

The bottom-right pill also has "Tower: Painted | Sketch" on the homepage. Sketch puts `tower-sketch` on `<html>` (set by the `<head>` script, remembered as `bancrofts-tower`): the painted video and still are hidden and the pencil sketch (`images/web/hero-tower-sketch-*.webp`, cropped from `images/style 04 - building 1.jpg` to the painting's 3:2 frame, centred on the gate) fades in instead. It's a little smaller than the painting (42% of the hero on phones, 55% from 768px, against 50% / 65%) and keeps the same bottom-centre zoom and crossfade into the archway.
