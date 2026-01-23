import difflib

def get_detailed_diff(old_content: str, new_content: str) -> list:
    """Returns a list of diff lines with status (+, -, ' ')"""
    old_lines = old_content.splitlines()
    new_lines = new_content.splitlines()
    
    # Use ndiff for a more readable line-by-line comparison
    diff = difflib.ndiff(old_lines, new_lines)
    
    result = []
    for line in diff:
        status = line[0]
        content = line[2:]
        
        if status in ('+', '-', ' '):
            result.append({
                "type": "added" if status == '+' else ("removed" if status == '-' else "unchanged"),
                "line": content
            })
            
    return result

def get_diff_summary(old_content: str, new_content: str, max_lines: int = 5) -> str:

    old_lines = old_content.split('\n')
    new_lines = new_content.split('\n')
    
    if len(old_lines) != len(new_lines):
        return f"Lines changed: {len(old_lines)} → {len(new_lines)} lines"
    
    # Find changed lines
    changed_lines = []
    for i, (old, new) in enumerate(zip(old_lines, new_lines)):
        if old != new:
            changed_lines.append(i + 1)
    
    if not changed_lines:
        return "File content updated"
    
    # Create summary
    if len(changed_lines) <= max_lines:
        lines_str = ", ".join(str(l) for l in changed_lines)
        return f"Modified {len(changed_lines)} line(s): {lines_str}"
    else:
        first_lines = ", ".join(str(l) for l in changed_lines[:max_lines])
        return f"Modified {len(changed_lines)} line(s): {first_lines}..."
