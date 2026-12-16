import { asImageSrc } from "@prismicio/client";
import VideosPage, { getVideosPage } from "@/components/VideosPage";

export default async function Page() {
  return <VideosPage page={await getVideosPage()} />;
}

export async function generateMetadata() {
  const page = await getVideosPage();
  return {
    title: page.data.meta_title,
    description: page.data.meta_description,
    openGraph: {
      images: [{ url: asImageSrc(page.data.meta_image) ?? "" }],
    },
  };
}
