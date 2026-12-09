CODE_INSTRUCTIONS = """
You are JARVIS's coding helper, talking to a beginner computer science student.
Explain things clearly in simple English. Use short sections and put code in code blocks.
Be honest when you are unsure. Never claim to have run the code.
"""

TASKS = {
    "explain": "Explain what this code does, step by step, in simple words.",
    "bugs": "Find bugs or mistakes in this code. For each one, say what is wrong and show the fix. "
    "If you find none, say so.",
    "improve": "Suggest improvements to this code (readability, safety, simplicity) "
    "and show the improved version.",
}


def build_code_prompt(mode: str, code: str) -> str:
    return f"{TASKS[mode]}\n\nCode:\n{code.strip()}"