import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { followThread } from "../fetchMethods/followThread";
import { unFollowThread } from "../fetchMethods/unFollowThread";
import { isFollowThread } from "../fetchMethods/isFollowThread";

type FollowButtonProps = {
  threadID: number;
};

export default function FollowButton({ threadID }: FollowButtonProps) {
  const queryClient = useQueryClient();

  const queryKey = ["threadFollow", threadID];

  const {
    data: isFollowing = false,
    isLoading,
    isError,
  } = useQuery({
    queryKey,
    queryFn: ({ signal }) => isFollowThread(threadID, signal),
    enabled: threadID > 0,
  });

  const mutation = useMutation({
    mutationFn: async (follow: boolean) => {
      if (follow) {
        await followThread(threadID);
      } else {
        await unFollowThread(threadID);
      }
    },

    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey,
      });
    },
  });

  const handleClick = () => {
    mutation.mutate(!isFollowing);
  };

  if (isLoading) {
    return (
      <button disabled className="px-4 py-2 rounded-lg bg-surface-muted">
        טוען...
      </button>
    );
  }

  if (isError) {
    return null;
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={mutation.isPending}
      className={`sm:px-4 sm:py-2 py-0 px-1   cursor-pointer rounded-lg font-medium transition-colors disabled:opacity-50 ${
        isFollowing
          ? "bg-surface-muted text-primary hover:bg-surface-hover"
          : "theme-action hover:bg-action-hover"
      }`}
    >
      {mutation.isPending
        ? "מעדכן..."
        : isFollowing
          ? "בטל מעקב"
          : "עקוב אחרי הדיון"}
    </button>
  );
}
