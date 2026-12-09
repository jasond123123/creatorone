# CreatorOne

Desktop app for your agency's creators: Discord login, TikTok LIVE dashboard, stream overlays and a games library.

## 1. Set up Discord login (one time, about 2 minutes)

1. Go to https://discord.com/developers/applications and click **New Application**. Name it `CreatorOne`.
2. Open **OAuth2** in the left menu.
3. Under **Redirects**, click **Add Redirect** and paste exactly:
   `http://127.0.0.1:53134/callback`
   Then click **Save Changes**.
4. Copy the **Client ID** from the same page.
5. Open `config.json` in this folder and replace `PASTE_YOUR_DISCORD_CLIENT_ID_HERE` with that Client ID.

Using the ready-made `CreatorOne-Portable-1.0.0.exe` instead of building? Put a `config.json` (same format) in the same folder as the .exe and it will be used.

You don't need the Client Secret. Never put the secret in the app.

## 2. Run it / build the installer (Windows)

You need Node.js (LTS) from https://nodejs.org.

Open a terminal in this folder and run:

```
npm install
npm start          # runs the app to test it
npm run dist       # builds the installer into the dist folder
```

`npm run dist` creates:
- `dist/CreatorOne-Setup-1.0.0.exe` – the installer to send to your creators
- `dist/CreatorOne-Portable-1.0.0.exe` – runs without installing

Windows may show a "Windows protected your PC" warning because the app isn't code-signed. Creators click **More info → Run anyway**. To remove the warning you'd need a code-signing certificate.

## How creators use it

- **Login:** "Continue with Discord" opens their browser; they approve, then come back to the app.
- **TikTok:** type their @username and press Connect *while they are LIVE*. No TikTok password needed.
- **Overlays:** Top Gift, Top Streak, Gift Leaderboard, Gift Alerts, Live Chat and Coin Goal. Copy a link from the Overlays page. In TikTok LIVE Studio: **Add Source → Link** → paste. In OBS: **Browser source** → paste. The **Test** buttons on the LIVE page send fake gifts/chat so they can check overlays before going live.
- **Library:** Add game → Browse for the game's .exe (or paste a link like `roblox://` or `steam://rungameid/730`).

## Notes

- TikTok LIVE data comes from the open-source `tiktok-live-connector` library, which uses the Euler Stream signing service. If creators connect a lot and hit limits, they can add a free key from https://www.eulerstream.com in Settings.
- Ports used on the creator's PC: `53134` (Discord login) and `21213` (overlays). Change them in `config.json` if needed (also update the Discord redirect if you change 53134).
- Settings, the library and the login are stored in `%APPDATA%\CreatorOne`.

## Change the look

- Colours: top of `src/renderer/styles.css` (`--violet`, `--teal`, `--grad`).
- Logo: `assets/logo-white.png` (white version used in the app), `assets/icon.ico` (app/installer icon).

## In-app updates (GitHub)

The installed app checks GitHub for a newer version when it opens (and every 4 hours), downloads it, and shows **"Update ready – Restart to update"**. The portable .exe can't update itself; use the installer.

One-time setup:
1. Make a free account at https://github.com and create a **public** repository called `creatorone` (it can be empty).
2. In `package.json`, replace `YOUR_GITHUB_USERNAME` with your GitHub username.
3. Make a token: GitHub → Settings → Developer settings → Personal access tokens → Tokens (classic) → Generate new token → tick **repo** → Generate. Copy it and keep it private.

Every time you release an update:
1. In `package.json`, raise `"version"` (e.g. `1.2.0` → `1.2.1`). Updates only happen when the number goes up.
2. In the cmd window in this folder:
   ```
   set GH_TOKEN=paste_your_token_here
   npm run release
   ```
3. Open your repo on GitHub → **Releases**. You'll see a draft or new release with the files; if it's a draft, click **Edit → Publish release**.

Everyone's app picks it up automatically.
