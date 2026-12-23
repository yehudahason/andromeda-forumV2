import PostComposer, { type Post } from "../components/PostComposer";
import {
  createArticle,
  CreateArticleError,
  type CreateArticleInput,
} from "../fetchMethods/articles";
import AfterPost from "../components/AfterPost";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, Navigate } from "react-router-dom";
import { useUserStore } from "../stores/userStore";

export default function NewArticle() {
  const queryClient = useQueryClient();
  const role = useUserStore((state) => state.user?.role);

  const createArticleMutation = useMutation({
    mutationFn: (item: CreateArticleInput) => {
      return createArticle(item);
    },

    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["adminArticles"],
      });
    },

    onError: (error) => {
      console.error(error);
    },
  });

  if (createArticleMutation.isSuccess) {
    if (role === "admin" || role === "moderator") {
      return (
        <Navigate to={`/articles/drafts/${createArticleMutation.data.id}`} replace />
      );
    }

    return (
      <section dir="rtl" className="mx-auto mt-8 max-w-2xl rounded-lg border border-line bg-content p-6">
        <h1 className="mb-2 text-xl font-semibold">המאמר נשלח לבדיקה</h1>
        <p role="status" className="mb-4 text-muted">
          המאמר נשמר כטיוטה וממתין לפרסום על ידי מנהל.
        </p>
        <Link
          to={`/articles/drafts/${createArticleMutation.data.id}`}
          className="ml-4 text-accent hover:underline"
        >
          צפייה בטיוטה
        </Link>
        <Link to="/articles" className="text-accent hover:underline">
          חזרה למאמרים
        </Link>
      </section>
    );
  }

  const error = createArticleMutation.error;
  const hasConflict = error instanceof CreateArticleError && error.status === 409;
  const validationMessage =
    error instanceof CreateArticleError && error.status === 400
      ? error.message.trim()
      : null;

  if (
    createArticleMutation.isError &&
    !hasConflict &&
    validationMessage === null
  ) {
    return <AfterPost success={false} postLink="" />;
  }

  return (
    <>
      {(hasConflict || validationMessage !== null) && (
        <div
          role="alert"
          dir="rtl"
          className="mx-auto mt-8 w-full max-w-[1280px] rounded-lg border border-danger-line bg-danger-soft px-4 py-3 text-danger"
        >
          {hasConflict ? (
            <>
              מזהה הכתובת (Slug) או נושא הפורום המקושר כבר בשימוש במאמר אחר.
              יש לשנות את המזהה או לבחור נושא אחר ולנסות שוב.
            </>
          ) : (
            <>
              <p>פרטי המאמר אינם תקינים. יש לתקן את השדות ולנסות שוב.</p>
              {validationMessage && (
                <p className="mt-1" dir="auto">
                  {validationMessage}
                </p>
              )}
            </>
          )}
        </div>
      )}
      <PostComposer
        mode="article"
        disabled={createArticleMutation.isPending}
        onSubmit={(item: Post) => {
          if (createArticleMutation.isPending) return;

          createArticleMutation.mutate(item as CreateArticleInput);
        }}
      />
    </>
  );
}
