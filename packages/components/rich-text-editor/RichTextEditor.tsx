import { Box, Text } from "@chakra-ui/react";
import type { EditorState } from "@tiptap/pm/state";
import { EditorContent, useEditor } from "@tiptap/react";
import { Markdown } from "@tiptap/markdown";
import StarterKit from "@tiptap/starter-kit";
import { useEffect, useId, useMemo, useState } from "react";

// Stable across renders, so useEditor does not rebuild the editor.
const extensions = [StarterKit, Markdown];

/** True when the document is a single empty paragraph. */
function isEmptyDoc(state: EditorState): boolean {
  const { doc } = state;
  const only = doc.childCount === 1 ? doc.firstChild : null;
  return only?.type.name === "paragraph" && only.content.size === 0;
}

/** Typography and focus ring for the editable area TipTap renders. */
const editorCss = {
  "& .ProseMirror": {
    position: "relative",
    minHeight: "16rem",
    padding: "4",
    borderWidth: "1.5px",
    borderColor: "border",
    borderRadius: "l3",
    bg: "bg.panel",
    outline: "none",
    lineHeight: "1.65",
  },
  "& .ProseMirror:focus-visible": {
    outline: "2px solid",
    outlineColor: "colorPalette.focusRing",
    outlineOffset: "2px",
  },
  "& .ProseMirror[aria-placeholder]::before": {
    content: "attr(aria-placeholder)",
    position: "absolute",
    color: "fg.subtle",
    pointerEvents: "none",
  },
  "& .ProseMirror > * + *": { marginTop: "3" },
  "& .ProseMirror h1": { fontSize: "2xl", fontWeight: "bold" },
  "& .ProseMirror h2": { fontSize: "xl", fontWeight: "bold" },
  "& .ProseMirror h3": { fontSize: "lg", fontWeight: "semibold" },
  "& .ProseMirror ul": { listStyleType: "disc", paddingInlineStart: "6" },
  "& .ProseMirror ol": { listStyleType: "decimal", paddingInlineStart: "6" },
  "& .ProseMirror blockquote": {
    borderInlineStartWidth: "3px",
    borderColor: "border.emphasized",
    paddingInlineStart: "3",
    color: "fg.muted",
  },
  "& .ProseMirror code": {
    fontFamily: "mono",
    fontSize: "0.9em",
    bg: "bg.muted",
    borderRadius: "l1",
    paddingInline: "1",
  },
  "& .ProseMirror pre": {
    fontFamily: "mono",
    bg: "bg.muted",
    borderRadius: "l2",
    padding: "3",
  },
  "& .ProseMirror pre code": { bg: "transparent", padding: "0" },
  "& .ProseMirror hr": { borderColor: "border.muted" },
} as const;

export interface RichTextEditorProps {
  label: string;
  /**
   * The document, as Markdown. A new value is applied when it changes and the
   * editor is not focused, so the user's typing always wins. Parents should
   * hold the draft and pass back what `onChange` gave them. To start over
   * with another document, change the component's React `key`.
   */
  value: string;
  /** Receives the document as Markdown after every edit. */
  onChange: (markdown: string) => void;
  placeholder?: string;
}

/**
 * A rich-text field whose value is Markdown. The editor library and its
 * document format stay inside this component.
 */
export function RichTextEditor({
  label,
  value,
  onChange,
  placeholder = "",
}: RichTextEditorProps) {
  const labelId = useId();
  // The editor owns its document after mount; later values arrive through the
  // effect below, so useEditor's options stay the same on every render.
  const [initialValue] = useState(value);

  const editorProps = useMemo(
    () => ({
      attributes: (state: EditorState): Record<string, string> => ({
        role: "textbox",
        "aria-multiline": "true",
        "aria-labelledby": labelId,
        // Only while empty: the placeholder is not shown once there is content.
        ...(isEmptyDoc(state) ? { "aria-placeholder": placeholder } : {}),
      }),
    }),
    [labelId, placeholder],
  );

  // useEditor reads the latest options on every event, so this always calls
  // the current onChange.
  const editor = useEditor({
    extensions,
    content: initialValue,
    contentType: "markdown",
    editorProps,
    onUpdate: ({ editor: current }) => {
      onChange(current.getMarkdown());
    },
  });

  // While the editor has focus, the user's typing wins over any value from
  // outside, however late it arrives.
  useEffect(() => {
    if (editor.isFocused || value === editor.getMarkdown()) {
      return;
    }
    editor.commands.setContent(value, {
      contentType: "markdown",
      emitUpdate: false,
    });
  }, [editor, value]);

  return (
    <Box css={editorCss}>
      <Text as="span" display="block" fontWeight="medium" id={labelId} mb="1.5">
        {label}
      </Text>
      <EditorContent editor={editor} />
    </Box>
  );
}
