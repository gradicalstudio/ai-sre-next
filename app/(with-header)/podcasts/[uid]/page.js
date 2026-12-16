import { notFound } from "next/navigation";
import { asImageSrc } from "@prismicio/client";
import { createClient } from "@/prismicio";
import { videoSlugs } from "@/lib/video";
import VideosPage, { findVideo, getVideosPage } from "@/components/VideosPage";

// /podcasts/<uid>: the videos page with that video open. Its address bar stays
// in step as the visitor switches videos, so every video has a shareable link.
export default async function Page({ params }) {
  const { uid } = await params;
  const page = await getVideosPage();
  if (findVideo(page, uid) < 0) notFound();
  return <VideosPage page={page} openSlug={uid} />;
}

export async function generateStaticParams() {
  // No published page yet: nothing to pre-render (the route then 404s).
  const page = await createClient()
    .getSingle("videos")
    .catch(() => null);
  return page ? videoSlugs(page.data.videos).map((uid) => ({ uid })) : [];
}

export async function generateMetadata({ params }) {
  const { uid } = await params;
  const page = await getVideosPage();
  const i = findVideo(page, uid);
  if (i < 0) return {};
  const v = page.data.videos[i];
  return {
    title: v.meta_title || page.data.meta_title,
    description: v.meta_description || page.data.meta_description,
    openGraph: {
      images: [
        {
          url:
            asImageSrc(v.thumbnail) ?? asImageSrc(page.data.meta_image) ?? "",
        },
      ],
    },
  };
}
