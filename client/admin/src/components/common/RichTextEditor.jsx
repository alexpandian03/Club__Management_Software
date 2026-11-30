import React, { useEffect, useCallback } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Link from '@tiptap/extension-link';
import Image from '@tiptap/extension-image';
import {
  Bold,
  Italic,
  Strikethrough,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  Quote,
  Link as LinkIcon,
  Image as ImageIcon,
  Undo,
  Redo
} from 'lucide-react';

export const RichTextEditor = ({
  value = '',
  onChange,
  placeholder = 'Write content here...',
  disabled = false,
  minHeight = '140px',
  id,
  error
}) => {
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: {
          levels: [2, 3]
        },
        link: false
      }),
      Link.configure({
        openOnClick: false,
        HTMLAttributes: {
          rel: 'noopener noreferrer',
          target: '_blank'
        }
      }),
      Image.configure({
        inline: true
      })
    ],
    content: value || '',
    editable: !disabled,
    onUpdate: ({ editor: ed }) => {
      if (onChange) {
        onChange(ed.getHTML());
      }
    }
  });

  // Synchronize incoming value changes if different from current editor content
  useEffect(() => {
    if (editor && value !== undefined && value !== editor.getHTML()) {
      editor.commands.setContent(value || '', false);
    }
  }, [value, editor]);

  // Synchronize editable state
  useEffect(() => {
    if (editor) {
      editor.setEditable(!disabled);
    }
  }, [disabled, editor]);

  const setLink = useCallback(() => {
    if (!editor) return;
    const previousUrl = editor.getAttributes('link').href;
    const url = window.prompt('Enter URL (https://...)', previousUrl);

    if (url === null) return; // cancelled
    if (url === '') {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
      return;
    }

    // Must be valid http, https, or mailto
    if (!url.startsWith('http://') && !url.startsWith('https://') && !url.startsWith('mailto:')) {
      alert('URL must start with http://, https://, or mailto:');
      return;
    }

    editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run();
  }, [editor]);

  const addImage = useCallback(() => {
    if (!editor) return;
    const url = window.prompt('Enter Cloudinary Image URL (https://res.cloudinary.com/...)');

    if (!url) return;
    if (!url.startsWith('https://res.cloudinary.com/')) {
      alert('Image URL must be hosted on Cloudinary (https://res.cloudinary.com/...)');
      return;
    }

    editor.chain().focus().setImage({ src: url }).run();
  }, [editor]);

  if (!editor) {
    return (
      <div
        className="w-full border border-neutral-300 rounded-lg p-3 bg-neutral-50 text-neutral-400 text-sm animate-pulse"
        style={{ minHeight }}
      >
        Loading rich text editor...
      </div>
    );
  }

  const ToolbarButton = ({ onClick, isActive = false, title, children, disabled: btnDisabled = false }) => (
    <button
      type="button"
      onClick={onClick}
      disabled={btnDisabled || disabled}
      title={title}
      className={`p-1.5 rounded transition-colors text-xs font-medium flex items-center justify-center ${
        isActive
          ? 'bg-neutral-200 text-neutral-900 font-bold'
          : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900'
      } ${btnDisabled || disabled ? 'opacity-40 cursor-not-allowed' : ''}`}
    >
      {children}
    </button>
  );

  return (
    <div
      id={id}
      className={`border rounded-lg overflow-hidden transition-colors ${
        error ? 'border-red-400 focus-within:border-red-500' : 'border-neutral-300 focus-within:border-neutral-900'
      } ${disabled ? 'bg-neutral-50 opacity-80 cursor-not-allowed' : 'bg-white'}`}
    >
      {/* Editor Toolbar */}
      {!disabled && (
        <div className="flex flex-wrap items-center gap-0.5 px-2 py-1.5 bg-neutral-50 border-b border-neutral-200">
          <ToolbarButton
            onClick={() => editor.chain().focus().toggleBold().run()}
            isActive={editor.isActive('bold')}
            title="Bold"
          >
            <Bold className="w-3.5 h-3.5" />
          </ToolbarButton>

          <ToolbarButton
            onClick={() => editor.chain().focus().toggleItalic().run()}
            isActive={editor.isActive('italic')}
            title="Italic"
          >
            <Italic className="w-3.5 h-3.5" />
          </ToolbarButton>

          <ToolbarButton
            onClick={() => editor.chain().focus().toggleStrike().run()}
            isActive={editor.isActive('strike')}
            title="Strikethrough"
          >
            <Strikethrough className="w-3.5 h-3.5" />
          </ToolbarButton>

          <div className="w-px h-4 bg-neutral-300 mx-1" />

          <ToolbarButton
            onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
            isActive={editor.isActive('heading', { level: 2 })}
            title="Heading 2"
          >
            <Heading2 className="w-3.5 h-3.5" />
          </ToolbarButton>

          <ToolbarButton
            onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
            isActive={editor.isActive('heading', { level: 3 })}
            title="Heading 3"
          >
            <Heading3 className="w-3.5 h-3.5" />
          </ToolbarButton>

          <div className="w-px h-4 bg-neutral-300 mx-1" />

          <ToolbarButton
            onClick={() => editor.chain().focus().toggleBulletList().run()}
            isActive={editor.isActive('bulletList')}
            title="Bullet List"
          >
            <List className="w-3.5 h-3.5" />
          </ToolbarButton>

          <ToolbarButton
            onClick={() => editor.chain().focus().toggleOrderedList().run()}
            isActive={editor.isActive('orderedList')}
            title="Numbered List"
          >
            <ListOrdered className="w-3.5 h-3.5" />
          </ToolbarButton>

          <ToolbarButton
            onClick={() => editor.chain().focus().toggleBlockquote().run()}
            isActive={editor.isActive('blockquote')}
            title="Quote"
          >
            <Quote className="w-3.5 h-3.5" />
          </ToolbarButton>

          <div className="w-px h-4 bg-neutral-300 mx-1" />

          <ToolbarButton onClick={setLink} isActive={editor.isActive('link')} title="Insert Link">
            <LinkIcon className="w-3.5 h-3.5" />
          </ToolbarButton>

          <ToolbarButton onClick={addImage} title="Insert Cloudinary Image">
            <ImageIcon className="w-3.5 h-3.5" />
          </ToolbarButton>

          <div className="w-px h-4 bg-neutral-300 mx-1" />

          <ToolbarButton
            onClick={() => editor.chain().focus().undo().run()}
            disabled={!editor.can().undo()}
            title="Undo"
          >
            <Undo className="w-3.5 h-3.5" />
          </ToolbarButton>

          <ToolbarButton
            onClick={() => editor.chain().focus().redo().run()}
            disabled={!editor.can().redo()}
            title="Redo"
          >
            <Redo className="w-3.5 h-3.5" />
          </ToolbarButton>
        </div>
      )}

      {/* Content Area */}
      <div className="p-3 cursor-text" style={{ minHeight }} onClick={() => editor.commands.focus()}>
        <EditorContent
          editor={editor}
          className="prose prose-sm max-w-none focus:outline-none min-h-[100px] text-neutral-900"
          placeholder={placeholder}
        />
      </div>
    </div>
  );
};

export default RichTextEditor;
