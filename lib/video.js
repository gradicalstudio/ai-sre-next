export function resolveVideoSrc(linkField) {
  if (!linkField) return null;
  const url = linkField.url || linkField;
  if (!url || typeof url !== "string") return null;

  const ytMatch = url.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/,
  );
  if (ytMatch) {
    return {
      type: "youtube",
      id: ytMatch[1],
      embedUrl: `https://www.youtube.com/embed/${ytMatch[1]}?autoplay=1&mute=0&rel=0`,
      muteEmbedUrl: `https://www.youtube.com/embed/${ytMatch[1]}?autoplay=1&mute=1&loop=1&playlist=${ytMatch[1]}&rel=0&controls=0&modestbranding=1`,
    };
  }

  const wistiaMatch = url.match(
    /wistia\.(?:com|net)\/(?:medias|embed\/iframe)\/([a-zA-Z0-9]+)/,
  );
  if (wistiaMatch) {
    return {
      type: "wistia",
      id: wistiaMatch[1],
      embedUrl: `https://fast.wistia.net/embed/iframe/${wistiaMatch[1]}?autoPlay=true`,
      muteEmbedUrl: `https://fast.wistia.net/embed/iframe/${wistiaMatch[1]}?autoPlay=true&muted=true&loop=true&silentAutoPlay=true`,
    };
  }

  const vimeoMatch = url.match(/vimeo\.com\/(\d+)/);
  if (vimeoMatch) {
    return {
      type: "vimeo",
      embedUrl: `https://player.vimeo.com/video/${vimeoMatch[1]}?autoplay=1`,
      muteEmbedUrl: `https://player.vimeo.com/video/${vimeoMatch[1]}?autoplay=1&muted=1&loop=1&background=1`,
    };
  }

  return { type: "direct", src: url };
}

// Gallery embed for a YouTube or Wistia link: { playUrl } or null.
// Wistia share links (/s/<id>) use an id different from the embed id, so they
// are looked up through Wistia's oEmbed endpoint first.
export async function getEmbed(linkField) {
  const url = linkField?.url || linkField;
  if (typeof url !== "string") return null;

  let src = null;
  if (/wistia\.com\/s\//.test(url)) {
    try {
      const res = await fetch(
        `https://fast.wistia.com/oembed?url=${encodeURIComponent(url)}`,
        { next: { revalidate: 86400 } },
      );
      if (res.ok) {
        const { html } = await res.json();
        src = resolveVideoSrc(html.match(/src="([^"]+)"/)?.[1]);
      }
    } catch {}
  } else {
    src = resolveVideoSrc(url);
  }

  if (src?.type === "youtube" || src?.type === "wistia") {
    return { playUrl: src.embedUrl };
  }
  return null;
}

// Where the videos page lives; each video's own page is `${VIDEOS_PATH}/<slug>`.
export const VIDEOS_PATH = "/podcasts";

// The `id` of the homepage's video gallery section (the VideoGallery slice).
export const VIDEO_GALLERY_ID = "video-gallery";

// Display title of a gallery video: its meta title without the site suffix.
export const videoTitle = (v, i) =>
  v.meta_title?.replace(/\s*\|\s*StackGen$/, "") || `Video ${i + 1}`;

const slugify = (s) =>
  String(s ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

// URL slug (`/podcasts/<slug>`) for each video of the group, by index: its "Video
// ID" field, or the title if that is empty. Unique (a repeat gets -2, -3...) so
// two videos never share a link.
export function videoSlugs(videos) {
  const taken = new Set();
  return videos.map((v, i) => {
    const base = slugify(v.uid) || slugify(videoTitle(v, i)) || `video-${i + 1}`;
    let slug = base;
    for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;
    taken.add(slug);
    return slug;
  });
}

// Sort by Prismic date (ISO "YYYY-MM-DD", so string order is date order).
// Videos without a date always go last; ties keep their given order (sort is
// stable).
export const byNewest = (a, b) => (b.date ?? "").localeCompare(a.date ?? "");
export const byOldest = (a, b) =>
  !a.date ? (b.date ? 1 : 0) : !b.date ? -1 : a.date.localeCompare(b.date);

export function formatTime(s) {
  if (!isFinite(s)) return "00:00";
  const m = Math.floor(s / 60)
    .toString()
    .padStart(2, "0");
  const sec = Math.floor(s % 60)
    .toString()
    .padStart(2, "0");
  return `${m}:${sec}`;
}

export function getIsIOS() {
  if (typeof navigator === "undefined") return false;
  return /iP(hone|ad|od)/i.test(navigator.userAgent);
}
