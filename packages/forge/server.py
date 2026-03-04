from fastapi import FastAPI
from importlib import import_module
import uvicorn

from config import SETTINGS
from tools import register_tools


FastMCP = import_module("mcp.server.fastmcp").FastMCP


mcp = FastMCP("skill-forge", json_response=True)
mcp.settings.mount_path = SETTINGS.mcp_mount_path
register_tools(mcp, SETTINGS)

app = FastAPI(title="skill-forge MCP Server", version="1.0.0")


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "skill-forge", "mcp": SETTINGS.mcp_mount_path}


app.mount(SETTINGS.mcp_mount_path, mcp.sse_app())


if __name__ == "__main__":
    uvicorn.run("server:app", host=SETTINGS.host, port=SETTINGS.port, reload=False)
