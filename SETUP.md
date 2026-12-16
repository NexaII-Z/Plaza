# E4U AI setup: GitHub Pages (website) + a Docker server (backend)

```
index.html, privacy.html, css/, js/, assets/   website (GitHub Pages)
backend/                                       Python + FFmpeg server (Docker)
render.yaml                                    one-click settings for Render
```

## 1. Put everything in one GitHub repo
Upload this whole folder (keep `backend/` as a folder). Turn on Pages: repo Settings > Pages > Deploy from branch `main` / root.
Your site: `https://YOUR-USERNAME.github.io/REPO-NAME/`

## 2. Deploy the backend on a Docker host
Free options I found (checked Dec 2026, they change often):

| Host | Free size | Catch |
| --- | --- | --- |
| Render | 0.1 CPU, 512 MB | Sleeps after 15 min idle (about 1 min to wake). Sources disagree on whether a card is needed for Docker. |
| Koyeb | 0.1 CPU, 512 MB | Card with a $29 hold. |
| Google Cloud Run | pay-per-use free allowance | Card needed. Uploads over 32 MB hit a request limit, so it needs a redesign. |
| Oracle Cloud Always Free | 2 CPU, 12 GB | Card + phone check. You manage a Linux VM yourself. Often out of capacity. |
| Hugging Face Docker Spaces | not free any more | Paid plan. |

**Render steps (easiest):**
1. render.com > sign up with GitHub > New > **Web Service** > pick your repo.
2. Language/Runtime: **Docker**. Root Directory: `backend`. Instance type: **Free**.
3. Add environment variables: `LITE=1`, `MAX_SECONDS=180`, `MAX_MB=100`, and `ALLOWED_ORIGINS=https://YOUR-USERNAME.github.io`.
4. Deploy. When it says Live, open `YOUR-RENDER-URL/health`: it must show `{"name":"E4U AI backend","ok":true}`.

On tiny free servers E4U AI runs in **lite mode**: videos up to 3 minutes, output scaled to 720p, faster and lower quality encoding. For 10-minute videos you need a stronger server (paid, or Oracle's free VM). Raise `MAX_SECONDS` on the backend and `MAX_SECONDS` in `js/config.js` together, and remove `LITE`.

## 3. Connect the website
Edit `js/config.js`: set `BACKEND_URL` to your backend URL. Commit, wait a minute, then hard refresh the site.
The site shows a red message with the exact reason if it cannot reach the backend.

## Known limits of v1
- Caption timing comes from Gemini timestamps (can be off a little). Silence cutting is exact.
- One render at a time. Free CPUs are slow: a 3-minute video can take several minutes.
- Files are deleted after one hour. Jobs live in memory, so a restart cancels running jobs.
- Videos without audio are rejected.

## Ads later
Put ad code at the marked comment in `index.html` (editor screen only). Add an About/Contact page before applying to AdSense.
