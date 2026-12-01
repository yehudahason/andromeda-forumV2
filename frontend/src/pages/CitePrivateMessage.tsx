import PostComposer, { type Post } from "../components/PostComposer";
import AfterPost from "../components/AfterPost";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { sendPrivateMessage } from "../fetchMethods/privateMessagesEndpoints";
import type { Dispatch, SetStateAction } from "react";
export type CitePrivateMessageProps = {
  t: number;
  content: string;
  name: string;
} & {
  setShowCite?: Dispatch<SetStateAction<CitePrivateMessageProps | null>>;
};

export default function CitePrivateMessage({
  t,
  name,
  content,
  setShowCite,
}: CitePrivateMessageProps) {
  const queryClient = useQueryClient();

  const CiteReplyMutation = useMutation({
    mutationFn: (item: Post) => {
      if (!t) {
        throw new Error("Thread ID is missing");
      }
      if (!item.content) {
        throw new Error("Content  is missing");
      }

      return sendPrivateMessage(t, item.content);
    },

    retry: false,

    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["privateMessages", t],
      });
    },

    onError: (error) => {
      console.error(error);
    },
  });

  if (CiteReplyMutation.isSuccess) {
    const response = CiteReplyMutation.data;
    return (
      <AfterPost
        success={true}
        postLink={`/private/${t}?page=${response.page}#${response.privateMessage.id}`}
        onPostClick={() => setShowCite?.(null)}
      />
    );
  }

  if (CiteReplyMutation.isError) {
    return <AfterPost success={false} postLink="" />;
  }
  if (!t) return;
  return (
    <PostComposer
      threadID={+t}
      post={{
        name: name ?? undefined,
        title: "",
        content,
        notify: true,
      }}
      mode="reply"
      disabled={CiteReplyMutation.isPending}
      onSubmit={(item: Post) => {
        CiteReplyMutation.mutate(item);
      }}
    />
  );
}
