require('dotenv').config();
const express = require('express');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { processImages } = require('./services/geminiService');
const { generateDocx } = require('./services/docxService');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors({
  origin: ['http://localhost:3000', 'http://127.0.0.1:3000'],
  methods: ['GET', 'POST'],
}));
app.use(express.json({ limit: '50mb' }));

// Setup multer for image uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, 'uploads');
    if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    cb(null, `${Date.now()}-${file.originalname}`);
  }
});

const upload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) cb(null, true);
    else cb(new Error('Only image files allowed'), false);
  }
});

// POST /api/process - Process uploaded images
app.post('/api/process', upload.array('images', 20), async (req, res) => {
  const files = req.files;
  const { mode } = req.body; // 'raw', 'enhanced', 'alexa'

  if (!files || files.length === 0) {
    return res.status(400).json({ error: 'No images uploaded' });
  }

  try {
    const results = await processImages(files, mode || 'raw');

    // Cleanup uploaded files
    files.forEach(f => fs.unlink(f.path, () => {}));

    res.json({ success: true, pages: results });
  } catch (err) {
    files.forEach(f => fs.unlink(f.path, () => {}));
    console.error('Processing error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// POST /api/generate-docx - Generate Word document
app.post('/api/generate-docx', async (req, res) => {
  const { pages, title } = req.body;
  if (!pages || !Array.isArray(pages)) {
    return res.status(400).json({ error: 'Invalid pages data' });
  }

  try {
    const outputDir = path.join(__dirname, 'outputs');
    if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir, { recursive: true });

    const filename = `${title || 'HandScribe_Document'}_${Date.now()}.docx`;
    const outputPath = path.join(outputDir, filename);

    await generateDocx(pages, outputPath, title);

    res.download(outputPath, filename, (err) => {
      if (err) console.error('Download error:', err);
      fs.unlink(outputPath, () => {});
    });
  } catch (err) {
    console.error('DOCX error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

app.listen(PORT, () => console.log(`🚀 HandScribe server running on port ${PORT}`));
