import { useInfiniteQuery } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import { getArticles } from "../fetchMethods/articles";
import { formatDateFull } from "../utils/formatDateFull";
import ArticleCover from "../components/ArticleCover";

export default function Articles() {
  const [searchParams] = useSearchParams();

  const requestedPage = Number(searchParams.get("page") ?? 1);

  const initialPage =
    Number.isSafeInteger(requestedPage) && requestedPage > 0
      ? requestedPage
      : 1;

  const {
    data,
    error,
    isFetching,
    isFetchingNextPage,
    hasNextPage,
    fetchNextPage,
  } = useInfiniteQuery({
    queryKey: ["articles", "infinite", initialPage],
    initialPageParam: initialPage,
    queryFn: ({ pageParam, signal }) => getArticles(pageParam, signal),
    getNextPageParam: (lastPage) =>
      lastPage.page < lastPage.total_pages ? lastPage.page + 1 : undefined,
  });

  if (!data) {
    return error ? (
      <p role="alert" className="p-4 text-red-400">{error.message}</p>
    ) : (
      <p className="p-4">טוען מאמרים...</p>
    );
  }

  const articles = [...new Map(
    data.pages.flatMap((page) =>
      page.articles.map((article) => [article.id, article] as const),
    ),
  ).values()];
  const total = data.pages.at(-1)?.total ?? 0;

  return (
    <main dir="rtl" className="mx-auto max-w-6xl p-4 text-white">
      <header className="mb-6 border-b border-zinc-700 pb-4">
        <h1 className="text-3xl font-bold">מאמרים</h1>

        <p className="mt-2 text-zinc-400">מאמרים, מידע ותוכן מקצועי</p>

        <p className="mt-2 text-sm text-zinc-500">סה״כ מאמרים: {total}</p>
      </header>

      {articles.length === 0 && (
        <p className="py-10 text-center text-zinc-400">לא נמצאו מאמרים</p>
      )}

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {articles.map((article) => (
          <article
            key={article.id}
            className="flex flex-col overflow-hidden rounded-lg
                       border border-zinc-700 bg-zinc-900
                       transition hover:border-sky-600"
          >
            {/* Article image */}
            <Link to={`/articles/${encodeURIComponent(article.slug)}`}>
              <ArticleCover
                imageUrl={article.image_url}
                alt={article.title}
                loading="lazy"
                className="aspect-video w-full object-cover"
              />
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

      {error && (
        <p role="alert" className="mt-4 text-center text-red-400">
          {error.message}
        </p>
      )}
      {hasNextPage && (
        <div className="mt-8 flex justify-center">
          <button
            type="button"
            disabled={isFetching}
            onClick={() => void fetchNextPage({ cancelRefetch: false })}
            className="rounded bg-zinc-800 px-4 py-2
                       hover:bg-zinc-700 disabled:opacity-30"
          >
            {isFetchingNextPage ? "טוען..." : "טען עוד"}
          </button>
        </div>
      )}
    </main>
  );
}
