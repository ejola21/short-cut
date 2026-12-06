import json
import subprocess
import sys
import unittest


class WorkerTests(unittest.TestCase):
    def test_ping_unknown_and_shutdown(self):
        requests = [
            {"jsonrpc": "2.0", "id": 10, "method": "ping"},
            {"jsonrpc": "2.0", "id": 11, "method": "unknown"},
            {"jsonrpc": "2.0", "id": 12, "method": "shutdown"},
            {"jsonrpc": "2.0", "id": 13, "method": "ping"},
        ]
        process = subprocess.run(
            [sys.executable, "-m", "shortcut_engine.worker"],
            input="".join(json.dumps(request) + "\n" for request in requests),
            text=True, encoding="utf-8", capture_output=True, timeout=5, check=True,
        )
        ping, unknown, shutdown = map(json.loads, process.stdout.splitlines())
        self.assertEqual(ping, {
            "jsonrpc": "2.0", "id": 10,
            "result": {"pong": True, "python": ".".join(map(str, sys.version_info[:3]))},
        })
        self.assertEqual(unknown["id"], 11)
        self.assertEqual(unknown["error"]["code"], -32601)
        self.assertEqual(shutdown, {"jsonrpc": "2.0", "id": 12, "result": None})

    def test_parse_error_and_invalid_request(self):
        process = subprocess.run(
            [sys.executable, "-m", "shortcut_engine.worker"],
            input='{\n{"method":"ping","id":3}\n',
            text=True, encoding="utf-8", capture_output=True, timeout=5, check=True,
        )
        responses = list(map(json.loads, process.stdout.splitlines()))
        self.assertEqual([response["error"]["code"] for response in responses], [-32700, -32600])

    def test_progress_notification(self):
        import io
        from shortcut_engine.worker import notify_progress

        out = io.StringIO()
        notify_progress(out, request_id=13, stage="test", percent=25, message="확인 중입니다.")
        self.assertEqual(json.loads(out.getvalue()), {
            "jsonrpc": "2.0", "method": "progress",
            "params": {"requestId": 13, "stage": "test", "percent": 25, "message": "확인 중입니다."},
        })
