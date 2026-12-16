"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { PrismicNextImage } from "@prismicio/next";
import { ArrowIcon } from "@/components/HoverArrowIcon";
import { VIDEOS_PATH } from "@/lib/video";

// Open: GSAP's power4.out, shared by the overlay, video, details and slider
// (the Tailwind classes below spell out the same curve), so they all settle
// together. Close: a gentler ease-in-out, so the frame lifts off and lands softly.
const OPEN_EASE = "cubic-bezier(0.25, 1, 0.5, 1)";
const CLOSE_EASE = "cubic-bezier(0.65, 0, 0.35, 1)";
// Open, in order: the overlay starts fading first, the video scales up a beat
// later, and the details come in after that, timed so all three land together
// (0 + 850 = 150 + 700 = 350 + 500 = 850ms), and so do the slider and arrows
// (350 + 500).
const OVERLAY_MS = 850;
const OPEN_MS = 700;
const OPEN_DELAY = 150;
// Switching videos: the old details fade out (250ms), the new ones fade in
// (500ms); the video's thumbnail, the slider's highlight and the slider's scroll
// all run over the same 750ms, so everything lands together.
const SWITCH_OUT_MS = 250;
const SWITCH_MS = 750;
const CLOSE_MS = 600;

// Wide screens: the video on the left with a slider of every video's thumbnail
// (and the previous/next arrows) under it, the details on the right. Below 1024px
// (tablets, phones) the video goes on top with the details under it.
const STACKED_QUERY = "(max-width: 1023px)";
const PHONE_QUERY = "(max-width: 767px)";
// A short landscape screen (a phone on its side) has no height to stack in, so
// it keeps the side-by-side layout with everything tightened.
const SHORT_QUERY = "(max-height: 520px)";
const MAX_W = 1600;
const GUTTER = 24;
const TOP = 96; // room above, clear of the close button in the corner
const BOTTOM = 40;
const GAP = 32; // between the video and the details
const PANEL_MIN = 300;
const PANEL_MAX = 440;
const ROW_H = 64; // the slider row, in the details column

const prefersReducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// The tile's media box (the grid marks it), and its button, by video index.
const tileSelector = (index) => `[data-video-media="${index}"]`;

// Where everything sits, in viewport pixels. The video is always 16:9. On wide
// screens the right-hand column holds the details with the thumbnail slider (and
// the previous/next arrows after it) at its bottom; on narrow ones the slider row
// goes under the video and the details below that. `close` is the button's
// distance from the screen's top-right corner.
function getLayout() {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const short = window.matchMedia(SHORT_QUERY).matches;
  const stacked = window.matchMedia(STACKED_QUERY).matches && !short;
  const phone = window.matchMedia(PHONE_QUERY).matches;

  if (stacked) {
    const gut = phone ? 16 : GUTTER;
    const rowH = phone ? 56 : 72;
    const rowGap = 12;
    const full = vw - gut * 2;
    const top = phone ? 64 : 80; // below the close button
    // Never so tall that fewer than ~80px are left for the details below.
    const maxVideoH = Math.max(120, vh - 12 - top - rowGap - rowH - 16 - 80);
    const width = Math.max(0, Math.min(full, (maxVideoH * 16) / 9));
    const height = (width * 9) / 16;
    const left = (vw - width) / 2;
    const rowTop = top + height + rowGap;
    const panelTop = rowTop + rowH + 16;
    return {
      stacked,
      phone,
      closeSize: phone ? 40 : 48,
      close: phone ? { top: 12, right: 12 } : { top: 20, right: 20 },
      arrowSize: phone ? 40 : 44,
      video: { left, top, width, height },
      row: { left, top: rowTop, width, height: rowH },
      panel: {
        left: gut,
        top: panelTop,
        width: full,
        height: Math.max(0, vh - 12 - panelTop),
      },
    };
  }

  // Side by side. A short screen tightens the top, bottom and the slider row.
  const top0 = short ? 56 : TOP;
  const bottom = short ? 12 : BOTTOM;
  const rowH = short ? 48 : ROW_H;
  const rowGap = short ? 8 : 16;
  const availH = vh - top0 - bottom;
  const contentW = Math.min(vw - GUTTER * 2, MAX_W);
  const panelW = Math.min(PANEL_MAX, Math.max(PANEL_MIN, contentW * 0.3));
  const videoW = Math.max(
    0,
    Math.min(contentW - panelW - GAP, (availH * 16) / 9),
  );
  const videoH = (videoW * 9) / 16;
  const groupW = videoW + GAP + panelW;
  const left = (vw - groupW) / 2;
  const top = top0 + Math.max(0, (availH - videoH) / 2);
  const panelLeft = left + videoW + GAP;
  return {
    stacked,
    phone,
    closeSize: short ? 40 : 48,
    close: short ? { top: 8, right: 8 } : { top: 40, right: 40 },
    arrowSize: short ? 36 : 44,
    video: { left, top, width: videoW, height: videoH },
    // The slider row sits at the foot of the column, level with the video's
    // bottom edge; the details fill the space above it.
    row: {
      left: panelLeft,
      top: top + videoH - rowH,
      width: panelW,
      height: rowH,
    },
    panel: {
      left: panelLeft,
      top,
      width: panelW,
      height: Math.max(0, videoH - rowH - rowGap),
    },
  };
}

