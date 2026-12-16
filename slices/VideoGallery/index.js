import { PrismicRichText } from "@prismicio/react";
import { createClient } from "@/prismicio";
import VideoGallery from "@/components/VideoGallery";
import VideosSection from "@/components/VideosSection";
import { VIDEO_GALLERY_ID } from "@/lib/video";

/**
 * @typedef {import("@prismicio/client").Content.VideoGallerySlice} VideoGallerySlice
 * @typedef {import("@prismicio/react").SliceComponentProps<VideoGallerySlice>} VideoGalleryProps
 * @type {import("react").FC<VideoGalleryProps>}
 */
const VideoGallerySlice = async ({ slice }) => {
  const { heading, description } = slice.primary;
  const hasHeading = heading?.length > 0 || description?.length > 0;

  // The videos are managed once, on the Videos page; this slice shows them.
  // Their share links (/podcasts/<uid>) are that page's. Nothing to show until
  // that page is published.
  const page = await createClient()
    .getSingle("videos")
    .catch(() => null);
  if (!page?.data.videos.length) return null;

  return (
    <VideosSection
      id={VIDEO_GALLERY_ID}
      data-slice-type={slice.slice_type}
      data-slice-variation={slice.variation}
      className="max-w-[1920px] mx-auto w-full px-3 lg:px-9 h-auto mb-22.5 md:mb-45 bg-[#04050F]"
    >
      <div className="mx-auto max-w-[1600px]">
        {hasHeading && (
          <div data-intro-heading className="mb-10">
            {heading?.length > 0 && (
              <div className="text-4xl md:text-6xl leading-none [&_h1]:m-0 [&_h2]:m-0 [&_h3]:m-0 [&_p]:m-0">
                <PrismicRichText field={heading} />
              </div>
            )}
            {description?.length > 0 && (
              <div className="mt-4 max-w-2xl text-base text-white/60 md:text-lg [&_p]:m-0">
                <PrismicRichText field={description} />
              </div>
            )}
          </div>
        )}
        <VideoGallery videos={page.data.videos} />
      </div>
    </VideosSection>
  );
};

export default VideoGallerySlice;
