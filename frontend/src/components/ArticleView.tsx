import { Link } from "react-router-dom";
import type { Article } from "../fetchMethods/articles";
import { useUserStore } from "../stores/userStore";
import { formatDateFull } from "../utils/formatDateFull";
import HtmlContent from "./HtmlContent";
import ArticleCover from "./ArticleCover";

export default function ArticleView({ article }: { article: Article }) {
  const role = useUserStore((state) => state.user?.role);
  const canEdit = role === "admin" || role === "moderator";
  const isDraft = article.status === "draft";
  const listPath = isDraft ? "/admin/articles" : "/articles";
  const listLabel = isDraft ? "ניהול מאמרים" : "מאמרים";

  return (
    <main dir="rtl" className="mx-auto max-w-5xl p-4 text-white">
      {/* Navigation */}
      <nav className="mb-5 text-sm text-zinc-400">
        <Link to="/" className="hover:text-highlight2">
          ראשי
        </Link>

        <span className="mx-2">/</span>

        <Link to={listPath} className="hover:text-sky-400">
          {listLabel}
        </Link>

        <span className="mx-2">/</span>

        <span>{article.title}</span>
      </nav>

      <article
        className="overflow-hidden rounded-lg border
                          border-zinc-700 bg-zinc-900"
      >
        {/* Cover image */}
        <ArticleCover
          imageUrl={article.image_url}
          alt={article.title}
          className="max-h-120 w-full object-cover"
        />

        <div className="p-4 md:p-8">
          {/* Title */}
          <h1
            className="mb-4 wrap-break-word text-3xl
                         leading-relaxed font-bold md:text-4xl"
          >
            {article.title}
          </h1>

          {/* Summary */}
          {article.summary && (
            <p className="mb-6 text-lg break-all leading-8 text-zinc-300">
              {article.summary}
            </p>
          )}

          {/* Article metadata */}
          <div
            className="mb-8 flex flex-wrap items-center
                          justify-between gap-4 border-b
                          border-zinc-700 pb-5"
          >
            <div className="flex items-center gap-3">
              {article.author_image && (
                <img
                  src={article.author_image}
                  alt=""
                  className="size-12 rounded-full object-cover"
                />
              )}

              <div>
                <p className="font-medium">{article.author_name}</p>

                <time
                  dateTime={article.published_at ?? article.updated_at}
                  className="text-sm text-zinc-400"
                >
                  {formatDateFull(article.published_at ?? article.updated_at)}
                </time>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              {isDraft ? (
                <span className="rounded bg-yellow-900 px-2 py-1 text-sm text-yellow-300">
                  טיוטה
                </span>
              ) : (
                <span className="text-sm text-zinc-400">
                  {article.views.toLocaleString("he-IL")} צפיות
                </span>
              )}

              {canEdit && (
                <Link
                  to={`/editarticle/${encodeURIComponent(article.slug)}/${article.id}`}
                  className="rounded bg-zinc-800 px-4 py-2 text-sm hover:bg-zinc-700"
                >
                  עריכת מאמר
                </Link>
              )}
            </div>
          </div>

          {/* Article content */}
          <HtmlContent
            html={article.content}
            className="min-w-0 text-lg leading-9"
          />

          {/* Discussion thread */}
          {article.thread_id !== null && article.forum_id !== null && (
            <section
              className="mt-10 rounded-lg border
                                  border-zinc-700 bg-zinc-800 p-5"
            >
              <h2 className="mb-2 text-xl font-bold">דיון על המאמר</h2>

              <p className="mb-4 text-zinc-400">
                מוזמנים להגיב, לשאול שאלות ולשתף את דעתכם בפורום.
              </p>

              <Link
                to={`/forum/${article.forum_id}/${article.thread_id}`}
                className="inline-block rounded bg-sky-700
                             px-5 py-2 hover:bg-sky-600"
              >
                מעבר לדיון בפורום
              </Link>
            </section>
          )}
        </div>
      </article>

      {/* Back button */}
      <div className="mt-6">
        <Link
          to={listPath}
          className="inline-block rounded bg-zinc-800
                     px-4 py-2 hover:bg-zinc-700"
        >
          {isDraft ? "חזרה לניהול מאמרים" : "חזרה לכל המאמרים"}
        </Link>
      </div>
    </main>
  );
}
