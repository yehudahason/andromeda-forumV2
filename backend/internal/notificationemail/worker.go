package notificationemail

import (
	"context"
	"errors"
	"log/slog"
	"net/mail"
	"net/url"
	"strconv"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

const maxAttempts = 3

type sender interface {
	Send(context.Context, mail.Address, string, string) error
}

// A claim also schedules a retry. The lease prevents concurrent workers from
// sending the same job while SMTP is in progress, without holding a row lock.
const claimSQL = `
	WITH next AS (
		SELECT notification_id
		FROM public.notification_email_queue
		WHERE available_at <= now()
		ORDER BY available_at, notification_id
		LIMIT 1
		FOR UPDATE SKIP LOCKED
	), claimed AS (
		UPDATE public.notification_email_queue AS q
		SET attempts = q.attempts + 1,
		    available_at = now() + interval '5 minutes' * (q.attempts + 1)
		FROM next
		WHERE q.notification_id = next.notification_id
		RETURNING q.notification_id, q.attempts
	)
	SELECT q.notification_id, q.attempts, n.type, COALESCE(u.email, '') AS email
	FROM claimed AS q
	JOIN public.notifications AS n ON n.id = q.notification_id
	LEFT JOIN public.notification_email_preferences AS p ON p.user_id = n.user_id
	LEFT JOIN auth.users AS u ON u.id = n.user_id AND u.email_confirmed_at IS NOT NULL
		AND CASE n.type
			WHEN 'thread_reply' THEN COALESCE(p.thread_replies, TRUE)
			WHEN 'private_message' THEN COALESCE(p.private_messages, TRUE) AND EXISTS (
				SELECT 1 FROM public.private_messages AS m
				JOIN public.private_thread_participants AS participant ON participant.thread_id = m.thread_id
				WHERE m.id = n.message_id AND participant.user_id = n.user_id
			)
			ELSE FALSE
		END
`

func Run(ctx context.Context, db *pgxpool.Pool, smtp sender, logger *slog.Logger, appURL string) {
	appURL = strings.TrimSpace(appURL)
	if appURL == "" {
		logger.Warn("notification email delivery requires NOTIFICATION_EMAIL_BASE_URL")
		return
	}
	base, err := url.Parse(appURL)
	if err != nil || (base.Scheme != "https" && base.Scheme != "http") || base.Host == "" ||
		base.User != nil || base.RawQuery != "" || base.Fragment != "" {
		logger.Error("invalid NOTIFICATION_EMAIL_BASE_URL")
		return
	}

	ticker := time.NewTicker(10 * time.Second)
	defer ticker.Stop()
	for ctx.Err() == nil {
		for range 20 {
			found, err := deliverNext(ctx, db, smtp, logger, base)
			if err != nil && ctx.Err() == nil {
				logger.Error("process notification email queue", "error", err)
			}
			if err != nil || !found {
				break
			}
		}
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
		}
	}
}

func deliverNext(ctx context.Context, db *pgxpool.Pool, smtp sender, logger *slog.Logger, base *url.URL) (bool, error) {
	var id int64
	var attempts int
	var kind, email string
	err := db.QueryRow(ctx, claimSQL).Scan(&id, &attempts, &kind, &email)
	if errors.Is(err, pgx.ErrNoRows) {
		return false, nil
	}
	if err != nil {
		return false, err
	}

	address, addressErr := mail.ParseAddress(email)
	if addressErr == nil && attempts <= maxAttempts {
		subject := "תגובה חדשה בפורום"
		if kind == "private_message" {
			subject = "הודעה פרטית חדשה"
		}
		link := base.JoinPath("notification", strconv.FormatInt(id, 10))
		unsubscribeLink := base.JoinPath("notification")
		text := subject + "\n\nלפתיחת ההתראה:\n" + link.String() +
			"\n\nלביטול קבלת התראות בדוא״ל:\n" + unsubscribeLink.String()
		if err := smtp.Send(ctx, mail.Address{Address: address.Address}, subject, text); err != nil {
			logger.Warn("notification email delivery failed", "notification_id", id, "attempt", attempts, "error", err)
			if attempts < maxAttempts {
				return true, nil
			}
		}
	}

	_, err = db.Exec(ctx, `
		DELETE FROM public.notification_email_queue WHERE notification_id = $1 AND attempts = $2
	`, id, attempts)
	return true, err
}
