import type { ComponentPropsWithoutRef } from "react";

const defaultCoverUrl = `${import.meta.env.VITE_SUPABASE_URL.replace(/\/+$/, "")}/storage/v1/object/public/forum/forum/4e1160e5-a8fd-41ee-9ea7-e1b2d752e274.jpg`;
const bundledCoverUrl = `${import.meta.env.BASE_URL}pitronlogo.png`;

type ArticleCoverProps = Pick<
  ComponentPropsWithoutRef<"img">,
  "alt" | "className" | "loading"
> & { imageUrl?: string | null };

export default function ArticleCover({ imageUrl, ...props }: ArticleCoverProps) {
  const src = imageUrl?.trim() || defaultCoverUrl;

  return (
    <img
      {...props}
      key={src}
      src={src}
      onError={({ currentTarget }) => {
        const failedSrc = currentTarget.getAttribute("src");
        if (failedSrc === bundledCoverUrl) return;

        currentTarget.src =
          failedSrc === defaultCoverUrl ? bundledCoverUrl : defaultCoverUrl;
      }}
    />
  );
}
