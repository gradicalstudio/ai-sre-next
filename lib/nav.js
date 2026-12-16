import { VIDEOS_PATH, VIDEO_GALLERY_ID } from "@/lib/video";

export function getHashId(link) {
  const url = link?.url ?? "";
  const hashIndex = url.indexOf("#");
  return hashIndex !== -1 ? url.slice(hashIndex + 1) : null;
}

// Pages that also have a section on the homepage. Their nav link goes to the
// page, and its dot is lit while that section is in view as well as while on the
// page itself. (Add a page here to give its nav link the same.)
const PAGE_SECTIONS = { [VIDEOS_PATH]: VIDEO_GALLERY_ID };

// The page a nav link goes to ("/podcasts"), or null for a "#section" link.
export function getLinkPath(link) {
  const url = link?.url ?? "";
  if (!url || url.startsWith("#")) return null;
  try {
    const { pathname } = new URL(url, "https://x.invalid");
    return pathname.length > 1 ? pathname.replace(/\/+$/, "") : "/";
  } catch {
    return null;
  }
}

// The section on the homepage whose visibility lights this link's dot.
export function getSectionId(link) {
  return getHashId(link) ?? PAGE_SECTIONS[getLinkPath(link)] ?? null;
}

// Whether the visitor is on the page this link goes to (or one of its sub-pages).
export function isOnLinkPage(pathname, link) {
  const path = getLinkPath(link);
  return (
    !getHashId(link) &&
    !!path &&
    path !== "/" &&
    (pathname === path || pathname.startsWith(path + "/"))
  );
}
