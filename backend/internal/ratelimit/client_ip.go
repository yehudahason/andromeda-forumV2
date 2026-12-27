package ratelimit

import (
	"fmt"
	"net"
	"net/http"
	"net/netip"
	"strings"
)

// ClientIPResolver trusts X-Real-IP only from explicitly configured connection
// peers. The zero value trusts no proxies and uses the socket address.
type ClientIPResolver struct {
	trusted []netip.Prefix
}

// NewClientIPResolver parses comma-separated proxy IPs or CIDRs. Each trusted
// proxy must overwrite X-Real-IP with a verified client address.
func NewClientIPResolver(config string) (ClientIPResolver, error) {
	var resolver ClientIPResolver
	if strings.TrimSpace(config) == "" {
		return resolver, nil
	}
	for _, entry := range strings.Split(config, ",") {
		entry = strings.TrimSpace(entry)
		prefix, err := netip.ParsePrefix(entry)
		if err != nil {
			addr, addrErr := netip.ParseAddr(entry)
			if addrErr != nil || addr.Zone() != "" {
				return ClientIPResolver{}, fmt.Errorf("invalid trusted proxy IP or CIDR %q", entry)
			}
			addr = addr.Unmap()
			prefix = netip.PrefixFrom(addr, addr.BitLen())
		} else if prefix.Addr().Is4In6() {
			if prefix.Bits() < 96 {
				return ClientIPResolver{}, fmt.Errorf("invalid mapped IPv4 proxy CIDR %q", entry)
			}
			prefix = netip.PrefixFrom(prefix.Addr().Unmap(), prefix.Bits()-96)
		}
		if prefix.Bits() == 0 {
			return ClientIPResolver{}, fmt.Errorf("trusting every proxy address is not allowed: %q", entry)
		}
		resolver.trusted = append(resolver.trusted, prefix.Masked())
	}
	return resolver, nil
}

// ClientIP resolves a single canonical address for the rate-limit bucket.
// Untrusted peers, missing headers, duplicates and invalid values fall back
// to RemoteAddr; X-Forwarded-For and CF-Connecting-IP are never trusted here.
func (c ClientIPResolver) ClientIP(r *http.Request) string {
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		host = r.RemoteAddr
	}
	peer, err := netip.ParseAddr(host)
	if err != nil {
		return host
	}
	peer = peer.WithZone("").Unmap()
	for _, prefix := range c.trusted {
		if !prefix.Contains(peer) {
			continue
		}
		values := r.Header.Values("X-Real-IP")
		if len(values) == 1 {
			if addr, err := netip.ParseAddr(strings.TrimSpace(values[0])); err == nil && addr.Zone() == "" {
				return addr.Unmap().String()
			}
		}
		break
	}
	return peer.String()
}
