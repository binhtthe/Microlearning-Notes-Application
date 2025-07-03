// hooks/useChat.ts - FIXED: Removed unused import

import { useState, useCallback } from "react";
import { 
  ChatMessage, 
  ChatSession, 
  MemoryContext, 
  UserStats,
  LangGraphResponse,
  LangGraphToolResults,
  RequestPayload,
  // ApprovalRequest, // ✅ REMOVED: Unused import
  PersonalizedSuggestion,
  ChatMode
} from "../types/chat.types";
import { chatAPI } from "../utils/api";
import { generateChatId, generateConversationId } from "../utils/helpers";

export const useChat = (userId: string | null) => {
  // States
  const [currentChatId, setCurrentChatId] = useState<string>("");
  const [conversationId, setConversationId] = useState<string>("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [chatSessions, setChatSessions] = useState<ChatSession[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [waitingForApproval, setWaitingForApproval] = useState(false);
  const [memoryContext, setMemoryContext] = useState<MemoryContext | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [chatMode, setChatMode] = useState<ChatMode>('ask');
  const [userStats, setUserStats] = useState<UserStats>({
    totalConversations: 0,
    totalNotes: 0,
    favoriteTopics: [],
    streak: 0,
  });

  // Helper functions
  const getGreetingMessage = (): ChatMessage => {
    const greetings = [
      "Hello! I'm your AI Assistant with enhanced memory.",
      "Welcome back! I remember our previous conversations.",
      "Hi there! Ready to continue exploring your knowledge?",
      "Greetings! Your personalized AI companion is ready.",
    ];

    return {
      role: "agent",
      content:
        greetings[Math.floor(Math.random() * greetings.length)] +
        "\n\n💡 I'll help you search your notes and explore new topics.",
      timestamp: new Date(),
      message_id: "greeting",
    };
  };

  const parseResponse = (toolResults: LangGraphToolResults): string => {
    if (toolResults.response) return toolResults.response;
    
    if (toolResults.action_taken) {
      const actionMessages = {
        complete_success: "✅ Note created successfully!",
        note_created_atoms_failed: "✅ Note created but failed to extract atoms",
        cancelled: "❌ Research cancelled by user",
        modification_error: "❌ Error during content modification",
        timeout_error: "⏱️ Request timeout during processing",
        general_error: "❌ An error occurred during processing",
      };

      if (toolResults.research_result) return toolResults.research_result;
      
      const actionFeedback = actionMessages[toolResults.action_taken as keyof typeof actionMessages];
      if (actionFeedback) return actionFeedback;
    }

    if (toolResults.conversation_history_result) {
      return `🕒 **Conversation History**\n\n${toolResults.conversation_history_result}`;
    }

    if (toolResults.notes_by_date_result) {
      return `📅 **Notes by Date**\n\n${toolResults.notes_by_date_result}`;
    }

    if (toolResults.all_notes_result) {
      return `📚 **All Notes**\n\n${toolResults.all_notes_result}`;
    }

    if (toolResults.research_result) {
      return `🔬 **Research Results**\n\n${toolResults.research_result}`;
    }

    if (toolResults.summary_result) {
      return `📋 **Summary**\n\n${toolResults.summary_result}`;
    }

    if (toolResults.examples_result) {
      return `💡 **Examples & Illustrations**\n\n${toolResults.examples_result}`;
    }

    if (toolResults.search_result && toolResults.search_result.length > 0) {
      const results = toolResults.search_result
        .slice(0, 3)
        .map((item: unknown, idx: number) => {
          const searchItem = item as { snippet?: string; content?: string };
          return `**${idx + 1}.** ${searchItem.snippet || searchItem.content || "No content"}`;
        })
        .join("\n\n");
      return `🔍 **Search Results**\n\n${results}`;
    }

    if (toolResults.chitchat_result) return toolResults.chitchat_result;
    if (toolResults.external_answer) return `🌐 **External Information**\n\n${toolResults.external_answer}`;
    if (toolResults.error_message) return `❌ **Error:** ${toolResults.error_message}`;

    return "Sorry, I couldn't process this request. Please try rephrasing!";
  };

  // Main functions
  const startNewChat = useCallback(() => {
    const newChatId = generateChatId();
    const newConversationId = generateConversationId();
    setCurrentChatId(newChatId);
    setConversationId(newConversationId);
    setMessages([getGreetingMessage()]);
    setWaitingForApproval(false);
    setMemoryContext(null);
  }, []);

  const loadChatSessions = useCallback(async () => {
    if (!userId) return;

    try {
      const sessions = await chatAPI.loadChatSessions(userId);
      setChatSessions(sessions);
      setUserStats(prev => ({
        ...prev,
        totalConversations: sessions.length,
      }));
    } catch (error) {
      console.error("Error loading chat sessions:", error);
    }
  }, [userId]);

  const loadChatHistory = async (chatId: string) => {
    try {
      const history = await chatAPI.loadChatHistory(chatId);
      const chatMessages: ChatMessage[] = [getGreetingMessage()];

      history.forEach((item: ChatSession) => {
        if (item.userMessage) {
          chatMessages.push({
            role: "user",
            content: item.userMessage,
            timestamp: new Date(item.timestamp),
            message_id: `user_${item.timestamp}`,
          });
        }
        if (item.agentReply) {
          chatMessages.push({
            role: "agent",
            content: item.agentReply,
            timestamp: new Date(item.timestamp),
            message_id: `agent_${item.timestamp}`,
          });
        }
      });

      setMessages(chatMessages);
      setCurrentChatId(chatId);
      setConversationId(generateConversationId());
      setWaitingForApproval(false);
    } catch (error) {
      console.error("Error loading chat history:", error);
    }
  };

  const deleteChat = async (chatId: string) => {
    if (!userId || isDeleting) return;

    setIsDeleting(true);
    try {
      await chatAPI.deleteChat(chatId);
      setChatSessions(prev => prev.filter(session => session.chatId !== chatId));

      if (currentChatId === chatId) {
        startNewChat();
      }
    } catch (error) {
      console.error("Error deleting chat:", error);
      alert("Failed to delete chat. Please try again.");
    } finally {
      setIsDeleting(false);
    }
  };

  const saveMessageToBackend = async (userMessage: string, agentReply: string) => {
    if (!userId || !currentChatId) return;

    try {
      const messageData = {
        chatId: currentChatId,
        userId: userId,
        userMessage: userMessage,
        agentReply: agentReply,
        timestamp: new Date().toISOString(),
        createdAt: new Date().toISOString(),
      };

      await chatAPI.saveMessage(messageData);
      await loadChatSessions();
    } catch (error) {
      console.error("Error saving message:", error);
    }
  };

  const handleAgentResponse = (responseData: LangGraphResponse, userMessage: string) => {
    const { tool_results } = responseData;

    // Update memory context
    const newMemoryContext: MemoryContext = {
      context_notes_count: tool_results.context_notes_count || 0,
      personalized_suggestions: tool_results.personalized_suggestions || [],
      user_insights: tool_results.user_insights || [],
    };
    setMemoryContext(newMemoryContext);

    // Handle approval requests
    if (tool_results.requires_approval && tool_results.approval_request) {
      const approvalMessage: ChatMessage = {
        role: "approval",
        content: tool_results.approval_request.message,
        approval_data: tool_results.approval_request,
        timestamp: new Date(),
        message_id: `approval_${Date.now()}`,
      };

      setMessages(prev => [...prev, approvalMessage]);
      setWaitingForApproval(true);
      return;
    }

    // Normal response
    const replyContent = parseResponse(tool_results);
    const agentMessage: ChatMessage = {
      role: "agent",
      content: replyContent,
      memory_context: newMemoryContext,
      timestamp: new Date(),
      message_id: `agent_${Date.now()}`,
    };

    setMessages(prev => [...prev, agentMessage]);
    
    if (userMessage && replyContent) {
      saveMessageToBackend(userMessage, replyContent);
    }
  };

  const handleError = (error: unknown) => {
    console.error("Error calling LangGraph Agent:", error);

    let errorMessage = "**Connection Error:** ";

    if (error && typeof error === "object" && "response" in error) {
      const axiosError = error as {
        response?: { status?: number };
        code?: string;
        message?: string;
      };
      if (axiosError.response?.status === 500) {
        errorMessage += "Server error. Please try again later.";
      } else if (axiosError.response?.status === 422) {
        errorMessage += "Invalid data. Please check request format.";
      } else if (axiosError.code === "ECONNREFUSED") {
        errorMessage += "Cannot connect to server. Please check if server is running.";
      } else if (axiosError.code === "ECONNABORTED") {
        errorMessage += "Request timeout. Try again with a shorter question.";
      } else {
        errorMessage += axiosError.message || "Unknown error.";
      }
    } else {
      errorMessage += "Unknown error.";
    }

    const errorAgentMessage: ChatMessage = {
      role: "agent",
      content: errorMessage,
      timestamp: new Date(),
      message_id: `error_${Date.now()}`,
    };

    setMessages(prev => [...prev, errorAgentMessage]);
  };

  const handleSend = async (input: string) => {
    if (!input.trim() || !userId || isLoading || !currentChatId || !conversationId) return;

    const userMessageContent = input.trim();
    const userMessage: ChatMessage = {
      role: "user",
      content: userMessageContent,
      timestamp: new Date(),
      message_id: `user_${Date.now()}`,
    };

    setMessages(prev => [...prev, userMessage]);
    setIsLoading(true);
    setWaitingForApproval(false);

    try {
      const lastApprovalMessage = messages.findLast(msg => msg.role === "approval");

      const requestPayload: RequestPayload = {
        query: userMessageContent,
        user_id: userId,
        conversation_id: conversationId,
        confirmed: true,
        chat_mode: chatMode,
      };

      if (lastApprovalMessage && lastApprovalMessage.approval_data && waitingForApproval) {
        requestPayload.approval_context = lastApprovalMessage.approval_data;
      }

      const response = await chatAPI.sendQuery(requestPayload);

      if (response.error) {
        const errorMessage: ChatMessage = {
          role: "agent",
          content: `**System Error:** ${response.error}`,
          timestamp: new Date(),
          message_id: `error_${Date.now()}`,
        };
        setMessages(prev => [...prev, errorMessage]);
      } else {
        handleAgentResponse(response, userMessageContent);
      }
    } catch (error: unknown) {
      handleError(error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleQuickReply = async (suggestionText: string, action: string) => {
    if (!userId || !conversationId || isLoading) return;

    const lastApprovalMessage = messages.findLast(msg => msg.role === "approval");
    if (!lastApprovalMessage || !lastApprovalMessage.approval_data) {
      console.error("No approval context found");
      return;
    }

    setWaitingForApproval(false);
    setMessages(prev => {
      const messagesWithoutApproval = prev.filter(msg => msg.role !== "approval");
      const userChoiceMessage: ChatMessage = {
        role: "user",
        content: suggestionText,
        timestamp: new Date(),
        message_id: `quickreply_${Date.now()}`,
      };
      return [...messagesWithoutApproval, userChoiceMessage];
    });

    setIsLoading(true);

    try {
      const requestPayload: RequestPayload = {
        query: suggestionText,
        user_id: userId,
        conversation_id: conversationId,
        confirmed: true,
        chat_mode: chatMode,
        approval_context: {
          ...lastApprovalMessage.approval_data,
          action: action,
        },
      };

      const response = await chatAPI.sendQuery(requestPayload);
      handleAgentResponse(response, suggestionText);
    } catch (error) {
      handleError(error);
    } finally {
      setIsLoading(false);
    }
  };

  const handlePersonalizedSuggestion = (suggestion: PersonalizedSuggestion) => {
    let queryText = "";

    switch (suggestion.action) {
      case "review_topic":
        queryText = `Review my notes about ${suggestion.topic}`;
        break;
      case "explore_tool":
        queryText = `Show me advanced features of ${suggestion.tool} tool`;
        break;
      case "schedule_learning":
        queryText = `Help me schedule learning during my ${suggestion.time_slot} time`;
        break;
      case "create_notes":
        queryText = "Help me organize my research into structured notes";
        break;
      default:
        queryText = suggestion.message;
    }

    return queryText;
  };

  return {
    // State
    currentChatId,
    conversationId,
    messages,
    chatSessions,
    isLoading,
    waitingForApproval,
    memoryContext,
    userStats,
    isDeleting,
    chatMode,
    
    // Setters
    setIsLoading,
    setWaitingForApproval,
    setMessages,
    setChatSessions,
    setCurrentChatId,
    setChatMode,
    
    // Functions
    startNewChat,
    loadChatSessions,
    loadChatHistory,
    deleteChat,
    handleAgentResponse,
    saveMessageToBackend,
    handleSend,
    handleQuickReply,
    handlePersonalizedSuggestion,
  };
};