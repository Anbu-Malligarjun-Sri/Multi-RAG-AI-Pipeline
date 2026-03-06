import sys
import os

outfile = os.path.join(os.path.dirname(os.path.abspath(__file__)), "test_result.txt")

with open(outfile, "w") as f:
    f.write(f"Python: {sys.version}\n")
    f.write(f"Script: {__file__}\n")
    f.write(f"CWD: {os.getcwd()}\n\n")

    # Test imports one by one
    for mod_name in ["fastapi", "uvicorn", "pydantic", "pydantic_settings",
                     "structlog", "prometheus_client", "httpx", "numpy",
                     "openai", "google.generativeai", "anthropic", "tiktoken",
                     "websockets", "jose", "passlib"]:
        try:
            __import__(mod_name)
            f.write(f"OK   {mod_name}\n")
        except Exception as e:
            f.write(f"FAIL {mod_name}: {e}\n")

    f.write("\n--- App Import ---\n")
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    try:
        from app.main import app
        f.write(f"OK   app: {app.title}\n")
        f.write("\nRoutes:\n")
        for route in app.routes:
            methods = getattr(route, "methods", None)
            path = getattr(route, "path", "?")
            if methods:
                f.write(f"  {','.join(methods):8s} {path}\n")
            elif hasattr(route, "path"):
                f.write(f"  WS       {path}\n")
    except Exception as e:
        import traceback
        f.write(f"FAIL app: {e}\n")
        f.write(traceback.format_exc())

    f.write("\nDONE\n")

print("Test complete. Results in test_result.txt")
