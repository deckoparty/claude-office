# JSONL protocol fixture; refuses any action, not just model startup.
import json, sys, time

now = int(time.time())
account = {"account": {"type": "chatgpt", "email": "sample@example.net", "planType": "plus"}}
expected = iter((
    ('initialize', {}),
    ('initialized', None),
    ('account/read', account),
    ('account/rateLimits/read', {"rateLimits": {"limitId": "codex",
        "primary": {"usedPercent": 26, "windowDurationMins": 300, "resetsAt": now + 3600},
        "secondary": {"usedPercent": 7, "windowDurationMins": 10080, "resetsAt": now + 14400}}}),
    ('account/usage/read', {"dailyUsageBuckets": [{"startDate": "2026-12-17", "tokens": 1200}]}),
    ('account/read', {'account': {**account['account'], 'email': 'replacement@example.net'}} if 'switch-account' in sys.argv else account),
))
for line in sys.stdin:
    msg = json.loads(line)
    method, payload = next(expected)
    assert method == msg["method"]
    if method == 'account/read':
        assert msg["params"] == {"refreshToken": False}
    if payload is None:
        assert 'id' not in msg
    else:
        print(json.dumps({"id": msg["id"], "result": payload}), flush=True)
