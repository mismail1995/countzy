# Private admin recovery setup

The private admin recovery feature uses email OTP only. SMS/Twilio recovery is not supported and does not require a paid SMS provider.

## Required Cloudflare Worker settings

- `ADMIN_RECOVERY_SECRET`: random secret with at least 32 characters. Generate it locally and add it as a Cloudflare Secret.
- `RESEND_API_KEY`: API key from the Resend email delivery account. Add it as a Cloudflare Secret.
- `ADMIN_RECOVERY_FROM`: sender address on a domain verified with Resend, for example `Countzy Admin <noreply@mail.example.com>`. Add it as a normal Worker variable.

Keep secret values in the Cloudflare Worker environment only. Never commit them to GitHub or paste them into chat.

## Email provider requirements

1. Verify the sender domain/address with Resend before expecting email delivery.
2. Confirm the sender address matches the verified Resend domain.
3. Each admin account must verify its recovery email in the private dashboard before password recovery can send a code.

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

Password recovery and contact verification send codes by email through Resend only.
