package ratelimit

import (
	"net/http"
	"strconv"
	"time"
)

func Reject(w http.ResponseWriter, delay time.Duration, message string) {
	seconds := (delay + time.Second - 1) / time.Second
	w.Header().Set("Retry-After", strconv.FormatInt(int64(seconds), 10))
	w.Header().Set("Cache-Control", "no-store")
	http.Error(w, message, http.StatusTooManyRequests)
}
