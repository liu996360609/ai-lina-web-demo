#!/usr/bin/env python3
"""直接观察 API 的 SSE 流式行为"""
import hashlib, time, json, http.client

API_BASE = "app.eyh.cn"
API_PREFIX = "/smk_lina"
SECRET = r"z8Nj7M4Q$dV&ev9("

query = "详细介绍你的能力,社区活动和制度"
timestamp = str(int(time.time() * 1000))
sign_str = f"conversation_id=|query={query}|timestamp={timestamp}|{SECRET}"
sign = hashlib.md5(sign_str.encode("utf-8")).hexdigest()
payload = json.dumps({"conversation_id": "", "query": query, "timestamp": timestamp, "sign": sign})
body = payload.encode("utf-8")

conn = http.client.HTTPSConnection(API_BASE, timeout=60)
conn.request("POST", f"{API_PREFIX}/ai/third", body=body, headers={"Content-Type": "application/json"})
resp = conn.getresponse()

print(f"HTTP {resp.status} at +0.000s")
print(f"Transfer-Encoding: {resp.getheader('Transfer-Encoding')}")
print()

start = time.time()
count = 0
answer_count = 0
first_answer = None
last_answer = None

while True:
    line = resp.readline()
    if not line:
        break
    text = line.decode("utf-8", errors="replace").strip()
    if not text or not text.startswith("data:"):
        continue

    count += 1
    elapsed = time.time() - start
    data = text[5:]

    try:
        event = json.loads(data)
        etype = event.get("event", "?")
    except:
        print(f"[+{elapsed:.3f}s] #{count} (parse error)")
        continue

    if etype == "message" and "answer" in event:
        answer_count += 1
        if first_answer is None:
            first_answer = elapsed
            print(f"\n>>> 第一个 answer 在 +{elapsed:.3f}s <<<\n")
        last_answer = elapsed
        ans = event["answer"]
        print(f"[+{elapsed:.3f}s] #{count} answer={ans!r}")
    elif etype in ("workflow_started", "node_started", "node_finished", "workflow_finished"):
        print(f"[+{elapsed:.3f}s] #{count} {etype}")
    else:
        print(f"[+{elapsed:.3f}s] #{count} {etype}")

print(f"\n--- 总计: {count} 个事件 ---")
print(f"answer 事件: {answer_count} 个")
if first_answer and last_answer:
    print(f"第一个 answer: +{first_answer:.3f}s")
    print(f"最后一个 answer: +{last_answer:.3f}s")
    print(f"answer 跨度: {last_answer - first_answer:.3f}s")
    print(f"平均间隔: {(last_answer - first_answer) / max(answer_count - 1, 1):.3f}s")
else:
    print("没有收到 answer 事件")

conn.close()
