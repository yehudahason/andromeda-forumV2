import PostComposer, { type Post } from "../components/PostComposer";
import { createArticle } from "../fetchMethods/articles";
import type { CreateArticleInput } from "../fetchMethods/articles";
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
    return <AfterPost success={true} postLink={`/`} />;
  }

  if (createArticleMutation.isError) {
    return <AfterPost success={false} postLink="" />;
  }

  return (
    <PostComposer
      mode="article"
      disabled={createArticleMutation.isPending}
      onSubmit={(item: Post) => {
        if (createArticleMutation.isPending) return;

        createArticleMutation.mutate(item as CreateArticleInput);
      }}
    />
  );
}
