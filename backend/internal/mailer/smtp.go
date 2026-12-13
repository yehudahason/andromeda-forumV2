package mailer

import (
	"bytes"
	"context"
	"crypto/tls"
	"errors"
	"fmt"
	"io"
	"mime"
	"mime/quotedprintable"
	"net"
	"net/mail"
	"net/smtp"
	"os"
	"strconv"
	"strings"
	"time"
)

type Client struct {
	host     string
	port     int
	username string
	password string
	sender   mail.Address
}

// FromEnv returns a nil client when SMTP_HOST is unset.
func FromEnv() (*Client, error) {
	host := strings.TrimSpace(os.Getenv("SMTP_HOST"))
	if host == "" {
		return nil, nil
	}

	port := 587
	if value := strings.TrimSpace(os.Getenv("SMTP_PORT")); value != "" {
		var err error
		port, err = strconv.Atoi(value)
		if err != nil || port < 1 || port > 65535 {
			return nil, errors.New("SMTP_PORT must be a valid port number")
		}
	}

	sender, err := mail.ParseAddress(os.Getenv("SMTP_ADMIN_EMAIL"))
	if err != nil {
		return nil, errors.New("SMTP_ADMIN_EMAIL must be a valid sender address")
	}
	sender.Name = strings.TrimSpace(os.Getenv("SMTP_SENDER_NAME"))
	if strings.ContainsAny(sender.Name, "\r\n") {
		return nil, errors.New("SMTP_SENDER_NAME must be a single line")
	}

	username := strings.TrimSpace(os.Getenv("SMTP_USER"))
	if username == "" {
		username = sender.Address
	}
	password := os.Getenv("SMTP_PASSWORD")
	if password == "" {
		password = os.Getenv("MAILGUN_KEY")
	}
	if password == "" {
		return nil, errors.New("SMTP_PASSWORD or MAILGUN_KEY must be configured")
	}

	return &Client{host: host, port: port, username: username, password: password, sender: *sender}, nil
}

// Send submits one plain-text message. SMTP acceptance does not imply delivery.
func (c *Client) Send(ctx context.Context, to mail.Address, subject, text string) error {
	ctx, cancel := context.WithTimeout(ctx, 15*time.Second)
	defer cancel()
	var dialer net.Dialer
	conn, err := dialer.DialContext(ctx, "tcp", net.JoinHostPort(c.host, strconv.Itoa(c.port)))
	if err != nil {
		return fmt.Errorf("connect to SMTP: %w", err)
	}
	defer conn.Close()
	stop := context.AfterFunc(ctx, func() { _ = conn.Close() })
	defer stop()
	deadline, _ := ctx.Deadline()
	if err := conn.SetDeadline(deadline); err != nil {
		return fmt.Errorf("set SMTP deadline: %w", err)
	}

	tlsConfig := &tls.Config{ServerName: c.host, MinVersion: tls.VersionTLS12}
	return c.submit(conn, tlsConfig, to.Address, c.message(to, subject, text))
}

func (c *Client) submit(conn net.Conn, tlsConfig *tls.Config, recipient string, message []byte) error {
	transport := conn
	if c.port == 465 {
		transport = tls.Client(conn, tlsConfig)
	}
	session, err := smtp.NewClient(transport, c.host)
	if err != nil {
		return fmt.Errorf("start SMTP session: %w", err)
	}
	defer session.Close()
	if c.port != 465 {
		if err := session.StartTLS(tlsConfig); err != nil {
			return fmt.Errorf("start SMTP TLS: %w", err)
		}
	}
	if err := session.Auth(smtp.PlainAuth("", c.username, c.password, c.host)); err != nil {
		return fmt.Errorf("authenticate with SMTP: %w", err)
	}
	if err := session.Mail(c.sender.Address); err != nil {
		return fmt.Errorf("set SMTP sender: %w", err)
	}
	if err := session.Rcpt(recipient); err != nil {
		return fmt.Errorf("set SMTP recipient: %w", err)
	}
	data, err := session.Data()
	if err != nil {
		return fmt.Errorf("open SMTP message: %w", err)
	}
	if _, err := data.Write(message); err != nil {
		return fmt.Errorf("write SMTP message: %w", err)
	}
	if err := data.Close(); err != nil {
		return fmt.Errorf("submit SMTP message: %w", err)
	}
	_ = session.Quit()
	return nil
}

func (c *Client) message(to mail.Address, subject, text string) []byte {
	var message bytes.Buffer
	fmt.Fprintf(&message, "From: %s\r\nTo: %s\r\nSubject: %s\r\nDate: %s\r\n",
		c.sender.String(), to.String(), mime.QEncoding.Encode("UTF-8", subject), time.Now().Format(time.RFC1123Z))
	message.WriteString("MIME-Version: 1.0\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: quoted-printable\r\n\r\n")
	body := quotedprintable.NewWriter(&message)
	_, _ = io.WriteString(body, text)
	_ = body.Close()
	return message.Bytes()
}
