# app/agent/user_context.py
"""
Global user context for tool execution
"""

_current_user_context = {}

def set_current_user(user_id: str, chat_mode: str = "ask"):
    """Set current user context for tools"""
    global _current_user_context
    _current_user_context['user_id'] = user_id
    _current_user_context['chat_mode'] = chat_mode
    print(f"🔧 [CONTEXT] Set current user: {user_id} (mode: {chat_mode})")

def get_current_user_id() -> str:
    """Get current user ID for tools"""
    global _current_user_context
    user_id = _current_user_context.get('user_id', 'default')
    print(f"🔧 [CONTEXT] Retrieved user_id: {user_id}")
    return user_id

def clear_current_user():
    """Clear user context"""
    global _current_user_context
    _current_user_context.clear()
    print(f"🔧 [CONTEXT] Cleared user context")