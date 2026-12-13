# Private admin recovery setup

The recovery feature is intentionally disabled until the required Cloudflare secrets and delivery providers are configured. Never commit these values to GitHub or paste them into a chat.

## Required Cloudflare Worker secrets

- `ADMIN_RECOVERY_SECRET`: random secret with at least 32 characters. Generate a value locally (for example, with `openssl rand -hex 32`) and add it using `npx wrangler secret put ADMIN_RECOVERY_SECRET`.
- `RESEND_API_KEY`: API key from the email delivery account.
- `ADMIN_RECOVERY_FROM`: sender address on a domain verified with Resend, for example `Countzy Security <security@your-verified-domain>`.
- `TWILIO_ACCOUNT_SID`: Twilio account SID.
- `TWILIO_AUTH_TOKEN`: Twilio auth token.
- `TWILIO_FROM_NUMBER`: SMS-capable Twilio sender number in international format.

Add each value with `npx wrangler secret put SECRET_NAME`. Keep the secrets in the Cloudflare Worker environment only.

## Provider requirements

1. Verify the sender domain/address with Resend before expecting email delivery.
2. Confirm the Twilio account has SMS enabled and that its geographic permissions and sender configuration allow delivery to Pakistan (+92) and the mobile networks being used. Twilio availability and pricing depend on account and destination settings.
3. Do not enable recovery until both admin accounts have separately verified their email and mobile contacts in the private dashboard.

## Database migration

Migration `0003_admin_recovery_purpose.sql` adds the OTP purpose and destination fields. Apply it to the remote D1 database only after the pull request has been reviewed and explicitly approved for deployment:

```bash
npx wrangler d1 migrations apply countzy-reviews --remote
```

Do not run this migration against production before approval.

## OTP safeguards

- Six-digit OTP, five-minute expiry.
- OTP hashes are HMAC-SHA-256 using `ADMIN_RECOVERY_SECRET`; raw codes are not stored.
- Five verification attempts per code.
- Three code requests per account and purpose in ten minutes.
- Cloudflare rate limiting per IP.
- Successful password reset revokes existing admin sessions.
- The recovery start endpoint uses a generic response to avoid revealing whether an account/contact exists.

Email uses Resend. SMS uses Twilio. If either provider is not configured, that channel cannot send codes.
