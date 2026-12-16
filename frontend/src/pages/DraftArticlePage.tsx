import { canEditContent, canModerateContent } from "../utils/contentPermissions";
import { useQuery } from "@tanstack/react-query";
import { Link, Navigate, useParams } from "react-router-dom";
import ArticleView from "../components/ArticleView";
import { getEditableArticle } from "../fetchMethods/articles";
import { useUserStore } from "../stores/userStore";

export default function DraftArticlePage() {
  const { id } = useParams();
  const user = useUserStore((state) => state.user);
  const canViewDraft = !!user && user.role !== "banned";
  const articleId = Number(id);
  const validId =
    /^\d+$/.test(id ?? "") && Number.isSafeInteger(articleId) && articleId > 0;

  const { data: article, isPending, isError, error } = useQuery({
    queryKey: ["adminArticle", articleId, user?.id, user?.role],
    queryFn: ({ signal }) => getEditableArticle(articleId, signal),
    enabled: validId && canViewDraft,
    retry: false,
    gcTime: 0,
  });

  if (!canViewDraft || (article && !canEditContent(user, article.author_id))) {
    return <p className="p-4" dir="rtl">אין הרשאה לצפות בטיוטה.</p>;
  }

  if (!validId || isError) {
    return (
      <section dir="rtl" className="mx-auto max-w-5xl p-4 text-primary">
        <p role="alert" className="mb-3 text-danger">
          {isError ? error.message : "טיוטה לא נמצאה"}
        </p>
        <Link to={canModerateContent(user?.role) ? "/admin/articles" : "/articles"} className="text-accent">
          חזרה למאמרים
        </Link>
      </section>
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
