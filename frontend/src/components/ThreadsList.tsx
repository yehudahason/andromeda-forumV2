import { useState } from "react";
import Pagination from "./Paginatiom";
import { formatDate } from "../utils/formatDate";
import { useNavigate } from "react-router-dom";
import { deleteThread } from "../fetchMethods/deleteThread";
import { setThreadSticky } from "../fetchMethods/setThreadSticky";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useUserStore } from "../stores/userStore";
import type { ThreadType } from "../types";
import { useRef, useEffect } from "react";
type ThreadListProps = {
  threads: ThreadType[];
  current: string;
  forum: string;
  total: number;
};

export default function ThreadsList({
  forum,
  threads,
  current,
  total,
}: ThreadListProps) {
  const baseUrl = import.meta.env.BASE_URL;
  const navigate = useNavigate();
  const [currentPage, setCurrenpage] = useState(+current);
  const queryClient = useQueryClient();
  const [isDeleting, setIsDeleting] = useState(false);
  const role = useUserStore((state) => state.user?.role);
  const canSetSticky = role === "admin" || role === "moderator";
  const stickyMutation = useMutation({
    mutationFn: ({ id, sticky }: { id: number; sticky: boolean }) =>
      setThreadSticky(id, sticky),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["threads", forum] }),
  });

  function handlePage(page: number) {
    setCurrenpage(page);
    navigate(`/forum/${forum}/?page=${page}`);
    scrollToTop();
  }

  const deleteController = useRef<AbortController | null>(null);

  async function handleDeleteThread(id: number) {
    if (!id) return;

    // Abort previous delete request if still running
    deleteController.current?.abort();

    const controller = new AbortController();
    deleteController.current = controller;
    setIsDeleting(true);

    try {
      await deleteThread(id, controller.signal);

      await queryClient.invalidateQueries({
        queryKey: ["threads"],
      });
    } catch (e) {
      if (e instanceof Error && e.name === "AbortError") {
        console.log("Delete request aborted");
        return;
      }

      console.log(e);
    } finally {
      if (deleteController.current === controller) {
        deleteController.current = null;
        setIsDeleting(false);
      }
    }
  }

  const scrollToTop = () => {
    window.scrollTo(0, 0);
  };
  useEffect(() => {
    return () => {
      deleteController.current?.abort();
    };
  }, []);
  return (
    <>
      <div className="flex h-fit items-center justify-between border-b mb-4 border-line ">
        <Pagination
          total={total}
          currentPage={currentPage}
          onPageChange={handlePage}
        />
      </div>
      {stickyMutation.isError && (
        <p role="alert" dir="rtl" className="mb-3 text-danger">
          עדכון ההצמדה נכשל. {stickyMutation.error.message}
        </p>
      )}
      {stickyMutation.isSuccess && (
        <p role="status" dir="rtl" className="mb-3 text-muted">
          {stickyMutation.variables.sticky ? "הנושא הוצמד לראש הפורום." : "הצמדת הנושא בוטלה."}
        </p>
      )}
      <ul className="w-full overflow-hidden rounded-md bg-content text-primary">
        {/* Header */}
        <li className="flex h-fit items-center justify-between border-b border-line "></li>

        {threads.map((thread) => (
          <li
            key={thread.id}
            dir="rtl"
            className="relative grid min-h-[120px] p-4 gap-4 grid-cols-1 sm:grid-cols-[4fr_2fr] items-center border-b 
           border-line  last:border-b-0"
          >
            <button
              disabled={isDeleting}
              title="מחק אשכול"
              onClick={() => {
                const confirmed = confirm(
                  "Are you sure to delete this Thread?",
                );
                if (confirmed) handleDeleteThread(thread.id);
              }}
              className="absolute top-1 left-3 cursor-pointer"
            >
              <img className="theme-icon w-3 h-3.5" src={`${baseUrl}delete.png`} alt="" />
            </button>
            {/* Forum */}
            <div className="flex min-w-0 items-center sm:gap-1 gap-3 text-right">
              <a
                href={`/forum/${thread.forum_id}/${thread.id}`}
                className="ml-4"
              >
                <img
                  title="יש הודעות חדשות"
                  className={`theme-icon ${thread.unread ? "block" : "hidden"}`}
                  src={`${baseUrl}notifications_unread.png`}
                  alt=""
                />{" "}
                <img
                  title="אין הודעות חדשות"
                  className={`theme-icon ${thread.unread ? "hidden" : "block"}`}
                  src={`${baseUrl}notifications.png`}
                  alt=""
                />
              </a>

              {/* Text */}
              <div className="min-w-0 flex flex-col gap-3">
                {(thread.sticky || canSetSticky) && (
                  <div className="flex flex-wrap items-center gap-2">
                    {thread.sticky && (
                      <span
                        role="img"
                        aria-label="מוצמד"
                        title="מוצמד"
                        className="inline-flex size-7 items-center justify-center rounded-full bg-accent-soft text-sm"
                      >
                        📌
                      </span>
                    )}
                    {canSetSticky && (
                      <button
                        type="button"
                        disabled={stickyMutation.isPending}
                        className="rounded border border-line px-2 py-1 text-xs text-accent hover:bg-surface-hover disabled:opacity-50"
                        onClick={() => stickyMutation.mutate({ id: thread.id, sticky: !thread.sticky })}
                      >
                        {thread.sticky ? "בטל הצמדה" : "הצמד נושא"}
                      </button>
                    )}
                  </div>
                )}
                <a
                  title="Go to Thread"
                  href={`/forum/${thread.forum_id}/${thread.id}`}
                  className="block flex-1 break-all  text-[20px] font-medium text-accent hover:underline"
                >
                  {thread.title}
                </a>

                <p className="hidden  truncate text-[16px] text-primary sm:flex gap-2">
                  <span>נפתח על ידי -</span>
                  <a
                    title="Go to Profile"
                    className="text-accent"
                    href={`/users/${thread.author_id}/threads`}
                  >
                    {thread.author}
                  </a>
                  <span>{formatDate(thread.created_at)}</span>
                </p>
              </div>
            </div>

            {/* Messages */}
            <div className="flex gap-2 items-center justify-between">
              <div className="sm:text-center gap-2 items-center justify-items-center flex sm:flex-col text-right sm:px-1">
                <div className="sm:block flex gap-1">
                  <p className="text-sm break-all text-center text-muted">
                    {thread.messages_count.toLocaleString()}
                  </p>

                  <p className="text-sm text-center text-primary font-medium">
                    הודעות
                  </p>
                </div>
                <div className="sm:block flex gap-1">
                  <p className="text-sm  text-muted break-all text-center">
                    {thread.views}
                  </p>

                  <p className="text-sm text-center text-primary font-medium">
                    צפיות
                  </p>
                </div>
              </div>

              {/* Last post */}
              <div className="min-w-0 text-right sm:px-2">
                <div className="flex flex-col justify-center sm:items-end items-center gap-1 sm:gap-3">
                  {thread.last_post_date && (
                    <a
                      title="Go to Thread"
                      href={`/forum/${thread.forum_id}/${thread.id}`}
                      className="text-sm mt-1 text-primary"
                    >
                      תגובה אחרונה ב {formatDate(thread.last_post_date)}
                    </a>
                  )}
                  {thread.last_post_author && (
                    <>
                      <a
                        title="Go to Profie"
                        href={`/users/${thread.last_post_author_id}/threads`}
                        className="text-sm text-accent"
                      >
                        {thread.last_post_author}
                      </a>
                    </>
                  )}
                </div>
              </div>
            </div>
          </li>
        ))}
      </ul>
      <div className="flex h-fit items-center justify-between border-b border-line ">
        <Pagination
          total={total}
          currentPage={currentPage}
          onPageChange={handlePage}
        />
      </div>
    </>
  );
}
