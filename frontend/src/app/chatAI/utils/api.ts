// utils/api.ts
// Tạo file utils/api.ts và copy toàn bộ nội dung này vào

import axios from "axios";
import { ChatSession, LangGraphResponse, RequestPayload } from "../types/chat.types";
const API_BASE_URL = "https://2s042tnyea.execute-api.ap-southeast-1.amazonaws.com";
//const AGENT_BASE_URL = "http://localhost:8000";

export const chatAPI = {
  // Load chat sessions
  loadChatSessions: async (userId: string): Promise<ChatSession[]> => {
    try {
      const response = await axios.get(`${API_BASE_URL}/chat/sessions/${userId}`);
      return response.data || [];
    } catch (error) {
      console.error("Error loading chat sessions:", error);
      throw error;
    }
  },

  // Load chat history
  loadChatHistory: async (chatId: string): Promise<ChatSession[]> => {
    try {
      const response = await axios.get(`${API_BASE_URL}/chat/history/${chatId}`);
      return response.data || [];
    } catch (error) {
      console.error("Error loading chat history:", error);
      throw error;
    }
  },

  // Save message
  saveMessage: async (messageData: {
    chatId: string;
    userId: string;
    userMessage: string;
    agentReply: string;
    timestamp: string;
    createdAt: string;
  }): Promise<void> => {
    try {
      await axios.post(`${API_BASE_URL}/chat/save`, messageData);
    } catch (error) {
      console.error("Error saving message:", error);
      throw error;
    }
  },

  // Delete chat
  deleteChat: async (chatId: string): Promise<void> => {
    try {
      await axios.delete(`${API_BASE_URL}/chat/delete/${chatId}`);
    } catch (error) {
      console.error("Error deleting chat:", error);
      throw error;
    }
  },

  // Send query to agent
  sendQuery: async (payload: RequestPayload): Promise<LangGraphResponse> => {
    try {
      const response = await axios.post<LangGraphResponse>(
        `${API_BASE_URL}/agent/query`,
        payload,
        {
          timeout: 60000,
          headers: { "Content-Type": "application/json" },
        }
      );
      return response.data;
    } catch (error) {
      console.error("Error sending query:", error);
      throw error;
    }
  },
};