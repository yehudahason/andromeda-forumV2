package handlers

import (
	"log/slog"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/yehudahason/andromeda-forumV2/backend/internal/auth"
	"github.com/yehudahason/andromeda-forumV2/backend/internal/mailer"
)

// Handler groups HTTP endpoints and their shared dependencies.
type Handler struct {
	DB     *pgxpool.Pool
	Logger *slog.Logger
	Auth   *auth.Service
	Mailer *mailer.Client

	adminPasswordAttempts adminPasswordLimiter
}

func New(db *pgxpool.Pool, logger *slog.Logger, authentication *auth.Service) *Handler {
	return &Handler{DB: db, Logger: logger, Auth: authentication}
}
