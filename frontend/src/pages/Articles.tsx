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
      <p role="alert" className="p-4 text-danger">{error.message}</p>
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
    <main dir="rtl" className="mx-auto max-w-6xl p-4 text-primary">
      <header className="mb-6 border-b border-line pb-4">
        <h1 className="text-3xl font-bold">מאמרים</h1>

        <p className="mt-2 text-subtle">מאמרים, מידע ותוכן מקצועי</p>

        <p className="mt-2 text-sm text-subtle">סה״כ מאמרים: {total}</p>
      </header>

      {articles.length === 0 && (
        <p className="py-10 text-center text-subtle">לא נמצאו מאמרים</p>
      )}

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {articles.map((article) => (
          <article
            key={article.id}
            className="flex flex-col overflow-hidden rounded-lg
                       border border-line bg-content
                       transition hover:border-accent"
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
                className="text-xl font-bold hover:text-accent"
              >
                {article.title}
              </Link>

              <p
                className="mt-3 line-clamp-3 break-words
                           text-sm leading-7 text-muted"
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

                <span className="text-sm text-subtle">
                  {article.author_name}
                </span>
              </div>

              {/* Date and views */}
              <div
                className="mt-3 flex flex-wrap justify-between
                           gap-2 text-xs text-subtle"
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
                  className="block rounded theme-action px-4 py-2
                             text-center transition hover:bg-action-hover"
                >
                  קרא את המאמר
                </Link>
              </div>
            </div>
          </article>
        ))}
      </div>

      {error && (
        <p role="alert" className="mt-4 text-center text-danger">
          {error.message}
        </p>
      )}
      {hasNextPage && (
        <div className="mt-8 flex justify-center">
          <button
            type="button"
            disabled={isFetching}
            onClick={() => void fetchNextPage({ cancelRefetch: false })}
            className="rounded bg-surface-muted px-4 py-2
                       hover:bg-surface-hover disabled:opacity-30"
          >
            {isFetchingNextPage ? "טוען..." : "טען עוד"}
          </button>
        </div>
      )}
    </main>
  );
}
