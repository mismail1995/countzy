# Countzy reviews: D1 setup and moderation

This migration creates the private review store used by the Worker API.
New submissions remain pending until a site owner approves them. The public
API returns approved reviews only.

## Privacy and publication rules

- Do not store email addresses, raw IP addresses, browser fingerprints, or other unnecessary visitor identifiers.
- Do not publish pending or rejected submissions.
- Do not display fabricated testimonials, ratings, or review counts.
- Keep moderation inside the private Cloudflare dashboard; never put an admin secret in frontend code.

## Cloudflare setup (required before enabling public submissions)

1. Open **Workers & Pages → D1 SQL Database** in Cloudflare.
2. Create a database named `countzy-reviews`.
3. Copy its database ID. This is an identifier, not a password or API token.
4. Open the database's SQL Console and run the complete contents of `migrations/0001_create_reviews.sql`.
5. Add a D1 binding named `REVIEWS_DB` to the Countzy Worker, using the real database ID.
6. Configure a Cloudflare rate limit for `POST /api/reviews` before making submissions publicly available.
7. Only after the binding and rate limit are configured should the review feature be deployed.

Do not commit a placeholder database ID or share Cloudflare credentials in chat.

## Moderation

List pending submissions:

```sql
SELECT id, rating, category, message, display_name, created_at
FROM reviews
WHERE status = 'pending'
ORDER BY created_at ASC;
```

Approve a genuine, appropriate review:

```sql
UPDATE reviews
SET status = 'approved',
    moderated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
WHERE id = 1 AND status = 'pending';
```

Reject a submission:

```sql
UPDATE reviews
SET status = 'rejected',
    moderated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
WHERE id = 1 AND status = 'pending';
```

Replace `1` with the actual row ID. Never approve a fabricated review or one that exposes private information.

## Current deployment status

The Worker API returns an honest unavailable response until `REVIEWS_DB`
is configured. This branch does not create the Cloudflare database, add the
binding, configure rate limiting, or deploy to production.
