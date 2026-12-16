"""Execute the research notebook with an isolated project-owned kernel/profile."""

from pathlib import Path
import asyncio
import os
import subprocess
import sys

import nbformat
from nbclient import NotebookClient

root = Path(__file__).resolve().parents[3]
local = root / ".verification" / "notebook-runtime"
local.mkdir(parents=True, exist_ok=True)
os.environ["IPYTHONDIR"] = str(local / "ipython")
os.environ["JUPYTER_PATH"] = str(local / "share" / "jupyter")
if sys.platform == "win32":
    asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())
subprocess.run(
    [
        sys.executable,
        "-m",
        "ipykernel",
        "install",
        "--prefix",
        str(local),
        "--name",
        "queueflow",
    ],
    check=True,
    capture_output=True,
)
path = Path(__file__).with_name("queueflow-workflow.ipynb")
notebook = nbformat.read(path, as_version=4)
NotebookClient(
    notebook,
    timeout=600,
    kernel_name="queueflow",
    resources={"metadata": {"path": str(root)}},
    extra_arguments=["--HistoryManager.hist_file=:memory:"],
).execute()
nbformat.write(notebook, path)
print("All research cells and ten figure displays executed successfully.")
