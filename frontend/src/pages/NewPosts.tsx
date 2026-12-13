import { useInfiniteQuery } from "@tanstack/react-query";
import { getLatestPosts } from "../fetchMethods/getLatestPosts";
import type { LatestPost } from "../types";
import { useNavigate } from "react-router-dom";
import { GetAvatar } from "../utils/GetAvatar";
// import { formatDateFull } from "../utils/formatDateFull";
import { formatDate } from "../utils/formatDate";
import HtmlContent from "../components/HtmlContent";

import { truncateHtml } from "../utils/truncateHtml";
export default function NewPosts() {
  const baseUrl = import.meta.env.BASE_URL;
  const navigate = useNavigate();
  const {
    data,
    isPending,
    isFetching,
    isFetchingNextPage,
    error,
    hasNextPage,
    fetchNextPage,
  } = useInfiniteQuery({
    queryKey: ["newPosts"],
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) => getLatestPosts(pageParam, signal),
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

  if (isPending) {
    return (
      <div className="mt-12 text-center text-2xl text-warning">טוען...</div>
    );
  }
  if (!data && error) {
    return (
      <div className="text-danger  mt-12 text-2xl text-center">
        {error.message}
      </div>
    );
  }
  return (
    <section className="mx-auto max-w-[1280px]">
      <div className="flex my-8 text-primary justify-between items-center w-full">
        <h3 className="text-2xl font-semibold">הודעות אחרונות </h3>
      </div>
      <ul className="space-y-3 max-w-full">
        {latestPosts.map((item) => (
          <li
            key={item.thread_id}
            className="max-w-full  rounded-md bg-content sm:px-7 p-1 py-5 text-primary flex gap-4"
          >
            <div className="flex">
              <GetAvatar
                name={item.open_user_name}
                image={item.open_user_image}
                size={30}
              />
            </div>
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <div className="flex w-full justify-between">
                <div
                  title="Go to Thread"
                  onClick={() =>
                    navigate(`/forum/${item.forum_id}/${item.thread_id}`)
                  }
                  className="cursor-pointer truncate break-all whitespace-pre-wrap text-lg  text-accent"
                >
                  {item.thread_title}
                </div>{" "}
                <div className="flex h-fit w-fit min-w-9 items-center justify-center rounded-full bg-count-badge p-2 text-center text-sm text-on-count-badge">
                  {item.messages_count}
                </div>
              </div>
              <div
                title={`${item.post_type === "reply" ? "Go to reply" : "Go to thread"}`}
                onClick={() => {
                  if (item.post_type === "reply") {
                    navigate(
                      `/forum/${item.forum_id}/${item.thread_id}/?tpage=${item.thread_page}#${item.id}`,
                    );
                  } else {
                    navigate(
                      `/forum/${item.forum_id}/${item.thread_id}/?tpage=${item.thread_page}`,
                    );
                  }
                }}
                className="mt-2  cursor-pointer w-full text-lg text-primary"
              >
                <HtmlContent
                  html={truncateHtml(item.last_reply_content, 150)}
                />
              </div>
              <div className="flex sm:flex-row flex-col  gap-2 items-center">
                <div className="flex gap-2">
                  <img className="theme-icon" src={`${baseUrl}time.png`} alt="" />
                  <div className="text-primary">
                    {formatDate(item.created_at)}
                  </div>
                </div>
                <div className="flex gap-2">
                  <div className="text-primary">
                    {item.post_type === "reply"
                      ? item.last_reply_user_name
                      : item.open_user_name}
                  </div>

                  <span>
                    פרסם
                    {item.post_type === "reply" ? " תגובה " : " נושא "}
                  </span>
                </div>

                <span>בפורום {item.forum_name}</span>
              </div>
            </div>
          </li>
        ))}
      </ul>

      {error && (
        <p role="alert" className="mt-4 text-center text-danger">
          {error.message}
        </p>
      )}
      {hasNextPage && (
        <div className="mt-4 flex w-full justify-center">
          <button
            disabled={isFetching}
            className="flex cursor-pointer items-center justify-center rounded bg-inset px-4 py-2 text-center text-2xl text-warning disabled:cursor-not-allowed disabled:opacity-50"
            onClick={() => void fetchNextPage()}
          >
            {isFetchingNextPage ? "טוען..." : "טען עוד"}
          </button>
        </div>
      )}
    </section>
  );
}
