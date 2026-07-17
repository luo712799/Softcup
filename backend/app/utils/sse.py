import json

def sse_event(event_type: str, data: dict) -> str:
    return f"data: {json.dumps({'type': event_type, **data}, ensure_ascii=False)}\n\n"

def sse_done() -> str:
    return f"data: {json.dumps({'type': 'done'}, ensure_ascii=False)}\n\n"
