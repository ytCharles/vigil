# VIGIL — Conflict Intelligence Monitor
## Desktop App Setup Guide

---

### WHAT YOU NEED
- Node.js installed (you already have this)
- Your existing `stratwatch` folder

---

### STEP 1 — ADD THE NEW FILES

Copy these files into your `stratwatch` folder alongside your existing files:
- `main.js`
- `package.json` (replace the existing one)
- `conflict-news.html` (replace the existing one)
- `server.js` (replace the existing one)

Your folder should now contain:
```
stratwatch/
  main.js
  server.js
  conflict-news.html
  package.json
  node_modules/   (already exists)
```

---

### STEP 2 — ADD YOUR API KEY

Open `server.js` in Notepad and replace `PASTE_YOUR_KEY_HERE` with your Anthropic API key.

---

### STEP 3 — INSTALL ELECTRON

Open Command Prompt, navigate to your stratwatch folder:
```
cd %USERPROFILE%\Desktop\stratwatch
```

Install the new dependencies (this will take 2-3 minutes):
```
npm install
```

---

### STEP 4 — RUN THE APP

```
npm start
```

VIGIL will open as a full desktop window — no browser needed.

---

### STEP 5 (OPTIONAL) — BUILD A STANDALONE .EXE INSTALLER

If you want a proper installer you can run on any PC without Node.js:
```
npm run build
```

This creates a `dist/` folder with a `VIGIL Setup.exe` installer.
Run the installer and VIGIL appears in your Start Menu and Desktop.

> Note: The build step downloads extra files (~200MB) on first run. Requires internet connection.

---

### TROUBLESHOOTING

**App opens but shows blank page:**
Wait 3-4 seconds — the server needs a moment to start.

**"electron is not recognized":**
Run `npm install` again from the stratwatch folder.

**Feed still shows errors:**
The server starts automatically inside the app — you no longer need to run `node server.js` separately.

---

### DAILY USE

Just double-click the shortcut or run `npm start` from the stratwatch folder.
The app starts its own server internally and connects automatically.
