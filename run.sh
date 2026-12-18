#!/usr/bin/env bash
cd "$(dirname "$0")"
python3 -m pip install -q -r requirements.txt 2>/dev/null
echo "SMS BOMBER - BD EDITION"
echo "open: http://127.0.0.1:${PORT:-5055}"
PORT="${PORT:-5055}" python3 app.py
