package handlers

import (
	"log/slog"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/yehudahason/andromeda-forumV2/backend/internal/auth"
	"github.com/yehudahason/andromeda-forumV2/backend/internal/mailer"
	"github.com/yehudahason/andromeda-forumV2/backend/internal/ratelimit"
)

// Handler groups HTTP endpoints and their shared dependencies.
type Handler struct {
	DB     *pgxpool.Pool
	Logger *slog.Logger
	Auth   *auth.Service
	Mailer *mailer.Client

	clientIPs             ratelimit.ClientIPResolver
	adminPasswordAttempts adminPasswordLimiter
}

func New(db *pgxpool.Pool, logger *slog.Logger, authentication *auth.Service, clientIPs ratelimit.ClientIPResolver) *Handler {
	return &Handler{DB: db, Logger: logger, Auth: authentication, clientIPs: clientIPs}
}
