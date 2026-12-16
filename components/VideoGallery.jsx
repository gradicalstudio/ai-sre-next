import { asText, isFilled } from "@prismicio/client";
import { getEmbed, videoSlugs, videoTitle } from "@/lib/video";
import VideoGrid from "@/components/VideoGrid";

const formatDate = (iso) =>
  new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });

// `openSlug`: the video to have open on arrival (the /podcasts/<slug> route).
// `basePath`: keeps the address bar in step with the open video (see VideoGrid).
export default async function VideoGallery({ videos, openSlug, basePath }) {
  const slugs = videoSlugs(videos);
  const items = (
    await Promise.all(
      videos.map(async (v, i) => {
        const embed = await getEmbed(v.video_url);
        if (!embed) return null;
        return {
          id: i,
          slug: slugs[i],
          title: videoTitle(v, i),
          thumbnail: v.thumbnail,
          playUrl: embed.playUrl,
          // Short silent loop from the media library (optional per video).
          previewClip: isFilled.linkToMedia(v.preview_clip)
            ? v.preview_clip.url
            : null,
          date: v.date,
          dateLabel: v.date ? formatDate(v.date) : null,
          description: asText(v.description),
        };
      }),
    )
  ).filter(Boolean);

  if (!items.length) return null;

  // Search and the newest/oldest order belong to the grid (it renders newest
  // first until the visitor changes it).
  return <VideoGrid items={items} openSlug={openSlug} basePath={basePath} />;
}
