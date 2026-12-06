import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import { getArticles } from "../fetchMethods/articles";
import { formatDateFull } from "../utils/formatDateFull";

export default function Articles() {
  const [searchParams, setSearchParams] = useSearchParams();

  const requestedPage = Number(searchParams.get("page") ?? 1);

  const page =
    Number.isSafeInteger(requestedPage) && requestedPage > 0
      ? requestedPage
      : 1;

  const { data, isPending, isError, error, isFetching } = useQuery({
    queryKey: ["articles", page],

    queryFn: ({ signal }) => getArticles(page, signal),

    placeholderData: keepPreviousData,
  });

  function changePage(newPage: number) {
    setSearchParams({ page: String(newPage) });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  if (isPending) {
    return <p className="p-4">טוען מאמרים...</p>;
  }

  if (isError) {
    return <p className="p-4 text-red-400">{error.message}</p>;
  }

  return (
    <main dir="rtl" className="mx-auto max-w-6xl p-4 text-white">
      <header className="mb-6 border-b border-zinc-700 pb-4">
        <h1 className="text-3xl font-bold">מאמרים</h1>

        <p className="mt-2 text-zinc-400">מאמרים, מידע ותוכן מקצועי</p>

        <p className="mt-2 text-sm text-zinc-500">סה״כ מאמרים: {data.total}</p>
      </header>

      {data.articles.length === 0 && (
        <p className="py-10 text-center text-zinc-400">לא נמצאו מאמרים</p>
      )}

      <div
        className={`grid grid-cols-1 gap-5 transition-opacity
                    sm:grid-cols-2 lg:grid-cols-3
                    ${isFetching ? "opacity-60" : ""}`}
      >
        {data.articles.map((article) => (
          <article
            key={article.id}
            className="flex flex-col overflow-hidden rounded-lg
                       border border-zinc-700 bg-zinc-900
                       transition hover:border-sky-600"
          >
            {/* Article image */}
            <Link to={`/articles/${encodeURIComponent(article.slug)}`}>
              {article.image_url ? (
                <img
                  src={article.image_url}
                  alt={article.title}
                  loading="lazy"
                  className="aspect-video w-full object-cover"
                />
              ) : (
                <div
                  className="flex aspect-video items-center
                             justify-center bg-zinc-800 text-zinc-500"
                >
                  מאמר
                </div>
              )}
            </Link>

            {/* Article information */}
            <div className="flex flex-1 flex-col p-4">
              <Link
                to={`/articles/${encodeURIComponent(article.slug)}`}
                className="text-xl font-bold hover:text-sky-400"
              >
                {article.title}
              </Link>

              <p
                className="mt-3 line-clamp-3 break-words
                           text-sm leading-7 text-zinc-300"
              >
                {article.summary}
              </p>

              {/* Author */}
              <div className="mt-4 flex items-center gap-2">
                {article.author_image && (
                  <img
                    src={article.author_image}
                    alt=""
                    loading="lazy"
                    className="size-8 rounded-full object-cover"
                  />
                )}

                <span className="text-sm text-zinc-400">
                  {article.author_name}
                </span>
              </div>

              {/* Date and views */}
              <div
                className="mt-3 flex flex-wrap justify-between
                           gap-2 text-xs text-zinc-500"
              >
                <time dateTime={article.published_at}>
                  {formatDateFull(article.published_at)}
                </time>

                <span>{article.views} צפיות</span>
              </div>

              {/* Read article */}
              <div className="mt-auto pt-5">
                <Link
                  to={`/articles/${encodeURIComponent(article.slug)}`}
                  className="block rounded bg-sky-700 px-4 py-2
                             text-center transition hover:bg-sky-600"
                >
                  קרא את המאמר
                </Link>
              </div>
            </div>
          </article>
        ))}
      </div>

      {/* Pagination */}
      {data.total_pages > 1 && (
        <nav className="mt-8 flex items-center justify-center gap-4">
          <button
            disabled={page <= 1 || isFetching}
            onClick={() => changePage(page - 1)}
            className="rounded bg-zinc-800 px-4 py-2
                       hover:bg-zinc-700 disabled:opacity-30"
          >
            הקודם
          </button>

          <span className="text-zinc-400">
            עמוד {page} מתוך {data.total_pages}
          </span>

          <button
            disabled={page >= data.total_pages || isFetching}
            onClick={() => changePage(page + 1)}
            className="rounded bg-zinc-800 px-4 py-2
                       hover:bg-zinc-700 disabled:opacity-30"
          >
            הבא
          </button>
        </nav>
      )}
    </main>
  );
}
