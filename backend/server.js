const express = require('express');
const cors = require('cors');
const crypto = require('crypto');
const path = require('path');
const https = require('https');

const app = express();
const PORT = 8899;

const API_BASE = 'https://app.eyh.cn/smk_lina';
const SECRET = 'z8Nj7M4Q$dV&ev9(';

// Middleware
app.use(cors());
app.use(express.json());

// Force no-cache for HTML to prevent stale versions
app.use((req, res, next) => {
  if (req.path.endsWith('.html') || req.path === '/') {
    res.set('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.set('Pragma', 'no-cache');
    res.set('Expires', '0');
  }
  next();
});

// Serve static files (frontend)
const frontendDir = path.resolve(__dirname, '..');
app.use(express.static(frontendDir));

// Root route -> serve web_demo.html
app.get('/', (req, res) => {
  res.sendFile(path.join(frontendDir, 'web_demo.html'));
});

// Generate signature
function generateSign(conversationId, query, timestamp) {
  const str = `conversation_id=${conversationId}|query=${query}|timestamp=${timestamp}|${SECRET}`;
  return crypto.createHash('md5').update(str).digest('hex');
}

// Chat API - streaming using native https (no buffering)
app.post('/api/chat', (req, res) => {
  const { query, conversation_id = '' } = req.body;
  const timestamp = String(Date.now());
  const sign = generateSign(conversation_id, query, timestamp);

  const body = JSON.stringify({
    conversation_id,
    query,
    timestamp,
    sign,
  });

  const options = {
    hostname: 'app.eyh.cn',
    port: 443,
    path: '/smk_lina/ai/third',
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(body),
    },
  };

  const apiReq = https.request(options, (apiRes) => {
    // Pipe headers through
    res.writeHead(apiRes.statusCode, apiRes.headers);

    // Pipe body chunks immediately — no buffering
    apiRes.on('data', (chunk) => {
      res.write(chunk);
    });

    apiRes.on('end', () => {
      res.end();
    });
  });

  apiReq.on('error', (err) => {
    if (!res.writableEnded) {
      res.write(`data: {"error":"${err.message}"}\n\n`);
      res.end();
    }
  });

  apiReq.write(body);
  apiReq.end();
});

// Stop API
app.post('/api/stop', async (req, res) => {
  const { conversation_id = '' } = req.body;
  const timestamp = String(Date.now());
  const sign = generateSign(conversation_id, '', timestamp);

  try {
    const resp = await fetch(`${API_BASE}/ai/thirdStop`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        conversation_id,
        query: '',
        timestamp,
        sign,
      }),
    });
    const data = await resp.json();
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`\n${'='.repeat(50)}`);
  console.log(`  AI数字人 Web Demo`);
  console.log(`  访问地址: http://localhost:${PORT}`);
  console.log(`  按 Ctrl+C 停止`);
  console.log(`${'='.repeat(50)}\n`);
});
