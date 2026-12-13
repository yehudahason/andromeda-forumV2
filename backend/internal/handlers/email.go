package handlers

import (
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/mail"
	"strings"

	"github.com/yehudahason/andromeda-forumV2/backend/internal/auth"
)

func (h *Handler) SendEmail(w http.ResponseWriter, r *http.Request) {
	user, err := h.Auth.GetUser(r)
	if errors.Is(err, auth.ErrUnauthorized) {
		w.Header().Set("WWW-Authenticate", "Bearer")
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}
	if err != nil {
		h.Logger.Error("authenticate email request", "error", err)
		http.Error(w, "Internal server error", http.StatusInternalServerError)
		return
	}
	if user.Role != "admin" {
		http.Error(w, "Forbidden", http.StatusForbidden)
		return
	}
	if h.Mailer == nil {
		http.Error(w, "Email is not configured", http.StatusServiceUnavailable)
		return
	}

	var input struct {
		To      string `json:"to"`
		Subject string `json:"subject"`
		Text    string `json:"text"`
	}
	decoder := json.NewDecoder(http.MaxBytesReader(w, r.Body, 128<<10))
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(&input); err != nil || decoder.Decode(&struct{}{}) != io.EOF {
		http.Error(w, "Expected one JSON object with to, subject, and text", http.StatusBadRequest)
		return
	}
	to, err := mail.ParseAddress(input.To)
	if err != nil || strings.ContainsAny(input.To, "\r\n") {
		http.Error(w, "A single recipient email address is required", http.StatusBadRequest)
		return
	}
	subject := strings.TrimSpace(input.Subject)
	if subject == "" || len(subject) > 200 || strings.ContainsAny(input.Subject, "\r\n") {
		http.Error(w, "Subject must be a single line of 1 to 200 bytes", http.StatusBadRequest)
		return
	}
	if strings.TrimSpace(input.Text) == "" || len(input.Text) > 64<<10 {
		http.Error(w, "Message text is required and must be at most 64 KiB", http.StatusBadRequest)
		return
	}

	if err := h.Mailer.Send(r.Context(), mail.Address{Address: to.Address}, subject, input.Text); err != nil {
		h.Logger.Error("send email", "error", err)
		http.Error(w, "Mail server could not accept the message", http.StatusBadGateway)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}
