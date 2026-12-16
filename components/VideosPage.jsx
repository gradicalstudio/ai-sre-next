import { notFound } from "next/navigation";
import { createClient } from "@/prismicio";
import { VIDEOS_PATH, videoSlugs } from "@/lib/video";
import VideoGallery from "@/components/VideoGallery";
import VideosSection from "@/components/VideosSection";

// The Prismic "videos" page. Shared by /podcasts and /podcasts/<uid> (the same
// page with that video already open). Returns the page data too, so each route
// can build its own metadata from it.
export async function getVideosPage() {
  return createClient()
    .getSingle("videos")
    .catch(() => notFound());
}

// Index of the video with this slug in the page's group (-1 if none).
export const findVideo = (page, slug) =>
  videoSlugs(page.data.videos).indexOf(slug);

export default async function VideosPage({ page, openSlug }) {
  return (
    <VideosSection
      animate={!openSlug}
      className="max-w-[1920px] mx-auto w-full px-3 lg:px-9 pt-32 md:pt-40 mb-22.5 md:mb-45 bg-[#04050F]"
    >
      <div className="mx-auto max-w-[1600px]">
        {page.data.title && (
          <h1 data-intro-heading className="mb-10 text-4xl md:text-6xl">
            {page.data.title}
          </h1>
        )}
        <VideoGallery
          videos={page.data.videos}
          openSlug={openSlug}
          basePath={VIDEOS_PATH}
        />
      </div>
    </VideosSection>
  );
}
