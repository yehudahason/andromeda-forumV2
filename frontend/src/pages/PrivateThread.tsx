import { canEditContent } from "../utils/contentPermissions";
import {
  useLocation,
  Link,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  deletePrivateMessage,
  getPrivateThread,
} from "../fetchMethods/privateMessagesEndpoints";
import HtmlContent from "../components/HtmlContent";
// import { useEffect } from "react";
import Pagination from "../components/Paginatiom";
import { GetAvatar } from "../utils/GetAvatar";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { formatDateFull } from "../utils/formatDateFull";
import { markPrivateThreadRead } from "../fetchMethods/privateMessagesEndpoints";
import { useUserStore } from "../stores/userStore";
import type { EditPrivateMessageProps } from "./EditPrivateMessage";
import EditPrivateMessage from "./EditPrivateMessage";
import FollowPrivateButton from "../components/FollowPrivateButton";
import type { CitePrivateMessageProps } from "./CitePrivateMessage";
import CitePrivateMessage from "./CitePrivateMessage";

export default function PrivateThread() {
  const location = useLocation();
  const navigate = useNavigate();
  const user = useUserStore((state) => state.user);
  const { tid } = useParams<{ tid: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const baseUrl = import.meta.env.BASE_URL;
  const threadID = Number(tid);
  const queryClient = useQueryClient();
  const rawPage = Number(searchParams.get("page") ?? 1);
  const page = Number.isSafeInteger(rawPage) && rawPage > 0 ? rawPage : 1;

  const validThreadID = Number.isSafeInteger(threadID) && threadID > 0;

  const [showEdit, setShowEdit] = useState<EditPrivateMessageProps | null>(
    null,
  );
  const [showCite, setShowCite] = useState<CitePrivateMessageProps | null>(
    null,
  );
  const { data, isLoading, isError, error, isFetching, refetch } = useQuery({
    queryKey: ["privateMessages", threadID, page],
    queryFn: ({ signal }) => getPrivateThread(threadID, page, signal),
    enabled: validThreadID,
  });
  async function deleteMsg(id: number) {
    try {
      const result = await deletePrivateMessage(id);

      if (result.thread_deleted) {
        await queryClient.invalidateQueries({
          queryKey: ["privateThreads"],
        });

        navigate("/inbox", { replace: true });
        return;
      }

      const response = await refetch();

      if (!response.isSuccess || !response.data) return;

      const newTotalPages = Math.max(
        1,
        Math.ceil(response.data.total / response.data.per_page),
      );

      if (page > newTotalPages) {
        setSearchParams((prev) => {
          const next = new URLSearchParams(prev);
          next.set("page", String(newTotalPages));
          return next;
        });
      }
    } catch (error) {
      console.error("Failed to delete message:", error);
    }
  }
  //Scroll to id
  useEffect(() => {
    if (showCite || showEdit || !data?.messages.length || !location.hash)
      return;

    const id = decodeURIComponent(location.hash.slice(1));

    const element = document.getElementById(id);

    if (element) {
      element.scrollIntoView({
        // behavior: "smooth",
        block: "center",
      });
    }
  }, [data, location.hash, showCite, showEdit]);
  useEffect(() => {
    if (!data || !threadID) return;
    console.log(data);

    markPrivateThreadRead(threadID);
  }, [threadID, data]);
  const total = data?.total ?? 1;
  // Calculate total pages
  const totalPages = data ? Math.ceil(data.total / data.per_page) : 0;

  function changePage(newPage: number) {
    if (newPage < 1 || (totalPages > 0 && newPage > totalPages)) {
      return;
    }

    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set("page", String(newPage));
      return next;
    });
  }

  if (!validThreadID) {
    return <div>מזהה שיחה לא תקין</div>;
  }

  if (isLoading) {
    return <div>טוען הודעות...</div>;
  }

  if (isError) {
    return (
      <div className="text-danger">
        {error instanceof Error ? error.message : "שגיאה בטעינת ההודעות"}
      </div>
    );
  }
  //Edit Mode
  if (showEdit) {
    return <EditPrivateMessage {...showEdit} setShowEdit={setShowEdit} />;
  }
  //Quote Mode
  if (showCite) {
    return <CitePrivateMessage {...showCite} setShowCite={setShowCite} />;
  }
  return (
    <div
      dir="rtl"
      className="mx-auto  text-primary flex w-full max-w-7xl flex-col gap-4 p-4"
    >
      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex h-fit  items-center justify-between border-b mb-4 border-line ">
          <Pagination
            total={total}
            currentPage={page}
            onPageChange={changePage}
          />
        </div>
      )}

      {isFetching && <p className="text-sm text-subtle">מעדכן הודעות...</p>}

      {/* Messages */}
      <div className="flex flex-col gap-4 text-primary">
        <a className="text-primary" href="/inbox">
          Inbox
        </a>
        {data?.messages.length === 0 ? (
          <p className="text-center text-subtle">אין הודעות להצגה</p>
        ) : (
          <>
            {data?.messages.map((message, index) => (
              <div
                id={String(message.id)}
                key={message.id}
                className={`flex relative bg-content gap-4 rounded-lg border border-line   p-2`}
              >
                {message.sender_id === user?.id && (
                  <>
                    {/* Delete Botton */}
                    <button
                      type="button"
                      title={`${index === 0 ? "Delete Thread" : "Delete Message"}`}
                      aria-label="Delete Message"
                      onClick={() => {
                        if (index === 0) {
                          const ok = confirm("Delete  private thread?");
                          if (ok) deleteMsg(message.id);
                        } else {
                          deleteMsg(message.id);
                        }
                      }}
                      className="border-0 z-2 absolute left-2 top-2 bg-transparent"
                    >
                      <img
                        className="theme-icon  w-4 h-4"
                        src={`${baseUrl}delete.png`}
                        alt=""
                      />
                    </button>
                  </>
                )}

                <div className="mb-2 flex sm:max-w-24 sm:min-w-22 max-w-12 flex-col items-center justify-center gap-3 py-4 pr-1">
                  <h4 className="text-center sm:whitespace-nowrap  break-word ">
                    {message.sender_name}
                  </h4>
                  <a
                    title="Go to Profile"
                    href={`/users/${message.sender_id}/threads`}
                  >
                    {GetAvatar({
                      name: message.sender_name,
                      image: message.sender_image,
                      size: 36,
                    })}
                  </a>
                </div>
                <div className="relative min-w-0 justify-between flex w-full flex-col gap-2    ">
                  <div
                    className={
                      index === 0 ? "flex visible flex-col gap-0" : "invisible"
                    }
                  >
                    <p className="text-center text-muted">
                      {formatDateFull(message.created_at)}
                    </p>
                    <h2 className="w-full  -mt-2 text-xl font-bold break-all">
                      {data?.messages[0]?.thread_title}
                    </h2>
                  </div>

                  <HtmlContent html={message.content} />

                  {index === 0 && (
                    <div className="border-t border-t-line pt-2 flex gap-2 justify-between  ">
                      <div className="flex justify-center items-center gap-6 ">
                        <button
                          onClick={() =>
                            setShowCite({
                              name: message.sender_name,
                              t: threadID,
                              content: message.content,
                            })
                          }
                          title="Quote Message"
                          className="cursor-pointer flex justify-center items-center bg-transparent border-0 z-2 right-40"
                        >
                          <div className="flex justify-center items-center gap-2">
                            <span>ציטוט</span>
                            <span className="p-1 px-2 rounded bg-surface-muted">
                              ✓
                            </span>
                          </div>
                        </button>
                        {/* Edit link */}

                        {canEditContent(user, message.sender_id) && (
                          <button
                            onClick={() =>
                              setShowEdit({
                                t: threadID,
                                id: message.id,
                                content: message.content,
                                page: page,
                              })
                            }
                            title="Edit Message"
                            className="cursor-pointer  border-0 z-2  left-3 bottom-3 bg-transparent"
                          >
                            <img
                              className="theme-icon  w-6 h-6"
                              src={`${baseUrl}edit.png`}
                              alt=""
                            />
                          </button>
                        )}
                      </div>
                      {page === 1 && (
                        <FollowPrivateButton
                          threadID={message.thread_id}
                          isFollowing={data.is_following}
                        />
                      )}
                    </div>
                  )}

                  {index !== 0 && (
                    <div className="flex flex-col gap-2">
                      <div className="flex pt-2 border-t border-t-line items-center  sm:gap-5 gap-2">
                        <button
                          onClick={() =>
                            setShowCite({
                              name: message.sender_name,
                              t: threadID,
                              content: message.content,
                            })
                          }
                          title="Quote Message"
                          className="cursor-pointer flex justify-center items-center bg-transparent border-0 z-2 right-40"
                        >
                          <div className="flex justify-center items-center gap-2">
                            <span>ציטוט</span>
                            <span className="sm:p-1 sm:px-2 px-1 py-0.5 rounded bg-surface-muted">
                              ✓
                            </span>
                          </div>
                        </button>
                        {/* Edit link */}

                        {canEditContent(user, message.sender_id) && (
                          <button
                            onClick={() =>
                              setShowEdit({
                                t: threadID,
                                id: message.id,
                                content: message.content,
                                page: page,
                              })
                            }
                            title="Edit Message"
                            className="cursor-pointer  border-0 z-2  left-3 bottom-3 bg-transparent"
                          >
                            <img
                              className="theme-icon  w-6 h-6"
                              src={`${baseUrl}edit.png`}
                              alt=""
                            />
                          </button>
                        )}
                      </div>
                      <p className="flex justify-center   text-center text-muted">
                        {formatDateFull(message.created_at)}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </>
        )}
      </div>

      <Link
        className="theme-action w-fit px-2 py-1 rounded"
        to={`/privatemessage/${tid}`}
      >
        {" "}
        שלח תגובה
      </Link>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex h-fit  items-center justify-between border-b mb-4 border-line ">
          <Pagination
            total={total}
            currentPage={page}
            onPageChange={changePage}
          />
        </div>
      )}
    </div>
  );
}
