package handlers

import (
	"crypto/sha256"
	"crypto/subtle"
	"encoding/json"
	"io"
	"net/http"
	"os"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/yehudahason/andromeda-forumV2/backend/internal/ratelimit"
)

type roleUser struct {
	ID   uuid.UUID `json:"id"`
	Name string    `json:"name"`
	Role string    `json:"role"`
}

func (h *Handler) requireAdminPassword(w http.ResponseWriter, r *http.Request, supplied string, unlock bool) bool {
	w.Header().Set("Cache-Control", "no-store")
	password := os.Getenv("ADMIN_PASSWORD")
	if password == "" {
		http.Error(w, "Admin access is unavailable", http.StatusServiceUnavailable)
		return false
	}

	want := sha256.Sum256([]byte(password))
	got := sha256.Sum256([]byte(supplied))
	valid := subtle.ConstantTimeCompare(want[:], got[:]) == 1
	if delay := h.adminPasswordAttempts.check(ratelimit.ClientIP(r.RemoteAddr), unlock, valid, time.Now); delay > 0 {
		ratelimit.Reject(w, delay, "Too many admin password attempts")
		return false
	}
	if !valid {
		w.Header().Set("WWW-Authenticate", "Bearer")
		http.Error(w, "Invalid admin password", http.StatusUnauthorized)
		return false
	}
	return true
}

func adminBearerPassword(r *http.Request) string {
	scheme, supplied, ok := strings.Cut(r.Header.Get("Authorization"), " ")
	if !ok || !strings.EqualFold(scheme, "Bearer") {
		return ""
	}
	return supplied
}

func (h *Handler) VerifyAdminPassword(w http.ResponseWriter, r *http.Request) {
	if h.requireAdminPassword(w, r, adminBearerPassword(r), true) {
		w.WriteHeader(http.StatusNoContent)
	}
}

func (h *Handler) ListRoleUsers(w http.ResponseWriter, r *http.Request) {
	if !h.requireAdminPassword(w, r, adminBearerPassword(r), false) {
		return
	}

	rows, err := h.DB.Query(r.Context(), `
		SELECT id, name, role
		FROM public.profiles
		WHERE auth_user_id IS NOT NULL
		ORDER BY name, id
	`)
	if err != nil {
		h.Logger.Error("list role users", "error", err)
		http.Error(w, "Could not load users", http.StatusInternalServerError)
		return
	}

	users, err := pgx.CollectRows(rows, pgx.RowToStructByPos[roleUser])
	if err != nil {
		h.Logger.Error("read role users", "error", err)
		http.Error(w, "Could not load users", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	if err := json.NewEncoder(w).Encode(users); err != nil {
		h.Logger.Error("encode role users", "error", err)
	}
}

func (h *Handler) SetUserRole(w http.ResponseWriter, r *http.Request) {
	if !h.requireAdminPassword(w, r, adminBearerPassword(r), false) {
		return
	}

	id, err := uuid.Parse(r.PathValue("id"))
	if err != nil {
		http.Error(w, "Invalid user ID", http.StatusBadRequest)
		return
	}

	var input struct {
		Role string `json:"role"`
	}
	decoder := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1024))
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(&input); err != nil || decoder.Decode(new(any)) != io.EOF {
		http.Error(w, "Invalid role update", http.StatusBadRequest)
		return
	}
	switch input.Role {
	case "admin", "moderator", "user", "banned":
	default:
		http.Error(w, "Role must be admin, moderator, user, or banned", http.StatusBadRequest)
		return
	}

	result, err := h.DB.Exec(r.Context(), `
		UPDATE public.profiles
		SET role = $1
		WHERE id = $2 AND auth_user_id IS NOT NULL
	`, input.Role, id)
	if err != nil {
		h.Logger.Error("set user role", "error", err)
		http.Error(w, "Could not update role", http.StatusInternalServerError)
		return
	}
	if result.RowsAffected() == 0 {
		http.Error(w, "User not found", http.StatusNotFound)
		return
	}

	h.Logger.Info("user role updated", "user_id", id, "role", input.Role)
	w.WriteHeader(http.StatusNoContent)
}
