const axios = require('axios');
const fs = require('fs');
const path = require('path');

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const MODEL_ID = 'gemini-2.5-flash-lite';
const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL_ID}:generateContent?key=${GEMINI_API_KEY}`;

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

async function callGemini(parts, retries = 3) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const response = await axios.post(GEMINI_URL, {
        contents: [{ parts }]
      }, {
        headers: { 'Content-Type': 'application/json' },
        timeout: 60000
      });
      // return response.data.candidates[0].content.parts[0].text;
      await sleep(4000); // throttle between individual calls
      return response.data.candidates[0].content.parts[0].text;
    } catch (err) {
      const status = err.response?.status;
      if (status === 429 && attempt < retries) {
        const delay = attempt * 10000; // 10s, 20s, 30s
        console.warn(`Rate limited (429). Retrying in ${delay / 1000}s... (attempt ${attempt}/${retries})`, err.response?.data);
        await sleep(delay);
      } else {
        throw err;
      }
    }
  }
}

function imageToBase64Part(filePath) {
  const data = fs.readFileSync(filePath);
  const base64 = data.toString('base64');
  const ext = path.extname(filePath).toLowerCase().slice(1);
  const mimeMap = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
  return {
    inlineData: {
      mimeType: mimeMap[ext] || 'image/jpeg',
      data: base64
    }
  };
}

// Function 1: Raw OCR
async function extractRawText(imagePath) {
  const imgPart = imageToBase64Part(imagePath);
  const textPart = {
    text: 'Transcribe this handwritten image. Join lines that are part of the same sentence or paragraph into a single continuous line. Only insert a line break when there is a clear new paragraph or a deliberate new point (like a bullet or numbered item). Do not add or remove any words.'
  };
  return await callGemini([textPart, imgPart]);
}

// Function 1.5: Combined OCR + grammar fix in one call (saves API quota)
async function extractAndEnhanceText(imagePath) {
  const imgPart = imageToBase64Part(imagePath);
  const textPart = {
    text: `Transcribe this handwritten image. Join lines of the same sentence into one continuous paragraph. Only break for a new paragraph or new point. Then fix any spelling and grammar mistakes in the transcription. Return only the corrected text, nothing else.`
  };
  return await callGemini([textPart, imgPart]);
}

// Function 2: Enhanced (Grammar Fixer)
async function enhanceText(text) {
  const prompt = `Fix the spelling and grammar of the following handwritten transcription.
CRITICAL RULES:
- dont cahnge anything on the line which contians @alexa tag, those are instructions for alexa to answer a question and should be left exactly as is
- Keep the EXACT same line breaks, paragraphs, and spacing
- Do not merge lines or paragraphs together
- Only fix obvious spelling errors and grammar mistakes
- Preserve all formatting structure

Text to fix:
${text}`;
  return await callGemini([{ text: prompt }]);
}

// Function 3: Process @alexa tags
async function processAlexaTags(text) {
  const pattern = /@alexa\s*(.*?)\s*[~\-]@alexa/gis;
  const matches = [...text.matchAll(pattern)];
  
  let processedText = text;
  
  // Process in reverse to preserve indices
  for (let i = matches.length - 1; i >= 0; i--) {
    const match = matches[i];
    const question = match[1].trim();
    
    const answer = await callGemini([{
      text: `Answer this question  concisely Depending on the context: ${question}`
    }]);
    
    const before = processedText.slice(0, match.index);
    const after = processedText.slice(match.index + match[0].length);
    processedText = before + answer.trim() + after;
  }
  
  return processedText;
}

async function processImages(files, mode) {
  const results = [];
  
  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    console.log(`Processing page ${i + 1}/${files.length}: ${mode} mode`);
    
    // Step 1: Extract raw text
      const rawText = await extractRawText(file.path);

      let finalText = rawText;

      // Step 2: If enhanced/alexa, do OCR + grammar fix in one combined call
      if (mode === 'enhanced' || mode === 'alexa') {
        finalText = await extractAndEnhanceText(file.path);
      }
    
    // Step 3: Process @alexa tags if alexa mode
    if (mode === 'alexa') {
      finalText = await processAlexaTags(finalText);
    }
    
results.push({
      pageNumber: i + 1,
      filename: file.originalname,
      rawText,
      finalText,
      mode
    });

    // Brief pause between pages to avoid hitting rate limits
    if (i < files.length - 1) await sleep(15000);
  }
  
  return results;
}

module.exports = { processImages };
