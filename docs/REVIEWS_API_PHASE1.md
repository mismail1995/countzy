# Countzy Reviews API — Phase 1

This phase adds Worker API routes backed by the D1 schema in PR #8. It does not activate reviews on the live site.

## Required Cloudflare setup before activation

1. Create the D1 database and apply `migrations/0001_create_reviews.sql`.
2. Add a Worker D1 binding named `REVIEWS_DB` pointing to that database.
3. Configure a Cloudflare rate-limiting rule for `POST /api/reviews` before accepting public submissions. The API deliberately does not store raw IP addresses or browser fingerprints; application-level throttling still needs to be configured at the edge.
4. Test the API in a non-production environment first.

If `REVIEWS_DB` is not bound, both API methods fail closed with HTTP 503. They do not pretend a review was saved.

## Routes

### `GET /api/reviews`

Returns up to 20 newest approved reviews and the approved review count / average rating. Pending and rejected reviews are never returned.

### `POST /api/reviews`

Accepts same-origin JSON:

```json
{
  "rating": 5,
  "category": "general",
  "message": "The word counter is simple and useful.",
  "displayName": "A visitor",
  "website": ""
}
```

- Rating: required integer from 1 to 5.
- Category: `general`, `word-counter`, `document-reading`, or `other`.
- Message: required, 10–2,000 characters.
- Display name: optional, up to 40 characters.
- `website`: hidden honeypot field; leave empty.
- New rows are always saved as `pending`.

The API checks same-origin requests, JSON content type, and an 8 KB body limit. It stores no email, raw IP, browser fingerprint, page URL, or user-agent.

## Moderation

There is intentionally no public admin endpoint and no admin secret in frontend code. Until a private authenticated moderation interface is built, approve or reject submissions through the Cloudflare D1 console using the SQL instructions in `docs/REVIEWS_D1_SETUP.md`.

## Not included in this phase

- No D1 database has been provisioned or bound.
- The visitor feedback form is not yet connected to these routes.
- No live review submission or display is enabled.
- No edge rate-limit rule has been configured.
- No production deployment has been performed.
