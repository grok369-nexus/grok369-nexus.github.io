const path = require('path');
const express = require('express');
const http = require('http');
const multer = require('multer');
const { WebSocketServer } = require('ws');

const createConnectionHandler = require('./src/ws/connectionHandler');

const app = express();
const PORT = process.env.PORT || 3000;

// serve static assets including uploads
app.use(express.static(path.join(__dirname, 'public')));

// configure multer to write uploads into public/uploads
const uploadDir = path.join(__dirname, 'public', 'uploads');
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const safe = Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '-' + file.originalname.replace(/[^a-zA-Z0-9.\-_]/g, '_');
    cb(null, safe);
  }
});
const upload = multer({ storage });

// simple upload endpoint for short media
app.post('/api/upload', upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'no file' });
  // return a public URL
  const url = `/uploads/${req.file.filename}`;
  res.json({ url });
});

const server = http.createServer(app);
const wss = new WebSocketServer({ server });

createConnectionHandler(wss);

server.listen(PORT, () => {
  console.log(`Nexus server listening on http://localhost:${PORT}`);
});
