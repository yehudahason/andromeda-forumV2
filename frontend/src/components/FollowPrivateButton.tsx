import { useMutation, useQueryClient } from "@tanstack/react-query";
import { followPrivateThread } from "../fetchMethods/privateMessagesEndpoints/followPrivateThread";
import { unFollowPrivateThread } from "../fetchMethods/privateMessagesEndpoints/unFollowPrivatethread";

type FollowButtonProps = {
  threadID: number;
  isFollowing: boolean;
};

export default function FollowPrivateButton({
  threadID,
  isFollowing,
}: FollowButtonProps) {
  const queryClient = useQueryClient();

  const queryKey = ["privateMessages", threadID, 1];

  const mutation = useMutation({
    mutationFn: async (follow: boolean) => {
      if (follow) {
        await followPrivateThread(threadID);
      } else {
        await unFollowPrivateThread(threadID);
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

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={mutation.isPending}
      className={`sm:px-4 px-2 py-2 cursor-pointer rounded-lg font-medium transition-colors disabled:opacity-50 ${
        isFollowing
          ? "bg-gray-600 text-white hover:bg-gray-700"
          : "bg-sky-400 text-black hover:bg-sky-500"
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
