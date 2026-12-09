import PostComposer, { type Post } from "../components/PostComposer";
import { getReplyByID } from "../fetchMethods/getReplyByID";
import { useParams, useSearchParams } from "react-router-dom";
import AfterPost from "../components/AfterPost";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ReplyPost } from "../types";
import { createReply } from "../fetchMethods/createReply";

export default function CiteReply() {
  const { f, t, id } = useParams();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const name = searchParams.get("name");

  const {
    data: reply,
    isLoading: isReplyLoading,
    isError: isReplyError,
  } = useQuery<ReplyPost>({
    queryKey: ["reply", id],
    queryFn: ({ signal }) => getReplyByID(id!, signal),
    enabled: !!id,
  });

  const ReplyMutation = useMutation({
    mutationFn: (item: Post) => {
      if (!f || !t) {
        throw new Error("Forum ID or thread ID is missing");
      }

      return createReply(item, Number(f), Number(t));
    },

    onSuccess: () => {
      // Refresh replies for this thread
      queryClient.invalidateQueries({
        queryKey: ["threads", f, t],
      });

      // Refresh thread details too
      queryClient.invalidateQueries({
        queryKey: ["getThread", f, t],
      });
    },

    onError: (error) => {
      console.error(error);
    },
  });

  if (isReplyLoading) {
    return <div className="text-center my-8 text-amber-200">Loading...</div>;
  }

  if (ReplyMutation.isError || isReplyError) {
    return <AfterPost success={false} postLink="" />;
  }

  if (ReplyMutation.isSuccess) {
    return <AfterPost success={true} postLink={ReplyMutation.data} />;
  }

  if (ReplyMutation.isError) {
    return <AfterPost success={false} postLink="" />;
  }
  if (!t) return;
  return (
    <PostComposer
      threadID={+t}
      post={{
        name: name ?? undefined,
        title: "",
        content: reply?.post,
        notify: reply?.notify ?? true,
      }}
      mode="reply"
      disabled={ReplyMutation.isPending}
      onSubmit={(item: Post) => {
        ReplyMutation.mutate(item);
      }}
    />
  );
}
