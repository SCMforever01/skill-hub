from __future__ import annotations

import json


def search_skills(query: str, registry_path: str) -> dict:
    q = query.strip().lower()
    if not q:
        return {"ok": True, "query": query, "count": 0, "results": []}

    with open(registry_path, "r", encoding="utf-8") as f:
        registry = json.load(f)

    results = []
    for skill in registry.get("skills", []):
        name = str(skill.get("name", ""))
        description = str(skill.get("description", ""))
        trigger = str(skill.get("trigger", ""))
        tags = [str(tag) for tag in skill.get("tags", [])]
        haystack = " ".join([name, description, trigger, " ".join(tags)]).lower()
        if q in haystack:
            results.append(skill)

    return {"ok": True, "query": query, "count": len(results), "results": results}


def register_skill_search_tool(mcp, settings) -> None:
    @mcp.tool()
    def skill_search(query: str) -> dict:
        return search_skills(query, str(settings.registry_path))
