package ratelimit

import (
	"net"
	"net/http"
	"net/netip"
	"strconv"
	"time"
)

// ClientIP uses the connection peer because clients can set forwarding headers.
func ClientIP(remoteAddr string) string {
	host, _, err := net.SplitHostPort(remoteAddr)
	if err != nil {
		host = remoteAddr
	}
	if address, err := netip.ParseAddr(host); err == nil {
		return address.WithZone("").Unmap().String()
	}
	return host
}

func Reject(w http.ResponseWriter, delay time.Duration, message string) {
	seconds := (delay + time.Second - 1) / time.Second
	w.Header().Set("Retry-After", strconv.FormatInt(int64(seconds), 10))
	w.Header().Set("Cache-Control", "no-store")
	http.Error(w, message, http.StatusTooManyRequests)
}
