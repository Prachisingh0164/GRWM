"""Utility to generate tech stack badge URLs for README files."""

BADGE_COLORS = {
    "Python": "3776AB",
    "JavaScript": "F7DF1E",
    "TypeScript": "3178C6",
    "React": "61DAFB",
    "Next.js": "000000",
    "FastAPI": "009688",
    "Django": "092E20",
    "Flask": "000000",
    "Node.js": "339933",
    "Vue": "4FC08D",
    "Go": "00ADD8",
    "Rust": "000000",
    "Java": "ED8B00",
    "C++": "00599C",
    "C#": "239120",
    "Ruby": "CC342D",
    "Swift": "FA7343",
    "Kotlin": "7F52FF",
    "Dart": "0175C2",
    "Flutter": "02569B",
    "TailwindCSS": "38B2AC",
    "PostgreSQL": "316192",
    "MongoDB": "4EA94B",
    "Redis": "DC382D",
    "Docker": "2496ED",
    "Kubernetes": "326CE5",
    "AWS": "FF9900",
    "GCP": "4285F4",
    "Azure": "0078D4",
}

BADGE_LOGOS = {
    "Python": "python",
    "JavaScript": "javascript",
    "TypeScript": "typescript",
    "React": "react",
    "Next.js": "next.js",
    "FastAPI": "fastapi",
    "Django": "django",
    "Flask": "flask",
    "Node.js": "node.js",
    "Vue": "vue.js",
    "Go": "go",
    "Rust": "rust",
    "Java": "java",
    "TailwindCSS": "tailwind-css",
    "PostgreSQL": "postgresql",
    "MongoDB": "mongodb",
    "Redis": "redis",
    "Docker": "docker",
    "Kubernetes": "kubernetes",
    "AWS": "amazon-aws",
    "GCP": "google-cloud",
    "Azure": "microsoft-azure",
}


def get_badge_url(technology: str) -> str:
    """Generate a shields.io badge URL for a technology."""
    color = BADGE_COLORS.get(technology, "555555")
    logo = BADGE_LOGOS.get(technology, technology.lower().replace(" ", "-").replace(".", ""))
    label = technology.replace(" ", "%20").replace("+", "%2B")
    logo_color = "white" if color != "F7DF1E" else "black"

    return f"https://img.shields.io/badge/{label}-{color}?style=for-the-badge&logo={logo}&logoColor={logo_color}"


def generate_tech_badges(technologies: list) -> str:
    """Generate markdown for a row of technology badges."""
    badges = []
    for tech in technologies:
        url = get_badge_url(tech)
        badges.append(f"![{tech}]({url})")
    return " ".join(badges)


if __name__ == "__main__":
    techs = ["Python", "TypeScript", "React", "FastAPI", "Next.js"]
    print(generate_tech_badges(techs))
