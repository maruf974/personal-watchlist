# Personal Watchlist

A private video library for two people. Send a Facebook or YouTube link to a Telegram bot. The app reads the video, collects the transcript when it can, and writes a detailed knowledge report. Everything appears in a shared, searchable dashboard.

Everything below runs on free tiers. You need accounts at: GitHub, Vercel, Neon, Telegram, Google AI Studio (Gemini), and Groq.

## How it works

1. You send a link to the Telegram bot (or paste it into the dashboard).
2. The app saves it, then reads the title, description and thumbnail.
3. YouTube: captions are pulled directly. Facebook (and YouTube without captions): a GitHub Actions job downloads the audio and transcribes it with Groq Whisper.
4. Gemini (or Claude) writes the report: summary, key points, detailed notes, takeaways, things to try, quotes, tags.
5. The bot messages you when it is ready. The video appears in the dashboard for both of you.

---

## Setup (about 30 minutes)

### 1. Database (Neon)
1. Create a free project at https://neon.tech.
2. Open **SQL Editor**, paste the contents of `schema.sql`, and run it.
3. Copy the connection string (**Connection details**, pooled or direct both work). This is `DATABASE_URL`.

### 2. Telegram bot
1. In Telegram, message **@BotFather**, send `/newbot`, follow the steps. Copy the token (`TELEGRAM_BOT_TOKEN`).
2. Each of you messages **@userinfobot** to learn your numeric user ID.
3. Set `TELEGRAM_USERS` like `111111111:Alex,222222222:Sam`. The names must match the names in `APP_USERS`.
4. Make up a random string for `TELEGRAM_WEBHOOK_SECRET`.

### 3. AI keys
- Gemini (free): create a key at https://aistudio.google.com/apikey and set `GEMINI_API_KEY`.
- Optional, for better reports: set `AI_PROVIDER=claude` and `ANTHROPIC_API_KEY`. This costs a few cents per report.
- Groq (free, for transcribing audio): create a key at https://console.groq.com.

### 4. GitHub (hosts the code and runs the transcription worker)
1. Create a **private** repository and push this project to it.
2. In the repo, go to **Settings > Secrets and variables > Actions** and add these secrets:
   - `APP_URL` (your Vercel URL from step 5, no trailing slash. You can add it after deploying.)
   - `WORKER_SECRET` (a random string, same value you use in Vercel)
   - `GROQ_API_KEY`
3. Create a token at **GitHub > Settings > Developer settings > Fine-grained tokens**: only this repository, permission **Contents: Read and write**. This is `GITHUB_TOKEN`. Set `GITHUB_REPO` to `your-username/your-repo`.

### 5. Deploy (Vercel)
1. At https://vercel.com, **Add New > Project**, import the GitHub repo.
2. Add all the variables from `.env.example` under **Settings > Environment Variables**:
   - `APP_USERS` (two logins, `Alex:password1,Sam:password2`)
   - `SESSION_SECRET` (long random string)
   - `APP_URL` (the Vercel URL, once you know it, then redeploy)
3. Deploy. Add the final URL to the GitHub secret `APP_URL`.

### 6. Connect Telegram to your app
Run once (replace the three values):

```
curl "https://api.telegram.org/bot<TELEGRAM_BOT_TOKEN>/setWebhook" \
  -d "url=https://<your-app>.vercel.app/api/telegram" \
  -d "secret_token=<TELEGRAM_WEBHOOK_SECRET>"
```

### 7. Try it
Open the bot, send `/start`, then paste a YouTube link. After a minute or so you get a message with a link to the report.

Bot commands: `/recent`, `/search words`, `/help`.

---

## Running locally

```
cp .env.example .env.local   # fill it in
npm install
npm run dev
```
To test the Telegram bot locally you need a public tunnel (for example `cloudflared tunnel`) as the webhook URL.

## Things to know (honest limits)

- **Facebook is the fragile part.** Facebook has no public transcript or video API. Public videos and Reels usually work. Private videos and videos in private groups cannot be read, and the entry will say so. If the audio download fails, the app writes the report from the caption only and marks it "based on the title and description only".
- **YouTube may block cloud servers.** Sometimes YouTube refuses caption or audio requests from datacenter IPs (Vercel or GitHub). When that happens the app falls back to the description. For a more reliable worker, export your YouTube cookies (browser extension "Get cookies.txt"), and save the file's contents as a GitHub secret named `COOKIES_TXT`. Use a throwaway Google account for this.
- **Free-tier limits.** Vercel Hobby functions stop after 60 seconds (enough: the slow transcription step runs on GitHub). Groq and Gemini free tiers have rate limits; the app retries once. Neon free storage is 0.5 GB, which holds thousands of videos (thumbnails are stored as small images).
- **Stuck on "Getting the transcript"?** Open the video and press **Skip the transcript and write the report now**. Check the Actions tab in GitHub for the error.
- **Privacy.** Only the two logins in `APP_USERS` can see the dashboard, and only the two Telegram IDs in `TELEGRAM_USERS` can use the bot. Keep the GitHub repo private.
- Downloading audio is for your own personal note-taking. Respect each platform's terms and creators' rights.

## Project map

```
schema.sql                         database tables and search index
src/app/page.tsx                   dashboard: search, filters, list
src/app/v/[id]/page.tsx            video page: report, transcript, notes, tags
src/app/api/telegram/route.ts      Telegram bot webhook
src/app/api/worker/transcript/     receives transcripts from GitHub Actions
src/lib/pipeline.ts                details -> transcript -> report
src/lib/ai.ts                      Gemini / Claude report generator
.github/workflows/transcribe.yml   audio transcription job
worker/transcribe.py               yt-dlp + Groq Whisper
```
