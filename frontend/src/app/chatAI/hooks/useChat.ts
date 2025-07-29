// hooks/useChat.ts - ENHANCED với PAUSE functionality

import { useState, useCallback, useRef } from "react";
import {
  ChatMessage,
  ChatSession,
  MemoryContext,
  UserStats,
  LangGraphResponse,
  LangGraphToolResults,
  RequestPayload,
  PersonalizedSuggestion,
  ChatMode,
  SmartSuggestion,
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
  const [memoryContext, setMemoryContext] = useState<MemoryContext | null>(
    null
  );
  const [isDeleting, setIsDeleting] = useState(false);
  const [chatMode, setChatMode] = useState<ChatMode>("ask");
  const [userStats, setUserStats] = useState<UserStats>({
    totalConversations: 0,
    totalNotes: 0,
    favoriteTopics: [],
    streak: 0,
  });

  // ✅ NEW: Action loading state for smart suggestions
  const [actionLoading] = useState<{
    isLoading: boolean;
    action: string | null;
    progress: string;
    startTime: number | null;
  }>({
    isLoading: false,
    action: null,
    progress: "",
    startTime: null,
  });
  // ✅ NEW: Generate progress messages for different actions
  // const getProgressMessage = useCallback(
  //   (action: string, startTime: number) => {
  //     const elapsed = Date.now() - startTime;
  //     const progressSets = {
  //       create_note: [
  //         "📝 Preparing content...",
  //         "✍️ Creating note structure...",
  //         "💾 Saving to database...",
  //         "🔗 Building connections...",
  //         "✅ Finalizing note creation...",
  //       ],
  //       extract_atoms: [
  //         "🧩 Analyzing content structure...",
  //         "🔍 Identifying key concepts...",
  //         "⚡ Extracting knowledge atoms...",
  //         "📊 Processing relationships...",
  //         "💾 Saving atoms to database...",
  //         "🎯 Finalizing extraction...",
  //       ],
  //       show_details: [
  //         "📖 Analyzing research content...",
  //         "🔍 Building detailed structure...",
  //         "💡 Generating insights...",
  //         "📊 Formatting analysis...",
  //         "✨ Finalizing detailed breakdown...",
  //       ],
  //     };

  //     const messages = progressSets[action as keyof typeof progressSets] || [
  //       "⏳ Processing...",
  //     ];
  //     // Change message every 3 seconds
  //     const index = Math.floor(elapsed / 3000) % messages.length;
  //     return messages[index];
  //   },
  //   []
  // );

  // ✅ NEW: AbortController ref for canceling requests
  const abortControllerRef = useRef<AbortController | null>(null);

  // Helper functions
  const getGreetingMessage = (): ChatMessage => {
    const greetings = ["Greetings! Your personalized AI companion is ready."];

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
    if (toolResults.all_atoms_result) {
      return toolResults.all_atoms_result;
    }

    if (toolResults.atoms_by_date_result) {
      return `🧩 **Atoms by Date**\n\n${toolResults.atoms_by_date_result}`;
    }
    if (toolResults.note_creation_result)
      return toolResults.note_creation_result;
    if (toolResults.atoms_extraction_result)
      return toolResults.atoms_extraction_result;
    if (toolResults.show_details_result) return toolResults.show_details_result;

    if (toolResults.response) return toolResults.response;

    if (toolResults.action_taken) {
      const actionMessages = {
        complete_success: "✅ Note created successfully!",
        note_created_atoms_failed:
          "✅ Note created but failed to extract atoms",
        cancelled: "❌ Research cancelled by user",
        modification_error: "❌ Error during content modification",
        timeout_error: "⏱️ Request timeout during processing",
        general_error: "❌ An error occurred during processing",
      };

      if (toolResults.research_result) return toolResults.research_result;

      const actionFeedback =
        actionMessages[toolResults.action_taken as keyof typeof actionMessages];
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
          return `**${idx + 1}.** ${
            searchItem.snippet || searchItem.content || "No content"
          }`;
        })
        .join("\n\n");
      return `🔍 **Search Results**\n\n${results}`;
    }

    if (toolResults.chitchat_result) return toolResults.chitchat_result;
    if (toolResults.external_answer)
      return `🌐 **External Information**\n\n${toolResults.external_answer}`;
    if (toolResults.error_message)
      return `❌ **Error:** ${toolResults.error_message}`;

    return "Sorry, I couldn't process this request. Please try rephrasing!";
  };

  // ✅ NEW: Pause/Cancel current request
  const pauseCurrentRequest = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;

      setIsLoading(false);
      setWaitingForApproval(false);

      // ✅ XÓA TOÀN BỘ PHẦN ADD MESSAGE - chỉ giữ console.log
      console.log("🛑 Request cancelled silently");
    }
  }, []);

  // Main functions
  const startNewChat = useCallback(() => {
    // Cancel any ongoing request when starting new chat
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }

    const newChatId = generateChatId();
    const newConversationId = generateConversationId();
    setCurrentChatId(newChatId);
    setConversationId(newConversationId);
    setMessages([getGreetingMessage()]);
    setWaitingForApproval(false);
    setIsLoading(false);
    setMemoryContext(null);
  }, []);

  const loadChatSessions = useCallback(async () => {
    if (!userId) return;

    try {
      const sessions = await chatAPI.loadChatSessions(userId);
      setChatSessions(sessions);
      setUserStats((prev) => ({
        ...prev,
        totalConversations: sessions.length,
      }));
    } catch (error) {
      console.error("Error loading chat sessions:", error);
    }
  }, [userId]);

  const loadChatHistory = async (chatId: string) => {
    // Cancel current request when loading different chat
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }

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
      setIsLoading(false);
    } catch (error) {
      console.error("Error loading chat history:", error);
    }
  };

  const deleteChat = async (chatId: string) => {
    if (!userId || isDeleting) return;

    setIsDeleting(true);
    try {
      await chatAPI.deleteChat(chatId);
      setChatSessions((prev) =>
        prev.filter((session) => session.chatId !== chatId)
      );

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

  const saveMessageToBackend = async (
    userMessage: string,
    agentReply: string
  ) => {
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

  //   const executeSmartSuggestion = async (suggestion: SmartSuggestion) => {
  //   if (!suggestion.data || !userId || !currentChatId) {
  //     console.warn("Cannot execute suggestion: missing data");
  //     return;
  //   }

  //   console.log(`🎯 Executing smart suggestion: ${suggestion.action}`);

  //   try {
  //     // Create proper API payload
  //     const requestPayload: RequestPayload = {
  //       query: `Execute action: ${suggestion.action}`,
  //       user_id: userId,
  //       conversation_id: conversationId,
  //       confirmed: true,
  //       chat_mode: chatMode,
  //       conversation_history: messages.slice(-10),
  //       conversation_metadata: {
  //         session_start: new Date().toISOString(),
  //         total_turns: Math.floor(messages.length / 2),
  //         current_topic: undefined,
  //         last_user_intent: suggestion.action,
  //         entities_mentioned: [],
  //       },
  //       context_window: {
  //         recent_messages: messages.slice(-5),
  //         important_messages: [],
  //         reference_entities: {},
  //       },
  //       // ✅ ADD: Smart suggestion context
  //         smart_suggestion_context: {
  //         action: suggestion.action,
  //         data: suggestion.data,
  //         execute_directly: true
  //       }
  //     };

  //     // Call API properly
  //     const response = await chatAPI.sendQuery(requestPayload);

  //     if (response.error) {
  //       throw new Error(response.error);
  //     } else {
  //       handleAgentResponse(response, `Execute ${suggestion.action}`);
  //     }

  //   } catch (error) {
  //     console.error(`❌ Smart suggestion error:`, error);

  //     const errorMessage: ChatMessage = {
  //       role: "agent",
  //       content: `❌ **Action Failed:** ${suggestion.text}\n\nError: ${error instanceof Error ? error.message : "Unknown error"}`,
  //       timestamp: new Date(),
  //       message_id: `error_${Date.now()}`,
  //     };

  //     setMessages((prev) => [...prev, errorMessage]);
  //   }
  // };

  const handleAgentResponse = (
    responseData: LangGraphResponse,
    userMessage: string
  ) => {
    const { tool_results } = responseData;
    console.log("🔍 FULL Tool results:", JSON.stringify(tool_results, null, 2));
    console.log("✨ Smart suggestions raw:", tool_results.smart_suggestions);
    // ✅ NEW: Extract follow-up suggestions from tool results
    let followUpSuggestions: SmartSuggestion[] = [];
    if (tool_results.follow_up_suggestions) {
      followUpSuggestions = tool_results.follow_up_suggestions;
      console.log(
        "🔄 Follow-up suggestions found:",
        followUpSuggestions.length
      );
    }

    // ✅ NEW: Combine smart suggestions with follow-ups
    const allSuggestions = [
      ...(tool_results.smart_suggestions || []),
      ...followUpSuggestions,
    ];

    console.log(
      "🎯 Total suggestions (smart + follow-up):",
      allSuggestions.length
    );

    if (tool_results.smart_suggestions) {
      console.log("📊 Each suggestion:");
      tool_results.smart_suggestions.forEach((s, i) => {
        console.log(`  ${i + 1}. Text: "${s.text}"`);
        console.log(`     Action: "${s.action}"`);
        console.log(`     Icon: "${s.icon}"`);
        console.log(`     Data:`, s.data);
      });
    }

    // Update memory context
    const newMemoryContext: MemoryContext = {
      context_notes_count: tool_results.context_notes_count || 0,
      personalized_suggestions: tool_results.personalized_suggestions || [],
      user_insights: tool_results.user_insights || [],
      smart_suggestions: allSuggestions, // ✅ Combined suggestions
      follow_up_suggestions: followUpSuggestions, // ✅ NEW: Separate follow-ups
    };
    setMemoryContext(newMemoryContext);

    // Direct response - no approval needed
    const replyContent = parseResponse(tool_results);
    const agentMessage: ChatMessage = {
      role: "agent",
      content: replyContent,
      memory_context: newMemoryContext,
      timestamp: new Date(),
      message_id: `agent_${Date.now()}`,
      smart_suggestions: allSuggestions, // ✅ Combined suggestions
    };

    setMessages((prev) => [...prev, agentMessage]);

    if (userMessage && replyContent) {
      saveMessageToBackend(userMessage, replyContent);
    }
  };

  const handleError = (error: unknown) => {
    console.error("Error calling LangGraph Agent:", error);

    // ✅ THÊM CHECK CHO CẢ ABORT VÀ CANCELLED
    if (
      error &&
      typeof error === "object" &&
      "name" in error &&
      (error.name === "AbortError" || error.name === "CanceledError")
    ) {
      return; // Don't show error for user-cancelled requests
    }

    // ✅ THÊM CHECK CHO MESSAGE CANCELLED
    if (
      error &&
      typeof error === "object" &&
      "message" in error &&
      typeof error.message === "string" &&
      (error.message.includes("cancelled") || error.message.includes("aborted"))
    ) {
      return; // Don't show error for cancelled requests
    }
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
        errorMessage +=
          "Cannot connect to server. Please check if server is running.";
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

    setMessages((prev) => [...prev, errorAgentMessage]);
  };

  // ✅ ENHANCED: handleSend with abort functionality
  const handleSend = async (input: string) => {
    if (
      !input.trim() ||
      !userId ||
      isLoading ||
      !currentChatId ||
      !conversationId
    )
      return;

    const userMessageContent = input.trim();
    const userMessage: ChatMessage = {
      role: "user",
      content: userMessageContent,
      timestamp: new Date(),
      message_id: `user_${Date.now()}`,
    };

    setMessages((prev) => [...prev, userMessage]);
    setIsLoading(true);

    // ✅ Create new AbortController for this request
    abortControllerRef.current = new AbortController();

    try {
      const requestPayload: RequestPayload = {
        query: userMessageContent,
        user_id: userId,
        conversation_id: conversationId,
        confirmed: true,
        chat_mode: chatMode,
        conversation_history: messages.slice(-20),
        conversation_metadata: {
          session_start: new Date().toISOString(),
          total_turns: Math.floor(messages.length / 2),
          current_topic: undefined,
          last_user_intent: undefined,
          entities_mentioned: [],
        },
        context_window: {
          recent_messages: messages.slice(-5),
          important_messages: [],
          reference_entities: {},
          token_count: undefined,
        },
      };

      // ✅ Pass abort signal to API call
      // ✅ Pass abort signal to API call
      const response = await chatAPI.sendQuery(
        requestPayload,
        abortControllerRef.current.signal
      );

      // ✅ CHECK NULL RESPONSE (cancelled request)
      if (!response) {
        console.log("Request was cancelled - no response to handle");
        return;
      }

      if (response.error) {
        const errorMessage: ChatMessage = {
          role: "agent",
          content: `**System Error:** ${response.error}`,
          timestamp: new Date(),
          message_id: `error_${Date.now()}`,
        };
        setMessages((prev) => [...prev, errorMessage]);
      } else {
        handleAgentResponse(response, userMessageContent);
      }
    } catch (error: unknown) {
      handleError(error);
    } finally {
      setIsLoading(false);
      abortControllerRef.current = null;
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
  // ✅ NEW: Handle smart suggestion clicks
  // Simple fix cho smart suggestion - File: useChat.ts

  // ✅ SIMPLE FIX: Replace existing handleSmartSuggestion method
  const handleSmartSuggestion = useCallback(
    async (suggestion: SmartSuggestion) => {
      if (!suggestion.text || isLoading || !userId || !currentChatId) {
        return;
      }

      console.log(
        `🎯 Smart suggestion clicked: ${suggestion.action}`,
        suggestion
      );

      // ✅ NEW: Create structured request for action execution
      const userMessage: ChatMessage = {
        role: "user",
        content: suggestion.text,
        timestamp: new Date(),
        message_id: `user_${Date.now()}`,
      };

      setMessages((prev) => [...prev, userMessage]);
      setIsLoading(true);

      // ✅ Create new AbortController for this request
      abortControllerRef.current = new AbortController();

      try {
        const requestPayload: RequestPayload = {
          query: `Execute ${suggestion.action} action`,
          user_id: userId,
          conversation_id: conversationId,
          confirmed: true,
          chat_mode: chatMode,
          conversation_history: messages.slice(-20),
          conversation_metadata: {
            session_start: new Date().toISOString(),
            total_turns: Math.floor(messages.length / 2),
            current_topic: undefined,
            last_user_intent: suggestion.action,
            entities_mentioned: [],
          },
          context_window: {
            recent_messages: messages.slice(-5),
            important_messages: [],
            reference_entities: {},
            token_count: undefined,
          },
          // ✅ NEW: Smart suggestion context for backend
          smart_suggestion_context: {
            action: suggestion.action,
            data: suggestion.data || {},
            execute_directly: true,
          },
        };

        // ✅ Send structured request with action context
        const response = await chatAPI.sendQuery(
          requestPayload,
          abortControllerRef.current.signal
        );

        // ✅ CHECK NULL RESPONSE (cancelled request)
        if (!response) {
          console.log(
            "Smart suggestion request was cancelled - no response to handle"
          );
          return;
        }

        if (response.error) {
          const errorMessage: ChatMessage = {
            role: "agent",
            content: `**Action Error:** ${response.error}`,
            timestamp: new Date(),
            message_id: `error_${Date.now()}`,
          };
          setMessages((prev) => [...prev, errorMessage]);
        } else {
          handleAgentResponse(response, userMessage.content);
        }
      } catch (error: unknown) {
        handleError(error);
      } finally {
        setIsLoading(false);
        abortControllerRef.current = null;
      }
    },
    [
      handleSend,
      isLoading,
      userId,
      currentChatId,
      conversationId,
      chatMode,
      messages,
      handleAgentResponse,
      handleError,
    ]
  );

  // ✅ ALTERNATIVE: If you want to be more explicit about the action
  // const handleSmartSuggestionAlternative = useCallback(
  //   async (suggestion: SmartSuggestion) => {
  //     if (!suggestion.text || isLoading || !userId || !currentChatId) {
  //       return;
  //     }

  //     console.log(`🎯 Smart suggestion clicked: ${suggestion.text}`);

  //     // Create a more detailed message based on action
  //     let messageToSend = suggestion.text;

  //     if (suggestion.action === "create_note") {
  //       messageToSend = "Create a note from the research above";
  //     } else if (suggestion.action === "extract_atoms") {
  //       messageToSend = "Extract and save knowledge atoms from the research above";
  //     } else if (suggestion.action === "show_details") {
  //       messageToSend = "Show detailed analysis of the research above";
  //     }

  //     // Send as if user typed it
  //     await handleSend(messageToSend);
  //   },
  //   [handleSend, isLoading, userId, currentChatId]
  // );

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
    actionLoading,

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
    handlePersonalizedSuggestion,
    pauseCurrentRequest, // ✅ NEW: Pause function
    handleSmartSuggestion,
  };
};
