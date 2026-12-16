# E4U AI (version 1)

Upload a video (max 10 min), describe the edit, answer a few questions, and get back a version with silences cut,
captions burned in, and a 9:16 crop for TikTok/Shorts. Users bring their own free Gemini key.

```
index.html, privacy.html     website (GitHub Pages)
css/  js/  assets/           website files
backend/                     Python (FastAPI + FFmpeg), runs in Docker
```

## 1. Deploy the backend (free, no PC)
1. Create a free account at huggingface.co, then **New Space** > SDK **Docker** > Blank. (Free CPU availability has changed before, so check the hardware options when you create it.)
2. Upload everything inside the `backend/` folder to the Space (including `README.md`, `Dockerfile`, `main.py`, `requirements.txt`).
3. Wait for the build to finish. Your URL looks like `https://YOUR-USERNAME-SPACENAME.hf.space`. Opening it should show `{"name":"E4U AI backend","ok":true}`.
4. Optional Space settings > Variables: `ALLOWED_ORIGINS` = `https://YOUR-USERNAME.github.io` (locks the backend to your site), `GEMINI_MODEL` (default `gemini-2.5-flash`; change it if Google retires that name).

## 2. Deploy the website
1. Open `js/config.js` and set `BACKEND_URL` to your Space URL.
2. Create a GitHub repo, upload `index.html`, `privacy.html`, `css/`, `js/`, `assets/` to the root.
3. Repo Settings > Pages > Deploy from branch `main` / root.

## How it works
1. Sign up: username + Gemini key. The key is tested in the browser against Google, then stored encrypted in the browser.
2. Upload + prompt. The backend extracts audio; Gemini returns a transcript and 2 tailored questions.
3. The user answers (or types their own). Gemini returns an edit plan (JSON). The backend validates and clamps it.
4. FFmpeg cuts silences, crops to 9:16, burns captions, and returns an MP4.
5. The status pill shows the live log, including the real commands.

## Known limits of v1
- Caption timing comes from Gemini timestamps, so it can be off by a fraction of a second. Silence cutting is exact (FFmpeg).
- One render at a time on the free CPU; a 10-minute video can take several minutes.
- Files are deleted after one hour. The job list is in memory, so a Space restart cancels running jobs.
- Videos without speech/audio are rejected.
- Hosting limits on upload size and request time are set by the host, not by this code. If big uploads fail, lower `MAX_MB` in `js/config.js` and the backend variable.

## Ads later
Put ad code at the marked comment in `index.html` (editor screen only). Add an About/Contact page before applying to AdSense.
