/* =====================================================================
   Bancroft's – site scripts
   ===================================================================== */
(function () {
  "use strict";

  /* ---------- Reduced motion ----------
     One switch for all the motion: html.reduce-motion. The <head> script sets it before the
     page draws, from the footer's "Reduce site motion" choice (saved in this browser) or, if
     that hasn't been used, the device's reduced-motion setting. The CSS checks the class, and
     everything below asks motionReduced(). Changing it fires a "motionchange" event so each
     effect can update straight away. */
  const root = document.documentElement;
  const STORE_KEY = "bancrofts-reduce-motion";
  const deviceReduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  function motionReduced() { return root.classList.contains("reduce-motion"); }
  function savedChoice() {
    try { return localStorage.getItem(STORE_KEY); } catch (e) { return null; }
  }
  function setReduced(on, save) {
    root.classList.toggle("reduce-motion", on);
    if (save) { try { localStorage.setItem(STORE_KEY, on ? "on" : "off"); } catch (e) {} }
    document.querySelectorAll(".motion-toggle").forEach(function (t) {
      t.setAttribute("aria-checked", String(on));
    });
    document.dispatchEvent(new Event("motionchange"));
  }
  // Follow the device setting only until someone uses the switch
  deviceReduce.addEventListener("change", function () {
    if (!savedChoice()) setReduced(deviceReduce.matches, false);
  });
  document.querySelectorAll(".motion-toggle").forEach(function (t) {
    t.setAttribute("aria-checked", String(motionReduced()));
    t.addEventListener("click", function () { setReduced(!motionReduced(), true); });
  });

  /* ---------- Images fade in as they arrive ----------
     Any image still downloading is hidden (.img-wait) and fades in once it has loaded
     (.img-in), rather than popping in over its frame's backdrop colour. Uses filter rather
     than opacity, so it never clashes with the reveals and swaps that use opacity. The
     fly-through frames are left out (the scroll story fades those). */
  document.querySelectorAll("img").forEach(function (img) {
    if (img.complete || img.closest(".hero")) return;
    img.classList.add("img-wait");
    function done() {
      img.classList.remove("img-wait");
      if (!motionReduced()) img.classList.add("img-in");
    }
    img.addEventListener("load", done, { once: true });
    img.addEventListener("error", done, { once: true });
  });

  /* The Adobe Fonts stylesheet loads without blocking the page, so the brand fonts can land
     after the first paint (swapping in for the fallback serif). Anything that measures text
     (timeline line, pinned images, hero story) listens for resize, so nudge it then. */
  if (document.fonts && document.fonts.addEventListener) {
    document.fonts.addEventListener("loadingdone", function () {
      window.dispatchEvent(new Event("resize"));
    });
  }

  /* ---------- Lenis smooth scrolling ----------
     Same setup as the Widgit concept (Lenis 1.3.27, lerp 0.1). Off with reduced motion;
     touch scrolling stays native. In-page links (e.g. "Visit us", "Back to top") glide to
     their target and land just below the sticky header. */
  let lenis = null;

  function syncLenis() {
    const want = typeof Lenis === "function" && !motionReduced();
    if (want && !lenis) lenis = new Lenis({ autoRaf: true, lerp: 0.1 });
    else if (!want && lenis) { lenis.destroy(); lenis = null; }
  }
  syncLenis();
  document.addEventListener("motionchange", syncLenis);

  /* ---------- Reveals: images, headings (and fades) – each plays once ----------
     Images are scroll-driven on the way down: each gets --rp, 0 → 1, as it scrolls up the
     screen (IMAGE_START → IMAGE_END; data-reveal-line sets a different finish, e.g. 0.25 for
     the large photo). --rp only ever goes up, so scrolling back up never closes an image.
     Headings ([data-split]) and [data-fade] are triggered: .is-revealed is added once their top
     passes TEXT_TRIGGER and the CSS plays the animation, then they stay revealed.
     Anything already above the screen (a reload or link partway down the page) shows revealed.
     A page reload starts everything fresh. The parallax, the homepage hero story and the 11+
     hero opening are separate and still follow the scroll both ways.
     data-reveal-delay="250" (ms) pushes an image's range a little further up the screen, so
     images side by side open one after the other.
     data-split="load" (the opening heading) plays on load instead: it gets .is-revealed.
     Reduced motion: everything is shown straight away (--rp 1). */
  /* Tuning: where on screen each reveal starts and finishes, as the element's top edge.
     1 = bottom of the screen, 0.5 = half way up, 0 = top. Lower numbers = later. */
  const IMAGE_START = 0.85;   // image starts opening
  const IMAGE_END = 0.35;     // image fully open (data-reveal-line on an image overrides this)
  const TEXT_TRIGGER = 0.8;   // headings: play once the top passes this line (not scroll-driven)
  const IMAGE_TRIGGER = 0.85; // touch screens: images open (timed) once their top passes this line

  /* Touch screens (phones, tablets): the page scrolls natively and scroll-linked JS runs a
     little behind it, so a reveal that follows the scroll judders. There, images open on a
     trigger instead (like the headings): CSS plays the opening (html.touch-reveal). */
  const touchQuery = window.matchMedia("(hover: none) and (pointer: coarse)");
  function syncTouch() { document.documentElement.classList.toggle("touch-reveal", touchQuery.matches); }
  syncTouch();
  if (touchQuery.addEventListener) touchQuery.addEventListener("change", syncTouch);

  const revealEls = [...document.querySelectorAll("[data-reveal], [data-split], [data-fade]")];
  revealEls.forEach(function (el) {
    if (el.dataset.splitDelay) el.style.setProperty("--split-delay", el.dataset.splitDelay + "ms");
    if (el.dataset.fadeDelay) el.style.setProperty("--fade-delay", el.dataset.fadeDelay + "ms");
    if (el.dataset.revealDelay) el.style.setProperty("--reveal-delay", el.dataset.revealDelay + "ms");
  });
  let revealQueued = false;
  function updateReveal() {
    revealQueued = false;
    const vh = window.innerHeight;
    const still = motionReduced();
    revealEls.forEach(function (el) {
      // split headings wait until they have been wrapped, so letters start below their masks
      if (el.hasAttribute("data-split") && !el.classList.contains("is-split")) return;
      // hero Scene 3 is played by the scroll story instead (see below)
      if (el.closest("[data-story-reveal]")) return;
      // the quote carousel plays its own quotes (see below)
      if (el.closest("[data-quotes]")) return;
      const r = el.getBoundingClientRect();
      // Text is triggered: plays once past the line (or if already above it), then stays
      if (!el.hasAttribute("data-reveal")) {
        const line = el.dataset.split === "load" ? 1 : TEXT_TRIGGER;
        if (still || r.top < vh * line) el.classList.add("is-revealed");
        return;
      }
      // Touch screens: images open once, on a trigger (timed by the CSS)
      if (touchQuery.matches) {
        if (!el._rp && (still || r.top < vh * IMAGE_TRIGGER)) {
          el._rp = 1;
          el.style.setProperty("--rp", "1");
        }
        return;
      }
      // Images are scroll-driven
      let from = IMAGE_START;
      let to = parseFloat(el.dataset.revealLine) || IMAGE_END;
      const lag = (parseFloat(el.dataset.revealDelay) || 0) / 1000 * 0.25;
      from -= lag; to -= lag;
      const now = still ? 1 : Math.min(1, Math.max(0, (vh * from - r.top) / (vh * (from - to))));
      const p = Math.max(now, el._rp || 0);   // never closes again
      if (p === el._rp) return;
      el._rp = p;
      el.style.setProperty("--rp", p.toFixed(4));
    });
  }
  function queueReveal() {
    if (!revealQueued) { revealQueued = true; requestAnimationFrame(updateReveal); }
  }
  updateReveal();
  window.addEventListener("scroll", queueReveal, { passive: true });
  window.addEventListener("resize", queueReveal);
  document.addEventListener("motionchange", queueReveal);

  /* ---------- Split headings into masked letters ----------
     Each word becomes <span class="w"> (so it never breaks across lines) holding one
     <span class="c"><span class="c__i">letter</span></span> per letter; the spaces and any
     inline markup (<em>, <br>) stay where they are. Letters are numbered in reading order
     (--i, with the total as --n) so they rise one after another. Waits for the web fonts first (max 2s). */
  const splitEls = revealEls.filter(function (el) { return el.hasAttribute("data-split"); });

  function splitText(el) {
    // Screen readers get the heading as one phrase, not letter by letter
    el.setAttribute("aria-label", el.textContent.replace(/\s+/g, " ").trim());
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    let i = 0;
    nodes.forEach(function (node) {
      const frag = document.createDocumentFragment();
      node.textContent.split(/(\s+)/).forEach(function (part) {
        if (!part) return;
        if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
        const w = document.createElement("span");
        w.className = "w";
        w.setAttribute("aria-hidden", "true");
        Array.from(part).forEach(function (ch) {
          const c = document.createElement("span");
          const inner = document.createElement("span");
          c.className = "c";
          inner.className = "c__i";
          inner.textContent = ch;
          c.style.setProperty("--i", i++);
          c.appendChild(inner);
          w.appendChild(c);
        });
        frag.appendChild(w);
      });
      node.replaceWith(frag);
    });
    el.style.setProperty("--n", i);
    el.classList.add("is-split");
  }

  if (splitEls.length) {
    // Wait for the brand fonts: the <head> script clears html.fonts-pending once they're in
    const fontsReady = new Promise(function (resolve) {
      if (!root.classList.contains("fonts-pending")) return resolve();
      new MutationObserver(function (list, obs) {
        if (!root.classList.contains("fonts-pending")) { obs.disconnect(); resolve(); }
      }).observe(root, { attributes: true, attributeFilter: ["class"] });
    });
    // Don't hold the headings back for ever if the fonts are slow
    Promise.race([fontsReady, new Promise(function (r) { setTimeout(r, 2000); })]).then(function () {
      splitEls.forEach(splitText);
      // next frame, so the letters are painted in their start position before revealing
      requestAnimationFrame(function () { requestAnimationFrame(updateReveal); });
    });
  }

  /* ---------- Quote carousel ----------
     Three quotes in one spot ([data-quotes]). Once it's on screen, the first quote writes
     itself in (same letter rise as the headings) while the gold bar fills as a countdown:
     the time to write the quote plus QUOTE_READ to read it. When the bar is full the quote
     fades out and the next writes in, round and round. The bar (and so the carousel) pauses
     on hover, on keyboard focus, off screen and in a background tab.
     Reduced motion: quotes swap with a fade and the bar steps instead of filling. */
  const QUOTE_READ = 6000;      // ms to read each quote once it has written in
  const QUOTE_FADE = 300;       // ms for the outgoing quote to fade
  const quoteBox = document.querySelector("[data-quotes]");
  if (quoteBox) {
    const slides = [...quoteBox.querySelectorAll("[data-quote]")];
    const timer = quoteBox.querySelector(".timer--fill");
    const lettersOf = function (slide) { return slide.querySelector("[data-split]"); };
    const hold = { hover: false, focus: false, off: true, hidden: document.hidden };
    let index = 0, started = false;

    function syncPause() {
      const paused = hold.hover || hold.focus || hold.off || hold.hidden;
      timer.classList.toggle("is-paused", paused);
    }
    // how long the letters take to write in (last letter's delay + its rise)
    function writeTime(slide) {
      if (motionReduced()) return 0;
      const n = parseInt(getComputedStyle(lettersOf(slide)).getPropertyValue("--n"), 10) || 0;
      return n * 28 + 900;
    }
    function play(i) {
      const slide = slides[i];
      const write = writeTime(slide);
      slide.style.setProperty("--cap-delay", Math.max(0, write - 500) + "ms");
      slide.classList.add("is-active");
      // next frame, so the letters start below their masks
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          lettersOf(slide).classList.add("is-revealed");
          slide.classList.add("is-playing");
        });
      });
      timer.style.setProperty("--dur", (write + QUOTE_READ) + "ms");
      timer.classList.remove("is-running", "is-rewinding");
      void timer.offsetWidth;            // restart the fill from empty
      timer.classList.add("is-running");
      syncPause();
    }
    function reset(slide) {
      slide.classList.add("is-resetting");
      slide.classList.remove("is-active", "is-leaving", "is-playing");
      lettersOf(slide).classList.remove("is-revealed");
      void slide.offsetWidth;
      slide.classList.remove("is-resetting");
    }
    // Time's up: the quote fades out while the bar slides back to the start; the next quote
    // begins once the bar is back
    function next() {
      const out = slides[index];
      out.classList.add("is-leaving");
      setTimeout(function () { reset(out); }, QUOTE_FADE);
      timer.classList.remove("is-running");
      timer.classList.add("is-rewinding");
    }
    timer.addEventListener("animationend", function (e) {
      if (e.animationName === "timer-fill") next();
      else if (e.animationName === "timer-rewind") {
        index = (index + 1) % slides.length;
        play(index);
      }
    });

    // Start once it's on screen and the quotes have been split into letters (after the fonts)
    function tryStart() {
      if (started || hold.off) return;
      if (!slides.every(function (s) { return lettersOf(s).classList.contains("is-split"); })) {
        setTimeout(tryStart, 100);
        return;
      }
      started = true;
      play(0);
    }
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        hold.off = !entries[0].isIntersecting;
        syncPause();
        tryStart();
      }, { threshold: 0.4 }).observe(quoteBox);
    } else { hold.off = false; tryStart(); }

    // Only a real mouse hover and keyboard focus pause it: on a phone a tap would otherwise
    // count as both and leave it paused
    const canHover = window.matchMedia("(hover: hover)");
    quoteBox.addEventListener("mouseenter", function () { hold.hover = canHover.matches; syncPause(); });
    quoteBox.addEventListener("mouseleave", function () { hold.hover = false; syncPause(); });
    quoteBox.addEventListener("focusin", function () { hold.focus = quoteBox.matches(":focus-visible"); syncPause(); });
    quoteBox.addEventListener("focusout", function () { hold.focus = false; syncPause(); });
    document.addEventListener("visibilitychange", function () { hold.hidden = document.hidden; syncPause(); });
  }

  /* ---------- Tower paint-in video ----------
     Plays once on load and holds on its last frame. With reduced motion it's paused and the
     CSS shows the still tower instead; turning motion back on shows the finished frame. */
  const towerVideo = document.querySelector(".hero__tower-video");
  if (towerVideo) {
    const syncTower = function () {
      if (motionReduced()) towerVideo.pause();
      else if (towerVideo.paused && !towerVideo.ended && towerVideo.currentTime === 0) {
        towerVideo.play().catch(function () {});
      }
    };
    syncTower();
    document.addEventListener("motionchange", function () {
      if (!motionReduced() && towerVideo.currentTime === 0) {
        // show the finished painting rather than replaying the paint-in
        towerVideo.addEventListener("loadedmetadata", function () {
          towerVideo.currentTime = towerVideo.duration;
        }, { once: true });
        if (towerVideo.readyState >= 1) towerVideo.currentTime = towerVideo.duration;
      }
      syncTower();
    });
  }

  /* ---------- Rolling letters ("Scroll to discover") ----------
     Each letter becomes <span class="r"><span class="r__i" data-l="S">S</span></span>; the CSS
     shows an identical copy (data-l) under each letter and rolls them up on a loop, one
     letter after another (--i). Spaces stay as they are. */
  document.querySelectorAll("[data-roll]").forEach(function (el) {
    const text = el.textContent;
    el.setAttribute("aria-label", text.trim());
    el.textContent = "";
    let i = 0;
    Array.from(text).forEach(function (ch) {
      if (/\s/.test(ch)) { el.appendChild(document.createTextNode(ch)); return; }
      const r = document.createElement("span");
      const inner = document.createElement("span");
      r.className = "r";
      r.setAttribute("aria-hidden", "true");
      inner.className = "r__i";
      inner.textContent = ch;
      inner.dataset.l = ch;
      inner.style.setProperty("--i", i++);
      r.appendChild(inner);
      el.appendChild(r);
    });
  });

  /* ---------- Inner page hero image: opens as you scroll ----------
     [data-hero-open] gets --hp from 0 (top of the page) to 1 once you've scrolled
     HERO_OPEN_DISTANCE of the screen height; the CSS turns that into the image rising 192px
     into place and opening from a 20% centre strip. [data-hero-follow] (the page heading) gets
     the same value so it stays centred between the breadcrumb and the image. Shown fully with
     reduced motion. */
  const HERO_OPEN_DISTANCE = 0.6;   // fraction of the screen height scrolled to fully open
  const openHeroes = [...document.querySelectorAll("[data-hero-open], [data-hero-follow]")];
  if (openHeroes.length) {
    let heroQueued = false;
    const updateHeroes = function () {
      heroQueued = false;
      const p = motionReduced() ? 1 :
        Math.min(1, Math.max(0, window.scrollY / (window.innerHeight * HERO_OPEN_DISTANCE)));
      openHeroes.forEach(function (el) { el.style.setProperty("--hp", p.toFixed(4)); });
    };
    const queueHeroes = function () {
      if (!heroQueued) { heroQueued = true; requestAnimationFrame(updateHeroes); }
    };
    updateHeroes();
    window.addEventListener("scroll", queueHeroes, { passive: true });
    window.addEventListener("resize", queueHeroes);
    document.addEventListener("motionchange", queueHeroes);
  }

  /* ---------- Text & media: pinned image swaps ----------
     On desktop the square image is pinned (CSS sticky) while the sections scroll past, and
     each section's photo comes in over the previous one. Each section's text lines up with
     the top of the image when its photo is fully in.
     Two ways to play the swap (TM_SWAP) – try both and keep the one that feels right:
       "scroll"  – follows the scroll. As a section rises from the bottom of the image to its
                   top, its photo slides up with it. Every photo also drifts up slowly the whole
                   time it's showing (TM_DRIFT_RATE of the scroll, up to TM_DRIFT_MAX), so there
                   is always gentle movement while scrolling. Stop scrolling and it stops.
       "trigger" – plays once a section reaches the top of the image, as a slow, eased slide
                   (timing in css/site.css, "Text & media").
     Scrolling back reverses either. Reduced motion: photos swap straight over.
     (Smaller screens show each section's own image instead, so none of this applies there.) */
  const TM_SWAP = "scroll";   // "scroll" or "trigger"
  const TM_DRIFT_RATE = 0.12; // photos drift up at 12% of the scroll speed…
  const TM_DRIFT_MAX = 0.25;  // …up to 25% of the frame (photos are 125% tall, so no gap shows)
  document.querySelectorAll(".text-media").forEach(function (tm) {
    const media = tm.querySelector(".text-media__media");
    const items = [...tm.querySelectorAll(".text-media__item")];
    if (!media || !items.length) return;
    const photos = [...media.querySelectorAll("img")];
    media.dataset.swap = TM_SWAP;
    let queued = false;

    function update() {
      queued = false;
      const box = media.getBoundingClientRect();
      if (!box.height) return;                       // pinned image hidden (small screens)
      // where the pinned image sits on screen (its top, and its size)
      const header = document.querySelector(".site-header");
      const headerH = header ? header.offsetHeight : 0;
      const size = box.height;
      const imageTop = headerH + (window.innerHeight - headerH - size) / 2;
      const still = motionReduced();

      // how far each photo has come in: 0 = waiting below, 1 = fully in (photo 0 is always in)
      const progress = items.map(function (item, i) {
        if (i === 0) return 1;
        const top = item.getBoundingClientRect().top;
        if (still || TM_SWAP === "trigger") return top <= imageTop + 1 ? 1 : 0;
        return Math.min(1, Math.max(0, (imageTop + size - top) / size));
      });

      if (TM_SWAP === "trigger" || still) {
        const active = progress.lastIndexOf(1);
        photos.forEach(function (img, i) {
          img.style.removeProperty("translate");
          img.classList.toggle("is-past", i < active);
          img.classList.toggle("is-current", i === active);
          img.classList.toggle("is-next", i > active);
        });
        return;
      }
      photos.forEach(function (img, i) {
        // px scrolled since this photo's section reached the bottom of the image
        const travelled = Math.max(0, imageTop + size - items[i].getBoundingClientRect().top);
        const inY = (1 - progress[i]) * size;                                   // rising into the frame
        const driftY = Math.min(travelled * TM_DRIFT_RATE, TM_DRIFT_MAX * size); // constant slow drift
        img.style.translate = "0 " + (inY - driftY).toFixed(1) + "px";
      });
    }
    function queue() { if (!queued) { queued = true; requestAnimationFrame(update); } }
    update();
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    document.addEventListener("motionchange", queue);
  });

  /* ---------- Timeline line (inner pages) ----------
     The gold line runs from just above the first number to the middle of the last one (it
     disappears behind that number's Oats box); on small screens it carries on to the last
     step's text. On desktop the numbers are sticky, so their
     resting place (the top of their step) is used rather than where they are on screen. Its
     ends depend on the layout, so they're
     measured here and set as --line-top / --line-bottom; redone on resize and once the fonts
     have loaded. */
  const timelines = [...document.querySelectorAll(".timeline")];
  function placeTimelineLines() {
    timelines.forEach(function (tl) {
      // Desktop: start each number level with its text (the text is centred in the step)
      const steps = [...tl.querySelectorAll(".timeline__step")];
      const offsets = steps.map(function (step) {
        const num = step.querySelector(".timeline__num");
        const details = step.querySelector(".timeline__details");
        if (!num || !details) return 0;
        const isGrid = getComputedStyle(step).display === "grid";
        const offset = isGrid ? Math.max(0, Math.round(details.getBoundingClientRect().top - step.getBoundingClientRect().top)) : 0;
        num.style.setProperty("--num-top", offset + "px");
        return offset;
      });
      // Each held number lets go only when the next one has come within 16px of it, so it
      // holds past the end of its step by the gap plus where the next number starts in its step
      const gap = parseFloat(getComputedStyle(tl).rowGap) || 0;
      steps.forEach(function (step, i) {
        const num = step.querySelector(".timeline__num");
        if (!num) return;
        const next = offsets[i + 1];
        num.style.setProperty("--num-pull", next === undefined ? "0px" : (16 - gap - next) + "px");
      });
      const nums = [...tl.querySelectorAll(".timeline__num")];
      if (!nums.length) return;
      // offsetTop within the step: where each number sits before any sticking (the numbers
      // are sticky on desktop, so their on-screen position changes as you scroll)
      const box = tl.getBoundingClientRect();
      const at = function (num) {
        const step = num.closest(".timeline__step");
        const stepTop = step.getBoundingClientRect().top - box.top;
        const style = getComputedStyle(num);
        const stuck = style.position === "sticky";
        const top = stuck ? stepTop + parseFloat(style.marginTop || 0) : num.getBoundingClientRect().top - box.top;
        return { top: top, height: num.offsetHeight };
      };
      const first = at(nums[0]), last = at(nums[nums.length - 1]);
      tl.style.setProperty("--line-top", Math.max(0, first.top - 25) + "px");
      // Single column (under 1024px): the line carries on past the last number down to its
      // text box, as it does between the number and text in every other step.
      // Desktop: it stops in the middle of the last number.
      const lastStep = nums[nums.length - 1].closest(".timeline__step");
      const lastDetails = lastStep.querySelector(".timeline__details");
      const stacked = getComputedStyle(lastStep).display !== "grid";
      const end = stacked && lastDetails
        ? lastDetails.getBoundingClientRect().top - box.top
        : last.top + last.height / 2;
      tl.style.setProperty("--line-bottom", Math.max(0, box.height - end) + "px");
    });
  }
  if (timelines.length) {
    placeTimelineLines();
    window.addEventListener("resize", placeTimelineLines);
    window.addEventListener("load", placeTimelineLines);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(placeTimelineLines);
  }

  /* ---------- Image parallax ----------
     Each [data-parallax] frame's photo moves by up to ±10% of the frame's height (±5% for
     data-parallax="soft") as the frame crosses the screen: up while it enters at the bottom,
     down as it leaves at the top, so it drifts slower than the page. Only frames on screen
     are updated. Off with reduced motion. */
  const parallaxEls = [...document.querySelectorAll("[data-parallax]")];
  const onScreen = new Set();
  let parallaxQueued = false;

  function updateParallax() {
    parallaxQueued = false;
    const vh = window.innerHeight;
    onScreen.forEach(function (frame) {
      const img = frame.querySelector(":scope > img");
      if (!img) return;
      if (motionReduced()) { img.style.removeProperty("--py"); return; }
      const r = frame.getBoundingClientRect();
      // -1 when the frame's top meets the bottom of the screen, +1 when its bottom meets the top
      const t = Math.min(1, Math.max(-1, ((vh - r.top) / (vh + r.height)) * 2 - 1));
      const amount = frame.dataset.parallax === "soft" ? 0.05 : 0.1;
      img.style.setProperty("--py", (t * amount * r.height).toFixed(1) + "px");
    });
  }
  function queueParallax() {
    if (!parallaxQueued) { parallaxQueued = true; requestAnimationFrame(updateParallax); }
  }
  if (parallaxEls.length && "IntersectionObserver" in window) {
    const parallaxIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        frames.get(e.target).forEach(function (f) {
          if (e.isIntersecting) onScreen.add(f); else onScreen.delete(f);
          f.classList.toggle("is-onscreen", e.isIntersecting);
        });
      });
      queueParallax();
    }, { rootMargin: "10% 0px" });
    // Watch each frame's parent: a frame still clipped by its reveal counts as invisible
    const frames = new Map();   // parent → its [data-parallax] frames
    parallaxEls.forEach(function (el) {
      const box = el.parentElement;
      if (!frames.has(box)) { frames.set(box, []); parallaxIO.observe(box); }
      frames.get(box).push(el);
    });
    window.addEventListener("scroll", queueParallax, { passive: true });
    window.addEventListener("resize", queueParallax);
    document.addEventListener("motionchange", queueParallax);
  }

  /* ---------- Hero scroll story (the fly-through) ----------
     The hero pins while you scroll through .story. Progress through the story (0–1) drives:
       --pz     the zoom into the tower's arch, which hands over to the first frame
       frames   each illustration fading in over the one before, in order
       --p2     the Oats veil over the last frame, for Scene 3
     The STORY_ numbers below set where each part sits in the scroll (the total scroll
     length is .story.is-scrolly's height in the CSS). Once the veil is fully on, Scene 3 plays in (not tied to the scroll): the heading writes
     itself in, the intro and rule fade up, and the three buttons open from their centres one
     after another. The last quarter of the scroll holds the hero still while that plays.
     Scrolling well back (veil under a third) resets it, snapping shut, so it plays again.
     Reduced motion: the scenes swap at the same points with no fading or zoom. */
  const story = document.querySelector("[data-story]");
  if (story) {
    const STORY_ZOOM_END = 0.12;   // zoom into the arch over the first 12% of the scroll
    const STORY_FRAMES_END = 0.78; // the last frame is fully in by here
    const STORY_HOLD = 0.35;       // share of each frame's turn it holds still before the next fades in
    const STORY_VEIL = [0.8, 0.9]; // the veil fades on between these; Scene 3 then plays
    const lead = story.querySelector(".hero__lead");
    const frames = [...story.querySelectorAll(".hero__frame")];
    /* Frames load as you scroll towards them: the next STORY_LOAD_AHEAD after the one showing.
       The first ones wait for the page to finish loading (or for you to start scrolling), so
       they never hold up the first view. The last frame loads with the page (no-JS fallback). */
    const STORY_LOAD_AHEAD = 2;
    let pageLoaded = document.readyState === "complete";
    function loadFrame(img) {
      // the phone crop (<source>) first, so phones never fetch the wide one
      const source = img.parentElement.querySelector("source[data-srcset]");
      if (source) { source.srcset = source.dataset.srcset; source.removeAttribute("data-srcset"); }
      if (img.dataset.src) { img.src = img.dataset.src; img.removeAttribute("data-src"); }
    }
    function loadFramesUpTo(last) {
      frames.forEach(function (img, i) { if (i <= last) loadFrame(img); });
    }
    if (!pageLoaded) window.addEventListener("load", function () { pageLoaded = true; queue(); });
    const entry = story.querySelector(".hero__content");
    const scene3 = [...entry.querySelectorAll("[data-split], [data-fade], [data-open]")];
    let scene3On = false;
    function playScene3(on) {
      if (on === scene3On) return;
      // the heading must be split into letters first, or it would just appear
      const heading = entry.querySelector("[data-split]");
      if (on && heading && !heading.classList.contains("is-split")) return;
      scene3On = on;
      if (on) {
        entry.classList.add("is-on");
        scene3.forEach(function (el) { el.classList.add("is-revealed"); });
        return;
      }
      // Reset: snap everything closed with no reverse animation (it has already faded out
      // with the veil), so next time it plays cleanly from the start
      entry.classList.add("is-resetting");
      entry.classList.remove("is-on");
      scene3.forEach(function (el) { el.classList.remove("is-revealed"); });
      void entry.offsetHeight;
      entry.classList.remove("is-resetting");
    }
    const smooth = function (a, b, x) {
      const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
      return t * t * (3 - 2 * t);
    };
    let queued = false;

    /* Catch: someone scrolling fast would fly past Scene 3 before its buttons open. The first
       time Scene 3 is reached at speed (scrolling down), the smooth scroll settles on it and
       holds for a moment while it plays, then carries on as normal. Once per visit; only with
       Lenis running (so never with reduced motion). The numbers are here to tune. */
    const CATCH_SPEED = 2;      // px per ms (2000px a second) counts as "fast"
    const CATCH_FROM = 0.74;    // only while passing the last frame / veil
    const CATCH_AT = 0.93;      // where to settle in the story (Scene 3 is fully on from 0.9)
    const CATCH_HOLD = 1200;    // ms to hold once settled
    let caught = false, catching = false;
    let lastY = window.scrollY, lastT = performance.now();

    function catchScene3(storyTopY, distance) {
      caught = catching = true;
      lenis.scrollTo(storyTopY + distance * CATCH_AT, {
        duration: 0.6,
        force: true,
        lock: true,
        onComplete: function () {
          lenis.stop();
          setTimeout(function () { lenis.start(); catching = false; }, CATCH_HOLD);
        }
      });
    }

    function update() {
      queued = false;
      const rect = story.getBoundingClientRect();
      const header = document.querySelector(".site-header");
      const distance = story.offsetHeight - (window.innerHeight - (header ? header.offsetHeight : 0));
      const p = Math.min(1, Math.max(0, -rect.top / Math.max(1, distance)));

      // scroll speed since the last frame (downwards only)
      const now = performance.now(), y = window.scrollY;
      const speed = (y - lastY) / Math.max(1, now - lastT);
      lastY = y; lastT = now;
      if (!caught && !catching && lenis && speed > CATCH_SPEED && p >= CATCH_FROM && rect.bottom > 0) {
        catchScene3(rect.top + y, distance);
      }
      const still = motionReduced();
      // a fade from a to b: eased, or a straight swap at the midpoint with reduced motion
      const fade = function (a, b) { return still ? (p >= (a + b) / 2 ? 1 : 0) : smooth(a, b, p); };
      const pz = still ? (p >= STORY_ZOOM_END / 2 ? 1 : 0) : Math.min(1, p / STORY_ZOOM_END);
      const p2 = fade(STORY_VEIL[0], STORY_VEIL[1]);
      story.style.setProperty("--pz", pz.toFixed(4));
      story.style.setProperty("--p2", p2.toFixed(4));
      story.style.setProperty("--zoom", still ? "0" : "1");
      // Frames: the first fades in over the end of the zoom, the rest share the scroll up to
      // STORY_FRAMES_END, each holding for a while then fading in over the one before
      const step = (STORY_FRAMES_END - STORY_ZOOM_END) / (frames.length - 1);
      let top = -1;
      frames.forEach(function (img, i) {
        const o = i === 0
          ? fade(STORY_ZOOM_END * 0.6, STORY_ZOOM_END)
          : fade(STORY_ZOOM_END + (i - 1 + STORY_HOLD) * step, STORY_ZOOM_END + i * step);
        img.style.opacity = o.toFixed(3);
        if (o >= 1) top = i;
      });
      // frames fully covered by a later one needn't be drawn
      frames.forEach(function (img, i) { img.style.visibility = i < top ? "hidden" : ""; });
      // fetch the frame showing plus the next few
      if (pageLoaded || p > 0) loadFramesUpTo(Math.max(top, 0) + STORY_LOAD_AHEAD);
      // Layers that are (almost) invisible can't be clicked or tabbed to
      lead.toggleAttribute("data-off", pz > 0.3);
      // Scene 3 plays once the veil is full; resets if you scroll back (with a little slack)
      // Plays once the veil is full. Only resets once you've scrolled well back towards the
      // aerial view (veil under a third), so small scrolls up and down never replay it.
      if (p2 >= 0.99) playScene3(true);
      else if (p2 < 0.33) playScene3(false);
    }
    function queue() { if (!queued) { queued = true; requestAnimationFrame(update); } }

    story.classList.add("is-scrolly");
    update();
    // the heading is split once the fonts are in; check again then
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { setTimeout(queue, 50); });
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    document.addEventListener("motionchange", queue);
  }

  /* ---------- Menu ----------
     The Menu button opens a full-screen panel; each section button shows its pages. Desktop
     shows them beside the list, smaller screens swap the list out and show a Back button
     (CSS handles which). Esc closes; page scrolling is paused while it's open.
     Animation (CSS, "Menu animation"): .is-open plays the opening, .is-closing the closing,
     after which the panel is hidden again. --k numbers the items so they follow one another.
     With reduced motion it opens and closes instantly. */
  const menu = document.getElementById("site-menu");
  const toggle = document.querySelector(".menu-toggle");
  const sectionBtns = menu ? [...menu.querySelectorAll(".menu__link[aria-controls]")] : [];
  const wide = window.matchMedia("(min-width: 1024px)");
  const MENU_CLOSE_MS = 480;   // matches the closing transition in the CSS
  const MENU_SETTLE_MS = 1300; // opening finished
  let closeTimer = null, settleTimer = null, returnTimer = null;

  // Number the items in each list so they can be staggered
  function numberItems(items) { items.forEach(function (el, k) { el.style.setProperty("--k", k); }); }
  if (menu) {
    numberItems([...menu.querySelectorAll(".menu__primary > li")]);
    numberItems([...menu.querySelectorAll(".menu__utility > li")]);
    menu.querySelectorAll(".menu__sub").forEach(function (sub) {
      numberItems([...sub.querySelectorAll(":scope > .menu__back, :scope > .menu__overview, .menu__pages > li")]);
    });
  }

  /* Header colours follow the panel's edge: the header is see-through, so while the blue panel
     is behind it the logo, Menu and Visit us must be Oats, and once the panel's edge has drawn
     up past them they go back to blue. Each frame of the open/close animation we read where
     the panel's bottom edge is (from its clip) and set html.header-on-blue to match. */
  const siteHeader = document.querySelector(".site-header");
  let edgeFrame = null;
  function panelEdgeY() {
    // clip-path is inset(top right bottom left); the bottom value says how much is cut off
    const clip = getComputedStyle(menu).clipPath;
    const m = clip.match(/inset\(([^)]*)\)/);
    if (!m) return menu.hidden ? 0 : window.innerHeight;
    const parts = m[1].split(/\s+/);
    const bottom = parts[2] || parts[0];
    const h = menu.offsetHeight;
    const cut = bottom.endsWith("%") ? parseFloat(bottom) / 100 * h : parseFloat(bottom);
    return h - cut;
  }
  function followEdge(ms) {
    cancelAnimationFrame(edgeFrame);
    const until = performance.now() + ms;
    const line = (siteHeader ? siteHeader.offsetHeight : 88) * 0.6;   // through the logo and buttons
    (function step() {
      const blue = !menu.hidden && panelEdgeY() > line;
      root.classList.toggle("header-on-blue", blue);
      if (performance.now() < until) edgeFrame = requestAnimationFrame(step);
    })();
  }

  function showSection(btn) {
    sectionBtns.forEach(function (b) {
      const on = b === btn;
      b.setAttribute("aria-expanded", String(on));
      document.getElementById(b.getAttribute("aria-controls")).hidden = !on;
    });
    menu.classList.toggle("is-sub-open", !!btn);
  }

  /* Focus: keyboard users are taken into the menu (first link, Back, and the Menu button on
     closing). With a tap or click, focus goes to the menu panel itself instead, which shows no
     outline – phones (Safari especially) would otherwise draw the focus ring on the link.
     A click from the keyboard (Enter/Space) has e.detail 0. */
  function moveFocus(el, keyboard) {
    (keyboard ? el : menu).focus({ preventScroll: true });
  }

  function openMenu(keyboard) {
    clearTimeout(closeTimer);
    menu.classList.remove("is-closing");
    /* Touch screens: iOS 26 Safari tints its browser bar with the colour of a fixed element
       at the top of the screen, so a fixed blue panel turned the bar blue. There the panel is
       placed (position: absolute) at the current scroll position instead – it looks the same,
       as the page can't scroll while the menu is open. */
    if (touchQuery.matches) {
      root.classList.add("menu-anchored");
      menu.style.setProperty("--menu-top", window.scrollY + "px");
    } else {
      root.classList.remove("menu-anchored");
    }
    menu.hidden = false;
    toggle.setAttribute("aria-expanded", "true");
    document.documentElement.classList.add("menu-open");
    if (lenis) lenis.stop();
    menu.scrollTop = 0;
    void menu.offsetHeight;            // paint the closed state first so the opening plays
    menu.classList.add("is-open");
    if (motionReduced()) root.classList.add("header-on-blue"); else followEdge(700);
    moveFocus(menu.querySelector(".menu__link"), keyboard);
    clearTimeout(settleTimer);
    settleTimer = setTimeout(function () { menu.classList.add("is-settled"); },
      motionReduced() ? 0 : MENU_SETTLE_MS);
  }

  function closeMenu(returnFocus) {
    if (!menu || menu.hidden || menu.classList.contains("is-closing")) return;
    toggle.setAttribute("aria-expanded", "false");
    if (returnFocus) toggle.focus();
    clearTimeout(settleTimer);
    function finish() {
      menu.hidden = true;
      menu.classList.remove("is-open", "is-closing", "is-settled", "is-returning");
      showSection(null);
      cancelAnimationFrame(edgeFrame);
      document.documentElement.classList.remove("menu-open", "header-on-blue");
    }
    if (lenis) lenis.start();          // straight away, so "Visit us" can scroll while it closes
    if (motionReduced()) { finish(); return; }
    menu.classList.add("is-closing");
    followEdge(MENU_CLOSE_MS);
    closeTimer = setTimeout(finish, MENU_CLOSE_MS);
  }

  if (menu && toggle) {
    toggle.addEventListener("click", function (e) {
      const keyboard = e.detail === 0;
      if (menu.hidden || menu.classList.contains("is-closing")) openMenu(keyboard); else closeMenu(keyboard);
    });

    sectionBtns.forEach(function (btn) {
      btn.addEventListener("click", function (e) {
        const isOpen = btn.getAttribute("aria-expanded") === "true";
        showSection(isOpen ? null : btn);
        // Small screens: the list has gone, so move focus to Back.
        if (!isOpen && !wide.matches) {
          moveFocus(document.getElementById(btn.getAttribute("aria-controls")).querySelector(".menu__back"), e.detail === 0);
        }
      });
    });

    menu.addEventListener("click", function (e) {
      if (!e.target.closest(".menu__back")) return;
      const current = sectionBtns.find(function (b) { return b.getAttribute("aria-expanded") === "true"; });
      showSection(null);
      menu.scrollTop = 0;
      // replay the main list rising back in
      menu.classList.remove("is-returning");
      void menu.offsetHeight;
      menu.classList.add("is-returning");
      clearTimeout(returnTimer);
      returnTimer = setTimeout(function () { menu.classList.remove("is-returning"); }, 900);
      if (current) moveFocus(current, e.detail === 0);
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !menu.hidden) closeMenu(true);
    });
  }

  document.addEventListener("click", function (e) {
    const link = e.target.closest('a[href^="#"]');
    if (!link || link.classList.contains("skip") || e.defaultPrevented) return;
    const id = link.getAttribute("href").slice(1);
    const target = id && document.getElementById(id);
    if (!target) return;
    e.preventDefault();
    closeMenu(false);   // e.g. "Visit us" pressed while the menu is open

    const toTop = target === document.body;            // "#top" = the very top of the page
    const header = document.querySelector(".site-header");
    const offset = toTop ? 0 : -(header ? header.offsetHeight : 0);

    if (lenis) lenis.scrollTo(toTop ? 0 : target, { offset: offset });
    else {
      const y = toTop ? 0 : target.getBoundingClientRect().top + window.scrollY + offset;
      window.scrollTo({ top: y, behavior: motionReduced() ? "auto" : "smooth" });
    }
    history.replaceState(null, "", toTop ? location.pathname + location.search : "#" + id);
  });

  /* ---------- Page-change cover ("swipe")
     Following a link to another page of the site: the cover slides down (SWIPE_IN_MS), a note
     goes into sessionStorage, then we navigate. The new page's <head> script sees the note and
     starts under the cover (.swipe-in); here we wait until that page is ready (brand fonts in,
     HTML parsed; at most SWIPE_MAX_WAIT) and let the cover carry on down (.swipe-reveal).
     Left alone: new-tab clicks, other sites, downloads, jump links and the current page.
     Skipped entirely with reduced motion (a plain page change). */
  const swipe = document.querySelector(".swipe");
  const SWIPE_KEY = "bancrofts-swipe";
  const SWIPE_IN_MS = 500;        // cover down (matches .swipe-out in site.css)
  const SWIPE_OUT_MS = 800;       // cover away, delay included (matches .swipe-reveal)
  const SWIPE_MAX_WAIT = 2500;    // reveal anyway after this long

  if (swipe) {
    if (root.classList.contains("swipe-in")) {
      let revealed = false;
      const reveal = function () {
        if (revealed) return;
        revealed = true;
        requestAnimationFrame(function () {
          root.classList.add("swipe-reveal");
          setTimeout(function () { root.classList.remove("swipe-in", "swipe-reveal"); }, SWIPE_OUT_MS);
        });
      };
      const ready = function () {
        if (!root.classList.contains("fonts-pending") && document.readyState !== "loading") reveal();
      };
      new MutationObserver(ready).observe(root, { attributes: true, attributeFilter: ["class"] });
      document.addEventListener("DOMContentLoaded", ready);
      ready();
      setTimeout(reveal, SWIPE_MAX_WAIT);
    }

    document.addEventListener("click", function (e) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (motionReduced() || root.classList.contains("swipe-out")) return;
      const link = e.target.closest("a[href]");
      if (!link || (link.target && link.target !== "_self") || link.hasAttribute("download")) return;
      const url = new URL(link.href, location.href);
      if (url.origin !== location.origin) return;
      if (url.pathname === location.pathname && url.search === location.search) return;   // same page / jump link
      e.preventDefault();
      try { sessionStorage.setItem(SWIPE_KEY, String(Date.now())); } catch (err) {}
      root.classList.add("swipe-out");
      setTimeout(function () { location.href = url.href; }, SWIPE_IN_MS);
    });

    // Back/forward can restore this page from memory with the cover still down: lift it.
    window.addEventListener("pageshow", function (e) {
      if (e.persisted) root.classList.remove("swipe-out", "swipe-in", "swipe-reveal");
    });
  }
})();
