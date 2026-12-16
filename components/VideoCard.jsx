"use client";

import { useEffect, useRef, useState } from "react";
import { PrismicNextImage } from "@prismicio/next";

// One tile in the VideoGrid: a 16:9 thumbnail with the date and title under it.
// Hovering plays the preview clip over the thumbnail, with a "Play video" button
// in the middle; clicking opens the video in the modal.
//
// `previewClip` is the URL of a short, silent, looping video (from Prismic's
// media library). Tiles without one just show their thumbnail and the button.
export default function VideoCard({
  index,
  title,
  thumbnail,
  previewClip,
  dateLabel,
  date,
  onOpen,
}) {
  const mediaRef = useRef(null);
  const clipRef = useRef(null);
  const [hover, setHover] = useState(false);
  const [clipPlaying, setClipPlaying] = useState(false);

  // Hover plays the clip from the start; leaving stops it. `preload="none"`
  // means nothing is downloaded until the first hover, so a page full of tiles
  // (and every phone, which never hovers) costs nothing.
  useEffect(() => {
    const clip = clipRef.current;
    if (!clip) return;
    if (!hover) {
      clip.pause();
      return;
    }
    // Motion the visitor didn't ask for is skipped when they've opted out.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    clip.currentTime = 0;
    clip.play().catch(() => {}); // e.g. interrupted by a quick mouse-out
  }, [hover]);

  return (
    <div
      data-intro-card
      // Mouse/pen only: a touch tap fires "enter" too, which would start the
      // preview on a phone right before the click opens the modal.
      onPointerEnter={(e) => e.pointerType !== "touch" && setHover(true)}
      onPointerLeave={(e) => e.pointerType !== "touch" && setHover(false)}
    >
      <div
        ref={mediaRef}
        data-video-media={index}
        className="relative aspect-video overflow-hidden rounded-lg bg-black"
      >
        <button
          type="button"
          // Hands the box's on-screen rect to the grid: the video modal
          // scales up from exactly here and back down to it on close.
          onClick={() => onOpen(mediaRef.current.getBoundingClientRect())}
          // Real keyboard focus shows the preview too (not the programmatic
          // focus the modal restores after a mouse click).
          onFocus={(e) =>
            e.currentTarget.matches(":focus-visible") && setHover(true)
          }
          onBlur={() => setHover(false)}
          aria-label={`Play video: ${title}`}
          className="absolute inset-0 cursor-pointer"
        >
          {thumbnail?.url && (
            <PrismicNextImage
              field={thumbnail}
              alt=""
              sizes="(min-width: 1280px) 33vw, (min-width: 768px) 50vw, 100vw"
              className="h-full w-full object-cover"
            />
          )}
        </button>

        {/* The preview clip, over the thumbnail. It crossfades in once frames
            are actually playing (so there is never a black flash), settling from
            a slight zoom, and fades back out when it stops. */}
        {previewClip && (
          <video
            ref={clipRef}
            src={previewClip}
            muted
            loop
            playsInline
            preload="none"
            disablePictureInPicture
            disableRemotePlayback
            aria-hidden="true"
            onPlaying={() => setClipPlaying(true)}
            onPause={() => setClipPlaying(false)}
            className={`pointer-events-none absolute inset-0 h-full w-full object-cover transition-[opacity,scale] ease-in-out motion-reduce:transition-none ${
              hover && clipPlaying
                ? "scale-100 opacity-100 duration-700"
                : "scale-[1.04] opacity-0 duration-500"
            }`}
          />
        )}

        {/* "Play video", centred. Decorative: the button's label says it. */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center"
        >
          <span
            className={`flex items-center gap-2.5 rounded-full bg-[#FF6A50] py-3 pr-6 pl-4 text-base font-medium text-[#04050F] shadow-lg transition-[opacity,transform] duration-300 ease-out motion-reduce:transition-none ${
              hover ? "scale-100 opacity-100" : "scale-95 opacity-0"
            }`}
          >
            <svg viewBox="0 0 24 24" className="size-5 fill-current">
              <path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z" />
            </svg>
            Play video
          </span>
        </span>
      </div>

      {dateLabel && (
        <time dateTime={date} className="mt-4 block text-sm text-white/60">
          {dateLabel}
        </time>
      )}
      <h2 className="mt-1 line-clamp-2 text-base leading-snug font-medium">
        {title}
      </h2>
    </div>
  );
}
