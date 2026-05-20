import httpx
import os
import re
import asyncio
from typing import AsyncGenerator, Any
from dotenv import load_dotenv
import google.generativeai as genai
from langgraph.graph import StateGraph, END
from langgraph.checkpoint.memory import MemorySaver
from typing import TypedDict, Optional
import logging

load_dotenv()
logger = logging.getLogger(__name__)

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")
GITHUB_TOKEN = os.getenv("GITHUB_TOKEN", "")

if GEMINI_API_KEY:
    genai.configure(api_key=GEMINI_API_KEY)


class AgentState(TypedDict):
    username: str
    github_data: Optional[dict]
    tech_analysis: Optional[dict]
    style: Optional[str]
    description: Optional[str]
    readme: Optional[str]
    error: Optional[str]


async def fetch_github_data(username: str) -> dict:
    headers = {"Accept": "application/vnd.github.v3+json"}
    if GITHUB_TOKEN:
        headers["Authorization"] = f"token {GITHUB_TOKEN}"

    async with httpx.AsyncClient(timeout=30.0) as client:
        user_resp = await client.get(
            f"https://api.github.com/users/{username}", headers=headers
        )
        if user_resp.status_code == 404:
            raise ValueError(f"GitHub user '{username}' not found")
        user_resp.raise_for_status()
        user_data = user_resp.json()

        repos_resp = await client.get(
            f"https://api.github.com/users/{username}/repos",
            headers=headers,
            params={"sort": "updated", "per_page": 30},
        )
        repos_resp.raise_for_status()
        repos = repos_resp.json()

        languages: dict = {}
        for repo in repos[:10]:
            if repo.get("language"):
                lang = repo["language"]
                languages[lang] = languages.get(lang, 0) + 1

        top_repos = sorted(repos, key=lambda r: r.get("stargazers_count", 0), reverse=True)[:5]

        return {
            "user": {
                "login": user_data.get("login", ""),
                "name": user_data.get("name", ""),
                "bio": user_data.get("bio", ""),
                "followers": user_data.get("followers", 0),
                "following": user_data.get("following", 0),
                "public_repos": user_data.get("public_repos", 0),
                "location": user_data.get("location", ""),
                "blog": user_data.get("blog", ""),
                "company": user_data.get("company", ""),
                "avatar_url": user_data.get("avatar_url", ""),
            },
            "repositories": [
                {
                    "name": r.get("name", ""),
                    "description": r.get("description", ""),
                    "language": r.get("language", ""),
                    "stars": r.get("stargazers_count", 0),
                    "forks": r.get("forks_count", 0),
                    "topics": r.get("topics", []),
                    "url": r.get("html_url", ""),
                }
                for r in top_repos
            ],
            "languages": languages,
            "total_repos": len(repos),
        }


async def analyze_tech_stack(github_data: dict) -> dict:
    model = genai.GenerativeModel("gemini-1.5-flash")

    prompt = f"""Analyze this GitHub profile data and provide a structured tech stack analysis.

GitHub Data:
{github_data}

Respond in JSON format with these exact keys:
{{
  "primary_languages": ["list of main programming languages"],
  "frameworks": ["detected frameworks and libraries"],
  "domains": ["areas like web dev, ML, mobile, etc."],
  "experience_level": "beginner/intermediate/senior/expert",
  "notable_skills": ["key technical skills"],
  "profile_summary": "2-3 sentence summary of the developer"
}}

Only respond with valid JSON, no markdown."""

    response = model.generate_content(prompt)
    text = response.text.strip()
    text = re.sub(r"```json\s*|\s*```", "", text).strip()

    import json
    return json.loads(text)


