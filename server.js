// server.js - Express backend with cuty.io integration
const express = require('express');
const multer = require('multer');
const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const fetch = require('node-fetch');

const UPLOAD_DIR = path.join(__dirname, 'uploads');
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR);

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => cb(null, `${Date.now()}-${file.originalname}`.replace(/\s+/g,'_'))
});
const upload = multer({ storage });

const app = express();
app.use(express.json());

// Simple JSON DB
const DB_FILE = path.join(__dirname, 'db.json');
function readDB(){ try { return JSON.parse(fs.readFileSync(DB_FILE)); } catch(e){ return { pending: [], published: [] }; } }
function writeDB(db){ fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2)); }

// Helper: create cuty.io short link (expects CUTY_API_TOKEN env var)
async function createCutyShort(longUrl, alias) {
  const token = process.env.CUTY_API_TOKEN;
  if (!token) return null;
  try {
    // Example API call for cuty.io - adjust according to the cuty.io API you have access to.
    // This implementation assumes a generic API endpoint that accepts api, url and alias params.
    const apiUrl = `https://cuty.io/api?api=${encodeURIComponent(token)}&url=${encodeURIComponent(longUrl)}${alias?`&alias=${encodeURIComponent(alias)}`:''}`;
    const resp = await fetch(apiUrl);
    const data = await resp.json();
    // Many shortener APIs return { shortenedUrl } or similar; adjust as necessary.
    if (data && (data.shortenedUrl || data.shortened || data.short)) {
      return data.shortenedUrl || data.shortened || data.short;
    }
    // fallback if API returns a friendly object
    if (data && data.short) return data.short;
    return null;
  } catch (e) {
    console.error('cuty.io creation failed', e);
    return null;
  }
}

app.post('/api/upload', upload.single('file'), (req, res) => {
  const { title, type } = req.body;
  if(!req.file) return res.status(400).json({ message: 'file required' });
  const db = readDB();
  const id = uuidv4();
  const entry = {
    id, title, type, filename: req.file.filename, originalName: req.file.originalname,
    uploadedAt: new Date().toISOString(),
    filePath: `/files/${req.file.filename}`,
  };
  // optional preview URL (served by /files)
  entry.previewUrl = entry.filePath;
  db.pending.push(entry);
  writeDB(db);
  res.json({ message: 'Uploaded; pending approval', item: entry });
});

app.get('/api/pending', (req, res) => { const db = readDB(); res.json(db.pending); });
app.get('/api/published', (req, res) => { const db = readDB(); res.json(db.published); });

// Approve endpoint — checks ADMIN_PASS env var
app.post('/api/approve/:id', async (req, res) => {
  const adminPass = req.body.adminPass || req.headers['x-admin-pass'] || process.env.ADMIN_PASS;
  if(adminPass !== process.env.ADMIN_PASS) return res.status(403).json({ message: 'forbidden' });
  const db = readDB();
  const idx = db.pending.findIndex(x => x.id === req.params.id);
  if(idx === -1) return res.status(404).json({ message: 'not found' });
  const item = db.pending.splice(idx,1)[0];
  const downloadUrl = `${req.protocol}://${req.get('host')}/files/${item.filename}`;
  item.downloadUrl = downloadUrl;
  // Attempt to create cuty.io short link
  const short = await createCutyShort(downloadUrl, item.id);
  if (short) item.downloadShort = short;
  else item.downloadShort = downloadUrl;
  db.published.push(item);
  writeDB(db);
  res.json({ message: 'Approved', item });
});

// Serve files (for download). In production, serve via cloud storage (S3, Cloudinary)
app.use('/files', express.static(UPLOAD_DIR));

const PORT = process.env.PORT || 4000;
app.listen(PORT, ()=> console.log('Server running on', PORT));