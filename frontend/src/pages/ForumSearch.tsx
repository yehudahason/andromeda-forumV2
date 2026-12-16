import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { searchForum } from "../fetchMethods/searchForum";

export default function ForumSearch() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const query = params.get("q")?.trim() ?? "";
  const requestedPage = Number(params.get("page") ?? 1);
  const validPage =
    Number.isSafeInteger(requestedPage) &&
    requestedPage > 0 &&
    requestedPage <= 2_147_483_647;
  const page = validPage ? requestedPage : 1;
  const queryTooLong = Array.from(query).length > 120;

  const { data, isPending, isError, error, refetch } = useQuery({
    queryKey: ["forumSearch", query, page],
    queryFn: ({ signal }) => searchForum(query, page, signal),
    enabled: query !== "" && !queryTooLong,
    retry: false,
  });

  function pageLink(nextPage: number) {
    return `?${new URLSearchParams({ q: query, page: String(nextPage) })}`;
  }

  return (
    <section dir="rtl" className="mx-auto max-w-5xl px-4 py-6 text-primary">
      <h1 className="mb-4 text-2xl font-bold">חיפוש בפורום</h1>
      <form
        action="/search"
        method="get"
        role="search"
        aria-label="חיפוש לפי כותרת או תוכן"
        className="mb-6 flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          const searchText = String(
            new FormData(event.currentTarget).get("q") ?? "",
          ).trim();
          if (searchText) {
            navigate(`/search?${new URLSearchParams({ q: searchText })}`);
          }
        }}
      >
        <input
          key={query}
          type="search"
          name="q"
          defaultValue={query}
          required
          maxLength={120}
          aria-label="מילות חיפוש"
          placeholder="חיפוש לפי כותרת או תוכן"
          className="min-w-0 flex-1 rounded-lg border border-field bg-surface-muted px-4 py-2 focus:border-accent"
        />
        <button className="rounded-lg theme-action px-4 py-2 hover:bg-action-hover">
          חיפוש
        </button>
      </form>

      {queryTooLong ? (
        <p role="alert" className="text-danger">יש להזין עד 120 תווים.</p>
      ) : query && (
        <>
          {isPending && <p role="status">מחפש בפורום...</p>}
          {isError && (
            <div role="alert" className="flex flex-wrap items-center gap-3 text-danger">
              <p>{error.message}</p>
              <button type="button" className="underline" onClick={() => void refetch()}>
                נסה שוב
              </button>
            </div>
          )}
          {data && (
            <>
              {data.results.length === 0 ? (
                <p role="status">לא נמצאו תוצאות עבור ״{query}״.</p>
              ) : (
                <ul className="space-y-3">
                  {data.results.map((result) => (
                    <li
                      key={result.thread_id}
                      className="rounded-lg border border-line bg-content p-4"
                    >
                      <Link
                        to={`/forum/${result.forum_id}/${result.thread_id}`}
                        className="wrap-break-word text-lg font-bold text-accent hover:underline"
                      >
                        {result.title}
                      </Link>
                      <p className="mt-1 text-sm text-subtle">
                        {result.forum_name}
                        {result.is_reply && " · התאמה בתגובה"}
                      </p>
                      {result.excerpt && (
                        <p dir="auto" className="mt-2 wrap-break-word leading-relaxed text-muted">
                          {result.excerpt}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              {(page > 1 || data.has_next) && (
                <nav aria-label="עמודי תוצאות" className="mt-6 flex items-center justify-center gap-4">
                  {page > 1 && (
                    <Link to={pageLink(page - 1)} className="text-accent hover:underline">
                      הקודם
                    </Link>
                  )}
                  <span>עמוד {page}</span>
                  {data.has_next && (
                    <Link to={pageLink(page + 1)} className="text-accent hover:underline">
                      הבא
                    </Link>
                  )}
                </nav>
              )}
            </>
          )}
        </>
      )}
    </section>
  );
}
