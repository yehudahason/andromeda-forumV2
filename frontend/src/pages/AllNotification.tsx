import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { getNotifications } from "../fetchMethods/privateMessagesEndpoints/notificationFuncs";
import Pagination from "../components/Paginatiom";
import NotificationEmailSettings from "../components/NotificationEmailSettings";
import { formatDate } from "../utils/formatDate";

export default function AllNotification() {
  const [searchParams, setSearchParams] = useSearchParams();

  // Read page from URL.
  const rawPage = Number(searchParams.get("page") ?? "1");

  const page = Number.isSafeInteger(rawPage) && rawPage > 0 ? rawPage : 1;
  const { data, isPending, isError, error, refetch } = useQuery({
    queryKey: ["notifications", page],
    queryFn: ({ signal }) => getNotifications(page, signal),
    refetchInterval: 10 * 60 * 1000,
  });

  const notifications = data?.notifications ?? [];
  const total = data?.total ?? 0;

  const totalPages = data?.total_pages ?? 1;

  function changePage(newPage: number) {
    if (newPage < 1 || newPage > totalPages) return;

    setSearchParams({ page: String(newPage) });
  }
  const pagination = !isError && totalPages > 1 && (
    <Pagination total={total} currentPage={page} onPageChange={changePage} />
  );
  const baseUrl = import.meta.env.BASE_URL;

  return (
    <section dir="rtl" className="mx-auto min-h-[80vh] max-w-4xl px-4 py-8 sm:px-6 sm:py-12">
      <h1 className="mb-6 text-3xl font-bold text-primary">כל ההתראות</h1>
      <NotificationEmailSettings />
      {isPending && (
        <p role="status" className="rounded-xl border border-line bg-content p-8 text-center text-subtle">
          טוען התראות...
        </p>
      )}
      {isError && (
        <div className="rounded-xl border border-danger-line bg-danger-soft p-5">
          <p role="alert" className="text-danger">
            שגיאה בטעינת ההתראות: {error.message}
          </p>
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
          {notifications.length === 0 ? (
            <p className="p-10 text-center text-subtle">אין התראות להצגה.</p>
          ) : (
            <ul className="divide-y divide-line">
              {notifications.map((item) => {
                const isReply = item.type === "thread_reply";
                const title = isReply ? "תגובה בדיון" : "הודעה פרטית";
                const actorName = item.actor_name || "משתמש לא זמין";
                const detail = isReply && item.thread_title
                  ? `${actorName} · ${item.thread_title}`
                  : actorName;

                return (
                  <li key={item.id}>
                    <Link
                      reloadDocument
                      to={`/notification/${item.id}`}
                      className={`grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-x-3 gap-y-1 px-3 py-4 transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent sm:grid-cols-[auto_minmax(0,1fr)_auto_auto] sm:items-center sm:gap-x-4 sm:px-5 ${item.is_read ? "" : "bg-inset"}`}
                    >
                      <span className={`row-span-2 grid size-10 shrink-0 place-items-center rounded-xl sm:row-span-1 ${isReply ? "bg-accent-soft" : "bg-warning-soft"}`}>
                        <img
                          className="theme-icon size-5 object-contain"
                          src={`${baseUrl}${isReply ? "notifications.png" : "pm.png"}`}
                          alt=""
                        />
                      </span>
                      <span className="min-w-0">
                        <span className={`block text-sm text-primary ${item.is_read ? "font-medium" : "font-bold"}`}>
                          {title}
                        </span>
                        <bdi className="mt-0.5 block text-right text-sm wrap-anywhere text-muted">
                          {detail}
                        </bdi>
                      </span>
                      <time
                        dateTime={item.created_at}
                        dir="ltr"
                        className="col-start-2 row-start-2 text-xs whitespace-nowrap text-subtle sm:col-start-3 sm:row-start-1"
                      >
                        {formatDate(item.created_at)}
                      </time>
                      <span className="col-start-3 row-start-1 flex h-5 w-3 items-center justify-center sm:col-start-4">
                        {!item.is_read && (
                          <>
                            <span aria-hidden="true" className="size-2 rounded-full bg-action" />
                            <span className="sr-only">לא נקראה</span>
                          </>
                        )}
                      </span>
                    </Link>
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
