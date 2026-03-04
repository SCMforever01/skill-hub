from dataclasses import dataclass
from pathlib import Path


@dataclass(frozen=True)
class Settings:
    forge_root: Path
    repo_root: Path
    registry_path: Path
    template_path: Path
    skills_root: Path
    host: str = "0.0.0.0"
    port: int = 8091
    mcp_mount_path: str = "/mcp"
    llm_provider: str = "auto"
    llm_model: str | None = None
    llm_api_key: str | None = None


def load_settings() -> Settings:
    forge_root = Path(__file__).resolve().parent
    repo_root = forge_root.parent.parent
    return Settings(
        forge_root=forge_root,
        repo_root=repo_root,
        registry_path=repo_root / "registry.json",
        template_path=repo_root / "templates" / "skill-template.md",
        skills_root=repo_root / "skills",
    )


SETTINGS = load_settings()
