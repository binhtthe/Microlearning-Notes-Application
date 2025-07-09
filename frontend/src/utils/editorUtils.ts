import MarkdownIt from "markdown-it";
import { Editor } from '@tiptap/core';
import { noteService } from "@/services/noteService";

/**
 * Check if the given text contains markdown formatting
 */
export function isMarkdown(text: string): boolean {
  const markdownPatterns = [
    /^#{1,6}\s/m, // Headers
    /^\*\s/m, // Bullet lists
    /^\d+\.\s/m, // Numbered lists
    /\*\*.*\*\*/g, // Bold
    /\*.*\*/g, // Italic
    /\[.*\]\(.*\)/g, // Links
    /```[\s\S]*```/g, // Code blocks
    /`.*`/g, // Inline code
    /^>\s/m, // Blockquotes
  ];

  return markdownPatterns.some((pattern) => pattern.test(text));
}

/**
 * Handle paste events with support for images and markdown
 */
export const handlePasteAsync = async (
  event: ClipboardEvent,
  editorInstance: Editor | null,
  isMarkdown: (text: string) => boolean,
  md: MarkdownIt,
) => {
  const clipboardData = event.clipboardData;
  if (!clipboardData) return;
  
  // Check for images in clipboard
  const items = clipboardData.items;
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (item.type.indexOf("image") !== -1) {
      const file = item.getAsFile();
      if (file) {
        const url = await noteService.uploadImageMultipart(file);
        if (url && editorInstance) {
          editorInstance.commands.insertContent(`<img src='${url}' />`);
          // Xóa mọi ảnh local (file:// hoặc base64) khỏi editor
          setTimeout(() => {
            const html = editorInstance.getHTML();
            const cleaned = html.replace(/<img[^>]+src=['\"](file:|data:)[^'\"]+['\"][^>]*>/g, '');
            if (cleaned !== html) {
              editorInstance.commands.setContent(cleaned, false);
            }
          }, 0);
        } else {
        }
        return;
      }
    }
  }
  
  // Handle markdown text
  const text = clipboardData.getData("text/plain");
  if (text && isMarkdown(text)) {
    const html = md.render(text);
    const view = editorInstance?.view;
    if (view) {
      const tr = view.state.tr.replaceSelectionWith(
        view.state.schema.nodes.paragraph.create(
          {},
          view.state.schema.text(" ")
        )
      );
      view.dispatch(tr);
      setTimeout(() => {
        if (editorInstance) {
          editorInstance.commands.insertContent(html);
        }
      }, 0);
    }
  }
};

/**
 * Apply formatting to the editor
 */
export const handleFormatting = (format: string, editor: Editor | null) => {
  if (!editor) return;

  switch (format) {
    case "bold":
      editor.chain().focus().toggleBold().run();
      break;
    case "italic":
      editor.chain().focus().toggleItalic().run();
      break;
    case "underline":
      editor.chain().focus().toggleUnderline().run();
      break;
    case "h1":
      editor.chain().focus().toggleHeading({ level: 1 }).run();
      break;
    case "h2":
      editor.chain().focus().toggleHeading({ level: 2 }).run();
      break;
    case "link":
      const url = prompt("Enter URL:", "https://");
      if (url) {
        editor.chain().focus().setLink({ href: url }).run();
      }
      break;
    case "bulletList":
      editor.chain().focus().toggleBulletList().run();
      break;
    case "numberedList":
      editor.chain().focus().toggleOrderedList().run();
      break;
    case "textStyle":
      // Font style options could be implemented here
      break;
    case "insertTable":
      editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: false }).run();
      break;
    default:
      break;
  }
};

/**
 * Check if a formatting option is active in the editor
 */
export const isActive = (editor: Editor | null, name: string, attrs = {}) => {
  return editor?.isActive(name, attrs) ?? false;
};

/**
 * Calculate word count from editor text
 */
export const calculateWordCount = (text: string): number => {
  const words = text
    .trim()
    .split(/\s+/)
    .filter((word) => word.length > 0);
  return words.length;
};
