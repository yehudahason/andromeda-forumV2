package ratelimit

import (
	"net/http/httptest"
	"testing"
)

func TestClientIPResolver(t *testing.T) {
	resolver, err := NewClientIPResolver("172.18.0.2, 2001:db8:1::/64, ::ffff:192.0.2.0/120")
	if err != nil {
		t.Fatal(err)
	}
	for _, tc := range []struct {
		name, peer string
		realIP     []string
		want       string
	}{
		{"trusted IPv4", "172.18.0.2:1234", []string{"198.51.100.10"}, "198.51.100.10"},
		{"trusted IPv6", "[2001:db8:1::2]:1234", []string{"2001:db8:2::10"}, "2001:db8:2::10"},
		{"mapped peer and visitor", "[::ffff:192.0.2.2]:1234", []string{"::ffff:198.51.100.10"}, "198.51.100.10"},
		{"untrusted peer", "172.18.0.3:1234", []string{"198.51.100.10"}, "172.18.0.3"},
		{"missing header", "172.18.0.2:1234", nil, "172.18.0.2"},
		{"invalid header", "172.18.0.2:1234", []string{"invalid"}, "172.18.0.2"},
		{"IP list", "172.18.0.2:1234", []string{"198.51.100.10, 198.51.100.11"}, "172.18.0.2"},
		{"duplicate headers", "172.18.0.2:1234", []string{"198.51.100.10", "198.51.100.11"}, "172.18.0.2"},
		{"header with port", "172.18.0.2:1234", []string{"198.51.100.10:1234"}, "172.18.0.2"},
		{"IPv6 zone in header", "172.18.0.2:1234", []string{"fe80::1%eth0"}, "172.18.0.2"},
		{"invalid peer", "invalid", []string{"198.51.100.10"}, "invalid"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			r := httptest.NewRequest("GET", "/", nil)
			r.RemoteAddr = tc.peer
			r.Header.Set("X-Forwarded-For", "203.0.113.99")
			r.Header.Set("CF-Connecting-IP", "203.0.113.99")
			for _, v := range tc.realIP {
				r.Header.Add("X-Real-IP", v)
			}
			if got := resolver.ClientIP(r); got != tc.want {
				t.Fatalf("address = %q, want %q", got, tc.want)
			}
		})
	}
}

func TestClientIPResolverWithoutTrustedProxies(t *testing.T) {
	resolver, err := NewClientIPResolver(" ")
	if err != nil {
		t.Fatal(err)
	}
	r := httptest.NewRequest("GET", "/", nil)
	r.RemoteAddr = "[::ffff:192.0.2.1]:1234"
	r.Header.Set("X-Real-IP", "198.51.100.10")
	if got := resolver.ClientIP(r); got != "192.0.2.1" {
		t.Fatalf("address = %q, want direct peer", got)
	}
}

func TestInvalidTrustedProxyConfiguration(t *testing.T) {
	for _, config := range []string{"invalid", "172.18.0.2,", "192.0.2.1/33", "0.0.0.0/0", "::/0", "::ffff:0.0.0.0/96", "::ffff:192.0.2.1/80", "fe80::1%eth0"} {
		t.Run(config, func(t *testing.T) {
			if _, err := NewClientIPResolver(config); err == nil {
				t.Fatal("configuration should be rejected")
			}
		})
	}
}
