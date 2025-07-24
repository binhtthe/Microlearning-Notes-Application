# app/agent/langraph_agent.py

from typing import Annotated, Any, Dict, TypedDict
from langchain_openai import ChatOpenAI
from langchain_core.messages import HumanMessage, AIMessage, ToolMessage
from langgraph.graph import StateGraph, START, END
from langgraph.graph.message import add_messages
from langgraph.prebuilt import ToolNode
from app.config import OPENAI_API_KEY
from app.agent.langraph_tools import ALL_TOOLS

# State định nghĩa cho LangGraph
class AgentState(TypedDict):
    messages: Annotated[list, add_messages]
    user_id: str
    user_input: str

class LangGraphAgent:
    def __init__(self):
        # Khởi tạo model và bind tools
        self.model = ChatOpenAI(
            model="gpt-3.5-turbo",
            api_key=OPENAI_API_KEY,
            temperature=0
        ).bind_tools(ALL_TOOLS)
        
        # Tạo tool node
        self.tools = ToolNode(ALL_TOOLS)
        
        # Khởi tạo graph
        self.graph = self._create_graph()
    
    def _create_graph(self):
        """Tạo LangGraph workflow"""
        workflow = StateGraph(AgentState)
        
        # Thêm nodes
        workflow.add_node("agent", self._call_model)
        workflow.add_node("tools", self.tools)
        
        # Định nghĩa entry point
        workflow.add_edge(START, "agent")
        
        # Conditional edge: nếu có tool calls thì đi tools, không thì kết thúc
        workflow.add_conditional_edges(
            "agent",
            self._should_continue,
            {
                "tools": "tools",
                "end": END
            }
        )
        
        # Sau khi dùng tools xong thì quay lại agent
        workflow.add_edge("tools", "agent")
        
        return workflow.compile()
    
    def _call_model(self, state: AgentState):
        """Node gọi model chính"""
        messages = state["messages"]
        user_id = state.get("user_id", "default")
        
        # System prompt cho intent classification và routing
        system_prompt = f"""
Bạn là AI Agent thông minh của hệ thống microlearning. User ID: {user_id}

Nhiệm vụ của bạn:
1. Phân tích ý định của user từ câu hỏi
2. Chọn tool phù hợp để thực hiện
3. Trả lời dựa trên kết quả từ tools

Các tools có sẵn:
- research_tool: Nghiên cứu sâu, tìm hiểu kiến thức mới hoặc từ ghi chú
- note_quality_tool: Đánh giá chất lượng ghi chú
- summarize_tool: Tóm tắt nội dung
- examples_tool: Đưa ra ví dụ minh hoạ
- search_tool: Tìm kiếm trong ghi chú đã lưu
- chitchat_tool: Trò chuyện xã giao

Hãy phân tích user input và gọi tool phù hợp với user_id làm tham số.
"""
        
        # Thêm system message nếu chưa có
        if not messages or messages[0].content != system_prompt:
            messages = [HumanMessage(content=system_prompt)] + messages
        
        response = self.model.invoke(messages)
        return {"messages": [response]}
    
    def _should_continue(self, state: AgentState):
        """Kiểm tra có cần gọi tools không"""
        messages = state["messages"]
        last_message = messages[-1]
        
        # Nếu có tool calls thì đi tiếp tools
        if hasattr(last_message, 'tool_calls') and last_message.tool_calls:
            return "tools"
        # Không thì kết thúc
        return "end"
    
    def invoke(self, user_input: str, user_id: str = "default"):
        """Chạy agent với input của user"""
        initial_state = {
            "messages": [HumanMessage(content=user_input)],
            "user_id": user_id,
            "user_input": user_input
        }
        
        result = self.graph.invoke(initial_state)
        
        # Trả về response cuối cùng
        final_message = result["messages"][-1]
        
        return {
            "response": final_message.content if hasattr(final_message, 'content') else str(final_message),
            "user_id": user_id,
            "messages": result["messages"]
        }