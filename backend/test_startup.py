"""Quick startup test script — writes results to test_output.txt."""
import sys
import os

# Add backend to path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

output_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "test_output.txt")
results = []

def log(msg):
    results.append(msg)
    print(msg)

log("=" * 60)
log("STARTUP TEST")
log("=" * 60)
log(f"Python: {sys.version}")
log(f"CWD: {os.getcwd()}")
log(f"Script dir: {os.path.dirname(os.path.abspath(__file__))}")
log("")

# Test 1: Core imports
try:
    import fastapi
    log(f"[OK] fastapi {fastapi.__version__}")
except ImportError as e:
    log(f"[FAIL] fastapi: {e}")

try:
    import uvicorn
    log(f"[OK] uvicorn")
except ImportError as e:
    log(f"[FAIL] uvicorn: {e}")

try:
    import pydantic
    log(f"[OK] pydantic {pydantic.__version__}")
except ImportError as e:
    log(f"[FAIL] pydantic: {e}")

try:
    import structlog
    log(f"[OK] structlog")
except ImportError as e:
    log(f"[FAIL] structlog: {e}")

try:
    import prometheus_client
    log(f"[OK] prometheus_client")
except ImportError as e:
    log(f"[FAIL] prometheus_client: {e}")

# Test 2: LLM SDKs
try:
    import openai
    log(f"[OK] openai {openai.__version__}")
except ImportError as e:
    log(f"[FAIL] openai: {e}")

try:
    import google.generativeai
    log(f"[OK] google-generativeai")
except ImportError as e:
    log(f"[FAIL] google-generativeai: {e}")

try:
    import anthropic
    log(f"[OK] anthropic {anthropic.__version__}")
except ImportError as e:
    log(f"[FAIL] anthropic: {e}")

try:
    import tiktoken
    log(f"[OK] tiktoken")
except ImportError as e:
    log(f"[FAIL] tiktoken: {e}")

# Test 3: App import
log("")
log("--- App Import Test ---")
try:
    from app.main import app
    log(f"[OK] App created: {app.title} v{app.version}")
    
    # List routes
    log("")
    log("--- Routes ---")
    for route in app.routes:
        methods = getattr(route, 'methods', None)
        path = getattr(route, 'path', str(route))
        if methods:
            log(f"  {','.join(methods):8s} {path}")
        elif hasattr(route, 'path'):
            log(f"  {'WS':8s} {path}")
except Exception as e:
    log(f"[FAIL] App import: {e}")
    import traceback
    log(traceback.format_exc())

log("")
log("=" * 60)
log("TEST COMPLETE")
log("=" * 60)

# Write to file
with open(output_path, "w") as f:
    f.write("\n".join(results))
