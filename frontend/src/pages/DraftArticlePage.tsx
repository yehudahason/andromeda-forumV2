import { useQuery } from "@tanstack/react-query";
import { Link, Navigate, useParams } from "react-router-dom";
import ArticleView from "../components/ArticleView";
import { getAdminArticle } from "../fetchMethods/articles";
import { useUserStore } from "../stores/userStore";

export default function DraftArticlePage() {
  const { id } = useParams();
  const role = useUserStore((state) => state.user?.role);
  const canViewDraft = role === "admin" || role === "moderator";
  const articleId = Number(id);
  const validId =
    /^\d+$/.test(id ?? "") && Number.isSafeInteger(articleId) && articleId > 0;

  const { data: article, isPending, isError, error } = useQuery({
    queryKey: ["adminArticle", articleId],
    queryFn: ({ signal }) => getAdminArticle(articleId, signal),
    enabled: validId && canViewDraft,
    retry: false,
    gcTime: 0,
  });

  if (!canViewDraft) {
    return <p className="p-4" dir="rtl">אין הרשאה לצפות בטיוטה.</p>;
  }

  if (!validId || isError) {
    return (
      <main dir="rtl" className="mx-auto max-w-5xl p-4 text-white">
        <p role="alert" className="mb-3 text-red-400">
          {isError ? error.message : "טיוטה לא נמצאה"}
        </p>
        <Link to="/admin/articles" className="text-sky-400">
          חזרה לניהול מאמרים
        </Link>
      </main>
    );
  }

  if (isPending) {
    return <p className="p-4">טוען טיוטה...</p>;
  }

  if (article.status === "published") {
    return (
      <Navigate to={`/articles/${encodeURIComponent(article.slug)}`} replace />
    );
  }

  return <ArticleView article={article} />;
}
