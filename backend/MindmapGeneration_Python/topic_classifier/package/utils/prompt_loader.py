import os
import json

# Set up paths
CURRENT_DIR = os.path.dirname(__file__)
PROMPT_DIR = os.path.join(CURRENT_DIR, "../prompt_sets")
MAPPING_FILE = os.path.join(CURRENT_DIR, "prompt_mapping.json")

# Load the mapping once at startup
def load_prompt_mapping():
    try:
        with open(MAPPING_FILE, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception as e:
        print("[ERROR] Cannot load prompt_mapping.json:", e)
        return {}

PROMPT_MAPPING = load_prompt_mapping()

# Main method to retrieve the prompt content for a given topic
def get_prompt_template(topic: str) -> str:
    filename = PROMPT_MAPPING.get(topic) or PROMPT_MAPPING.get("default")
    filepath = os.path.join(PROMPT_DIR, filename)

    try:
        with open(filepath, "r", encoding="utf-8") as f:
            return f.read()
    except Exception as e:
        print(f"[WARNING] Failed to read prompt file '{filename}':", e)
        return "[PROMPT NOT FOUND]"
