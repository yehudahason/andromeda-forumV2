import type { ComponentPropsWithoutRef } from "react";

const defaultCoverUrl = `http://127.0.0.1:54321/storage/v1/object/public/forum/forum/b07cbea2-6670-457a-b52e-737f54968521.webp`;
const bundledCoverUrl = `${import.meta.env.BASE_URL}pitronlogo.png`;

type ArticleCoverProps = Pick<
  ComponentPropsWithoutRef<"img">,
  "alt" | "className" | "loading"
> & { imageUrl?: string | null };

export default function ArticleCover({
  imageUrl,
  ...props
}: ArticleCoverProps) {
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
