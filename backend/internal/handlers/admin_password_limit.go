package handlers

import (
	"slices"
	"sync"
	"time"
)

const (
	adminPasswordMaxAttempts = 5
	adminPasswordWindow      = time.Hour
)

type adminPasswordAttempts struct {
	unlocks  []time.Time
	failures []time.Time
}

type adminPasswordLimiter struct {
	mu          sync.Mutex
	clients     map[string]adminPasswordAttempts
	nextCleanup time.Time
}

// Unlock submissions and failed checks both have a rolling budget. Successful
// requests from an unlocked panel do not consume it as the user browses.
func (l *adminPasswordLimiter) check(client string, unlock, valid bool, clock func() time.Time) time.Duration {
	l.mu.Lock()
	defer l.mu.Unlock()

	now := clock()
	cutoff := now.Add(-adminPasswordWindow)
	if !now.Before(l.nextCleanup) {
		for key, attempts := range l.clients {
			if !hasRecentAttempt(attempts.unlocks, cutoff) && !hasRecentAttempt(attempts.failures, cutoff) {
				delete(l.clients, key)
			}
		}
		l.nextCleanup = now.Add(adminPasswordWindow)
	}

	attempts := l.clients[client]
	expired := func(at time.Time) bool { return !at.After(cutoff) }
	attempts.unlocks = slices.DeleteFunc(attempts.unlocks, expired)
	attempts.failures = slices.DeleteFunc(attempts.failures, expired)

	var retryAfter time.Duration
	if unlock && len(attempts.unlocks) == adminPasswordMaxAttempts {
		retryAfter = attempts.unlocks[0].Add(adminPasswordWindow).Sub(now)
	}
	if len(attempts.failures) == adminPasswordMaxAttempts {
		retryAfter = max(retryAfter, attempts.failures[0].Add(adminPasswordWindow).Sub(now))
	}
	if retryAfter == 0 {
		if unlock {
			attempts.unlocks = append(attempts.unlocks, now)
		}
		if !valid {
			attempts.failures = append(attempts.failures, now)
		}
	}

	if len(attempts.unlocks) == 0 && len(attempts.failures) == 0 {
		delete(l.clients, client)
	} else {
		if l.clients == nil {
			l.clients = make(map[string]adminPasswordAttempts)
		}
		l.clients[client] = attempts
	}
	return retryAfter
}

func hasRecentAttempt(attempts []time.Time, cutoff time.Time) bool {
	return len(attempts) > 0 && attempts[len(attempts)-1].After(cutoff)
}
