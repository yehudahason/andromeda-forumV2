import { canEditContent } from "../utils/contentPermissions";
import { useState, useRef, useEffect } from "react";
import Pagination from "./Paginatiom";
import { formatDateFull } from "../utils/formatDateFull";
import { Link, useNavigate } from "react-router-dom";
import { GetAvatar } from "../utils/GetAvatar";
import type { ReplyType } from "../types";
import type { ThreadDetails } from "../types";
import { deleteReply } from "../fetchMethods/deleteReply";
import { useQueryClient } from "@tanstack/react-query";
import FollowButton from "./FollowButton";
import HtmlContent from "./HtmlContent";
import { useUserStore } from "../stores/userStore";

type RepliesProp = {
  replies: ReplyType[];
  current: string;
  forum: string;
  tid: string;
  total: number;
  tdetails: ThreadDetails | null;
};

export default function Replies({
  tid,
  forum,
  total,
  replies,
  current,
  tdetails,
}: RepliesProp) {
  const navigate = useNavigate();
  const [currentPage, setCurrenpage] = useState(+current);
  const baseUrl = import.meta.env.BASE_URL;
  const queryClient = useQueryClient();
  const { user } = useUserStore();
  function handlePage(page: number) {
    setCurrenpage(page);
    navigate(`/forum/${forum}/${tid}/?tpage=${page}`);
    scrollToTop();
  }

  const [isDeleting, setIsDeleting] = useState<boolean>(false);
  const deleteController = useRef<AbortController | null>(null);

  async function handleDeleteReply(id: string) {
    if (!id) return;

    // Abort previous delete request if still running
    deleteController.current?.abort();

    const controller = new AbortController();
    deleteController.current = controller;
    setIsDeleting(true);

    try {
      await deleteReply(id, controller.signal);

      await queryClient.invalidateQueries({
        queryKey: ["replies"],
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
    <ul className="w-full flex flex-col gap-8">
      {/* Header */}
      {replies && tdetails && (
        <>
          <li className="flex h-fit items-center justify-between  border-b border-line ">
            <Pagination
              total={total}
              currentPage={currentPage}
              onPageChange={handlePage}
            />
          </li>
          {currentPage === 1 && (
            <li
              key={tdetails.id}
              dir="rtl"
              className=" rounded-md bg-content sm:px-7 p-1 py-5 text-primary"
            >
              {/* Header */}

              <div className="w-full flex flex-col gap-4">
                <div className="flex  justify-center sm:pr-4  pr-2 sm:gap-8 gap-2">
                  <div className="flex  flex-col gap-1 justify-center items-center">
                    <span className="sm:w-30 w-20 text-center font-medium flex gap-2">
                      <p className="w-full">{tdetails.author.name}</p>
                    </span>
                    <span className="">
                      <a
                        title="Go to Profile"
                        href={`/users/${tdetails.author.id}/threads`}
                      >
                        {GetAvatar({
                          name: tdetails.author.name,
                          image: tdetails.author.image,
                          size: 56,
                        })}
                      </a>
                    </span>

                    <span className="flex items-center gap-1 text-sm">
                      <span>{tdetails.author.replies_count} 💬</span>
                    </span>
                  </div>
                  <div className="min-w-0 flex-1 flex flex-col justify-center">
                    <HtmlContent html={tdetails.content} />
                    {tdetails.editor_name && (
                      <p className="mt-3 text-sm text-muted" dir="rtl">
                        נערך על ידי <bdi>{tdetails.editor_name}</bdi>
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex sm:flex-row flex-col pt-2 border-t border-t-line gap-2 sm:gap-4 items-center justify-between">
                  <div className=" sm:mr-auto mx-auto flex  gap-4  flex-wrap">
                    <span className="flex flex-wrap gap-2">
                      <p>{formatDateFull(tdetails.created_at)}</p>
                    </span>
                  </div>

                  <div className="flex xl:gap-3  gap-2 whitespace-nowrap justify-center items-center">
                    {user?.id !== tdetails.author.id && (
                      <Link
                        className="text-primary sm:p-2 py-0 px-1 rounded-lg bg-surface-muted"
                        title="thread"
                        to={`/privatethread/${tdetails.author.id}`}
                      >
                        הודעה פרטית
                      </Link>
                    )}
                    {canEditContent(user, tdetails.author.id) && (
                      <Link
                        to={`/editThread/${forum}/${tdetails.id}`}
                        aria-label="עריכה"
                      >
                        <img
                          className="w-6 theme-icon"
                          src={`${baseUrl}edit.png`}
                          alt=""
                        />
                      </Link>
                    )}
                    <button className="py-2 px-4 bg-none rounded-lg">
                      שתף
                    </button>
                    {/*Follow button */}
                    {tid && <FollowButton threadID={Number(tid)} />}
                  </div>
                </div>
              </div>
            </li>
          )}
        </>
      )}

      {replies.map((reply) => (
        <li
          key={reply.id}
          id={reply.id}
          dir="rtl"
          className="relative rounded-md bg-content sm:px-5 p-1 py-4 text-primary"
        >
          {/* Header */}
          {user?.role === "admin" && (
            <button
              disabled={isDeleting}
              title="מחק תגובה"
              onClick={() => handleDeleteReply(reply.id)}
              className="absolute top-1 left-3 cursor-pointer"
            >
              <img
                className="theme-icon w-3 h-3.5"
                src={`${baseUrl}delete.png`}
                alt=""
              />
            </button>
          )}

          <a
            href={`${baseUrl}forum/${forum}/${tid}/?tpage=${currentPage}#${reply.id}`}
            title="קישור לתגובה"
            className="absolute w-4 h-4 text-accent top-1 right-3 cursor-pointer"
          >
            #
          </a>

          <div className="w-full flex sm:gap-8 gap-4 min-w-0">
            <div className="flex sm:w-30 w-12 shrink-0 flex-col justify-start pt-6 gap-6 items-center">
              <span className="text-center">{reply.author.name}</span>
              <a
                title="Go to Profile"
                href={`/users/${reply.author.id}/threads`}
              >
                {GetAvatar({
                  name: reply.author.name,
                  image: reply.author.image,
                  size: 50,
                })}
              </a>
              <span className="flex items-center gap-1 text-sm">
                {reply.author.replies_count}
                <span>💬</span>
              </span>
            </div>

            <div className="flex flex-col justify-between flex-1 min-w-0">
              <p className="w-full text-right text-sm text-muted">
                {formatDateFull(reply.created_at)}
              </p>

              <div className=" min-w-0 break-all">
                <h2 className="mb-2 text-lg font-medium">
                  Re:{reply.title.slice(0, 30)}
                </h2>

                <HtmlContent html={reply.post} />
                {reply.editor_name && (
                  <p className="mt-3 break-words text-sm text-muted" dir="rtl">
                    נערך על ידי <bdi>{reply.editor_name}</bdi>
                  </p>
                )}
              </div>

              {/* Footer */}
              <div className="mt-4 w-full border-t pt-4 border-t-line flex items-center justify-between">
                <div className="flex items-center sm:gap-8 gap-2">
                  {/* Quote */}
                  <Link
                    to={`/citeReply/${forum}/${tid}/${reply.id}?name=${encodeURIComponent(reply.author.name)}`}
                    className="flex items-center gap-2 text-sm"
                  >
                    <span>ציטוט</span>
                    <span className="flex h-9 w-9 items-center justify-center rounded bg-content text-primary">
                      ✓
                    </span>
                  </Link>

                  {user?.id !== reply.author.id && (
                    <Link
                      className="text-primary  text-center sm:p-2 py-0 px-1 rounded-lg bg-surface-muted"
                      title="thread"
                      to={`/privatethread/${reply.author.id}`}
                    >
                      הודעה פרטית
                    </Link>
                  )}
                  {canEditContent(user, reply.author.id) && (
                    <Link
                      to={`/editReply/${forum}/${tid}/${reply.id}`}
                      aria-label="עריכה"
                    >
                      <img
                        className="theme-icon"
                        src={`${baseUrl}edit.png`}
                        alt=""
                      />
                    </Link>
                  )}
                </div>
                {/* Like */}
                <button
                  type="button"
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-muted text-2xl text-primary"
                >
                  ♥
                </button>
              </div>
            </div>
          </div>
        </li>
      ))}
      <li className="flex h-fit items-center justify-between border-b border-line ">
        <Pagination
          total={total}
          currentPage={currentPage}
          onPageChange={handlePage}
        />
      </li>
    </ul>
  );
}
