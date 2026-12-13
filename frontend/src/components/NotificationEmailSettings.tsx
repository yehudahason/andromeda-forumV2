import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  getNotificationEmailPreferences,
  setNotificationEmailPreferences,
  type NotificationEmailPreferences,
} from "../fetchMethods/privateMessagesEndpoints/notificationFuncs";
import { useUserStore } from "../stores/userStore";

export default function NotificationEmailSettings() {
  const userID = useUserStore((state) => state.user?.id);
  const queryClient = useQueryClient();
  const { data, isError } = useQuery({
    queryKey: ["notificationEmailPreferences", userID],
    queryFn: ({ signal }) => getNotificationEmailPreferences(signal),
    enabled: !!userID,
  });
  const save = useMutation({
    mutationFn: ({ preferences }: { userID: string; preferences: NotificationEmailPreferences }) =>
      setNotificationEmailPreferences(preferences),
    onMutate: ({ userID: id }) =>
      queryClient.cancelQueries({ queryKey: ["notificationEmailPreferences", id], exact: true }),
    onSuccess: (preferences, request) => {
      queryClient.setQueryData(["notificationEmailPreferences", request.userID], preferences);
    },
  });

  if (!userID) return null;

  const saving = save.isPending && save.variables.userID === userID;
  const shown = saving ? save.variables.preferences : data;

  function update(preference: keyof NotificationEmailPreferences, checked: boolean) {
    if (!userID || !data || save.isPending) return;
    save.mutate({ userID, preferences: { ...data, [preference]: checked } });
  }

  return (
    <fieldset className="mb-6 rounded-lg border border-line bg-content px-4 pb-4">
      <legend className="px-2 font-semibold text-primary">התראות באימייל</legend>
      <p className="mb-3 text-sm text-muted">
        נשלח קישור להתראה החדשה לכתובת האימייל המאומתת של החשבון.
      </p>
      {shown ? (
        <div className="flex flex-wrap gap-x-6 gap-y-3">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              className="size-4 accent-action"
              checked={shown.thread_replies}
              disabled={saving}
              onChange={(event) => update("thread_replies", event.target.checked)}
            />
            תגובות בנושאים שאני עוקב אחריהם
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              className="size-4 accent-action"
              checked={shown.private_messages}
              disabled={saving}
              onChange={(event) => update("private_messages", event.target.checked)}
            />
            הודעות פרטיות
          </label>
        </div>
      ) : isError ? (
        <p role="alert" className="text-danger">לא ניתן לטעון את הגדרות האימייל.</p>
      ) : (
        <p className="text-subtle">טוען הגדרות אימייל...</p>
      )}
      {save.isError && save.variables?.userID === userID && (
        <p role="alert" className="mt-2 text-danger">ההגדרות לא נשמרו. יש לנסות שוב.</p>
      )}
      {save.isSuccess && save.variables.userID === userID && (
        <p role="status" className="mt-2 text-sm text-success">ההגדרות נשמרו.</p>
      )}
    </fieldset>
  );
}
