import { privateRequest } from "./privateRequest";

export interface Notification {
  id: number;
  user_id: string; //Who receive notification
  type: "thread_reply" | "private_message";
  thread_id: number | null; //thread id
  thread_page: number | null;
  forum_id: number | null;
  thread_title: string | "";
  reply_id: string | null;
  message_id: number | null;
  private_thread_id: number | null; //private-message thread id
  actor_id: string | null;
  actor_name: string | null; // Who trigger notification
  is_read: boolean;
  created_at: string;
}

export interface NotificationResponse {
  notifications: Notification[];
  total: number;
  page: number;
  total_pages: number;
}

export interface NotificationEmailPreferences {
  thread_replies: boolean;
  private_messages: boolean;
}

export function getNotificationEmailPreferences(signal?: AbortSignal): Promise<NotificationEmailPreferences> {
  return privateRequest("/api/notifications/email-preferences", { signal });
}

export function setNotificationEmailPreferences(
  preferences: NotificationEmailPreferences,
): Promise<NotificationEmailPreferences> {
  return privateRequest("/api/notifications/email-preferences", {
    method: "PUT",
    body: preferences,
  });
}
// Get all notifications
export function getNotifications(
  page: number,
  signal?: AbortSignal,
): Promise<NotificationResponse> {
  return privateRequest(`/api/notifications?page=${page}`, {
    method: "GET",
    signal,
  });
}

export function openNotification(
  notificationID: string,
  signal?: AbortSignal,
): Promise<{ path: string }> {
  return privateRequest(`/api/notifications/${notificationID}/read?resolve_target=true`, {
    method: "PUT",
    signal,
  });
}

// Mark all notifications as read
export function markAllNotificationsRead(signal?: AbortSignal): Promise<void> {
  return privateRequest("/api/notifications/read-all", {
    method: "PUT",
    signal,
  });
}
