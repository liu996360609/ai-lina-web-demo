#!/usr/bin/env bash
# Test API streaming behavior using curl with precise timing
# Uses curl's built-in timing instead of shell date which has buffering

TIMESTAMP=$(date +%s%3N 2>/dev/null || python3 -c "import time; print(int(time.time()*1000))")
QUERY="老年食堂咨询"

# Generate signature using python3
PYOUT=$(python3 -c "
import hashlib, json, time
ts = str(int(time.time()*1000))
secret = r'z8Nj7M4Q\$dV&ev9('
q = '老年食堂咨询'
ss = f'conversation_id=|query={q}|timestamp={ts}|{secret}'
sign = hashlib.md5(ss.encode('utf-8')).hexdigest()
p = json.dumps({'conversation_id':'','query':q,'timestamp':ts,'sign':sign})
print(ts)
print(sign)
print(p)
")

TS=$(echo "$PYOUT" | sed -n '1p')
SIGN=$(echo "$PYOUT" | sed -n '2p')
PAYLOAD=$(echo "$PYOUT" | sed -n '3p')

echo "timestamp=$TS"
echo "sign=$SIGN"
echo ""

# Use curl to fetch, write each line with curl's time_total marker
curl -s -N -X POST "https://app.eyh.cn/smk_lina/ai/third" \
  -H "Content-Type: application/json" \
  -d "$PAYLOAD" \
  -w "\n=== CURL TIMING: total=%{time_total}s ===\n" \
  | while IFS= read -r line; do
    if [[ "$line" == data:* ]]; then
      data="${line#data:}"
      if echo "$data" | grep -q '"answer"'; then
        # Extract just the answer value
        ans=$(echo "$data" | python3 -c "import sys,json; d=json.loads(sys.stdin.read()); print(d.get('answer',''),end='')" 2>/dev/null)
        if [ -n "$ans" ]; then
          echo "ANSWER: $ans"
        fi
      elif echo "$data" | grep -q '"event"'; then
        etype=$(echo "$data" | python3 -c "import sys,json; d=json.loads(sys.stdin.read()); print(d.get('event',''),end='')" 2>/dev/null)
        if [ -n "$etype" ] && [ "$etype" != "message" ]; then
          echo "EVENT: $etype"
        fi
      fi
    fi
  done
