from .skill_extract import register_skill_extract_tool
from .skill_feedback import register_skill_feedback_tool
from .skill_generate import register_skill_generate_tool
from .skill_improve import register_skill_improve_tool
from .skill_review import register_skill_review_tool
from .skill_search import register_skill_search_tool


def register_tools(mcp, settings) -> None:
    register_skill_generate_tool(mcp, settings)
    register_skill_extract_tool(mcp, settings)
    register_skill_feedback_tool(mcp, settings)
    register_skill_review_tool(mcp, settings)
    register_skill_search_tool(mcp, settings)
    register_skill_improve_tool(mcp, settings)
