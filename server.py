#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
AI数字人 Web Demo - 原生 HTTP 服务器
使用 http.server + chunked transfer encoding 实现真正流式转发
"""

import hashlib
import time
import json
import threading
from http.server import HTTPServer, SimpleHTTPRequestHandler
import urllib.request
import urllib.error
import os

API_BASE = "https://app.eyh.cn/smk_lina"
SECRET = r"z8Nj7M4Q$dV&ev9("
PORT = 8899

# 业务链接配置
BUSINESS_LINKS = {
    "^-^": {
        "label": "空间预约",
        "url": "https://szcs-test.96225.com/exthtml/wdcs/space_reservation/index.html#/spaceHome?isAI=1"
    },
    "(●'◡'●)": {
        "label": "报事报修",
        "url": "https://app.eyh.cn/jt/exthtml/wdcs/my_family_app/#/repairsApply?isAI=1"
    },
    "***": {
        "label": "邻里活动",
        "url": "https://app.eyh.cn/jt/exthtml/wdcs/my_family_app/#/activities?isAI=1"
    }
}


def generate_sign(conversation_id, query, timestamp):
    sign_str = f"conversation_id={conversation_id}|query={query}|timestamp={timestamp}|{SECRET}"
    return hashlib.md5(sign_str.encode("utf-8")).hexdigest()


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, directory=None, **kwargs):
        super().__init__(*args, directory=os.path.dirname(os.path.abspath(__file__)), **kwargs)

    def do_OPTIONS(self):
        self.send_response(200)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "POST, OPTIONS, GET")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Accept")
        self.end_headers()

    def do_GET(self):
        # Serve web_demo.html at root path
        if self.path == "/" or self.path == "/index.html":
            self.path = "/web_demo.html"
        super().do_GET()

    def do_POST(self):
        content_length = int(self.headers.get("Content-Length", 0))
        body = self.rfile.read(content_length)

        if self.path == "/api/chat":
            self._handle_chat(body)
        elif self.path == "/api/stop":
            self._handle_stop(body)
        else:
            self.send_error(404)

    def _handle_chat(self, body):
        data = json.loads(body.decode("utf-8"))
        query = data.get("query", "")
        conversation_id = data.get("conversation_id", "")
        timestamp = str(int(time.time() * 1000))
        sign = generate_sign(conversation_id, query, timestamp)

        payload = json.dumps({
            "conversation_id": conversation_id,
            "query": query,
            "timestamp": timestamp,
            "sign": sign
        }).encode("utf-8")

        # Send headers for chunked transfer
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")
        self.send_header("Cache-Control", "no-cache")
        self.send_header("Connection", "keep-alive")
        self.send_header("X-Accel-Buffering", "no")
        self.send_header("Transfer-Encoding", "chunked")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()

        try:
            req = urllib.request.Request(
                f"{API_BASE}/ai/third",
                data=payload,
                headers={"Content-Type": "application/json"},
            )
            resp = urllib.request.urlopen(req, timeout=60)

            # Stream response line by line
            while True:
                line = resp.readline()
                if not line:
                    break
                line = line.strip()
                if line:
                    self.wfile.write(line + b"\n")
                    self.wfile.flush()

        except Exception as e:
            error_msg = f'data:{{"error": "{str(e)}"}}\n'.encode("utf-8")
            self.wfile.write(error_msg)
            self.wfile.flush()

    def _handle_stop(self, body):
        data = json.loads(body.decode("utf-8"))
        conversation_id = data.get("conversation_id", "")
        timestamp = str(int(time.time() * 1000))
        sign = generate_sign(conversation_id, "", timestamp)

        payload = json.dumps({
            "conversation_id": conversation_id,
            "query": "",
            "timestamp": timestamp,
            "sign": sign
        }).encode("utf-8")

        try:
            req = urllib.request.Request(
                f"{API_BASE}/ai/thirdStop",
                data=payload,
                headers={"Content-Type": "application/json"},
            )
            resp = urllib.request.urlopen(req, timeout=10)
            result = resp.read()

            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Access-Control-Allow-Origin", "*")
            self.end_headers()
            self.wfile.write(result)
        except Exception as e:
            self.send_error(500, str(e))

    def log_message(self, format, *args):
        print(f"[{self.log_date_time_string()}] {args[0]}")


def run_server():
    server = HTTPServer(("0.0.0.0", PORT), Handler)
    print(f"\n{'='*50}")
    print(f"  AI数字人 Web Demo")
    print(f"  访问地址: http://localhost:{PORT}")
    print(f"  按 Ctrl+C 停止")
    print(f"{'='*50}\n")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\n服务器已停止")
        server.shutdown()


if __name__ == "__main__":
    run_server()
