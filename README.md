# Moving xxtapes to permanent hosting

Videos stay in your Cloudflare R2 bucket. The website and database move to your own server.

## Choosing a host

I found no reputable free host that clearly allows explicit content. Oracle's free tier, for example,
bans "obscene" material in its service agreement. Budget for a small server:

- BuyVM: from about $3.50/month for 1 GB ($7 for 2 GB). Says it follows a "law of the land" approach.
- VPS.org: its acceptable use policy expressly permits lawful, age-gated adult content.

Before paying, open a ticket: "I will run a legal 18+ video site. Is that allowed?" Keep the reply.
Choose Ubuntu 24.04 and a location where your content is legal. Prices and rules change.

You will need: the server's IP address and password, a domain, and a terminal (Termux or Termius on a phone).

## 1. Domain

1. Buy the domain from any registrar (Porkbun, Namecheap and so on).
2. In Cloudflare, choose **Add a domain**, pick the free plan, and copy the two nameservers it gives you.
3. At your registrar, replace the nameservers with those two. You still own the domain at the registrar.
   R2 needs the domain's DNS on Cloudflare to serve videos from it.
4. In Cloudflare DNS add an `A` record `@` and another `www`, both pointing to the server IP,
   set to **DNS only** (grey cloud).

## 2. Videos (R2)

1. R2 > your bucket > Settings > **Custom Domains** > add `media.yourdomain.com`.
2. Replace the CORS policy:

       [{ "AllowedOrigins": ["https://yourdomain.com"], "AllowedMethods": ["GET", "PUT"], "AllowedHeaders": ["content-type"] }]

Do not move or rename the files. Keep the same bucket name and keys.
Read Cloudflare's current terms yourself and keep your performer records.

## 3. Prepare the server

    ssh root@SERVER_IP
    apt update && apt upgrade -y
    curl -fsSL https://get.docker.com | sh
    apt install -y unzip
    fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
    echo '/swapfile none swap sw 0 0' >> /etc/fstab

## 4. Copy the website

On GitHub: **Code > Download ZIP**. Then, from your own device (not the server):

    scp Downloads/YOUR-REPO-main.zip root@SERVER_IP:/root/site.zip

In Termux, run `termux-setup-storage` once and use `storage/downloads/` instead of `Downloads/`.
Then on the server:

    cd /root && unzip site.zip && mv *-main xxtapes && cd xxtapes
    cp .env.example .env && nano .env

Fill in `.env`: copy your values from Vercel > Settings > Environment Variables, keep `S3_BUCKET`
as it is now, and set `DOMAIN`, `POSTGRES_PASSWORD` (letters and numbers only), `CONTACT_EMAIL`,
`S3_PUBLIC_URL=https://media.yourdomain.com` and a new `SESSION_SECRET`.
`DATABASE_URL` and `SITE_URL` are set for you by `docker-compose.yml`.

## 5. Move the database

Stop uploading on the old site. Copy the old `DATABASE_URL` from Vercel (use the unpooled one if shown).

    docker compose up -d db
    docker run --rm postgres:18 pg_dump --no-owner --no-privileges "PASTE_OLD_DATABASE_URL" > backup.sql
    ls -lh backup.sql        # must not be empty
    docker compose exec -T db psql -v ON_ERROR_STOP=1 -U xxtapes -d xxtapes < backup.sql

Do this **before** starting the app, so the tables are still empty.

## 6. Start

    docker compose up -d --build
    docker compose logs -f app web      # Ctrl+C to stop watching

Ports 80 and 443 must be open. Caddy gets the HTTPS certificate itself.

## 7. Check, then switch off the old site

- Home, a video and a category load; old videos play from `media.yourdomain.com`.
- `/login` works; upload one file and one URL; delete the test posts.
- The three legal pages show your contact email.

Then turn off the `r2.dev` public URL, and delete the Vercel project and its database once you have a backup elsewhere.

## Looking after it

Daily database backup (run `crontab -e` and add):

    0 3 * * * cd /root/xxtapes && docker compose exec -T db pg_dump -U xxtapes xxtapes | gzip > /root/db-$(date +\%a).sql.gz

Copy those backups off the server regularly. To update code, replace the files (keep `.env`) and run
`docker compose up -d --build`. Keep the server updated with `apt update && apt upgrade -y`.

## Running on your own computer

    npm install
    cp .env.example .env    # set the admin values; clear DATABASE_URL and all S3_ lines
    npm run build && npm start
    npm test
