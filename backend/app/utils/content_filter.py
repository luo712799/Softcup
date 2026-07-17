"""Content safety and anti-hallucination filter for generated learning resources."""

import re

# Sensitive keywords to filter (education context)
SENSITIVE_PATTERNS = [
    r'暴力',
    r'色情',
    r'赌博',
    r'毒品',
    r'枪支',
    r'政治敏感',
    r'违法',
    r'歧视',
]

# Hallucination indicators in academic content
HALLUCINATION_PATTERNS = [
    (r'根据.{0,20}研究.{0,50}(?:证明|表明|发现)', 'vague_citation'),
    (r'(?:所有|全部|没有|从未|绝不).{0,30}(?:都|会|能)', 'absolute_claim'),
    (r'\d{4}年.{0,30}(?:发现|提出|获得)', 'unsourced_historical'),
    (r'(?:众所周知|显然|毫无疑问)', 'unsupported_assertion'),
]

def check_content_safety(content: str) -> dict:
    """Check content for sensitive/unsafe material.
    Returns: {"safe": bool, "flags": list[str]}
    """
    flags = []
    for pattern in SENSITIVE_PATTERNS:
        matches = re.findall(pattern, content, re.IGNORECASE)
        if matches:
            flags.append(f"sensitive:{pattern}")

    return {
        "safe": len(flags) == 0,
        "flags": flags,
    }

def check_hallucination_risk(content: str) -> dict:
    """Check academic content for hallucination risk indicators.
    Returns: {"risk_level": "low"|"medium"|"high", "warnings": list}
    """
    warnings = []
    for pattern, label in HALLUCINATION_PATTERNS:
        matches = re.findall(pattern, content, re.IGNORECASE)
        if matches:
            warnings.append({"pattern": label, "count": len(matches), "examples": matches[:2]})

    total_warnings = sum(w["count"] for w in warnings)

    if total_warnings >= 5:
        risk = "high"
    elif total_warnings >= 2:
        risk = "medium"
    else:
        risk = "low"

    return {"risk_level": risk, "warnings": warnings}

def filter_content(content: str) -> dict:
    """Run all safety checks on generated content.
    Returns: {"passed": bool, "safety": dict, "hallucination": dict}
    """
    safety = check_content_safety(content)
    hallucination = check_hallucination_risk(content)

    return {
        "passed": safety["safe"],
        "safety": safety,
        "hallucination": hallucination,
    }

def sanitize_content(content: str) -> str:
    """Remove or redact sensitive content, return cleaned version."""
    for pattern in SENSITIVE_PATTERNS:
        content = re.sub(pattern, '[内容已过滤]', content, flags=re.IGNORECASE)
    return content
