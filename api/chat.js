const crypto = require('crypto');
const https = require('https');

const SECRET = 'z8Nj7M4Q$dV&ev9(';

function generateSign(conversationId, query, timestamp) {
  const str = `conversation_id=${conversationId}|query=${query}|timestamp=${timestamp}|${SECRET}`;
  return crypto.createHash('md5').update(str).digest('hex');
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { query: userQuery, conversation_id = '' } = req.body;
  const timestamp = String(Date.now());
  const sign = generateSign(conversation_id, userQuery, timestamp);

  const body = JSON.stringify({
    conversation_id,
    query: userQuery,
    timestamp,
    sign,
  });

  // Set streaming headers
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');

  return new Promise((resolve, reject) => {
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
      apiRes.on('data', (chunk) => {
        res.write(chunk);
      });

      apiRes.on('end', () => {
        res.end();
        resolve();
      });
    });

    apiReq.on('error', (err) => {
      if (!res.writableEnded) {
        res.write(`data: {"error":"${err.message}"}\n\n`);
        res.end();
      }
      reject(err);
    });

    apiReq.write(body);
    apiReq.end();
  });
};
