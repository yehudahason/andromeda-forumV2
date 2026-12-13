package handlers

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"math"
	"net/http"
	"strconv"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/yehudahason/andromeda-forumV2/backend/internal/models"
)

const (
	ThreadReply    models.NotificationType = "thread_reply"
	PrivateMessage models.NotificationType = "private_message"
)

type Notification struct {
	ID              int64     `json:"id"`
	UserID          string    `json:"user_id"`
	ActorName       string    `json:"actor_name"`
	Type            string    `json:"type"`
	ThreadID        *int64    `json:"thread_id"`
	ForumID         *int64    `json:"forum_id"`
	ThreadTitle     string    `json:"thread_title"`
	ThreadPage      *int64    `json:"thread_page"`
	ReplyID         *string   `json:"reply_id"`
	MessageID       *int64    `json:"message_id"`
	PrivateThreadID *int64    `json:"private_thread_id"`
	ActorID         *string   `json:"actor_id"`
	IsRead          bool      `json:"is_read"`
	CreatedAt       time.Time `json:"created_at"`
	Total           int64     `json:"total"` //Total notification
}

func (h *Handler) GetNotifications(w http.ResponseWriter, r *http.Request) {
	user, err := h.Auth.GetUser(r)
	if err != nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	// Pagination
	const pageSize = 14

	page := 1

	if pageParam := r.URL.Query().Get("page"); pageParam != "" {
		page, err = strconv.Atoi(pageParam)
		if err != nil || page < 1 || page > math.MaxInt/pageSize {
			http.Error(w, "Invalid page number", http.StatusBadRequest)
			return
		}
	}
	//Total notification
	var total int64

	err = h.DB.QueryRow(
		r.Context(),
		`SELECT COUNT(*)
     FROM public.notifications
     WHERE user_id = $1`,
		user.ID,
	).Scan(&total)
	offset := (page - 1) * pageSize

	rows, err := h.DB.Query(r.Context(), `
		SELECT
			n.id,
			n.user_id::text,
			COALESCE(p.name, '') AS actor_name,
			n.type,
			n.thread_id,
			n.thread_page,
			n.reply_id::text,
			n.message_id,
			n.actor_id::text,
			n.is_read,
			n.created_at,
			COALESCE(t.title, '') AS thread_title,
			f.id AS forum_id,
			pm.thread_id AS private_thread_id

		FROM public.notifications AS n

		LEFT JOIN public.threads AS t
			ON t.id = n.thread_id

		LEFT JOIN public.forums AS f
			ON t.forum_id = f.id

		LEFT JOIN public.profiles AS p
			ON p.auth_user_id = n.actor_id

		LEFT JOIN public.private_messages AS pm
			ON pm.id = n.message_id

		WHERE n.user_id = $1

		ORDER BY n.created_at DESC, n.id DESC

		LIMIT 14 OFFSET $2
	`, user.ID, offset)

	if err != nil {
		slog.Error("Failed to fetch notifications", "error", err)
		http.Error(w, "Failed to fetch notifications", http.StatusInternalServerError)
		return
	}
	defer rows.Close()

	notifications := make([]Notification, 0)

	for rows.Next() {
		var n Notification

		err := rows.Scan(
			&n.ID,
			&n.UserID,
			&n.ActorName,
			&n.Type,
			&n.ThreadID,
			&n.ThreadPage,
			&n.ReplyID,
			&n.MessageID,
			&n.ActorID,
			&n.IsRead,
			&n.CreatedAt,
			&n.ThreadTitle,
			&n.ForumID,
			&n.PrivateThreadID,
		)

		if err != nil {
			http.Error(w, "Failed to scan notification", http.StatusInternalServerError)
			return
		}

		notifications = append(notifications, n)
	}

	if err := rows.Err(); err != nil {
		http.Error(w, "Failed to read notifications", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")

	response := struct {
		Notifications []Notification `json:"notifications"`
		Total         int64          `json:"total"`
		Page          int            `json:"page"`
		TotalPages    int64          `json:"total_pages"`
	}{
		Notifications: notifications,
		Total:         total,
		Page:          page,
		TotalPages:    (total + 13) / 14,
	}
	if err := json.NewEncoder(w).Encode(response); err != nil {
		slog.Error("Failed to encode notifications", "error", err)
	}
}
func (h *Handler) MarkNotificationRead(w http.ResponseWriter, r *http.Request) {
	user, err := h.Auth.GetUser(r)
	if err != nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	notificationID, err := strconv.ParseInt(
		r.PathValue("id"), 10, 64,
	)

	if err != nil || notificationID <= 0 {
		http.Error(w, "Invalid notification ID", http.StatusBadRequest)
		return
	}

	if r.URL.Query().Get("resolve_target") != "true" {
		result, err := h.DB.Exec(r.Context(), `
			UPDATE public.notifications
			SET is_read = TRUE
			WHERE id = $1 AND user_id = $2
		`, notificationID, user.ID)
		if err != nil {
			http.Error(w, "Failed to update notification", http.StatusInternalServerError)
			return
		}
		if result.RowsAffected() == 0 {
			http.Error(w, "Notification not found", http.StatusNotFound)
			return
		}
		w.WriteHeader(http.StatusNoContent)
		return
	}

	var forumID *int64
	var threadID, page int64
	var targetID string
	err = h.DB.QueryRow(r.Context(), `
		WITH opened AS (
			UPDATE public.notifications
			SET is_read = TRUE
			WHERE id = $1 AND user_id = $2
			RETURNING thread_id, reply_id, message_id
		)
		SELECT t.forum_id, t.id AS thread_id, r.id::text AS target_id,
			(SELECT COUNT(*) FROM public.replies AS earlier
			 WHERE earlier.thread_id = r.thread_id
			   AND (earlier.created_at, earlier.id) < (r.created_at, r.id)) / $3::bigint + 1 AS page
		FROM opened AS n
		JOIN public.replies AS r ON r.id = n.reply_id AND r.thread_id = n.thread_id
		JOIN public.threads AS t ON t.id = r.thread_id

		UNION ALL

		SELECT NULL::bigint, m.thread_id, m.id::text,
			(SELECT COUNT(*) FROM public.private_messages AS earlier
			 WHERE earlier.thread_id = m.thread_id
			   AND (earlier.created_at, earlier.id) < (m.created_at, m.id)) / $4::bigint + 1
		FROM opened AS n
		JOIN public.private_messages AS m ON m.id = n.message_id
		JOIN public.private_thread_participants AS p ON p.thread_id = m.thread_id AND p.user_id = $2
	`, notificationID, user.ID, replyPageSize, privatePageSize).Scan(&forumID, &threadID, &targetID, &page)

	if errors.Is(err, pgx.ErrNoRows) {
		http.Error(w, "Notification or target not found", http.StatusNotFound)
		return
	}
	if err != nil {
		http.Error(w, "Failed to open notification", http.StatusInternalServerError)
		return
	}

	var path string
	if forumID != nil {
		path = fmt.Sprintf("/forum/%d/%d/?tpage=%d#%s", *forumID, threadID, page, targetID)
	} else {
		path = fmt.Sprintf("/private/%d/?page=%d#%s", threadID, page, targetID)
	}
	w.Header().Set("Content-Type", "application/json")
	if err := json.NewEncoder(w).Encode(struct {
		Path string `json:"path"`
	}{Path: path}); err != nil {
		slog.Error("Failed to encode notification destination", "error", err)
	}
}

func (h *Handler) MarkAllNotificationsRead(w http.ResponseWriter, r *http.Request) {
	user, err := h.Auth.GetUser(r)
	if err != nil {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	_, err = h.DB.Exec(r.Context(), `
		UPDATE public.notifications
		SET is_read = TRUE
		WHERE user_id = $1
		  AND is_read = FALSE
	`, user.ID)

	if err != nil {
		http.Error(w, "Failed to update notifications", http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusNoContent)
}
func (h *Handler) InsertNotification(
	ctx context.Context,
	db *sql.DB,
	userID string,
	actorID string,
	notificationType models.NotificationType,
	threadID *int64,
	replyID *string,
	messageID *int64,
) error {

	switch notificationType {
	case ThreadReply:
		if threadID == nil || replyID == nil || messageID != nil {
			return errors.New("thread reply requires threadID and replyID")
		}

	case PrivateMessage:
		if messageID == nil || threadID != nil || replyID != nil {
			return errors.New("private message requires messageID")
		}

	default:
		return errors.New("invalid notification type")
	}

	const query = `
		INSERT INTO public.notifications (
			user_id,
			actor_id,
			type,
			thread_id,
			reply_id,
			message_id
		)
		VALUES ($1, $2, $3, $4, $5, $6)
		ON CONFLICT DO NOTHING
	`

	_, err := db.ExecContext(
		ctx,
		query,
		userID,
		actorID,
		notificationType,
		threadID,
		replyID,
		messageID,
	)

	return err
}

func (h *Handler) NotifyThreadFollowers(
	ctx context.Context,
	threadID int64,
	replyID uuid.UUID,
	actorID uuid.UUID,
) error {

	const query = `
		INSERT INTO public.notifications (
			user_id,
			actor_id,
			type,
			thread_id,
			reply_id
		)
		SELECT
			tf.user_id,
			$3,
			'thread_reply',
			$1,
			$2::uuid
		FROM public.thread_follows AS tf
		WHERE tf.thread_id = $1
		  AND tf.user_id <> $3::uuid
		ON CONFLICT DO NOTHING
	`

	_, err := h.DB.Exec(
		ctx,
		query,
		threadID,
		replyID,
		actorID,
	)

	return err
}

// Follow thread func

func (h *Handler) GetPrivateThreadID(ctx context.Context, messageID int64) (int64, error) {
	var threadID int64

	err := h.DB.QueryRow(ctx, `
		SELECT thread_id
		FROM public.private_messages
		WHERE id = $1
	`, messageID).Scan(&threadID)

	if err != nil {
		return 0, err
	}

	return threadID, nil
}
