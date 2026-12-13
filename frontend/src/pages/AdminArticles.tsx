import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";

import {
  getAdminArticles,
  publishArticle,
  unpublishArticle,
  type ArticleStatus,
  type ArticleSummary,
} from "../fetchMethods/articles";

type ArticleFilter = "all" | ArticleStatus;

const filters: { value: ArticleFilter; label: string }[] = [
  { value: "all", label: "כל המאמרים" },
  { value: "draft", label: "טיוטות" },
  { value: "published", label: "מאמרים שפורסמו" },
];

export default function AdminArticles() {
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState<ArticleFilter>("all");

  const { data, isPending, isError, error, isFetching } = useQuery({
    queryKey: ["adminArticles", page, filter],

    queryFn: ({ signal }) =>
      getAdminArticles(page, filter === "all" ? undefined : filter, signal),
  });

  const statusMutation = useMutation({
    mutationFn: async (article: ArticleSummary) => {
      if (article.status === "draft") {
        return publishArticle(article.id);
      }

      return unpublishArticle(article.id);
    },

    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["adminArticles"],
        }),
        queryClient.invalidateQueries({
          queryKey: ["articles"],
        }),
        queryClient.invalidateQueries({
          queryKey: ["article"],
        }),
        queryClient.invalidateQueries({
          queryKey: ["adminArticle"],
        }),
      ]);
    },
  });

  function changeFilter(value: ArticleFilter) {
    setFilter(value);
    setPage(1);
  }

  return (
    <main dir="rtl" className="mx-auto max-w-5xl p-4 text-primary">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">ניהול מאמרים</h1>
        <Link to="/admin/users" className="text-accent hover:underline">
          ניהול תפקידי משתמשים
        </Link>
      </div>

      {/* Filters */}
      <div className="mb-6 flex flex-wrap gap-2">
        {filters.map(({ value, label }) => (
          <button
            key={value}
            onClick={() => changeFilter(value)}
            className={`rounded px-4 py-2 transition ${
              filter === value ? "theme-action" : "bg-surface-muted hover:bg-surface-hover"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Loading */}
      {isPending && <p>טוען מאמרים...</p>}

      {/* Query error */}
      {isError && <p className="text-danger">{error.message}</p>}

      {/* Mutation error */}
      {statusMutation.isError && (
        <p className="mb-4 text-danger">{statusMutation.error.message}</p>
      )}

      {data && (
        <>
          <div className="mb-4 flex justify-between text-subtle">
            <span>סה״כ מאמרים: {data.total}</span>

            {isFetching && <span>מעדכן...</span>}
          </div>

          {data.articles.length === 0 && <p>לא נמצאו מאמרים</p>}

          {/* Articles */}
          <div className="flex flex-col gap-3">
            {data.articles.map((article) => (
              <article
                key={article.id}
                className="flex flex-wrap items-center justify-between
                           gap-4 rounded-lg border border-line
                           bg-content p-4"
              >
                <div className="min-w-0 flex-1">
                  <h2 className="break-words text-lg font-bold">
                    {article.status === "draft" ? (
                      <Link
                        to={`/admin/articles/${article.id}`}
                        className="hover:text-accent hover:underline"
                      >
                        {article.title}
                      </Link>
                    ) : (
                      article.title
                    )}
                  </h2>

                  <p className="text-sm text-subtle">
                    מאת: {article.author_name}
                  </p>

                  <p className="mt-1 text-sm text-subtle">
                    צפיות: {article.views}
                  </p>

                  <span
                    className={`mt-2 inline-block rounded px-2 py-1
                                text-xs ${
                                  article.status === "published"
                                    ? "bg-success-soft text-success"
                                    : "bg-warning-soft text-warning"
                                }`}
                  >
                    {article.status === "published" ? "פורסם" : "טיוטה"}
                  </span>
                </div>

                {/* Publish / Unpublish */}
                <button
                  disabled={statusMutation.isPending}
                  onClick={() => statusMutation.mutate(article)}
                  className={`rounded px-4 py-2 transition
                              disabled:opacity-50 ${
                                article.status === "draft"
                                  ? "bg-success-soft text-success hover:brightness-95"
                                  : "bg-warning-soft text-warning hover:brightness-95"
                              }`}
                >
                  {statusMutation.isPending &&
                  statusMutation.variables?.id === article.id
                    ? "מעדכן..."
                    : article.status === "draft"
                      ? "פרסם מאמר"
                      : "העבר לטיוטה"}
                </button>
              </article>
            ))}
          </div>

          {/* Pagination */}
          <div className="mt-6 flex items-center justify-center gap-4">
            <button
              disabled={page <= 1}
              onClick={() => setPage((prev) => prev - 1)}
              className="rounded bg-surface-muted px-4 py-2
                         disabled:opacity-30"
            >
              הקודם
            </button>

            <span>
              עמוד {page} מתוך {Math.max(1, data.total_pages)}
            </span>

            <button
              disabled={page >= data.total_pages}
              onClick={() => setPage((prev) => prev + 1)}
              className="rounded bg-surface-muted px-4 py-2
                         disabled:opacity-30"
            >
              הבא
            </button>
          </div>
        </>
      )}
    </main>
  );
}
