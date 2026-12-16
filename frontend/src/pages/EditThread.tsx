import { canEditContent } from "../utils/contentPermissions";
import { useUserStore } from "../stores/userStore";
import PostComposer, { type Post } from "../components/PostComposer";
import { updateThread } from "../fetchMethods/updateThread";
import { useParams } from "react-router-dom";
import AfterPost from "../components/AfterPost";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getThreadByID } from "../fetchMethods/getThreadByID";
import type { ThreadDetails } from "../types";

export default function EditThread() {
  const { f, t } = useParams();

  const queryClient = useQueryClient();
  const user = useUserStore((state) => state.user);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["getThread", f, t],
    queryFn: ({ signal }) => getThreadByID(Number(t), Number(f), signal),
    enabled: !!t && !!f,
  });

  const updateThreadMutation = useMutation({
    mutationFn: (item: Post) => {
      if (!t) {
        throw new Error("Thread ID is missing");
      }

      return updateThread(item, Number(t));
    },

    retry: false,

    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["threads", f],
      });

      queryClient.invalidateQueries({
        queryKey: ["getThread", f, t],
      });
    },

    onError: (error) => {
      console.error(error);
    },
  });

  const tdetails: ThreadDetails | undefined = data;

  if (isError) {
    return <h3 className="text-danger text-center py-8">{error.message}</h3>;
  }

  if (updateThreadMutation.isSuccess) {
    return <AfterPost success={true} postLink={`/forum/${f}/${t}`} />;
  }

  if (updateThreadMutation.isError) {
    return <AfterPost success={false} postLink="" />;
  }

  if (isLoading) {
    return <h3 className="text-warning text-center py-8">המתן..</h3>;
  }
  if (!canEditContent(user, tdetails?.author.id)) {
    return <p className="p-4" dir="rtl">אין הרשאה לערוך את התוכן.</p>;
  }
  if (!t) return;
  return (
    <PostComposer
      threadID={+t}
      post={{
        title: tdetails?.title,
        content: tdetails?.content,
        notify: false,
      }}
      mode="thread"
      hideNotificationOption={user?.id !== tdetails?.author.id}
      disabled={updateThreadMutation.isPending}
      onSubmit={(item: Post) => {
        updateThreadMutation.mutate(item);
      }}
    />
  );
}
