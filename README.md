# Xid

Server-rendered video site: Node 22 (no framework), Tailwind CSS 4, vanilla JS, Postgres, S3-compatible storage, ffmpeg.

## Run locally

    npm install
    cp .env.example .env     # set ADMIN_PASSWORD and SESSION_SECRET; leave DATABASE_URL and S3_BUCKET empty
    # delete the S3_ENDPOINT / S3_PUBLIC_URL placeholders too
    npm run build
    npm start                # http://localhost:3000 and /dashboard
    npm test

## Deploy to Vercel

1. Push this folder to a **private** GitHub repository.
2. Create a Postgres database (for example Neon) and copy its connection string (`?sslmode=require`).
3. Create a bucket on S3-compatible storage with public read access. Read the provider's adult-content terms first.
4. Add this CORS rule to the bucket so the dashboard can upload straight to it:

        [{ "AllowedOrigins": ["https://YOUR-DOMAIN"], "AllowedMethods": ["GET", "PUT"], "AllowedHeaders": ["content-type"] }]

5. Import the repo in Vercel, add every variable from `.env.example`, deploy.

Before you put real videos on Vercel: its Acceptable Use Policy bars "obscene" content without defining it,
and the free Hobby plan is for non-commercial use only. Ask Vercel in writing, or test with placeholder clips.

## Move to a permanent host

    docker build -t xid .
    docker run -d --env-file .env -p 3000:3000 xid

Keep the same database and bucket and nothing needs migrating. Put it behind HTTPS
(Caddy, Nginx or Cloudflare) and send `X-Forwarded-Proto` and `X-Forwarded-For`.
Regional feeds need a country header: Vercel sends one; elsewhere use Cloudflare's `CF-IPCountry`.

## How it behaves

- Home is newest first. After a visitor clicks videos, ones sharing tags come first, then the rest by date.
  This is stored in a session cookie holding video ids only, so tags never reach the browser.
- Regional rules live in `src/config.js`. They apply to home, search, channel and related lists,
  not to category pages (`APPLY_REGION_TO_CATEGORY_PAGES`). Untagged videos show everywhere.
- Each page has 48 videos. On phones, Show more adds 8 at a time.
- Ad scripts and video ads are off while you are signed in.
- A VAST tag URL must allow cross-origin requests from your domain.
- Imports need a direct MP4/WebM link, not a web page. Use H.264 MP4 for best playback.
- On Vercel, very large or long files can exceed the function's time or temp space. Use Docker for those.

## Your responsibilities

Uploads require an age, consent and rights confirmation, and some terms are refused. Neither verifies anything.
Keep ID and consent records for every performer, act quickly on Dashboard > Removal reports,
publish your terms and privacy pages, and check that adult content is legal where you operate and host.
