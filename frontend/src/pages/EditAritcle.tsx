import { canEditContent, canModerateContent } from "../utils/contentPermissions";
import PostComposer, { type Post } from "../components/PostComposer";
import { Navigate, useParams } from "react-router-dom";
import AfterPost from "../components/AfterPost";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useUserStore } from "../stores/userStore";
import {
  getEditableArticle,
  updateArticle,
  type UpdateArticleInput,
} from "../fetchMethods/articles";

export default function EditArticle() {
  const { id } = useParams();
  const user = useUserStore((state) => state.user);
  const articleId = Number(id);
  const validId =
    /^\d+$/.test(id ?? "") && Number.isSafeInteger(articleId) && articleId > 0;

  const queryClient = useQueryClient();
  const articleKey = ["adminArticle", articleId, user?.id, user?.role];

  const {
    data: article,
    isPending,
    isError,
    error,
  } = useQuery({
    queryKey: articleKey,
    queryFn: ({ signal }) => getEditableArticle(articleId, signal),
    enabled: validId && !!user && user.role !== "banned",
    retry: false,
    gcTime: 0,
  });

  const updateArticleMutation = useMutation({
    mutationFn: (item: UpdateArticleInput) => updateArticle(articleId, item),

    retry: false,

    onSuccess: (updatedArticle) => {
      queryClient.setQueryData(articleKey, updatedArticle);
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

  if (!user || user.role === "banned" || (article && !canEditContent(user, article.author_id))) {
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
    return <h3 className="text-danger text-center py-8">{error.message}</h3>;
  }

  if (updateArticleMutation.isSuccess) {
    if (updateArticleMutation.data.status === "draft") {
      const draftPath = canModerateContent(user.role)
        ? `/admin/articles/${articleId}`
        : `/articles/drafts/${articleId}`;
      return <Navigate to={draftPath} replace />;
    }
    return <AfterPost success={true} postLink={`/articles`} />;
  }

  if (updateArticleMutation.isError) {
    return <AfterPost success={false} postLink="" />;
  }

  if (isPending) {
    return <h3 className="text-warning text-center py-8">המתן..</h3>;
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
        thread_url: article.forum_id && article.thread_id
          ? `/forum/${article.forum_id}/${article.thread_id}`
          : undefined,
      }}
      mode="article"
      disabled={updateArticleMutation.isPending}
      onSubmit={(item: Post) => {
        updateArticleMutation.mutate(item as UpdateArticleInput);
      }}
    />
  );
}
