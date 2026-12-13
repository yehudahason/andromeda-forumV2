package handlers

import "net/http"

type notificationEmailPreferences struct {
	ThreadReplies   bool `json:"thread_replies"`
	PrivateMessages bool `json:"private_messages"`
}

func (h *Handler) GetNotificationEmailPreferences(w http.ResponseWriter, r *http.Request) {
	userID, ok := h.privateAuth(w, r)
	if !ok {
		return
	}

	var preferences notificationEmailPreferences
	err := h.DB.QueryRow(r.Context(), `
		SELECT COALESCE(p.thread_replies, TRUE) AS thread_replies,
		       COALESCE(p.private_messages, TRUE) AS private_messages
		FROM auth.users AS u
		LEFT JOIN public.notification_email_preferences AS p ON p.user_id = u.id
		WHERE u.id = $1
	`, userID).Scan(&preferences.ThreadReplies, &preferences.PrivateMessages)
	if err != nil {
		h.privateInternalError(w, "load notification email preferences", err)
		return
	}
	w.Header().Set("Cache-Control", "no-store")
	h.privateWriteJSON(w, http.StatusOK, preferences)
}

func (h *Handler) SetNotificationEmailPreferences(w http.ResponseWriter, r *http.Request) {
	userID, ok := h.privateAuth(w, r)
	if !ok {
		return
	}

	var input struct {
		ThreadReplies   *bool `json:"thread_replies"`
		PrivateMessages *bool `json:"private_messages"`
	}
	if !h.privateDecodeJSON(w, r, &input) {
		return
	}
	if input.ThreadReplies == nil || input.PrivateMessages == nil {
		http.Error(w, "Both email preferences are required", http.StatusBadRequest)
		return
	}

	var preferences notificationEmailPreferences
	err := h.DB.QueryRow(r.Context(), `
		WITH saved AS (
			INSERT INTO public.notification_email_preferences (user_id, thread_replies, private_messages)
			VALUES ($1, $2, $3)
			ON CONFLICT (user_id) DO UPDATE SET
				thread_replies = EXCLUDED.thread_replies,
				private_messages = EXCLUDED.private_messages
			RETURNING user_id, thread_replies, private_messages
		), cancelled AS (
			DELETE FROM public.notification_email_queue AS q
			USING public.notifications AS n, saved AS p
			WHERE q.notification_id = n.id AND n.user_id = p.user_id
			  AND ((n.type = 'thread_reply' AND NOT p.thread_replies)
			    OR (n.type = 'private_message' AND NOT p.private_messages))
		)
		SELECT thread_replies, private_messages FROM saved
	`, userID, *input.ThreadReplies, *input.PrivateMessages).Scan(&preferences.ThreadReplies, &preferences.PrivateMessages)
	if err != nil {
		h.privateInternalError(w, "save notification email preferences", err)
		return
	}
	w.Header().Set("Cache-Control", "no-store")
	h.privateWriteJSON(w, http.StatusOK, preferences)
}
