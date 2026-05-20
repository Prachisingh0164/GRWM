"""Tests for GRWM agents."""
import asyncio
import sys
import os

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))


async def test_detective_only(username: str = "torvalds"):
    """Test 1: Detective Agent Only"""
    print("\n🔍 Testing Detective Agent...")
    from agents import fetch_github_data

    data = await fetch_github_data(username)
    print(f"✅ Fetched data for: {data['user']['login']}")
    print(f"   Name: {data['user']['name']}")
    print(f"   Repos: {data['total_repos']}")
    print(f"   Languages: {list(data['languages'].keys())[:5]}")
    return data


async def test_cto_only(github_data: dict):
    """Test 2: CTO Agent Only"""
    print("\n🧠 Testing CTO Agent...")
    from agents import analyze_tech_stack

    analysis = await analyze_tech_stack(github_data)
    print(f"✅ Tech analysis complete")
    print(f"   Primary languages: {analysis.get('primary_languages', [])}")
    print(f"   Experience level: {analysis.get('experience_level', '')}")
    print(f"   Domains: {analysis.get('domains', [])}")
    return analysis


async def test_ghostwriter_only(github_data: dict, tech_analysis: dict, style: str = "professional"):
    """Test 3: Ghostwriter Agent Only"""
    print(f"\n✍️ Testing Ghostwriter Agent (style: {style})...")
    from agents import generate_readme

    readme = await generate_readme(github_data, tech_analysis, style, "")
    print(f"✅ README generated ({len(readme)} characters)")
    print("\n--- README Preview (first 500 chars) ---")
    print(readme[:500])
    print("...")
    return readme


async def test_complete_pipeline(username: str = "torvalds", style: str = "professional"):
    """Test 4: Complete Pipeline"""
    print(f"\n🚀 Testing Complete Pipeline for: {username}")

    sessions = {}
    session_id = "test-session"
    sessions[session_id] = {
        "username": username,
        "status": "started",
        "github_data": None,
        "tech_analysis": None,
        "readme": None,
    }

    from agents import run_pipeline, continue_pipeline

    print("\n--- Phase 1: Detective + CTO ---")
    async for event in run_pipeline(username, session_id, sessions):
        print(f"  [{event['event']}] {event['message']}")

    sessions[session_id]["style"] = style
    sessions[session_id]["description"] = ""

    print("\n--- Phase 2: Ghostwriter ---")
    async for event in continue_pipeline(session_id, sessions):
        if event["event"] == "ghostwriter_complete":
            print(f"  [{event['event']}] {event['message']}")
            print(f"  README length: {len(event.get('readme', ''))} chars")
        else:
            print(f"  [{event['event']}] {event['message']}")


async def main():
    print("GRWM Agent Tests")
    print("=" * 50)
    print("\nSelect test option:")
    print("1. Detective Agent Only")
    print("2. CTO Agent Only")
    print("3. Ghostwriter Agent Only")
    print("4. Complete Pipeline")

    choice = input("\nEnter option (1-4, default=4): ").strip() or "4"
    username = input("GitHub username (default=torvalds): ").strip() or "torvalds"

    if choice == "1":
        await test_detective_only(username)
    elif choice == "2":
        data = await test_detective_only(username)
        await test_cto_only(data)
    elif choice == "3":
        data = await test_detective_only(username)
        analysis = await test_cto_only(data)
        style = input("Style (professional/creative/minimal/storytelling): ").strip() or "professional"
        await test_ghostwriter_only(data, analysis, style)
    else:
        style = input("Style (professional/creative/minimal/storytelling, default=professional): ").strip() or "professional"
        await test_complete_pipeline(username, style)


if __name__ == "__main__":
    asyncio.run(main())
