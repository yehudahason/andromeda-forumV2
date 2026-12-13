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

  return (
    <section dir="rtl" className="mx-auto flex min-h-[80vh] max-w-7xl flex-col px-4 py-6">
      <h1 className="py-4 text-2xl font-bold text-primary">כל ההתראות</h1>
      <NotificationEmailSettings />
      {isPending && <p className="text-subtle">טוען התראות...</p>}
      {isError && (
        <div>
          <p role="alert" className="text-danger">
            שגיאה בטעינת ההודעות: {error.message}
          </p>
          <button type="button" onClick={() => void refetch()} className="mt-4 rounded theme-action px-4 py-2">
            נסה שוב
          </button>
        </div>
      )}
      {pagination && <div className="border-b border-line">{pagination}</div>}
      {data && !isError && (
        <div className="flex w-full flex-1 rounded-xl bg-content p-6">
          <ul className="flex w-full flex-col gap-3">
            {notifications.map((item) => {
              const isReply = item.type === "thread_reply";
              return (
                <li key={item.id} className={`border-b border-line text-lg ${isReply ? "text-accent" : "text-warning"}`}>
                  <Link reloadDocument to={`/notification/${item.id}`} className="flex items-center gap-4">
                    <span>{formatDate(item.created_at)}</span>
                    <span>
                      {isReply
                        ? `${item.actor_name} הגיב בדיון- ${item.thread_title}`
                        : `קיבלת הודעה פרטית מ-${item.actor_name}`}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      {pagination && <div className="border-b border-line">{pagination}</div>}
    </section>
  );
}
