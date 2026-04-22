# ✍ HandScribe

Convert photos of handwritten notes into polished Word documents using Google Gemini AI.

---

## Features

- **Upload multiple images** — drag-and-drop, reorder pages, supports JPG/PNG/WEBP
- **3 processing modes:**
  - `Raw OCR` — exact transcription, nothing changed
  - `AI Refiner` — fixes spelling & grammar while preserving layout
  - `Smart Fill` — AI Refiner + resolves `@alexa` tags with inline AI answers
- **Document preview** — paper-style preview with ruled lines before downloading
- **Export to .docx** — properly formatted Word document with headers, footers, page numbers

---

## Prerequisites

- **Node.js** v18+
- **A Google Gemini API key** — get one free at https://aistudio.google.com/app/apikey

---

## Quick Start

### 1. Clone / unzip the project

```bash
cd handscribe
```

### 2. Install all dependencies

```bash
npm install          # installs concurrently at root
npm run install:all  # installs server + client deps
```

### 3. Configure environment

```bash
cp server/.env.example server/.env
```

Open `server/.env` and set your Gemini API key:

```env
GEMINI_API_KEY=AIzaSy...your_key_here
PORT=5000
```

### 4. Run both servers

```bash
npm run dev
```

This starts:
- Backend on **http://localhost:5000**
- Frontend on **http://localhost:3000**

Open **http://localhost:3000** in your browser.

---

## Manual start (alternative)

**Terminal 1 — Backend:**
```bash
cd server
npm run dev
```

**Terminal 2 — Frontend:**
```bash
cd client
npm start
```

---

## Smart Fill — @alexa Tag Syntax

In your handwritten notes, write tags like:

```
@alexa What is the speed of light? ~@alexa
```

In `Smart Fill` mode, the entire tag is replaced with a short AI-generated answer inline in the document, so your notes read naturally.

---

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/process` | Upload images, returns extracted text per page |
| POST | `/api/generate-docx` | Takes processed pages, returns `.docx` file download |

---

## Project Structure

```
handscribe/
├── package.json              ← Root scripts (concurrently)
├── server/
│   ├── index.js              ← Express app
│   ├── .env.example
│   └── services/
│       ├── geminiService.js  ← Gemini OCR + enhance + alexa
│       └── docxService.js    ← Word doc generation
└── client/
    └── src/
        ├── App.js            ← Step router + header
        └── pages/
            ├── UploadPage    ← Step 1
            ├── ProcessingPage← Step 2
            └── PreviewPage   ← Step 3 + download
```

---

## Troubleshooting

**"GEMINI_API_KEY not set" or 403 errors**
→ Make sure `server/.env` exists with a valid key

**"Model not found" errors**
→ In `server/services/geminiService.js`, change `MODEL_ID` to `gemini-2.0-flash` or `gemini-1.5-flash`

**Timeout on large batches**
→ Gemini can be slow for many images; the client has a 5-minute timeout. Process in smaller batches if needed.

**Port already in use**
→ Change `PORT=5001` in `server/.env`, and update `"proxy"` in `client/package.json` to match.
