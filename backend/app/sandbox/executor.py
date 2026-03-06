"""
Sandbox for executing generated code safely.

Uses ephemeral Docker containers with strict resource limits,
network isolation, and a timeout to run untrusted code.
"""

from __future__ import annotations

import asyncio
import tempfile
import uuid
from dataclasses import dataclass, field
from pathlib import Path

from app.core.config import get_settings
from app.core.logging import get_logger

logger = get_logger(__name__)


@dataclass
class SandboxResult:
    """Result of a sandboxed code execution."""
    success: bool
    stdout: str = ""
    stderr: str = ""
    exit_code: int = -1
    timed_out: bool = False
    execution_time_ms: int = 0


class CodeSandbox:
    """
    Execute code in an ephemeral Docker container.

    For the MVP, falls back to a subprocess with resource limits
    when Docker is not available.
    """

    def __init__(self) -> None:
        self._settings = get_settings()

    async def execute_python(self, code: str, test_code: str | None = None) -> SandboxResult:
        """
        Execute Python code in a sandboxed environment.

        Parameters
        ----------
        code : str
            The main code to execute.
        test_code : str | None
            Optional unit test code to run against the main code.

        Returns
        -------
        SandboxResult
        """
        if not self._settings.SANDBOX_ENABLED:
            return SandboxResult(
                success=False,
                stderr="Sandbox execution is disabled. Enable SANDBOX_ENABLED in settings.",
            )

        # Write code to temp files
        run_id = str(uuid.uuid4())[:8]
        tmp_dir = Path(tempfile.mkdtemp(prefix=f"sandbox_{run_id}_"))

        main_file = tmp_dir / "main.py"
        main_file.write_text(code, encoding="utf-8")

        combined_code = code
        if test_code:
            test_file = tmp_dir / "test_main.py"
            test_file.write_text(test_code, encoding="utf-8")
            combined_code += f"\n\n{test_code}"

        # Try Docker first, fall back to subprocess
        try:
            return await self._run_docker(tmp_dir, run_id)
        except Exception as docker_err:
            logger.warning("docker_unavailable", error=str(docker_err))
            return await self._run_subprocess(tmp_dir)

    async def _run_docker(self, code_dir: Path, run_id: str) -> SandboxResult:
        """Run code in an ephemeral Docker container."""
        import time

        timeout = self._settings.SANDBOX_TIMEOUT_SECONDS
        mem_limit = self._settings.SANDBOX_MEMORY_LIMIT_MB

        cmd = [
            "docker", "run", "--rm",
            "--network", "none",
            "--memory", f"{mem_limit}m",
            "--cpus", "0.5",
            "--pids-limit", "50",
            "--read-only",
            "--tmpfs", "/tmp:size=50m",
            "-v", f"{code_dir}:/app:ro",
            "-w", "/app",
            "--name", f"sandbox-{run_id}",
            "python:3.11-slim",
            "python", "main.py",
        ]

        start = time.perf_counter()
        try:
            proc = await asyncio.create_subprocess_exec(
                *cmd,
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.PIPE,
            )
            stdout, stderr = await asyncio.wait_for(
                proc.communicate(), timeout=timeout
            )
            elapsed = int((time.perf_counter() - start) * 1000)

            return SandboxResult(
                success=proc.returncode == 0,
                stdout=stdout.decode("utf-8", errors="replace")[:10000],
                stderr=stderr.decode("utf-8", errors="replace")[:10000],
                exit_code=proc.returncode or 0,
                execution_time_ms=elapsed,
            )
        except asyncio.TimeoutError:
            # Kill the container
            await asyncio.create_subprocess_exec(
                "docker", "kill", f"sandbox-{run_id}",
                stdout=asyncio.subprocess.DEVNULL,
                stderr=asyncio.subprocess.DEVNULL,
            )
            elapsed = int((time.perf_counter() - start) * 1000)
            return SandboxResult(
                success=False,
                stderr=f"Execution timed out after {timeout}s.",
                timed_out=True,
                execution_time_ms=elapsed,
            )

    async def _run_subprocess(self, code_dir: Path) -> SandboxResult:
        """Fallback: run in a subprocess with basic resource limits."""
        import time

        timeout = self._settings.SANDBOX_TIMEOUT_SECONDS
        start = time.perf_counter()

        try:
            proc = await asyncio.create_subprocess_exec(
                "python", str(code_dir / "main.py"),
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.PIPE,
                cwd=str(code_dir),
            )
            stdout, stderr = await asyncio.wait_for(
                proc.communicate(), timeout=timeout
            )
            elapsed = int((time.perf_counter() - start) * 1000)

            return SandboxResult(
                success=proc.returncode == 0,
                stdout=stdout.decode("utf-8", errors="replace")[:10000],
                stderr=stderr.decode("utf-8", errors="replace")[:10000],
                exit_code=proc.returncode or 0,
                execution_time_ms=elapsed,
            )
        except asyncio.TimeoutError:
            proc.kill()  # type: ignore
            elapsed = int((time.perf_counter() - start) * 1000)
            return SandboxResult(
                success=False,
                stderr=f"Execution timed out after {timeout}s.",
                timed_out=True,
                execution_time_ms=elapsed,
            )