// Transform that makes the frame (laid out at `target`) look like `rect`.
const toRect = (rect, target) =>
  `translate(${rect.left - target.left}px, ${rect.top - target.top}px) scale(${
    rect.width / target.width
  }, ${rect.height / target.height})`;

const px = (r) => ({
  left: r.left,
  top: r.top,
  width: r.width,
  height: r.height,
});

// Shared look for the round buttons.
const ROUND =
  "flex cursor-pointer items-center justify-center rounded-full bg-[#04050F] text-white/70 transition-[opacity,color,border-color] duration-300 hover:text-[#FF6A50]";

// A slider thumbnail: a still from the video's preview clip (the browser shows
// the clip's frame at 0.5s once its metadata has loaded, no extra image to
// make), over the video's thumbnail image, which shows until then and stays for
// a video with no clip.
function ThumbFrame({ item }) {
  const [ready, setReady] = useState(false);
  return (
    <>
      {item.thumbnail?.url && (
        <PrismicNextImage
          field={item.thumbnail}
          alt=""
          sizes="160px"
          draggable={false}
          className="h-full w-full object-cover"
        />
      )}
      {item.previewClip && (
        <video
          src={`${item.previewClip}#t=0.5`}
          muted
          playsInline
          preload="metadata"
          disablePictureInPicture
          disableRemotePlayback
          draggable={false}
          aria-hidden="true"
          onLoadedData={() => setReady(true)}
          className={`pointer-events-none absolute inset-0 h-full w-full object-cover transition-opacity duration-300 ${
            ready ? "opacity-100" : "opacity-0"
          }`}
        />
      )}
    </>
  );
}