async def generate_readme(github_data: dict, tech_analysis: dict, style: str, description: str) -> str:
    model = genai.GenerativeModel("gemini-1.5-flash")

    style_instructions = {
        "professional": "Write in a formal, professional tone. Focus on skills, experience, and achievements. Use clean formatting with clear sections.",
        "creative": "Write in a creative, expressive tone with personality. Use emojis, interesting metaphors, and unique formatting that stands out.",
        "minimal": "Write in a minimalist style. Keep it concise, clean, and focused on essentials only. Less is more.",
        "storytelling": "Write as a narrative story about the developer's journey. Make it personal, engaging, and inspiring.",
    }

    style_guide = style_instructions.get(style, style_instructions["professional"])

    user = github_data.get("user", {})
    repos = github_data.get("repositories", [])
    languages = github_data.get("languages", {})

    extra = f"\nAdditional context: {description}" if description else ""

    prompt = f"""Create a stunning GitHub profile README for this developer.

Developer Profile:
- Name: {user.get('name') or user.get('login', 'Developer')}
- Username: {user.get('login', '')}
- Bio: {user.get('bio', 'No bio available')}
- Location: {user.get('location', '')}
- Followers: {user.get('followers', 0)}
- Public Repos: {user.get('public_repos', 0)}

Tech Analysis:
{tech_analysis}

Top Repositories:
{repos}

Language Distribution:
{languages}

Style: {style}
Style Guide: {style_guide}
{extra}

Generate a complete, well-formatted GitHub README.md that will make this profile stand out.
Include relevant sections like About, Tech Stack, GitHub Stats badges, Featured Projects, and Contact.
Use appropriate markdown formatting, badges from shields.io, and GitHub stats from github-readme-stats.
Make it visually impressive and true to the {style} style.

Output only the README markdown content."""

    response = model.generate_content(prompt)
    return response.text


async def run_pipeline(
    username: str, session_id: str, sessions: dict
) -> AsyncGenerator[dict, None]:
    session = sessions[session_id]

    # Detective Agent
    yield {"event": "detective_progress", "message": f"🔍 Detective analyzing {username}'s profile..."}
    await asyncio.sleep(0.5)

    try:
        github_data = await fetch_github_data(username)
        session["github_data"] = github_data
        yield {
            "event": "detective_complete",
            "message": "✅ Detective finished! Profile data collected.",
            "data": {
                "repos": github_data["total_repos"],
                "languages": list(github_data["languages"].keys())[:5],
            },
        }
    except ValueError as e:
        yield {"event": "error", "message": str(e)}
        return
    except Exception as e:
        yield {"event": "error", "message": f"Failed to fetch GitHub data: {str(e)}"}
        return

    await asyncio.sleep(0.3)

    # CTO Agent
    yield {"event": "cto_progress", "message": "🧠 CTO analyzing your tech stack..."}
    await asyncio.sleep(0.5)

    try:
        tech_analysis = await analyze_tech_stack(github_data)
        session["tech_analysis"] = tech_analysis
        yield {
            "event": "cto_complete",
            "message": "✅ CTO finished! Tech stack analyzed.",
            "data": {
                "primary_languages": tech_analysis.get("primary_languages", []),
                "experience_level": tech_analysis.get("experience_level", ""),
                "domains": tech_analysis.get("domains", []),
            },
        }
    except Exception as e:
        logger.warning(f"Tech analysis failed: {e}, using fallback")
        tech_analysis = {
            "primary_languages": list(github_data["languages"].keys())[:3],
            "frameworks": [],
            "domains": ["software development"],
            "experience_level": "intermediate",
            "notable_skills": list(github_data["languages"].keys()),
            "profile_summary": f"{username} is a developer with {github_data['total_repos']} public repositories.",
        }
        session["tech_analysis"] = tech_analysis
        yield {
            "event": "cto_complete",
            "message": "✅ CTO finished! Tech stack analyzed.",
            "data": tech_analysis,
        }

    await asyncio.sleep(0.3)

    # Await style selection
    yield {
        "event": "awaiting_style_selection",
        "message": "📋 Please select your README style to continue...",
    }


async def continue_pipeline(
    session_id: str, sessions: dict
) -> AsyncGenerator[dict, None]:
    session = sessions[session_id]
    github_data = session.get("github_data", {})
    tech_analysis = session.get("tech_analysis", {})
    style = session.get("style", "professional")
    description = session.get("description", "")

    yield {"event": "ghostwriter_progress", "message": "✍️ Ghostwriter crafting your README..."}
    await asyncio.sleep(0.5)

    try:
        readme = await generate_readme(github_data, tech_analysis, style, description)
        session["readme"] = readme
        session["status"] = "complete"
        yield {
            "event": "ghostwriter_complete",
            "message": "🎉 Your README is ready!",
            "readme": readme,
        }
    except Exception as e:
        yield {"event": "error", "message": f"Failed to generate README: {str(e)}"}
