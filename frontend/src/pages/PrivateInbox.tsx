import { Link, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { formatDateFull } from "../utils/formatDateFull";
import { getPrivateThreads } from "../fetchMethods/privateMessagesEndpoints/getPrivateThreads";
import { useEffect, useMemo } from "react";
// import type { PrivateThread } from "../types/index";
import Pagination from "../components/Paginatiom";
import { GetAvatar } from "../utils/GetAvatar";
import { deletePrivateThread } from "../fetchMethods/privateMessagesEndpoints/deletePrivateThread";
import { truncateHtml } from "../utils/truncateHtml";
import { deleteAllPrivateThreads } from "../fetchMethods/privateMessagesEndpoints/deleteAllPrivateThreads";
import HtmlContent from "../components/HtmlContent";
// function stripHTML(html: string): string {
//   const doc = new DOMParser().parseFromString(html, "text/html");
//   return doc.body.textContent ?? "";
// }

export default function PrivateInbox() {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  // Read page from URL.
  const rawPage = Number(searchParams.get("page") ?? "1");
  const baseUrl = import.meta.env.BASE_URL;

  const page = Number.isSafeInteger(rawPage) && rawPage > 0 ? rawPage : 1;

  const { data, isPending, isError, error, refetch } = useQuery({
    queryKey: ["privateThreads", page],

    queryFn: ({ signal }) => getPrivateThreads(page, signal),

    staleTime: 10_000,
    refetchInterval: 15_000,
    refetchOnWindowFocus: true,
  });

  async function deleteAllThreads() {
    if (!window.confirm("האם למחוק את כל השיחות לצמיתות?")) {
      return;
    }

    try {
      const result = await deleteAllPrivateThreads();

      console.log("Deleted threads:", result.deleted_count);

      setSearchParams({ page: "1" });

      await updateAllMsg();
    } catch (error) {
      console.error(error);
    }
  }

  const updateAllMsg = async () => {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: ["privateThreads"],
      }),
      queryClient.invalidateQueries({
        queryKey: ["privateMessages"],
      }),
      queryClient.invalidateQueries({
        queryKey: ["notifications"],
      }),
    ]);
  };

  async function deleteThread(id: number) {
    if (!window.confirm("האם למחוק את השירשור?")) {
      return;
    }

    try {
      await deletePrivateThread(id);
      await updateAllMsg();
    } catch (error) {
      console.error(error);
    }
  }
  // Your Go backend returns:
  // { threads, total, page, per_page }

  const threads = useMemo(() => {
    return data?.threads ?? [];
  }, [data]);

  const total = data?.total ?? 0;
  const perPage = data?.per_page ?? 14;

  const totalPages = Math.ceil(total / perPage);

  // Backend already orders threads by most recent activity.
  const sortedThreads = threads;

  // Total unread messages on the current page.
  const unreadCount = threads.reduce(
    (sum, thread) => sum + thread.unread_count,
    0,
  );

  function changePage(newPage: number) {
    if (newPage < 1 || newPage > totalPages) return;

    setSearchParams({ page: String(newPage) });
  }
  useEffect(() => {
    console.log("data", data);
  }, [data]);
  if (isPending) {
    return (
      <div dir="rtl" className="mx-auto max-w-4xl p-6">
        <p className="text-gray-500">טוען הודעות פרטיות...</p>
      </div>
    );
  }

  if (isError) {
    return (
      <div dir="rtl" className="mx-auto max-w-4xl p-6">
        <p className="text-red-500">שגיאה בטעינת ההודעות: {error.message}</p>

        <button
          type="button"
          onClick={() => void refetch()}
          className="mt-4 rounded bg-blue-600 px-4 py-2 text-white"
        >
          נסה שוב
        </button>
      </div>
    );
  }

  return (
    <>
      <main dir="rtl" className="mx-auto max-w-7xl px-4 py-6">
        {totalPages && (
          <div className="flex h-fit items-center justify-between border-b  border-white/15 ">
            <Pagination
              total={total}
              currentPage={page}
              onPageChange={changePage}
            />
          </div>
        )}
        {/* Header */}
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="text-2xl py-4 text-white font-bold">דואר נכנס</h1>
            <button
              type="button"
              onClick={deleteAllThreads}
              className="rounded bg-red-700 w-fit px-3 py-1 text-white
             hover:bg-red-800 active:scale-95 transition"
            >
              מחק את כל השיחות
            </button>
            <p className="mt-1 text-sm text-gray-300">
              {total} שיחות
              {unreadCount > 0 && (
                <span className="mr-2 text-blue-400">
                  • {unreadCount} הודעות שלא נקראו בעמוד זה
                </span>
              )}
            </p>
          </div>

          <button
            type="button"
            onClick={() => void refetch()}
            className="rounded-lg border text-white px-4 py-2 hover:bg-gray-100"
          >
            רענן
          </button>
        </div>

        {/* Empty inbox */}
        {sortedThreads.length === 0 ? (
          <div className="rounded-xl border p-10 text-center">
            <h2 className="text-lg font-semibold">
              {total === 0 ? "אין הודעות פרטיות" : "אין שיחות בעמוד זה"}
            </h2>

            <p className="mt-2 text-gray-500">
              {total === 0
                ? "השיחות הפרטיות שלך יופיעו כאן."
                : "נסה לעבור לעמוד אחר."}
            </p>
          </div>
        ) : (
          <div className="overflow-hidden flex flex-col gap-2 border">
            {sortedThreads.map((thread) => {
              const unread = thread.unread_count > 0;

              const title = thread.title?.trim() || `שיחה #${thread.id}`;

              return (
                <section
                  key={thread.id}
                  className={`
                  flex  gap-6
                   p-4
                  transition-colors
                  last:border-b-0
                  relative
                  text-white
                  rounded
                  bg-neutral-600
                `}
                >
                  <button
                    type="button"
                    title="Delete Thread"
                    aria-label="Delete Thread"
                    onClick={async () => {
                      await deleteThread(thread.id);
                    }}
                    className="border-0 z-2 absolute left-2 top-2 bg-transparent"
                  >
                    <img
                      className=" w-4 h-4"
                      src={`${baseUrl}delete.png`}
                      alt=""
                    />
                  </button>

                  {/* Avatar */}
                  <div className="flex max-w-18 sm:max-w-30 wrap-break-word h-full items-center gap-2 mt-2 flex-col">
                    <p className="text-center">אל: {thread.recipient_name}</p>
                    <a
                      title="Go to Profile"
                      href={`/users/${thread.recipient_id}/threads`}
                    >
                      {GetAvatar({
                        name: thread.recipient_name ?? "",
                        image: thread.recipient_image,
                        size: 30,
                      })}
                    </a>
                    <p className="text-center">מאת: {thread.created_by_name}</p>
                    <a
                      title="Go to Profile"
                      href={`/users/${thread.created_by}/threads`}
                    >
                      {GetAvatar({
                        name: thread.created_by_name ?? "",
                        image: thread.created_by_image,
                        size: 30,
                      })}
                    </a>
                  </div>
                  {/* Conversation details */}
                  <div className="min-w-0 flex-1 flex-col flex justify-between">
                    <div className="flex items-center mb-4">
                      <h2
                        className={`
                        break-all min-w-0 pl-4 text-lg
                        ${unread ? "font-bold" : "font-medium"}
                      `}
                      >
                        <Link to={`/private/${thread.id}`}> {title}</Link>
                      </h2>

                      {/* Unread badge */}
                      {unread && (
                        <span
                          className="
                          rounded-full bg-blue-600
                          px-2 py-0.5
                          text-xs font-semibold text-white
                        "
                        >
                          {thread.unread_count}
                        </span>
                      )}
                    </div>

                    {/* Latest message */}

                    <Link
                      to={`/private/${thread.id}`}
                      className={`
      
                      mt-1 break-all text-sm
                       text-gray-100
                       mb-2
                    `}
                    >
                      הודעה אחרונה:
                      <HtmlContent
                        html={truncateHtml(thread?.last_message_content ?? "")}
                      />
                    </Link>

                    {/* Date */}
                    <div className="shrink-0 text-center  text-xs text-gray-300">
                      {formatDateFull(
                        thread.last_message_at ?? thread.created_at,
                      )}
                    </div>
                  </div>
                </section>
              );
            })}
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex h-fit items-center justify-between border-b  border-white/15 ">
            <Pagination
              total={total}
              currentPage={page}
              onPageChange={changePage}
            />
          </div>
        )}
      </main>
    </>
  );
}
