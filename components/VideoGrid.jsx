"use client";

import { useCallback, useEffect, useId, useMemo, useState } from "react";
import VideoCard from "@/components/VideoCard";
import VideoModal from "@/components/VideoModal";
import { byNewest, byOldest } from "@/lib/video";

// Search and sort are built but switched off for now (set to true to show them).
const SHOW_CONTROLS = false;

const SORTS = {
  newest: { label: "Newest first", compare: byNewest },
  oldest: { label: "Oldest first", compare: byOldest },
};

// Shared look for the two controls.
const CONTROL =
  "h-12 w-full rounded-full border border-white/15 bg-white/5 text-base text-white outline-none transition-colors placeholder:text-white/40 hover:border-white/30 focus-visible:border-[#FF6A50]";

// `basePath`: where the open video's address lives (`<basePath>/<slug>`), so it
// can be shared; without it the address bar is left alone (e.g. on the homepage).
export default function VideoGrid({ items: allItems, openSlug, basePath }) {
  const searchId = useId();
  const sortId = useId();
  const [query, setQuery] = useState("");
  const [order, setOrder] = useState("newest");
  // The video modal: which tile, and that tile's box on click (what it opens from).
  const [open, setOpen] = useState(null);

  // What is on screen: the videos whose title, description or date contain every
  // word typed, in the chosen order. (Ties keep their given order.) The modal
  // steps through this same list.
  const items = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    return allItems
      .filter((item) => {
        const haystack =
          `${item.title} ${item.description} ${item.dateLabel ?? ""}`.toLowerCase();
        return words.every((word) => haystack.includes(word));
      })
      .sort(SORTS[order].compare);
  }, [allItems, query, order]);

  // The open video lives in the URL (`<basePath>/<slug>`) so it can be shared.
  // (replaceState: the page stays as it is, only the address bar changes.)
  const setUrl = useCallback(
    (slug) => {
      if (basePath) {
        history.replaceState(null, "", slug ? `${basePath}/${slug}` : basePath);
      }
    },
    [basePath],
  );

  const openVideo = (i, rect) => {
    setUrl(items[i].slug);
    setOpen({
      index: i,
      rect: {
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height,
      },
    });
  };
  const closeVideo = useCallback(() => {
    setUrl(null);
    setOpen(null);
  }, [setUrl]);
  const changeVideo = useCallback(
    (i) => setUrl(items[i].slug),
    [items, setUrl],
  );

  // Arriving on /podcasts/<slug> opens that video, scaling up from its tile.
  useEffect(() => {
    if (!openSlug) return;
    const id = requestAnimationFrame(() => {
      const i = items.findIndex((it) => it.slug === openSlug);
      const tile = document.querySelector(`[data-video-media="${i}"]`);
      if (!tile) return;
      tile.scrollIntoView({ block: "center", behavior: "instant" });
      openVideo(i, tile.getBoundingClientRect());
    });
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on arrival
  }, []);

  return (
    <>
      {SHOW_CONTROLS && (
        <>
          {/* Search + order. Full width on phones, side by side from `md`. */}
          <div className="mb-8 flex flex-col gap-3 md:mb-10 md:flex-row md:items-center md:justify-between">
            <div className="relative w-full md:max-w-md">
              <label htmlFor={searchId} className="sr-only">
                Search videos
              </label>
              <svg
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-white/50"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
              <input
                id={searchId}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search videos"
                autoComplete="off"
                className={`${CONTROL} pr-11 pl-12 [&::-webkit-search-cancel-button]:appearance-none`}
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-2 flex size-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-white/60 transition-colors hover:text-[#FF6A50]"
                >
                  <svg
                    aria-hidden="true"
                    className="size-4"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  >
                    <path d="M6 6l12 12M18 6L6 18" />
                  </svg>
                </button>
              )}
            </div>

            <div className="relative w-full md:w-56">
              <label htmlFor={sortId} className="sr-only">
                Sort videos
              </label>
              <select
                id={sortId}
                value={order}
                onChange={(e) => setOrder(e.target.value)}
                className={`${CONTROL} cursor-pointer appearance-none pr-11 pl-5`}
              >
                {Object.entries(SORTS).map(([value, { label }]) => (
                  <option key={value} value={value} className="bg-[#04050F]">
                    {label}
                  </option>
                ))}
              </select>
              <svg
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 right-4 size-4 -translate-y-1/2 text-white/60"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
            </div>
          </div>

          {/* Screen readers hear how many videos the search left. */}
          <p aria-live="polite" className="sr-only">
            {items.length} {items.length === 1 ? "video" : "videos"}
            {query.trim() ? ` matching ${query.trim()}` : ""}
          </p>
        </>
      )}

      <div data-video-grid>
        <div className="grid grid-cols-1 gap-x-10 gap-y-16 md:grid-cols-2 md:gap-y-20 xl:grid-cols-3">
          {items.map((item, i) => (
            <VideoCard
              key={item.id}
              index={i}
              {...item}
              onOpen={(rect) => openVideo(i, rect)}
            />
          ))}
        </div>

        {items.length === 0 && (
          <div className="py-20 text-center text-white/70 md:py-28">
            <p className="text-xl">No videos match “{query.trim()}”.</p>
            <button
              type="button"
              onClick={() => setQuery("")}
              className="mt-4 cursor-pointer text-base underline underline-offset-4 transition-colors hover:text-[#FF6A50]"
            >
              Clear search
            </button>
          </div>
        )}
      </div>

      {open && (
        <VideoModal
          items={items}
          index={open.index}
          originRect={open.rect}
          onChange={changeVideo}
          onClosed={closeVideo}
        />
      )}
    </>
  );
}
