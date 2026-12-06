import PostComposer, { type Post } from "../components/PostComposer";
import {
  createArticle,
  CreateArticleError,
  type CreateArticleInput,
} from "../fetchMethods/articles";
import AfterPost from "../components/AfterPost";
import { useMutation, useQueryClient } from "@tanstack/react-query";

export default function NewArticle() {
  const queryClient = useQueryClient();

  const createArticleMutation = useMutation({
    mutationFn: (item: CreateArticleInput) => {
      return createArticle(item);
    },

    onSuccess: () => {
      // Refresh replies for this thread
      // queryClient.invalidateQueries({
      //   queryKey: ["threads"],
      // });
      // Refresh thread details too
      queryClient.invalidateQueries({
        queryKey: ["getThread"],
      });
    },

    onError: (error) => {
      console.error(error);
    },
  });

  if (createArticleMutation.isSuccess) {
    return <AfterPost success={true} postLink={`/articles`} />;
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
          className="mx-auto mt-8 w-full max-w-[1280px] rounded-lg border border-red-400 bg-red-950 px-4 py-3 text-red-100"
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
