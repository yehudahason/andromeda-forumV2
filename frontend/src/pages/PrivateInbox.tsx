import { Link, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { formatDateFull } from "../utils/formatDateFull";
import { getPrivateThreads } from "../fetchMethods/privateMessagesEndpoints/getPrivateThreads";
import Pagination from "../components/Paginatiom";
import { GetAvatar } from "../utils/GetAvatar";
import { deletePrivateThread } from "../fetchMethods/privateMessagesEndpoints/deletePrivateThread";
import { deleteAllPrivateThreads } from "../fetchMethods/privateMessagesEndpoints/deleteAllPrivateThreads";
import { useUserStore } from "../stores/userStore";

function messagePreview(html: string): string {
  const template = document.createElement("template");
  template.innerHTML = html;
  template.content.querySelectorAll("script, style").forEach((node) => node.remove());
  template.content.querySelectorAll("br, p, div, li").forEach((node) => node.after(" "));
  return (template.content.textContent ?? "").replace(/\s+/g, " ").trim();
}

export default function PrivateInbox() {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const userId = useUserStore((state) => state.user?.id);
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
  const threads = data?.threads ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.ceil(total / (data?.per_page ?? 14));
  const unreadCount = threads.reduce((sum, thread) => sum + thread.unread_count, 0);

  function changePage(newPage: number) {
    if (newPage < 1 || newPage > totalPages) return;

    setSearchParams({ page: String(newPage) });
  }
  const pagination = totalPages > 1 && (
    <Pagination total={total} currentPage={page} onPageChange={changePage} />
  );

  return (
    <section dir="rtl" className="mx-auto min-h-[80vh] max-w-4xl px-4 py-8 sm:px-6 sm:py-12">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-primary">דואר נכנס</h1>
          {data && !isError && (
            <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-sm text-muted">
              <span>{total} שיחות</span>
              {unreadCount > 0 && (
                <span className="font-medium text-accent">
                  {unreadCount} הודעות שלא נקראו בעמוד זה
                </span>
              )}
            </p>
          )}
        </div>

        {data && !isError && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void refetch()}
              className="cursor-pointer rounded-lg border border-line bg-content px-3 py-2 text-sm font-medium text-primary hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-accent"
            >
              רענן
            </button>
            {total > 0 && (
              <button
                type="button"
                onClick={deleteAllThreads}
                className="cursor-pointer rounded-lg border border-danger-line px-3 py-2 text-sm font-medium text-danger hover:bg-danger-soft focus-visible:outline-2 focus-visible:outline-danger"
              >
                מחק את כל השיחות
              </button>
            )}
          </div>
        )}
      </header>

      {isPending && (
        <p role="status" className="rounded-xl border border-line bg-content p-8 text-center text-subtle">
          טוען הודעות פרטיות...
        </p>
      )}

      {isError && (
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

      {data && !isError && (
        <div className="overflow-hidden rounded-xl border border-line bg-content [&_nav>div:last-child]:flex-wrap [&_nav>div:last-child]:justify-center">
          {pagination && <div className="border-b border-line">{pagination}</div>}
          {threads.length === 0 ? (
            <p className="p-10 text-center text-subtle">
              {total === 0 ? "אין הודעות פרטיות." : "אין שיחות בעמוד זה."}
            </p>
          ) : (
            <ul className="divide-y divide-line">
              {threads.map((thread) => {
                const unread = thread.unread_count > 0;
                const isRecipient = thread.recipient_id === userId;
                const participantId = isRecipient ? thread.created_by : thread.recipient_id;
                const participantName =
                  (isRecipient ? thread.created_by_name : thread.recipient_name) || "משתמש לא זמין";
                const participantImage = isRecipient ? thread.created_by_image : thread.recipient_image;
                const avatar = <GetAvatar name={participantName} image={participantImage} size={40} />;
                const title = thread.title?.trim() || `שיחה #${thread.id}`;
                const latestActivity = thread.last_message_at ?? thread.created_at;
                const preview = messagePreview(thread.last_message_content ?? "");

                return (
                  <li
                    key={thread.id}
                    className={`grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3 px-3 py-4 sm:gap-4 sm:px-5 ${unread ? "bg-inset" : ""}`}
                  >
                    {participantId ? (
                      <Link
                        to={`/users/${participantId}/threads`}
                        aria-label={`הפרופיל של ${participantName}`}
                        className="rounded-full focus-visible:outline-2 focus-visible:outline-accent"
                      >
                        {avatar}
                      </Link>
                    ) : avatar}

                    <Link
                      to={`/private/${thread.id}`}
                      className="min-w-0 rounded-md focus-visible:outline-2 focus-visible:outline-accent"
                    >
                      <span className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                        <bdi className={`text-right wrap-anywhere hover:text-accent ${unread ? "font-bold" : "font-semibold"} text-primary`}>
                          {title}
                        </bdi>
                        {unread && (
                          <span className="rounded-full bg-action px-2 py-0.5 text-xs font-bold text-on-action tabular-nums">
                            {thread.unread_count}
                            <span className="sr-only"> הודעות שלא נקראו</span>
                          </span>
                        )}
                      </span>
                      <span className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-xs text-subtle">
                        <bdi className="wrap-anywhere">{participantName}</bdi>
                        {thread.message_count !== undefined && (
                          <span className="whitespace-nowrap tabular-nums">
                            {thread.message_count} {thread.message_count === 1 ? "הודעה" : "הודעות"}
                          </span>
                        )}
                        <time dateTime={latestActivity} dir="ltr">{formatDateFull(latestActivity)}</time>
                      </span>
                      {preview && (
                        <bdi className="mt-2 line-clamp-2 text-right text-sm wrap-anywhere text-muted">
                          {preview}
                        </bdi>
                      )}
                    </Link>

                    <button
                      type="button"
                      title="מחק שיחה"
                      aria-label={`מחק שיחה: ${title}`}
                      onClick={() => void deleteThread(thread.id)}
                      className="grid size-9 cursor-pointer place-items-center rounded-lg hover:bg-danger-soft focus-visible:outline-2 focus-visible:outline-danger"
                    >
                      <img className="theme-icon size-4 object-contain" src={`${baseUrl}delete.png`} alt="" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {pagination && <div className="border-t border-line">{pagination}</div>}
        </div>
      )}
    </section>
  );
}
