#!/usr/bin/env node
/**
 * AI数字人 API 终端测试脚本
 * 显示完整的 SSE 流式响应
 *
 * 用法:
 *   node test_api.js "你好"                      # 简单提问
 *   node test_api.js "预约活动室"                 # 测试链接触发
 *   node test_api.js "老年食堂咨询"               # 测试知识库
 *   node test_api.js "你好" "4d8e8fd3-xxxx"       # 指定 conversation_id
 */

const http = require('http');

const query = process.argv[2];
const convId = process.argv[3] || '';

if (!query) {
  console.log('用法: node test_api.js <问题> [conversation_id]');
  console.log('示例: node test_api.js "你好"');
  process.exit(1);
}

const postData = JSON.stringify({
  conversation_id: convId,
  query: query
});

console.log('='.repeat(60));
console.log('提问:', query);
if (convId) console.log('会话ID:', convId);
console.log('='.repeat(60));
console.log();

const options = {
  hostname: 'localhost',
  port: 8899,
  path: '/api/chat',
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(postData)
  }
};

let fullConversationId = '';
let fullAnswer = '';
let eventCount = 0;
let buffer = '';

const req = http.request(options, (res) => {
  console.log('状态码:', res.statusCode);
  console.log('Content-Type:', res.headers['content-type']);
  console.log();
  console.log('--- SSE 事件流 ---');
  console.log();

  res.on('data', (chunk) => {
    const text = chunk.toString('utf-8');
    buffer += text;

    // 按 data: 分割，每个 data: 是一个独立事件
    const parts = buffer.split('data:');
    buffer = parts.pop() || '';

    for (const part of parts) {
      const trimmed = part.trim();
      if (!trimmed) continue;

      eventCount++;
      let data;
      try {
        data = JSON.parse(trimmed);
      } catch (e) {
        // 跳过不完整的
        continue;
      }

      // 保存 conversation_id
      if (data.conversation_id && !fullConversationId) {
        fullConversationId = data.conversation_id;
      }

      // 打印不同类型的事件
      const eventType = data.event || 'unknown';

      switch (eventType) {
        case 'workflow_started':
          console.log(`[${eventCount}] workflow_started`);
          console.log(`  conversation_id: ${data.conversation_id}`);
          console.log(`  message_id: ${data.message_id}`);
          break;

        case 'node_started':
          console.log(`[${eventCount}] node_started - ${data.data?.title || data.title || '未知节点'}`);
          break;

        case 'node_finished':
          const status = data.data?.status || data.status || '?';
          const elapsed = data.data?.elapsed_time || data.elapsed_time || 0;
          console.log(`[${eventCount}] node_finished - ${data.data?.title || data.title || '未知节点'} (status: ${status}, ${elapsed}s)`);
          break;

        case 'message':
          if (data.answer !== undefined && data.answer !== null) {
            process.stdout.write(data.answer);
            fullAnswer += data.answer;
          }
          break;

        case 'workflow_finished':
          console.log('\n');
          console.log(`[${eventCount}] workflow_finished`);
          const d = data.data || {};
          console.log(`  status: ${d.status || '?'}`);
          console.log(`  total_tokens: ${d.total_tokens || '?'}`);
          console.log(`  elapsed_time: ${d.elapsed_time || '?'}s`);
          if (d.outputs && d.outputs.answer) {
            console.log(`  final_answer: ${d.outputs.answer.substring(0, 100)}${d.outputs.answer.length > 100 ? '...' : ''}`);
          }
          break;

        case 'message_replace':
          console.log(`\n[${eventCount}] message_replace`);
          break;

        case 'message_file':
          console.log(`\n[${eventCount}] message_file`);
          break;

        default:
          if (data.error) {
            console.log(`[${eventCount}] ERROR: ${data.error}`);
          } else {
            console.log(`[${eventCount}] ${eventType}`);
          }
      }
    }
  });

  res.on('end', () => {
    console.log();
    console.log('--- 结束 ---');
    console.log();
    console.log('统计:');
    console.log('  事件总数:', eventCount);
    console.log('  回答字数:', fullAnswer.length);
    console.log('  会话ID:', fullConversationId || '(未获取)');
    console.log();
    console.log('完整回答:');
    console.log('  ' + fullAnswer);
    console.log();

    // 检测特殊标识
    if (fullAnswer.includes('^_^')) {
      console.log('  [提示] 检测到 ^_^ 标识 → 空间预约链接');
    }
    if (fullAnswer.includes("(●'◡'●)")) {
      console.log('  [提示] 检测到 (●\'◡\'●) 标识 → 报事报修链接');
    }
    if (fullAnswer.includes('***')) {
      console.log('  [提示] 检测到 *** 标识 → 邻里活动链接');
    }
  });
});

req.on('error', (err) => {
  console.error('请求错误:', err.message);
  process.exit(1);
});

req.write(postData);
req.end();
