#!/usr/bin/env python3
"""
Fix all docstrings in lambda_function.py
"""

import re

def fix_docstrings():
    with open('lambda_function.py', 'r', encoding='utf-8') as f:
        content = f.read()
    
    # Replace all triple-quoted docstrings with single-line comments
    # Pattern: function definition followed by triple-quoted docstring
    pattern = r'(def [^:]+:)\s*"""([^"]*?)"""'
    
    def replace_docstring(match):
        func_def = match.group(1)
        docstring_content = match.group(2).strip()
        # Convert to single line comment
        comment = f"    # {docstring_content}"
        return f"{func_def}\n{comment}"
    
    # Apply the replacement
    fixed_content = re.sub(pattern, replace_docstring, content, flags=re.DOTALL)
    
    # Write back the fixed content
    with open('lambda_function.py', 'w', encoding='utf-8') as f:
        f.write(fixed_content)
    
    print("✅ Fixed all docstrings")

if __name__ == "__main__":
    fix_docstrings()
