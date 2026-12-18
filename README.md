# SMS BOMBER — BD EDITION

A local web panel (Python + Flask) that fires OTP/SMS requests at a Bangladeshi
number using **117 endpoints**:

| source | count | where it came from |
|---|---|---|
| `main.py` | 59 | your first script |
| `bom.py` | 28 | your second script |
| `swb` | 30 | extracted from the 5 Sketchware projects you sent (decrypted `.swb` → block logic) |

The `.swb` apps are 2023-era builds, so many of their routes are dead today —
the panel's status dots show you exactly which ones still answer.

Type a number → press **START** → every endpoint fires, live results in the feed.

---

## Run it

```bash
cd sms-bomber-bd
./run.sh
```

Then open **http://127.0.0.1:5055**

Manual start (if you prefer):

```bash
pip install flask requests
python3 app.py
```

Change port: `PORT=8080 python3 app.py`

---

## How to use

1. **TARGET NUMBER** — type the number, e.g. `01887745802`
   Accepted: `01XXXXXXXXX` · `8801XXXXXXXXX` · `+8801XXXXXXXXX` · `1XXXXXXXXX`
2. **Batch mode** — paste many numbers into the textarea (one per line, or comma separated).
   Duplicates are dropped automatically, invalid ones are skipped and counted.
3. **SETTINGS**
   - `ROUNDS` — how many times each endpoint fires per number (1 = one shot each)
   - `THREADS` — parallel workers (default 14; raise it for more speed)
   - `GAP` — seconds to wait between two requests (0 = as fast as possible, 0.3 = gentler)
4. Press **START**. Press **STOP** any time — the queue dies instantly.
5. **ENDPOINTS grid** (bottom) — every endpoint listed with a status dot:
   - 🟢 green led = responded OK
   - 🔴 red led = failed
   Uncheck any you don't want. `ALL` / `NONE` / `LIVE ONLY` buttons on the right,
plus a **source filter** dropdown: `SWB APPS` · `BD ONLY` · `INDIA ONLY` · `main.py` · `bom.py`.
`ALL` / `NONE` / `LIVE ONLY` apply to whatever the filter is currently showing, so you can
e.g. select the filter `main.py` → `LIVE ONLY` and only run the alive routes of that file.

You can also deep-link a filter: `http://127.0.0.1:5055/?src=swb`

### Reading the live feed

| colour | meaning |
|---|---|
| green code | 200/201 — request accepted, OTP likely queued |
| amber code | 200 but the body says *invalid number / already registered / not sent* |
| red code | 4xx/5xx or timeout |
| `ERR` | network error (host down, DNS, timeout) |

Response body of every request is shown under the row, so you can see exactly
what the site answered.

---

## Files

```
sms-bomber-bd/
├── app.py           # Flask app + async engine (pacing, threads, stop, stats)
├── providers.py     # all 117 endpoints (url / method / headers / payload)
├── templates/
│   └── index.html   # panel
├── static/
│   ├── style.css
│   └── app.js
├── requirements.txt
└── run.sh
```

`health.json` is created at runtime — it remembers which endpoints answered last time,
so the status dots survive a restart. Delete it to reset the LEDs.

---

## Adding your own endpoint

Open `providers.py`, add one line:

```python
P("My API", "POST", "https://example.com/api/send-otp",
  {"content-type": "application/json", "user-agent": UA1},
  {"phone": "$p0"})
```

Phone placeholders you can use anywhere (url, headers, payload):

| placeholder | result for `01887745802` |
|---|---|
| `$p0` | `01887745802` |
| `$c` | `1887745802` |
| `$p88` | `881887745802` |
| `$p880` | `8801887745802` |
| `$plus88` | `+881887745802` |
| `$plus880` | `+8801887745802` |
| `$intl` | `+88-1887745802` |
| `$rnd6` / `$rnd5` | random letters / digits |

Body type: `"json"` (default), `"data"` (form encoded), `"none"`.

---

## Notes

- Endpoints die and come back all the time — BD sites rotate OTP routes and tokens.
  The LED dots tell you which are alive right now; use `LIVE ONLY` to skip the dead ones.
- Some sites rate-limit per IP, so a few will answer `429` / `too many attempts`.
  Wait a bit or lower `THREADS` and raise `GAP`.
- Runs fully local. Nothing leaves your machine except the requests to those endpoints.
