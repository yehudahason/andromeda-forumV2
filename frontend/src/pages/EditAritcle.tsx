import PostComposer, { type Post } from "../components/PostComposer";
import { Navigate, useParams } from "react-router-dom";
import AfterPost from "../components/AfterPost";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useUserStore } from "../stores/userStore";
import {
  getAdminArticle,
  updateArticle,
  type UpdateArticleInput,
} from "../fetchMethods/articles";

export default function EditArticle() {
  const { id } = useParams();
  const role = useUserStore((state) => state.user?.role);
  const canEdit = role === "admin" || role === "moderator";
  const articleId = Number(id);
  const validId =
    /^\d+$/.test(id ?? "") && Number.isSafeInteger(articleId) && articleId > 0;

  const queryClient = useQueryClient();

  const {
    data: article,
    isPending,
    isError,
    error,
  } = useQuery({
    queryKey: ["adminArticle", articleId],
    queryFn: ({ signal }) => getAdminArticle(articleId, signal),
    enabled: validId && canEdit,
    gcTime: 0,
  });

  const updateArticleMutation = useMutation({
    mutationFn: (item: UpdateArticleInput) => updateArticle(articleId, item),

    retry: false,

    onSuccess: (updatedArticle) => {
      queryClient.setQueryData(["adminArticle", articleId], updatedArticle);
      void queryClient.invalidateQueries({ queryKey: ["adminArticles"] });
      if (updatedArticle.status === "published") {
        void queryClient.invalidateQueries({ queryKey: ["articles"] });
        void queryClient.invalidateQueries({ queryKey: ["article"] });
      }
    },

    onError: (error) => {
      console.error(error);
    },
  });

  if (!canEdit) {
    return (
      <p className="p-4" dir="rtl">
        אין הרשאה לערוך את המאמר.
      </p>
    );
  }

  if (!validId) {
    return <p className="p-4">מאמר לא נמצא</p>;
  }

  if (isError) {
    return <h3 className="text-red-500 text-center py-8">{error.message}</h3>;
  }

  if (updateArticleMutation.isSuccess) {
    if (updateArticleMutation.data.status === "draft") {
      return <Navigate to={`/admin/articles/${articleId}`} replace />;
    }
    return <AfterPost success={true} postLink={`/articles`} />;
  }

  if (updateArticleMutation.isError) {
    return <AfterPost success={false} postLink="" />;
  }

  if (isPending) {
    return <h3 className="text-amber-300 text-center py-8">המתן..</h3>;
  }
  return (
    <PostComposer
      post={{
        title: article.title,
        content: article.content,
        notify: false,
        slug: article.slug,
        image_url: article.image_url,
        summary: article.summary,
        thread_url: `/forum/${article.forum_id}/${article.thread_id}`,
      }}
      mode="article"
      disabled={updateArticleMutation.isPending}
      onSubmit={(item: Post) => {
        updateArticleMutation.mutate(item as UpdateArticleInput);
      }}
    />
  );
}
