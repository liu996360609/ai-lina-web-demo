const crypto = require('crypto');

const SECRET = 'z8Nj7M4Q$dV&ev9(';
const API_BASE = 'https://app.eyh.cn/smk_lina';

function generateSign(conversationId, query, timestamp) {
  const str = `conversation_id=${conversationId}|query=${query}|timestamp=${timestamp}|${SECRET}`;
  return crypto.createHash('md5').update(str).digest('hex');
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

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
};
