# Private admin recovery setup

The private admin recovery feature uses email OTP only. SMS/Twilio recovery is not supported and does not require a paid SMS provider.

## Required Cloudflare Worker settings

- `ADMIN_SETUP_SECRET`: a separate, randomly generated secret of at least 32 characters. It authorizes the one-time private creation of up to two admin accounts. Add it as a Cloudflare Secret.
- `ADMIN_RECOVERY_SECRET`: a different random secret with at least 32 characters. It protects OTP hashes. Add it as a Cloudflare Secret.
- `RESEND_API_KEY`: API key from the Resend email delivery account. Add it as a Cloudflare Secret.
- `ADMIN_RECOVERY_FROM`: sender address on a domain verified with Resend, for example `Countzy Admin <noreply@mail.example.com>`. Add it as a normal Worker variable.

Do not reuse one secret for both setup and recovery. Generate both secrets locally (for example, with a cryptographically secure random-number generator); never paste either value into GitHub or chat.

## One-time admin account provisioning

After the code is deployed and the D1 migrations are applied, create each of the two authorised accounts by sending a same-origin HTTPS POST request to `/api/admin/setup` with the `X-Admin-Setup-Secret` header and a JSON body containing `username`, `displayName`, and a temporary `password` (at least 14 characters). The optional `email` can be added here or later from the signed-in dashboard. Use a unique temporary password for each account and change it at first sign-in. Keep the setup secret private; once both accounts exist, the endpoint refuses further account creation.

Do not send setup requests or provision accounts before production deployment is explicitly approved.

Keep secret values in the Cloudflare Worker environment only. Never commit them to GitHub or paste them into chat.

## Email provider requirements

1. Verify the sender domain/address with Resend before expecting email delivery.
2. Confirm the sender address matches the verified Resend domain.
3. Each admin account must verify its recovery email in the private dashboard before password recovery can send a code.

## Database migration

Migration `0003_admin_recovery_purpose.sql` adds the OTP purpose and destination fields. Apply it to the remote D1 database only after the pull request has been reviewed and explicitly approved for deployment:

Apply both migrations in order, after confirming the D1 database name and binding in the project's Wrangler configuration:

```bash
npx wrangler d1 migrations apply countzy-reviews --remote
```

The migration command applies all pending migrations in the configured migrations directory in order. Confirm that migrations `0002_create_admin_auth.sql` and `0003_admin_recovery_purpose.sql` are both pending and included before approving the production migration. Never apply only `0003` to a database that does not yet have the admin tables from `0002`.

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