// A tile's video scales up from where it sits into the frame on the left (the
// top of the page on narrow screens) over a dimmed overlay, then the player
// starts from the beginning. The slider and arrows switch to another video in
// place. Closing reverses the open: the player stops, the frame scales back onto
// the tile of whichever video is showing, and the overlay fades out.
//
// `items` is the list the grid is showing (same order); `index` is the one
// opened; `originRect` is that tile's box on click.
export default function VideoModal({
  items,
  index,
  originRect,
  onChange,
  onClosed,
}) {
  const [initial] = useState(() => ({
    origin: originRect,
    layout: getLayout(),
  }));
  const [layout, setLayout] = useState(initial.layout);
  const [current, setCurrent] = useState(index); // video playing / highlighted
  const [shown, setShown] = useState(index); // video whose text is showing
  const [textVisible, setTextVisible] = useState(true);
  const [entered, setEntered] = useState(false); // open animation started
  const [open, setOpen] = useState(false); // open animation finished
  const [closing, setClosing] = useState(false);
  const [showPlayer, setShowPlayer] = useState(false);
  const [playerLoaded, setPlayerLoaded] = useState(false);
  const [copied, setCopied] = useState(false);
  const [edges, setEdges] = useState({ left: false, right: false }); // slider has more past each end

  const dialogRef = useRef(null);
  const overlayRef = useRef(null);
  const frameRef = useRef(null);
  const closeButtonRef = useRef(null);
  const stripRef = useRef(null);
  const thumbRefs = useRef([]);
  const firstScroll = useRef(true);
  const tween = useRef(0); // the slider's centring scroll (a requestAnimationFrame id)
  const swallowClick = useRef(false);
  const textTimer = useRef(null);
  const closingRef = useRef(false);
  const closeRef = useRef(null);
  const currentRef = useRef(index);
  const stepRef = useRef(null);

  const item = items[current];
  const shownItem = items[shown];
  const many = items.length > 1;

  // Scale up from the tile.
  useLayoutEffect(() => {
    const frame = frameRef.current;
    const overlay = overlayRef.current;
    const calm = prefersReducedMotion();
    const ms = calm ? 0 : OPEN_MS;
    const move = frame.animate(
      [
        { transform: toRect(initial.origin, initial.layout.video) },
        { transform: "none" },
      ],
      {
        duration: ms,
        delay: calm ? 0 : OPEN_DELAY,
        easing: OPEN_EASE,
        fill: "both",
      },
    );
    const fade = overlay.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: calm ? 0 : OVERLAY_MS,
      easing: OPEN_EASE,
      fill: "both",
    });
    let alive = true;
    move.finished
      .then(() => {
        if (!alive || closingRef.current) return;
        setOpen(true);
        setShowPlayer(true); // mounts the player: it starts from the beginning
      })
      .catch(() => {});
    return () => {
      alive = false;
      move.cancel();
      fade.cancel();
    };
  }, [initial]);

  // Switch to another video in place: new thumbnail and player straight away,
  // the text fades out and back in around the swap.
  const select = useCallback(
    (i) => {
      if (closingRef.current || i === currentRef.current) return;
      currentRef.current = i;
      onChange?.(i);
      setCurrent(i);
      setPlayerLoaded(false);
      setTextVisible(false);
      clearTimeout(textTimer.current);
      textTimer.current = setTimeout(() => {
        setShown(i);
        setTextVisible(true);
      }, SWITCH_OUT_MS);
    },
    [onChange],
  );
  const step = useCallback(
    (delta) =>
      select((currentRef.current + delta + items.length) % items.length),
    [select, items.length],
  );
  useEffect(() => {
    stepRef.current = step;
  }, [step]);
  useEffect(() => () => clearTimeout(textTimer.current), []);

  // Scale back onto the tile of the video that is showing.
  const close = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    setClosing(true);
    setShowPlayer(false); // unmounting the player stops the video and its audio
    setPlayerLoaded(false);

    // The page is locked, but the visitor may have stepped to a video whose tile
    // is off screen: bring it into view (under the overlay) so there is
    // something to land on.
    const tile = document.querySelector(tileSelector(currentRef.current));
    if (tile) {
      const r = tile.getBoundingClientRect();
      if (r.top < 0 || r.bottom > window.innerHeight) {
        tile.scrollIntoView({ block: "center", behavior: "instant" });
      }
    }

    const frame = frameRef.current;
    const overlay = overlayRef.current;
    const ms = prefersReducedMotion() ? 0 : CLOSE_MS;
    // Start from wherever the open animation currently is (it may not be done).
    const fromTransform = getComputedStyle(frame).transform;
    const fromOpacity = getComputedStyle(overlay).opacity;
    const home = tile?.getBoundingClientRect() ?? initial.origin;

    const move = frame.animate(
      [
        { transform: fromTransform },
        { transform: toRect(home, getLayout().video) },
      ],
      { duration: ms, easing: CLOSE_EASE, fill: "forwards" },
    );
    overlay.animate([{ opacity: fromOpacity }, { opacity: 0 }], {
      duration: ms,
      easing: "ease-in-out",
      fill: "forwards",
    });
    move.finished.then(onClosed).catch(() => {});
  }, [initial, onClosed]);

  useEffect(() => {
    closeRef.current = close;
  }, [close]);

  // Keep everything in place if the window is resized or rotated while open.
  useEffect(() => {
    const onResize = () => setLayout(getLayout());
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // Escape closes; the arrow keys step through the videos. (Not delivered while
  // focus is inside the player iframe.)
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeRef.current?.();
      } else if (e.key === "ArrowLeft") {
        stepRef.current?.(-1);
      } else if (e.key === "ArrowRight") {
        stepRef.current?.(1);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  // Copies the video's own page address (/podcasts/<slug>), whichever page the
  // modal is on, so it can be shared.
  const copyTimer = useRef(null);
  const copyLink = (slug) => {
    navigator.clipboard
      ?.writeText(`${location.origin}${VIDEOS_PATH}/${slug}`)
      .then(() => {
        setCopied(true);
        clearTimeout(copyTimer.current);
        copyTimer.current = setTimeout(() => setCopied(false), 2000);
      })
      .catch(() => {});
  };
  useEffect(() => () => clearTimeout(copyTimer.current), []);

  // Which ends of the slider have more thumbnails past them (for the edge fades).
  const updateEdges = useCallback(() => {
    const strip = stripRef.current;
    if (!strip) return;
    const next = {
      left: strip.scrollLeft > 1,
      right: strip.scrollLeft < strip.scrollWidth - strip.clientWidth - 1,
    };
    setEdges((e) =>
      e.left === next.left && e.right === next.right ? e : next,
    );
  }, []);
  useEffect(() => {
    const id = requestAnimationFrame(updateEdges);
    return () => cancelAnimationFrame(id);
  }, [updateEdges, layout.row.width, items.length]);

  // Keep the highlighted thumbnail centred in the slider.
  useEffect(() => {
    const strip = stripRef.current;
    const thumb = thumbRefs.current[current];
    if (!strip || !thumb) return;
    const max = strip.scrollWidth - strip.clientWidth;
    const to = Math.min(
      max,
      Math.max(
        0,
        thumb.offsetLeft - (strip.clientWidth - thumb.offsetWidth) / 2,
      ),
    );
    const from = strip.scrollLeft;
    if (firstScroll.current || prefersReducedMotion() || from === to) {
      strip.scrollLeft = to;
      firstScroll.current = false;
      return;
    }
    // Eased over SWITCH_MS (the browser's own smooth scroll has no set length).
    const start = performance.now();
    const tick = (now) => {
      const t = Math.min(1, (now - start) / SWITCH_MS);
      const e = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
      strip.scrollLeft = from + (to - from) * e;
      if (t < 1) tween.current = requestAnimationFrame(tick);
    };
    tween.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(tween.current);
  }, [current, layout.row.width]);

  // Drag the slider with a mouse (touch already pans it natively). Capture only
  // starts once the pointer has really moved, so a plain click still reaches the
  // thumbnail; a click that ends a drag is swallowed.
  const drag = useRef(null);
  const [dragging, setDragging] = useState(false);
  const onStripPointerDown = (e) => {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    cancelAnimationFrame(tween.current); // stop a centring scroll still running
    drag.current = {
      x: e.clientX,
      left: stripRef.current.scrollLeft,
      moved: false,
    };
  };
  const onStripPointerMove = (e) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    if (!d.moved) {
      if (Math.abs(dx) < 5) return;
      d.moved = true;
      stripRef.current.setPointerCapture(e.pointerId);
      setDragging(true);
    }
    stripRef.current.scrollLeft = d.left - dx;
  };
  const endStripDrag = () => {
    const d = drag.current;
    drag.current = null;
    if (!d?.moved) return;
    setDragging(false);
    swallowClick.current = true;
    setTimeout(() => (swallowClick.current = false), 0);
  };

  // The new video's thumbnail fades in on a switch.
  const thumbRef = useRef(null);
  const switched = useRef(false);
  useEffect(() => {
    if (!switched.current) {
      switched.current = true;
      return;
    }
    if (prefersReducedMotion()) return;
    thumbRef.current?.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: SWITCH_MS,
      easing: "ease-in-out",
    });
  }, [current]);

  // A mouse wheel over the slider scrolls it sideways.
  useEffect(() => {
    const strip = stripRef.current;
    if (!strip) return;
    const onWheel = (e) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      e.preventDefault();
      strip.scrollLeft += e.deltaY;
    };
    strip.addEventListener("wheel", onWheel, { passive: false });
    return () => strip.removeEventListener("wheel", onWheel);
  }, []);

  // Lock the page (Lenis pauses on `overflow: hidden` on <html>), make
  // everything behind the dialog unreachable, then put focus back on the tile
  // when done. The scrollbar disappearing doesn't shift anything because the
  // page reserves its gutter (see `scrollbar-gutter` in globals.css).
  useEffect(() => {
    const dialog = dialogRef.current;
    const previouslyFocused = document.activeElement;
    const html = document.documentElement;
    const previousOverflow = html.style.overflow;
    html.style.overflow = "hidden";

    const inerted = [...document.body.children]
      .filter((el) => el !== dialog && el.tagName !== "SCRIPT")
      .map((el) => [el, el.inert]);
    inerted.forEach(([el]) => (el.inert = true));

    closeButtonRef.current?.focus({ preventScroll: true });

    return () => {
      html.style.overflow = previousOverflow;
      inerted.forEach(([el, was]) => (el.inert = was));
      // Back to the tile of the video that was showing. (Safari doesn't focus
      // a button on click, so what was focused before may just be <body>.)
      (
        document.querySelector(`${tileSelector(currentRef.current)} button`) ??
        previouslyFocused
      )?.focus?.({ preventScroll: true });
    };
  }, []);

  // The details, close button, arrows and slider all start after the video and
  // end with it (see the timings above); the arrows and slider rise in from
  // below.
  useEffect(() => {
    const id = requestAnimationFrame(() => setEntered(true));
    return () => cancelAnimationFrame(id);
  }, []);
  const showText = entered && !closing;
  // The details' entrance is linear.app's text reveal (fade in from a 4px blur,
  // ease-in-out) with a short rise from below.
  const reveal = `transition-[opacity,filter,translate] ${
    showText
      ? "translate-y-0 opacity-100 blur-none delay-350 duration-500 ease-[cubic-bezier(0.25,1,0.5,1)]"
      : "pointer-events-none translate-y-5 opacity-0 blur-xs duration-100 ease-in-out"
  }`;
  const rise = `transition-[opacity,translate] ${
    showText
      ? "translate-y-0 opacity-100 delay-350 duration-500 ease-[cubic-bezier(0.25,1,0.5,1)]"
      : "pointer-events-none translate-y-6 opacity-0 duration-100 ease-in-out"
  }`;
  const stacked = layout.stacked;

  return createPortal(
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={shownItem.title}
      data-lenis-prevent
      className="fixed inset-0 z-650 touch-none"
    >
      <div
        ref={overlayRef}
        onClick={close}
        className="absolute inset-0 bg-[#04050F]/90 backdrop-blur-sm"
      />

      <p aria-live="polite" className="sr-only">
        Video {current + 1} of {items.length}: {item.title}
      </p>

      <div
        ref={frameRef}
        className="absolute overflow-hidden rounded-lg bg-black will-change-transform"
        style={{ ...px(layout.video), transformOrigin: "top left" }}
      >
        {/* The tile's own thumbnail: it is what scales, and what the player
            fades in over once it has loaded. */}
        {item.thumbnail?.url && (
          <div
            key={`thumb-${current}`}
            ref={thumbRef}
            className="absolute inset-0"
          >
            <PrismicNextImage
              field={item.thumbnail}
              alt=""
              sizes="(min-width: 1700px) 1100px, 70vw"
              className="h-full w-full object-cover"
            />
          </div>
        )}
        {showPlayer && (
          <iframe
            key={`player-${current}`}
            src={item.playUrl}
            title={item.title}
            allow="autoplay; fullscreen; picture-in-picture; encrypted-media; clipboard-write"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
            onLoad={() => setPlayerLoaded(true)}
            className={`absolute inset-0 h-full w-full transition-opacity duration-750 ease-in-out ${
              playerLoaded ? "opacity-100" : "opacity-0"
            }`}
          />
        )}
      </div>

      {/* Date, title and description: beside the video on wide screens, under
          it on narrow ones. Scrolls on its own if long. */}
      <div
        data-lenis-prevent
        className={`absolute touch-pan-y overflow-y-auto overscroll-contain ${reveal}`}
        style={px(layout.panel)}
      >
        <div
          className={`transition-[opacity,filter,translate] ease-in-out ${
            textVisible
              ? "translate-y-0 opacity-100 blur-none duration-500"
              : "translate-y-3 opacity-0 blur-xs duration-250"
          } ${stacked ? "pb-2" : "pr-1"}`}
        >
          {shownItem.dateLabel && (
            <time
              dateTime={shownItem.date}
              className="block text-sm text-white/60"
            >
              {shownItem.dateLabel}
            </time>
          )}
          <h2
            className={`mt-1 leading-snug font-medium ${
              stacked ? "text-xl" : "text-2xl xl:text-3xl"
            }`}
          >
            {shownItem.title}
          </h2>
          {shownItem.description && (
            <p
              className={`mt-4 leading-relaxed text-white/80 ${
                stacked ? "text-base" : "text-base xl:text-lg"
              }`}
            >
              {shownItem.description}
            </p>
          )}
          <button
            type="button"
            onClick={() => copyLink(shownItem.slug)}
            className="mt-6 inline-flex cursor-pointer items-center gap-2 rounded-full border border-white/15 px-4 py-2 text-sm text-white/70 transition-colors hover:border-[#FF6A50] hover:text-[#FF6A50]"
          >
            <svg
              aria-hidden="true"
              className="size-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M10 13a5 5 0 0 0 7.07 0l3-3a5 5 0 0 0-7.07-7.07l-1.5 1.5" />
              <path d="M14 11a5 5 0 0 0-7.07 0l-3 3a5 5 0 0 0 7.07 7.07l1.5-1.5" />
            </svg>
            {copied ? "Link copied" : "Copy link"}
          </button>
          <span aria-live="polite" className="sr-only">
            {copied ? "Link copied" : ""}
          </span>
        </div>
      </div>

      {/* Under the video: every video's thumbnail (pick one to play it), then
          the previous / next arrows. The thumbnails are centred while they fit
          (auto margins on the ends, so a row that overflows still scrolls from
          its start); a fade at an edge says there are more past it. */}
      {many && (
        <div
          className={`absolute flex items-center gap-3 ${rise}`}
          style={px(layout.row)}
        >
          <div className="relative h-full min-w-0 flex-1">
            <div
              ref={stripRef}
              onScroll={updateEdges}
              onPointerDown={onStripPointerDown}
              onPointerMove={onStripPointerMove}
              onPointerUp={endStripDrag}
              onPointerCancel={endStripDrag}
              className={`flex h-full touch-pan-x select-none ${dragging ? "cursor-grabbing" : "cursor-grab"} overflow-x-auto gap-3 overflow-x-auto overscroll-x-contain px-0.75 py-0.75 scrollbar-none [&::-webkit-scrollbar]:hidden [&>:first-child]:ml-auto [&>:last-child]:mr-auto`}
            >
              {items.map((it, i) => (
                <button
                  key={it.id}
                  ref={(el) => {
                    thumbRefs.current[i] = el;
                  }}
                  type="button"
                  onClick={() => !swallowClick.current && select(i)}
                  aria-label={`Play ${it.title}`}
                  aria-current={i === current}
                  className={`relative aspect-video h-full shrink-0 cursor-pointer overflow-hidden rounded-md bg-black transition-[opacity,box-shadow] duration-750 ease-in-out ${
                    i === current
                      ? "opacity-100 ring-2 ring-[#FF6A50]"
                      : "opacity-55 hover:opacity-100"
                  }`}
                >
                  <ThumbFrame item={it} />
                </button>
              ))}
            </div>
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-y-0 left-0 w-14 bg-linear-to-r from-[#04050F] to-transparent transition-opacity duration-300 ${
                edges.left ? "opacity-100" : "opacity-0"
              }`}
            />
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-y-0 right-0 w-14 bg-linear-to-l from-[#04050F] to-transparent transition-opacity duration-300 ${
                edges.right ? "opacity-100" : "opacity-0"
              }`}
            />
          </div>
          {[
            ["Previous video", -1, "rotate-180"],
            ["Next video", 1, ""],
          ].map(([label, delta, flip]) => (
            <button
              key={label}
              type="button"
              onClick={() => step(delta)}
              aria-label={label}
              className={`${ROUND} shrink-0 border border-white/15 hover:border-[#FF6A50]`}
              style={{ width: layout.arrowSize, height: layout.arrowSize }}
            >
              <ArrowIcon className={`size-5 ${flip}`} color="currentColor" />
            </button>
          ))}
        </div>
      )}

      {/* In the screen's top-right corner, well clear of the content. Fades in
          with the video and out as soon as closing starts. */}
      <button
        ref={closeButtonRef}
        type="button"
        onClick={close}
        aria-label="Close video"
        className={`${ROUND} absolute ${
          showText
            ? "opacity-100 delay-[550ms]"
            : "pointer-events-none opacity-0 duration-150"
        }`}
        style={{
          width: layout.closeSize,
          height: layout.closeSize,
          top: layout.close.top,
          right: layout.close.right,
        }}
      >
        <svg
          aria-hidden="true"
          className={layout.closeSize < 48 ? "size-5" : "size-6"}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
        >
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </div>,
    document.body,
  );
}
