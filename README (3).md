# ✍ HandScribe — Complete Documentation

> Convert photos of handwritten notes into polished, editable Word documents using Google Gemini AI.

---

## Table of Contents

1. [What is HandScribe?](#1-what-is-handscribe)
2. [How It Works — The Full Flow](#2-how-it-works--the-full-flow)
3. [Project Structure](#3-project-structure)
4. [File-by-File Explanation](#4-file-by-file-explanation)
5. [Processing Modes Explained](#5-processing-modes-explained)
6. [Smart Fill — @alexa Tag System](#6-smart-fill--alexa-tag-system)
7. [API Reference](#7-api-reference)
8. [Rate Limits & Gemini API](#8-rate-limits--gemini-api)
9. [Setup & Installation](#9-setup--installation)
10. [Environment Variables](#10-environment-variables)
11. [All Bugs Fixed (Changelog)](#11-all-bugs-fixed-changelog)
12. [Troubleshooting](#12-troubleshooting)

---

## 1. What is HandScribe?

HandScribe is a full-stack web application that takes **photos of handwritten notes** and converts them into a **formatted, downloadable Word document (.docx)**. It uses Google's Gemini AI to read and understand handwriting — no manual typing needed.

### Core Features

- Upload 1–20 images (JPG, PNG, WEBP) via drag-and-drop or file browser
- Reorder pages before processing
- 3 different AI processing modes (Raw, Enhanced, Smart Fill)
- Editable paper-style preview before downloading
- Export to properly formatted `.docx` with title, headers, footers, and page numbers
- Justified text alignment in the document

---

## 2. How It Works — The Full Flow

```
User uploads images
        ↓
Frontend sends images to backend via multipart/form-data POST
        ↓
Backend saves images temporarily using Multer
        ↓
Gemini AI reads each image (OCR)
        ↓
  [If Enhanced/Alexa mode] → Gemini fixes grammar
  [If Alexa mode]          → Gemini resolves @alexa tags
        ↓
Backend returns structured JSON (page number, raw text, final text)
        ↓
Frontend shows editable paper preview
        ↓
User edits if needed, clicks Download
        ↓
Backend generates .docx using the docx library
        ↓
Browser downloads the Word file
```

### Step-by-Step User Journey

**Step 1 — Upload Page**
The user drags images onto the upload zone or browses files. They can reorder pages using ↑↓ buttons, set a document title, and choose a processing mode. Clicking "Process N Pages" moves to Step 2.

**Step 2 — Processing Page**
The frontend sends all images to the backend in one POST request. An animated progress indicator shows which step (OCR → Grammar → Alexa tags) is happening. The backend processes each page sequentially with delays to avoid Gemini rate limits.

**Step 3 — Preview & Export Page**
The processed text appears in a realistic paper-style preview with ruled lines and a red margin. The text area is fully editable — the user can fix any OCR mistakes directly. A sidebar shows page thumbnails, word count, and the Download button. Clicking Download sends the (possibly edited) text to the backend, which generates and streams back a `.docx` file.

---

## 3. Project Structure

```
handscribe/
│
├── package.json                  ← Root: runs both servers with concurrently
├── package-lock.json
├── README.md
├── .gitignore
│
├── server/                       ← Node.js + Express backend
│   ├── index.js                  ← Main server, routes, multer config
│   ├── package.json
│   ├── .env                      ← Your API key goes here (not committed)
│   ├── .env.example              ← Template for .env
│   ├── uploads/                  ← Temp folder for uploaded images (auto-cleaned)
│   └── services/
│       ├── geminiService.js      ← All Gemini AI logic (OCR, enhance, alexa)
│       └── docxService.js        ← Word document generation
│
└── client/                       ← React frontend
    ├── package.json
    ├── .env                      ← REACT_APP_API_URL=http://localhost:5000
    ├── public/
    │   └── index.html
    └── src/
        ├── index.js              ← React entry point
        ├── index.css             ← Global CSS variables and base styles
        ├── App.js                ← Step router (upload → processing → preview)
        ├── App.css               ← App-wide layout styles
        ├── utils/
        │   └── api.js            ← Axios instance with base URL + timeout
        └── pages/
            ├── UploadPage.js     ← Step 1: drag-drop, mode select, title input
            ├── UploadPage.css
            ├── ProcessingPage.js ← Step 2: progress animation, API call
            ├── ProcessingPage.css
            ├── PreviewPage.js    ← Step 3: editable preview + download
            └── PreviewPage.css
```

---

## 4. File-by-File Explanation

### `server/index.js` — The Express Server

This is the heart of the backend. It does three things:

**1. Sets up CORS** — allows only the React dev server (localhost:3000) to call it:
```js
app.use(cors({ origin: ['http://localhost:3000', 'http://127.0.0.1:3000'] }));
```

**2. Configures Multer** — Multer is a middleware that handles `multipart/form-data` (file uploads). It saves incoming images to the `server/uploads/` folder with a timestamp prefix to avoid name collisions. It only accepts image files:
```js
const upload = multer({ storage, fileFilter: ... });
```

**3. Defines two routes:**

- `POST /api/process` — receives the uploaded images and the chosen mode, calls `geminiService.processImages()`, deletes the temp files, and returns the results as JSON.
- `POST /api/generate-docx` — receives the processed page text and title, calls `docxService.generateDocx()`, and streams the `.docx` file back to the browser as a download.

---

### `server/services/geminiService.js` — The AI Engine

This is the most important file. It handles all communication with Google Gemini.

**`callGemini(parts, retries=3)`**
The core function that sends a request to Gemini. `parts` is an array that can contain text and/or images. It includes **retry logic with exponential backoff** — if Gemini returns a 429 (rate limited), it waits and tries again up to 3 times:
```
Attempt 1 fails → wait 10s → Attempt 2
Attempt 2 fails → wait 20s → Attempt 3
Attempt 3 fails → throw error
```

**`imageToBase64Part(filePath)`**
Reads an image file from disk and converts it to a base64-encoded inline data object that Gemini can understand. Supports JPG, JPEG, PNG, and WEBP.

**`extractRawText(imagePath)`**
Sends the image to Gemini with a prompt asking it to transcribe the handwriting and merge lines of the same sentence into one paragraph. Returns the raw transcribed text.

**`enhanceText(text)`**
Sends the raw text back to Gemini as a second call, asking it to fix spelling and grammar while preserving paragraph structure. Used in Enhanced and Smart Fill modes.

**`processAlexaTags(text)`**
Scans the text for `@alexa ... ~@alexa` (or `-@alexa`) patterns using a regex. For each match, it sends the question inside to Gemini and replaces the entire tag with a concise answer. Processes tags in reverse order so string indices stay correct.

**`processImages(files, mode)`**
The main orchestrator. Loops through each uploaded image and:
1. Always runs OCR (`extractRawText`)
2. If mode is `enhanced` or `alexa` → runs `enhanceText`
3. If mode is `alexa` → runs `processAlexaTags`
4. Waits 15 seconds between pages to avoid rate limits
5. Returns an array of page result objects

Each page result looks like:
```json
{
  "pageNumber": 1,
  "filename": "notes.jpg",
  "rawText": "original OCR output...",
  "finalText": "processed/enhanced output...",
  "mode": "alexa"
}
```

---

### `server/services/docxService.js` — Word Document Generator

Uses the `docx` npm library to build a proper `.docx` file programmatically.

**What it generates:**
- A centered bold title at the top (Georgia font, 36pt)
- "Page N" heading before each page's content if there are multiple pages (Georgia font, 28pt, blue)
- Body text in Times New Roman 24pt with **justified alignment**
- A horizontal divider line between pages
- A running header (document title, right-aligned, italic, grey)
- A footer with "Page X of Y" centered

**How it handles text:**
- Splits `finalText` by double newlines (`\n\n`) to find paragraph breaks
- Splits each paragraph by single newlines to find individual lines
- Each line becomes its own `Paragraph` element in the docx

The output file is written to `server/outputs/`, streamed to the browser, then deleted from disk.

---

### `client/src/utils/api.js` — Axios Instance

A pre-configured Axios HTTP client shared across the app:
```js
const BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000';
const api = axios.create({ baseURL: BASE_URL, timeout: 300000 });
```
The 5-minute timeout is intentional — processing many pages with Gemini can take a long time.

---

### `client/src/App.js` — Step Router

Manages which of the 3 pages is shown using a `step` state variable (`'upload'` | `'processing'` | `'preview'`). Also holds shared state that flows between steps:
- `uploadedFiles` — the File objects selected by the user
- `mode` — which processing mode was selected
- `docTitle` — the document title
- `processedPages` — the JSON results from the backend

The `Header` component inside this file shows the step indicator (1 → 2 → 3) with checkmarks for completed steps.

---

### `client/src/pages/UploadPage.js` — Step 1

Handles file selection, reordering, mode selection, and title input.

- Uses `URL.createObjectURL()` to show image thumbnails without uploading
- Deduplicates files by `name + size` to prevent double-adding
- `moveFile(idx, dir)` swaps array elements to reorder pages
- Passes `(files, mode, title)` to `App.js` via `onStart` prop when submitted

---

### `client/src/pages/ProcessingPage.js` — Step 2

Shows the animated processing indicator while the API call runs.

- Uses `useRef` to prevent the API call firing twice in React Strict Mode
- Runs a `setInterval` to simulate step progression through the progress list
- Makes the actual `POST /api/process` request with `FormData`
- On success, calls `onComplete(pages)` to move to Step 3
- On error, shows the error message with a "Back to Upload" button

---

### `client/src/pages/PreviewPage.js` — Step 3

The most complex frontend file. Shows the paper preview and handles download.

- `editedPages` state — a copy of the pages array that tracks any edits the user makes
- The `paper-body` div is `contentEditable={true}` — the user can click and type directly in the preview
- `onBlur` handler saves the edited `innerText` back into `editedPages` when the user clicks away
- `dangerouslySetInnerHTML` renders the text as individual `<p>` tags
- The Raw OCR toggle is read-only (`contentEditable={false}`) — you can't edit the raw version
- `handleDownload` sends `editedPages` (not the original `pages`) to the backend so edits are preserved in the `.docx`
- Word count updates live from `editedPages`

---

## 5. Processing Modes Explained

| Mode | What Gemini does | Number of API calls per page |
|------|-----------------|------------------------------|
| **Raw OCR** | Just reads the handwriting, no changes | 1 |
| **AI Refiner** | Reads handwriting, then fixes spelling & grammar | 2 |
| **Smart Fill** | Reads, fixes grammar, then resolves @alexa tags | 2 + (1 per @alexa tag) |

### Why mode matters for rate limits

If you're on the **free tier** (15 RPM), processing 4 pages in Smart Fill mode with 2 @alexa tags per page = **4 × (2 + 2) = 16 calls**. That's likely to hit the per-minute limit, which is why inter-call and inter-page delays exist.

---

## 6. Smart Fill — @alexa Tag System

### Syntax

Write this anywhere in your handwritten notes:

```
@alexa Your question here ~@alexa
```

Or with a dash (both are accepted):

```
@alexa Your question here -@alexa
```

### What happens

In Smart Fill mode, after OCR and grammar correction, the app scans for these tags and replaces each one with a short AI-generated answer (20 words or less).

**Example:**

Your notes say:
```
The speed of light is @alexa What is the speed of light? ~@alexa which makes it faster than sound.
```

After Smart Fill processing:
```
The speed of light is approximately 299,792 km/s in a vacuum which makes it faster than sound.
```

### Important notes

- Smart Fill mode **only** — @alexa tags are ignored in Raw OCR and AI Refiner modes
- The closing tag must be `~@alexa` or `-@alexa` — other variations won't match
- If Gemini OCR misreads the tag (e.g., reads `@alexa` as `@ alexa`), the tag won't be detected. Check the Raw OCR view in the preview to see what was actually transcribed.

---

## 7. API Reference

### `POST /api/process`

Accepts multipart/form-data.

| Field | Type | Description |
|-------|------|-------------|
| `images` | File[] | Up to 20 image files |
| `mode` | string | `'raw'`, `'enhanced'`, or `'alexa'` |

**Response (200):**
```json
{
  "success": true,
  "pages": [
    {
      "pageNumber": 1,
      "filename": "page1.jpg",
      "rawText": "...",
      "finalText": "...",
      "mode": "enhanced"
    }
  ]
}
```

**Response (400):** No images uploaded  
**Response (500):** Gemini API error (includes message)

---

### `POST /api/generate-docx`

Accepts JSON body.

| Field | Type | Description |
|-------|------|-------------|
| `pages` | Page[] | Array of page objects (same shape as above) |
| `title` | string | Document title |

**Response:** Binary `.docx` file stream (Content-Disposition: attachment)

---

## 8. Rate Limits & Gemini API

### Free Tier Limits (as of early 2026)

| Model | RPM | RPD | TPM |
|-------|-----|-----|-----|
| gemini-2.5-flash-lite | 15 | 1,000 | 250,000 |
| gemini-2.5-flash | 10 | 250 | 250,000 |
| gemini-2.5-pro | 5 | 100 | 250,000 |

> **Note:** Google cut free tier limits by 50–80% in December 2025. `gemini-2.0-flash` was also **retired on March 3, 2026** and no longer works.

### Recommended model

Use `gemini-2.5-flash-lite` in `geminiService.js` — it has the highest free tier quota (1,000 requests/day, 15 RPM) and is well-suited for OCR tasks.

### How HandScribe handles rate limits

1. **Retry with backoff** — if a 429 is received, waits 10s, 20s, 30s before retrying
2. **4 second delay after every Gemini call** — throttles individual requests
3. **15 second delay between pages** — prevents burst when processing multi-page documents

---

## 9. Setup & Installation

### Prerequisites

- Node.js v18 or higher
- A Google Gemini API key — get one free at https://aistudio.google.com/app/apikey

### Installation

```bash
# 1. Navigate into the project folder
cd handscribe

# 2. Install root dependencies (concurrently)
npm install

# 3. Install server dependencies
cd server && npm install && cd ..

# 4. Install client dependencies
cd client && npm install && cd ..
```

### Configure environment

```bash
cp server/.env.example server/.env
```

Edit `server/.env`:
```env
GEMINI_API_KEY=AIzaSy...your_key_here
PORT=5000
```

### Run the app

```bash
# From the root folder — starts both servers
npm run dev
```

- Backend: http://localhost:5000
- Frontend: http://localhost:3000

Open **http://localhost:3000** in your browser.

### Run servers separately (alternative)

```bash
# Terminal 1
cd server && npm run dev

# Terminal 2
cd client && npm start
```

---

## 10. Environment Variables

### `server/.env`

| Variable | Required | Description |
|----------|----------|-------------|
| `GEMINI_API_KEY` | ✅ Yes | Your Google Gemini API key |
| `PORT` | No | Server port (default: 5000) |

### `client/.env`

| Variable | Required | Description |
|----------|----------|-------------|
| `REACT_APP_API_URL` | No | Backend URL (default: http://localhost:5000) |

---

## 11. All Bugs Fixed (Changelog)

This section documents every bug that was found and fixed from the original code.

### Bug 1 — Gemini URL was broken (Critical)
**File:** `server/services/geminiService.js`  
**Problem:** `MODEL_ID` was set to `'"gemini-2.5-flash"'` — extra quotes inside the string were interpolated into the URL, making every API call return a 404.  
**Fix:** Changed to `'gemini-2.5-flash-lite'` (plain string, no inner quotes).

### Bug 2 — Deprecated model
**File:** `server/services/geminiService.js`  
**Problem:** `gemini-2.0-flash` was retired by Google on March 3, 2026. Any project still using it gets immediate errors.  
**Fix:** Changed `MODEL_ID` to `'gemini-2.5-flash-lite'`.

### Bug 3 — `/api/generate-docx` ignored the 50mb body limit (Medium)
**File:** `server/index.js`  
**Problem:** The route had an inline `express.json()` middleware that overrode the global `express.json({ limit: '50mb' })`, reverting to the default 100kb limit. Large documents would fail to download.  
**Fix:** Removed the inline `express.json()` from the route — the global middleware already applies.

### Bug 4 — Unused `currentPage` state caused React warning (Minor)
**File:** `client/src/pages/ProcessingPage.js`  
**Problem:** `currentPage` state was set to `1` in `onUploadProgress` but never used anywhere in the JSX, causing a React state-update-on-unmounted-component warning.  
**Fix:** Removed the state and the `onUploadProgress` callback.

### Bug 5 — Thumbnail widths flickered on every render (Minor)
**File:** `client/src/pages/PreviewPage.js`  
**Problem:** `Math.random()` was used inside the render to set thumbnail line widths. Since it re-runs on every state change, the thumbnails visually "shook" whenever anything in the component updated.  
**Fix:** Replaced with `l.length % 60` — a deterministic value based on the actual text length.

### Bug 6 — No rate limit handling (Critical)
**File:** `server/services/geminiService.js`  
**Problem:** Original code had no retry logic. Any 429 from Gemini immediately crashed the processing with an unhandled error.  
**Fix:** Added exponential backoff retry (3 attempts: 10s, 20s, 30s), a 4-second delay after every successful Gemini call, and a 15-second inter-page delay.

### Bug 7 — @alexa closing tag too strict (Medium)
**File:** `server/services/geminiService.js`  
**Problem:** The regex only matched `~@alexa` as the closing tag. Writing `-@alexa` by hand (much easier to write than `~`) would leave the tag unreplaced.  
**Fix:** Changed regex to `[~\-]@alexa` — accepts both `~` and `-`.

### Bug 8 — Preview not editable (Feature gap)
**File:** `client/src/pages/PreviewPage.js`  
**Problem:** The paper preview was static HTML. Users couldn't correct OCR mistakes without re-processing.  
**Fix:** Made `paper-body` `contentEditable`, added `editedPages` state with `onBlur` saving, and passed `editedPages` to the download endpoint instead of the original `pages`.

### Bug 9 — Justified alignment missing (Feature gap)
**Files:** `client/src/pages/PreviewPage.css`, `server/services/docxService.js`  
**Problem:** Text in both the preview and the downloaded `.docx` was left-aligned.  
**Fix:** Added `text-align: justify` to `.paper-body` CSS and `AlignmentType.JUSTIFIED` to body paragraph generation in `docxService.js`.

### Bug 10 — OCR preserved every handwritten line break (UX bug)
**File:** `server/services/geminiService.js`  
**Problem:** The OCR prompt told Gemini to "preserve all line breaks." Handwritten notes break mid-sentence at the edge of the page, so the output had fragments like "A comp" / "o The spermatozoa swim..." as separate lines, showing with dividers in the preview.  
**Fix:** Updated the prompt to instruct Gemini to join lines of the same sentence into one continuous paragraph.

---

## 12. Troubleshooting

### 429 Rate Limited errors

The free Gemini tier is strict. Try:
- Switch model to `gemini-2.5-flash-lite` (highest free quota)
- Process fewer pages at a time (2–3 max on free tier in alexa mode)
- Wait a few minutes and retry — RPM limits reset every 60 seconds, RPD resets at midnight Pacific Time
- Enable billing on your Google Cloud project (Tier 1 gives 30× higher limits, still pay-per-use)

### "Model not found" / 404 errors

`gemini-2.0-flash` was retired March 3, 2026. In `geminiService.js` set:
```js
const MODEL_ID = 'gemini-2.5-flash-lite';
```

### GEMINI_API_KEY not working / 403 errors

- Make sure `server/.env` exists (not just `.env.example`)
- The key must start with `AIzaSy...`
- Check the key is active at https://aistudio.google.com/app/apikey

### @alexa tags not being replaced

- Make sure you selected **Smart Fill** mode (not Raw OCR or AI Refiner)
- The closing tag must be `~@alexa` or `-@alexa`
- Check the **Raw OCR** toggle in the preview to see what Gemini actually transcribed — if the tag was misread, the regex won't match

### Port already in use

Change `PORT=5001` in `server/.env` and update `"proxy"` in `client/package.json`:
```json
"proxy": "http://localhost:5001"
```

### Download fails / empty .docx

- Make sure you have write permission in the `server/outputs/` folder
- Check the server console for docx generation errors
- If the page text is empty, the OCR may have failed silently — check `rawText` in the preview's Raw OCR toggle

### Processing stuck / timeout

The client has a 5-minute timeout. For 4+ pages in Smart Fill mode with multiple @alexa tags, processing can take 3–4 minutes due to rate limit delays. Keep the browser tab open and wait.
