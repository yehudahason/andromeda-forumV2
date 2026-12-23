import { useInfiniteQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { getLatestPosts, LatestPostsRateLimitError } from "../fetchMethods/getLatestPosts";
import type { LatestPost } from "../types";
import { GetAvatar } from "../utils/GetAvatar";
import { formatDate } from "../utils/formatDate";
import { getPostPreview } from "../utils/getPostPreview";

export default function NewPosts() {
  const {
    data,
    isPending,
    isFetching,
    isFetchingNextPage,
    error,
    hasNextPage,
    fetchNextPage,
    refetch,
  } = useInfiniteQuery({
    queryKey: ["newPosts"],
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) => getLatestPosts(pageParam, signal),
    retry: (failureCount, error) =>
      !(error instanceof LatestPostsRateLimitError) && failureCount < 3,
    getNextPageParam: (lastPage, _pages, lastPageNumber) =>
      lastPage.length > 0 ? lastPageNumber + 1 : undefined,
  });

  const postsByThread = new Map<number, LatestPost>();
  for (const page of data?.pages ?? []) {
    for (const post of page) {
      if (!postsByThread.has(post.thread_id)) {
        postsByThread.set(post.thread_id, post);
      }
    }
  }
  const latestPosts = Array.from(postsByThread.values());

  return (
    <section dir="rtl" className="mx-auto min-h-[80vh] max-w-4xl px-4 py-8 sm:px-6 sm:py-12">
      <h1 className="mb-6 text-3xl font-bold text-primary">הודעות אחרונות</h1>

      {isPending && (
        <p role="status" className="rounded-xl border border-line bg-content p-8 text-center text-subtle">
          טוען הודעות...
        </p>
      )}
      {!data && error && (
        <div className="rounded-xl border border-danger-line bg-danger-soft p-5">
          <p role="alert" className="text-danger">שגיאה בטעינת ההודעות: {error.message}</p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="mt-4 cursor-pointer rounded-lg bg-action px-4 py-2 font-medium text-on-action hover:bg-action-hover"
          >
            נסה שוב
          </button>
        </div>
      )}

      {data && latestPosts.length === 0 && (
        <p className="rounded-xl border border-line bg-content p-10 text-center text-subtle">
          אין הודעות להצגה.
        </p>
      )}
      {latestPosts.length > 0 && (
        <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-content">
          {latestPosts.map((item) => {
            const isReply = item.post_type === "reply";
            const author = (isReply ? item.last_reply_user_name : item.open_user_name) || "משתמש לא זמין";
            const authorImage = isReply ? null : item.open_user_image;
            const threadPath = `/forum/${item.forum_id}/${item.thread_id}`;
            const activityPath = `${threadPath}/?tpage=${item.thread_page}${isReply ? `#${item.id}` : ""}`;
            const preview = getPostPreview(item.last_reply_content ?? "");

            return (
              <li
                key={item.thread_id}
                className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3 px-3 py-4 sm:gap-4 sm:px-5"
              >
                <GetAvatar name={author} image={authorImage} size={40} />

                <div className="min-w-0">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                    <h2 className="min-w-0 text-base font-semibold wrap-anywhere text-primary sm:text-lg">
                      <Link
                        to={threadPath}
                        className="rounded-sm hover:text-accent focus-visible:outline-2 focus-visible:outline-accent"
                      >
                        <bdi>{item.thread_title}</bdi>
                      </Link>
                    </h2>
                    <span className="rounded-full bg-surface-muted px-2.5 py-0.5 text-xs whitespace-nowrap text-muted tabular-nums">
                      {item.messages_count} {item.messages_count === 1 ? "תגובה" : "תגובות"}
                    </span>
                  </div>

                  <Link
                    to={activityPath}
                    className="mt-1.5 block rounded-md py-1 hover:bg-inset focus-visible:outline-2 focus-visible:outline-accent"
                  >
                    <span className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-xs text-subtle">
                      <span className="wrap-anywhere">
                        <bdi className="font-medium text-primary">{author}</bdi>
                        {" "}{isReply ? "הגיב בדיון" : "פתח דיון"} בפורום <bdi>{item.forum_name}</bdi>
                      </span>
                      <time dateTime={item.created_at} dir="ltr" className="whitespace-nowrap">
                        {formatDate(item.created_at)}
                      </time>
                    </span>
                    {preview && (
                      <bdi className="mt-1.5 line-clamp-2 text-right text-sm leading-relaxed wrap-anywhere text-muted">
                        {preview}
                      </bdi>
                    )}
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {data && error && (
        <p role="alert" className="mt-4 text-center text-sm text-danger">
          {error.message}
        </p>
      )}
      {hasNextPage && (
        <div className="mt-5 flex justify-center">
          <button
            type="button"
            disabled={isFetching}
            className="cursor-pointer rounded-lg border border-line bg-content px-5 py-2.5 text-sm font-semibold text-accent hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-60"
            onClick={() => void fetchNextPage()}
          >
            {isFetchingNextPage ? "טוען..." : "טען עוד"}
          </button>
        </div>
      )}
    </section>
  );
}
