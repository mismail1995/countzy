# Countzy reviews: D1 setup and moderation

This phase defines the database schema only. It does not connect a database,
enable the review API, or change the live website.

## Privacy and publication rules

- New submissions must be stored with status `pending`.
- Only rows with status `approved` may be returned by a future public API.
- Never expose pending or rejected rows publicly.
- Do not store email addresses, raw IP addresses, browser fingerprints, or
  other unnecessary visitor identifiers.
- The visitor-facing form must clearly say when a review has not been saved.
- Do not display fabricated testimonials, ratings, or review counts.

## Create the database when Cloudflare access is available

1. In Cloudflare, open **Workers & Pages → D1 SQL Database**.
2. Create a database named `countzy-reviews`.
3. Record the database ID. It is an identifier, not an API token or password.
4. Apply `migrations/0001_create_reviews.sql` to that database.
5. Only then add a D1 binding named `REVIEWS_DB` to the Worker configuration,
   using the real database ID. Never commit a placeholder ID.

No Cloudflare credentials, API tokens, or passwords should be shared in chat.

## Manual moderation (private Cloudflare D1 console)

List submissions awaiting review:

```sql
SELECT id, rating, category, message, display_name, created_at
FROM reviews
WHERE status = 'pending'
ORDER BY created_at ASC;
```

Approve one after checking it is genuine and appropriate:

```sql
UPDATE reviews
SET status = 'approved',
    moderated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
WHERE id = 1 AND status = 'pending';
```

Reject one:

```sql
UPDATE reviews
SET status = 'rejected',
    moderated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
WHERE id = 1 AND status = 'pending';
```

Replace `1` with the actual row ID. Keep moderation inside the private
Cloudflare dashboard; never put an admin secret in frontend code.

## Not included yet

The Worker API, D1 binding, rate limiting, frontend integration, and automated
moderation controls are separate implementation steps. Do not deploy this
schema phase as a functioning review feature until those steps are complete.
