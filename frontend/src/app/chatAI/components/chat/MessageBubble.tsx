// components/chat/MessageBubble.tsx - FINAL FIXED VERSION

import React from "react";
import { Bot, User, Brain, Sparkles } from "lucide-react";
import { ChatMessage, SmartSuggestion } from "../../types/chat.types";
import { SmartSuggestions } from "./SmartSuggestions";

interface MessageBubbleProps {
  message: ChatMessage;
  onSmartSuggestionClick?: (suggestion: SmartSuggestion) => void;
  isLoadingAction?: boolean;
  loadingAction?: string;
  loadingProgress?: string;
}

export const MessageBubble: React.FC<MessageBubbleProps> = ({
  message,
  onSmartSuggestionClick,
  isLoadingAction = false,
  loadingAction,
  loadingProgress,
}) => {
  const isUser = message.role === "user";

  // ✅ DEBUG: Check content type and log it
  console.log("🔍 Message content type:", typeof message.content);
  console.log("🔍 Message content:", message.content);

  // ✅ ENHANCED: Handle both string and object content
  const getDisplayContent = (): string => {
    let content = message.content;
    
    // If content is an object, convert to string first
    if (typeof content === 'object' && content !== null) {
      content = JSON.stringify(content);
    }
    
    // If content is not a string at this point, convert it
    if (typeof content !== 'string') {
      content = String(content);
    }
    
    return formatMessageContent(content);
  };

  // ✅ NEW: Clean unwanted prefixes first
  const cleanMessageContent = (content: string): string => {
    return content
      .replace(/^(Đúng,?\s*)/i, '') // Remove "Đúng" at start
      .replace(/^(Yes,?\s*)/i, '')  // Remove "Yes" at start
      .replace(/^(Correct,?\s*)/i, '') // Remove "Correct" at start
      .replace(/^(Vâng,?\s*)/i, '') // Remove "Vâng" at start
      .replace(/^(Chính xác,?\s*)/i, '') // Remove "Chính xác" at start
      .trim();
  };

  // ✅ ENHANCED: Format message content properly - handle both JSON and JS object
  const formatMessageContent = (content: string): string => {
    // ✅ FIRST: Clean unwanted prefixes
    content = cleanMessageContent(content);
    // Check if content contains object-like data
    if (content.includes("'all_atoms_result'") || content.includes('"all_atoms_result"') || 
        content.includes("'atoms_count'") || content.includes('"atoms_count"') ||
        content.includes("'notes_by_date_result'") || content.includes('"notes_by_date_result"') ||
        content.includes("'research_result'") || content.includes('"research_result"')) {
      
      try {
        // Try parsing as JSON first
        const parsed = JSON.parse(content);
        return extractFormattedResult(parsed);
      } catch {
        // If JSON parsing fails, try to handle JavaScript object notation
        try {
          // Replace single quotes with double quotes for JSON parsing
          const jsonContent = content.replace(/'/g, '"');
          const parsed = JSON.parse(jsonContent);
          return extractFormattedResult(parsed);
        } catch {
          // Manual extraction for JavaScript object notation
          const patterns = [
            /'all_atoms_result':\s*'([^']*(?:\\.[^']*)*)'/,
            /"all_atoms_result":\s*"([^"]*(?:\\.[^"]*)*)"/,
            /'atoms_by_date_result':\s*'([^']*(?:\\.[^']*)*)'/,
            /"atoms_by_date_result":\s*"([^"]*(?:\\.[^']*)*)"/,
            /'notes_by_date_result':\s*'([^']*(?:\\.[^']*)*)'/,
            /"notes_by_date_result":\s*"([^"]*(?:\\.[^']*)*)"/,
            /'research_result':\s*'([^']*(?:\\.[^']*)*)'/,
            /"research_result":\s*"([^"]*(?:\\.[^']*)*)"/,
            /'response':\s*'([^']*(?:\\.[^']*)*)'/,
            /"response":\s*"([^"]*(?:\\.[^']*)*)"/,
            /'formatted_notes':\s*'([^']*(?:\\.[^']*)*)'/,
            /"formatted_notes":\s*"([^"]*(?:\\.[^']*)*)"/,
          ];
          
          for (const pattern of patterns) {
            const match = content.match(pattern);
            if (match) {
              return match[1]
                .replace(/\\n/g, '\n')
                .replace(/\\"/g, '"')
                .replace(/\\'/g, "'");
            }
          }
        }
      }
    }
    
    return content;
  };

  // Helper function to extract formatted result from parsed object
  const extractFormattedResult = (parsed: Record<string, unknown>): string => {
    return (parsed.all_atoms_result as string) || 
           (parsed.atoms_by_date_result as string) || 
           (parsed.notes_by_date_result as string) || 
           (parsed.research_result as string) || 
           (parsed.response as string) || 
           (parsed.formatted_notes as string) ||
           (parsed.summary_result as string) ||
           (parsed.examples_result as string) ||
           (parsed.chitchat_result as string) ||
           JSON.stringify(parsed);
  };

  // ✅ ENHANCED: Apply markdown-like formatting
  const renderFormattedContent = (): React.ReactElement => {
    const formattedContent = getDisplayContent(); // ✅ Use new function
    
    // Split by lines and process each line
    const lines = formattedContent.split('\n');
    const elements: React.ReactElement[] = [];
    
    lines.forEach((line, index) => {
      if (line.trim() === '') {
        elements.push(<br key={index} />);
        return;
      }
      
      // Process different formatting patterns
      if (line.includes('**') && line.includes('**')) {
        // Bold text: **text**
        const parts = line.split(/(\*\*.*?\*\*)/g);
        const processedLine = parts.map((part, partIndex) => {
          if (part.startsWith('**') && part.endsWith('**')) {
            return (
              <strong key={partIndex} className="font-semibold text-slate-800">
                {part.slice(2, -2)}
              </strong>
            );
          }
          return <span key={partIndex}>{part}</span>;
        });
        elements.push(<div key={index} className="mb-1">{processedLine}</div>);
      } else if (line.match(/^\d+\.\s\*\*/)) {
        // Numbered list with bold: "1. **Title**"
        const match = line.match(/^(\d+\.)\s\*\*(.*?)\*\*(.*)/);
        if (match) {
          elements.push(
            <div key={index} className="mb-2 ml-4">
              <span className="font-medium text-blue-600">{match[1]}</span>
              <strong className="font-semibold text-slate-800 ml-2">{match[2]}</strong>
              <span className="text-slate-600">{match[3]}</span>
            </div>
          );
        } else {
          elements.push(<div key={index} className="mb-1">{line}</div>);
        }
      } else if (line.trim().startsWith('📅') || line.trim().startsWith('📝') || line.trim().startsWith('🧩')) {
        // Lines with emojis (metadata)
        elements.push(
          <div key={index} className="text-sm text-slate-500 ml-6 mb-1">
            {line.trim()}
          </div>
        );
      } else if (line.trim().startsWith('-')) {
        // Bullet points
        elements.push(
          <div key={index} className="ml-4 text-slate-700 mb-1">
            <span className="text-blue-500 mr-2">•</span>
            {line.substring(line.indexOf('-') + 1).trim()}
          </div>
        );
      } else if (line.includes('📊 Summary:') || line.includes('**Summary:**')) {
        // Summary section
        elements.push(
          <div key={index} className="mt-4 p-3 bg-blue-50 rounded-lg border-l-4 border-blue-400">
            <div className="font-semibold text-blue-800 mb-2">
              {line.replace(/\*\*/g, '').replace('📊 ', '')}
            </div>
          </div>
        );
      } else if (line.match(/^\d+\./)) {
        // Regular numbered list
        elements.push(
          <div key={index} className="ml-4 mb-1 text-slate-700">
            {line}
          </div>
        );
      } else {
        // Regular text
        elements.push(<div key={index} className="mb-1">{line}</div>);
      }
    });
    
    return <div className="space-y-1">{elements}</div>;
  };

  // ✅ Extract smart suggestions from message
  const smartSuggestions =
    message.smart_suggestions ||
    message.memory_context?.smart_suggestions ||
    [];

  const followUpSuggestions = [];
  if (message.content && typeof message.content === "string") {
    const actionKeywords = [
      "Note Created Successfully",
      "Atoms Extracted",
      "Action completed",
    ];
    const isActionResult = actionKeywords.some((keyword) =>
      message.content.includes(keyword)
    );

    if (isActionResult && message.memory_context?.follow_up_suggestions) {
      followUpSuggestions.push(...message.memory_context.follow_up_suggestions);
    }
  }

  const allSuggestions = [...smartSuggestions, ...followUpSuggestions];
  const hasSmartSuggestions = !isUser && allSuggestions.length > 0 && onSmartSuggestionClick;

  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"} mb-6`}>
      <div
        className={`flex items-start gap-4 max-w-[85%] ${
          isUser ? "flex-row-reverse" : ""
        }`}
      >
        {/* Avatar */}
        <div
          className={`flex-shrink-0 w-10 h-10 rounded-xl flex items-center justify-center shadow-sm relative ${
            isUser
              ? "bg-gradient-to-br from-blue-600 to-blue-700 text-white"
              : "bg-gradient-to-br from-slate-100 to-slate-200 text-slate-600 border border-slate-200"
          }`}
        >
          {isUser ? <User size={20} /> : <Bot size={20} />}

          {/* Memory indicator */}
          {message.memory_context &&
            (message.memory_context.personalized_suggestions.length > 0 ||
              message.memory_context.user_insights.length > 0) && (
              <div className="absolute -top-1 -right-1 w-4 h-4 bg-purple-500 rounded-full border-2 border-white shadow-sm">
                <Sparkles size={8} className="text-white absolute inset-0.5" />
              </div>
            )}

          {/* Smart suggestions indicator */}
          {hasSmartSuggestions && (
            <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-green-500 rounded-full border-2 border-white shadow-sm flex items-center justify-center">
              <span className="text-white text-xs">💡</span>
            </div>
          )}
        </div>

        {/* Message Content Container */}
        <div className="flex-1">
          {/* Main Message Bubble */}
          <div
            className={`relative ${
              isUser
                ? "bg-gray-100 text-gray-900"
                : "bg-white border border-slate-200"
            } rounded-2xl shadow-sm`}
          >
            {/* Message bubble pointer */}
            <div
              className={`absolute top-4 ${
                isUser
                  ? "-right-1.5 bg-gray-100"
                  : "-left-1.5 bg-white border-l border-t border-slate-200 transform rotate-45"
              } w-3 h-3`}
            ></div>

            {/* Main content */}
            <div className="px-6 py-4">
              <div
                className={`text-base leading-relaxed ${
                  isUser ? "text-gray-900" : "text-slate-800"
                }`}
              >
                {/* ✅ FIXED: Use formatted content rendering */}
                {isUser ? (
                  <div className="whitespace-pre-wrap">{message.content}</div>
                ) : (
                  renderFormattedContent()
                )}
              </div>

              {/* Memory Context Indicator */}
              {message.memory_context &&
                message.memory_context.context_notes_count > 0 && (
                  <div
                    className={`mt-4 pt-3 border-t ${
                      isUser ? "border-blue-500/30" : "border-slate-200"
                    }`}
                  >
                    <div
                      className={`text-xs flex items-center gap-2 ${
                        isUser ? "text-blue-100" : "text-slate-500"
                      }`}
                    >
                      <Brain size={12} />
                      <span>
                        Enhanced with context from{" "}
                        {message.memory_context.context_notes_count} related
                        notes
                      </span>
                      <div
                        className={`w-1.5 h-1.5 rounded-full ${
                          isUser ? "bg-blue-300" : "bg-purple-400"
                        } animate-pulse`}
                      ></div>
                    </div>
                  </div>
                )}
            </div>
          </div>

          {/* Smart Suggestions Component */}
          {hasSmartSuggestions && (
            <SmartSuggestions
              suggestions={allSuggestions}
              onSuggestionClick={onSmartSuggestionClick}
              isLoading={isLoadingAction}
              loadingAction={loadingAction}
              loadingProgress={loadingProgress}
            />
          )}
        </div>
      </div>
    </div>
  );
};