"""분석 워커의 표준입출력 JSON-RPC 진입점."""
import json
import logging
import platform
import sys


def send(output, message):
    output.write(json.dumps({"jsonrpc": "2.0", **message}, ensure_ascii=False) + "\n")
    output.flush()


def notify_progress(output, *, request_id, stage, percent, message=None):
    params = {"requestId": request_id, "stage": stage, "percent": percent}
    if message is not None:
        params["message"] = message
    send(output, {"method": "progress", "params": params})


def send_error(output, request_id, code, message):
    send(output, {"id": request_id, "error": {"code": code, "message": message}})


def serve(source, output):
    for line in source:
        try:
            request = json.loads(line)
        except ValueError:
            send_error(output, None, -32700, "JSON 요청을 읽을 수 없습니다.")
            continue
        if (
            not isinstance(request, dict)
            or request.get("jsonrpc") != "2.0"
            or not isinstance(request.get("method"), str)
        ):
            send_error(output, None, -32600, "올바른 JSON-RPC 요청이 필요합니다.")
            continue
        method = request["method"]
        request_id = request.get("id")
        if method == "ping":
            if "id" in request:
                send(output, {"id": request_id, "result": {"pong": True, "python": platform.python_version()}})
        elif method == "shutdown":
            if "id" in request:
                send(output, {"id": request_id, "result": None})
            return
        elif "id" in request:
            send_error(output, request_id, -32601, "등록된 분석 메서드가 아닙니다.")


if __name__ == "__main__":
    logging.basicConfig(stream=sys.stderr, level=logging.INFO)
    serve(sys.stdin, sys.stdout)
