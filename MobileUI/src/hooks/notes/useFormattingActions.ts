import { useState } from 'react';
import { Alert, TextInput } from 'react-native';

interface UseFormattingActionsProps {
  content: string;
  selectionStart: number;
  selectionEnd: number;
  contentInputRef?: React.RefObject<TextInput | null>;
  onContentChange: (newContent: string) => void;
}

export function useFormattingActions({
  content,
  selectionStart,
  selectionEnd,
  contentInputRef,
  onContentChange,
}: UseFormattingActionsProps) {
  const [showFormattingToolbar, setShowFormattingToolbar] = useState(false);
  const [isRecording, setIsRecording] = useState(false);

  // Check if formatting is active (simplified for mobile)
  const isFormattingActive = (format: string) => {
    const start = selectionStart;
    const end = selectionEnd;
    const selectedText = content.substring(start, end);
    const beforeText = content.substring(Math.max(0, start - 10), start);
    const afterText = content.substring(end, Math.min(content.length, end + 10));

    switch (format) {
      case 'bold':
        return beforeText.includes('**') && afterText.includes('**');
      case 'italic':
        return beforeText.includes('*') && afterText.includes('*') && !beforeText.includes('**');
      case 'underline':
        return beforeText.includes('__') && afterText.includes('__');
      case 'h1':
        return beforeText.includes('# ') || selectedText.startsWith('# ');
      case 'h2':
        return beforeText.includes('## ') || selectedText.startsWith('## ');
      case 'bulletList':
        return beforeText.includes('• ') || selectedText.includes('• ');
      case 'numberedList':
        return /\d+\.\s/.test(beforeText) || /\d+\.\s/.test(selectedText);
      default:
        return false;
    }
  };

  // Formatting functions
  const handleFormatting = (format: string) => {
    const start = selectionStart;
    const end = selectionEnd;
    const selectedText = content.substring(start, end);
    let newText = '';
    let newContent = '';
    let newCursorPosition = start;

    switch (format) {
      case 'bold':
        newText = `**${selectedText}**`;
        newContent = content.substring(0, start) + newText + content.substring(end);
        newCursorPosition = start + newText.length;
        break;

      case 'italic':
        newText = `*${selectedText}*`;
        newContent = content.substring(0, start) + newText + content.substring(end);
        newCursorPosition = start + newText.length;
        break;

      case 'underline':
        newText = `__${selectedText}__`;
        newContent = content.substring(0, start) + newText + content.substring(end);
        newCursorPosition = start + newText.length;
        break;

      case 'h1':
        newText = `# ${selectedText}`;
        newContent = content.substring(0, start) + newText + content.substring(end);
        newCursorPosition = start + newText.length;
        break;

      case 'h2':
        newText = `## ${selectedText}`;
        newContent = content.substring(0, start) + newText + content.substring(end);
        newCursorPosition = start + newText.length;
        break;

      case 'bulletList':
      case 'list':
        const lines = selectedText.split('\n');
        const listItems = lines.map(line => line.trim() ? `• ${line.trim()}` : line).join('\n');
        newContent = content.substring(0, start) + listItems + content.substring(end);
        newCursorPosition = start + listItems.length;
        break;

      case 'numberedList':
        const numberedLines = selectedText.split('\n');
        const numberedItems = numberedLines.map((line, index) =>
          line.trim() ? `${index + 1}. ${line.trim()}` : line
        ).join('\n');
        newContent = content.substring(0, start) + numberedItems + content.substring(end);
        newCursorPosition = start + numberedItems.length;
        break;

      case 'heading':
        newText = `# ${selectedText}`;
        newContent = content.substring(0, start) + newText + content.substring(end);
        newCursorPosition = start + newText.length;
        break;

      case 'link':
        newText = `[${selectedText}](url)`;
        newContent = content.substring(0, start) + newText + content.substring(end);
        newCursorPosition = start + newText.length - 4; // Position cursor at 'url'
        break;

      default:
        return;
    }

    onContentChange(newContent);

    // Focus the input and set cursor position (if ref is available)
    setTimeout(() => {
      if (contentInputRef?.current) {
        contentInputRef.current.focus();
        contentInputRef.current.setNativeProps({
          selection: { start: newCursorPosition, end: newCursorPosition }
        });
      }
    }, 10);
  };

  // Toggle formatting toolbar
  const toggleFormattingToolbar = () => {
    setShowFormattingToolbar(!showFormattingToolbar);
  };

  // Toggle voice recording
  const toggleRecording = () => {
    if (isRecording) {
      // Stop recording
      setIsRecording(false);
      Alert.alert('Recording Stopped', 'Voice recording has been stopped.');
    } else {
      // Start recording
      setIsRecording(true);
      Alert.alert('Recording Started', 'Voice recording has been started.');
      // TODO: Implement actual voice recording functionality
    }
  };

  return {
    // State
    showFormattingToolbar,
    isRecording,

    // Actions
    isFormattingActive,
    handleFormatting,
    toggleFormattingToolbar,
    toggleRecording,
  };
}
