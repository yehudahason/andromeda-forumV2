import ModalDialog from "./ModalDialog";
import React, { Suspense, useCallback, useEffect, useState } from "react";
import ImagePrompt from "./ImagePrompt";
import { ToolbarSeparator } from "./ToolbarSeperator";
import { EditorButton } from "./EditorButton";
import type { Editor } from "@tiptap/core";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import Link from "@tiptap/extension-link";
import CodeBlock from "@tiptap/extension-code-block";
import Image from "@tiptap/extension-image";
import { CollapsibleBlockquote } from "./CollapsibleBlockquote";
import type { Theme as EmojiTheme } from "emoji-picker-react";
import { useTheme } from "../lib/theme";
const EmojiPicker = React.lazy(() => import("emoji-picker-react"));
import { unFollowThread } from "../fetchMethods/unFollowThread";

export type Post = {
  title?: string;
  name?: string;
  content: string | undefined;
  notify: boolean;
  slug?: string;
  image_url?: string | null;
  summary?: string;
  thread_id?: number | null; //Linked thread id  to article
  thread_url?: string; //Linked thread url  to article
};

type PostComposerProps = {
  post?: Post;
  mode: "thread" | "reply" | "private" | "article";
  onSubmit: (data: Post) => void;
  submitText?: string;
  // initialContent?: string;
  disabled: boolean;
  hideNotificationOption?: boolean;
  threadID?: number; //Thread id toggle follow
};

type BlockMode = "normal" | "h2" | "h3";
type ListMode = "none" | "bullet" | "numbered";

const INPUT_CLASSES =
  "box-border w-full rounded-[5px] border border-field bg-content px-2.5 py-2 " +
  "text-[17px] text-primary outline-none focus:border-accent";

const CODE_CLASS =
  "bg-inset text-accent text-left [direction:ltr] " +
  "[unicode-bidi:plaintext] block w-full max-w-full overflow-x-auto " +
  "whitespace-pre align-middle px-2 py-0.5 rounded font-mono text-[14px]";

const EDITOR_CLASSES = `
  min-h-[225px]
  bg-content
  text-primary
  outline-none
  break-words
  [overflow-wrap:anywhere]

  [&_.ProseMirror]:min-h-[225px]
  [&_.ProseMirror]:bg-content
  [&_.ProseMirror]:p-[15px]
  [&_.ProseMirror]:text-[16px]
  [&_.ProseMirror]:leading-[1.6]
  [&_.ProseMirror]:text-primary
  [&_.ProseMirror]:outline-none
  [&_.ProseMirror]:break-words
  [&_.ProseMirror]:[overflow-wrap:anywhere]

  [&_.ProseMirror_h2]:my-2
  [&_.ProseMirror_h2]:text-2xl
  [&_.ProseMirror_h2]:font-bold

  [&_.ProseMirror_h3]:my-2
  [&_.ProseMirror_h3]:text-xl
  [&_.ProseMirror_h3]:font-bold

  [&_.ProseMirror_ul]:ps-6
[&_.ProseMirror_ul]:list-disc
[&_.ProseMirror_ul]:list-outside

[&_.ProseMirror_ol]:ps-6
[&_.ProseMirror_ol]:list-decimal
[&_.ProseMirror_ol]:list-outside

  [&_.ProseMirror_a]:text-accent
  [&_.ProseMirror_a]:underline

  [&_.ProseMirror_pre]:m-0
  [&_.ProseMirror_pre]:my-2
  [&_.ProseMirror_pre]:max-w-full
  [&_.ProseMirror_pre]:overflow-x-auto
  [&_.ProseMirror_pre]:rounded
  [&_.ProseMirror_pre]:bg-inset
  [&_.ProseMirror_pre]:px-2
  [&_.ProseMirror_pre]:py-0.5
  [&_.ProseMirror_pre]:text-left
  [&_.ProseMirror_pre]:[direction:ltr]
  [&_.ProseMirror_pre]:[unicode-bidi:plaintext]

  [&_.ProseMirror_pre_code]:block
  [&_.ProseMirror_pre_code]:w-full
  [&_.ProseMirror_pre_code]:max-w-none
  [&_.ProseMirror_pre_code]:overflow-visible
  [&_.ProseMirror_pre_code]:whitespace-pre
  [&_.ProseMirror_pre_code]:bg-transparent
  [&_.ProseMirror_pre_code]:p-0
  [&_.ProseMirror_pre_code]:font-mono
  [&_.ProseMirror_pre_code]:text-[14px]
  [&_.ProseMirror_pre_code]:text-accent
  [&_.ProseMirror_pre_code]:text-left
  [&_.ProseMirror_pre_code]:[direction:ltr]
  [&_.ProseMirror_pre_code]:[unicode-bidi:plaintext]
`;

const FORCE_CODE_LTR_CSS = `
  .tiptap-custom-editor pre,
  .tiptap-custom-editor pre code {
    direction: ltr !important;
    text-align: left !important;
    unicode-bidi: plaintext !important;
    white-space: pre !important;
  }

  .tiptap-custom-editor .ProseMirror {
    caret-color: var(--text-primary);
  }

  .tiptap-custom-editor .ProseMirror p.is-editor-empty:first-child::before {
    color: var(--text-subtle);
    content: attr(data-placeholder);
    float: right;
    pointer-events: none;
    height: 0;
  }
`;

function getThreadId(value: string): number | null {
  let id = Number(value);
  if (!/^\d+$/.test(value)) {
    try {
      const url = new URL(
        value,
        value.startsWith("/") ? window.location.origin : undefined,
      );
      if (url.protocol !== "https:" && url.protocol !== "http:") return null;
      const match = /^\/forum\/\d+\/(\d+)\/?$/.exec(url.pathname);
      id = Number(match?.[1]);
    } catch {
      return null;
    }
  }

  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

export default function PostComposer({
  post,
  mode,
  onSubmit,
  submitText,
  disabled = false,
  hideNotificationOption = false,
  threadID,
}: PostComposerProps) {
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const theme = useTheme();
  const [imagePromptTarget, setImagePromptTarget] = useState<
    "content" | "cover" | null
  >(null);

  //article img
  const [imageUrl, setImageUrl] = useState(post?.image_url ?? "");
  const [title, setTitle] = useState(post ? post.title : "");
  const [notify, setNotify] = useState(true);
  const [bold, setBold] = useState(false);
  const [italic, setItalic] = useState(false);
  const [underline, setUnderline] = useState(false);
  const [isLinkActive, setIsLinkActive] = useState(false);
  const [blockMode, setBlockMode] = useState<BlockMode>("normal");
  const [listMode, setListMode] = useState<ListMode>("none");
  const [isCodeActive, setIsCodeActive] = useState(false);
  const [isQuoteActive, setIsQuoteActive] = useState(false);
  const [direction, setDirection] = useState<"rtl" | "ltr">("rtl");

  const [showLinkModal, setShowLinkModal] = useState(false);
  const [linkInputUrl, setLinkInputUrl] = useState("");
  const [linkInputText, setLinkInputText] = useState("");
  const [hasSelection, setHasSelection] = useState(false);
  const [savedLinkSelection, setSavedLinkSelection] = useState<{
    from: number;
    to: number;
  } | null>(null);
  //Base URL
  const baseUrl = import.meta.env.BASE_URL;
  // Is It Thread
  const isThread = mode === "thread";
  const isArticle = mode === "article";
  const hasTitle = isThread || isArticle;
  const updateToolbarStates = useCallback((currentEditor: Editor) => {
    if (!currentEditor) return;

    setBold(currentEditor.isActive("bold"));
    setItalic(currentEditor.isActive("italic"));
    setUnderline(currentEditor.isActive("underline"));
    setIsLinkActive(currentEditor.isActive("link"));

    if (currentEditor.isActive("heading", { level: 2 })) {
      setBlockMode("h2");
    } else if (currentEditor.isActive("heading", { level: 3 })) {
      setBlockMode("h3");
    } else {
      setBlockMode("normal");
    }

    if (currentEditor.isActive("bulletList")) {
      setListMode("bullet");
    } else if (currentEditor.isActive("orderedList")) {
      setListMode("numbered");
    } else {
      setListMode("none");
    }

    setIsCodeActive(currentEditor.isActive("codeBlock"));
    setIsQuoteActive(currentEditor.isActive("blockquote"));
  }, []);

  const addCite = useCallback((str: string, name: string): string => {
    if (!name) return str;
    const safeName = name
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;");

    return `
    <blockquote>
      <p><strong>${safeName} כתב:</strong></p>
      ${str}
    </blockquote>
    <p></p>
  `;
  }, []);
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        codeBlock: false,
        link: false,
        underline: false,
        blockquote: false,
      }),

      CollapsibleBlockquote,

      Underline,

      Link.configure({
        openOnClick: false,
        autolink: false,
        linkOnPaste: true,
        HTMLAttributes: {
          target: "_blank",
          rel: "noopener noreferrer",
        },
      }),

      Image,

      CodeBlock.configure({
        HTMLAttributes: {
          class: CODE_CLASS,
          dir: "ltr",
        },
      }),
    ],
    content: post?.content ?? "",
    editorProps: {
      attributes: {
        class: "tiptap",
        role: "textbox",
        "aria-multiline": "true",
        "aria-labelledby": "post-content-label",
        "data-placeholder": "Enter text or type '/' for commands",
      },
    },
    onSelectionUpdate: ({ editor: currentEditor }) => {
      updateToolbarStates(currentEditor);
    },
    onTransaction: ({ editor: currentEditor }) => {
      updateToolbarStates(currentEditor);
    },
  });

  useEffect(() => {
    console.log(isThread, mode);
  }, [isThread, mode]);

  useEffect(() => {
    if (!editor || !post) return;
    const content = post.content ?? "";
    editor.commands.setContent(
      isArticle ? content : addCite(content, post.name ?? ""),
      {
        emitUpdate: false,
      },
    );

    editor.commands.focus("end");
  }, [editor, post, addCite, isArticle]);

  const executeStyle = useCallback(
    (style: "bold" | "italic" | "underline") => {
      if (!editor) return;

      const chain = editor.chain().focus();
      if (style === "bold") chain.toggleBold().run();
      if (style === "italic") chain.toggleItalic().run();
      if (style === "underline") chain.toggleUnderline().run();
    },
    [editor],
  );

  const insertEmoji = useCallback(
    (emoji: string) => {
      if (!editor) return;
      editor.chain().focus().insertContent(emoji).run();
    },
    [editor],
  );

  const toggleHeading = useCallback(
    (heading: "h2" | "h3") => {
      if (!editor) return;
      const level = heading === "h2" ? 2 : 3;
      editor.chain().focus().toggleHeading({ level }).run();
    },
    [editor],
  );
  const addImage = useCallback(
    (url: string) => {
      if (!editor || !url?.trim()) return;

      editor.chain().focus().setImage({ src: url.trim() }).run();
    },
    [editor],
  );
  const toggleList = useCallback(
    (list: "bullet" | "numbered") => {
      if (!editor) return;
      if (list === "bullet") {
        editor.chain().focus().toggleBulletList().run();
      } else {
        editor.chain().focus().toggleOrderedList().run();
      }
    },
    [editor],
  );

  const toggleCode = useCallback(() => {
    if (!editor) return;
    editor.chain().focus().toggleCodeBlock().run();
  }, [editor]);

  const toggleQuote = useCallback(() => {
    if (!editor) return;
    editor.chain().focus().toggleBlockquote().run();
  }, [editor]);

  const clearFormatting = useCallback(() => {
    if (!editor) return;
    editor.chain().focus().unsetAllMarks().clearNodes().run();
  }, [editor]);

  const openLinkModal = useCallback(() => {
    if (!editor) return;

    // Save the exact selection before the modal receives focus.
    const { empty, from, to } = editor.state.selection;
    const previousUrl = editor.getAttributes("link").href ?? "";
    const selectedText = editor.state.doc.textBetween(from, to, " ");

    setSavedLinkSelection({ from, to });
    setHasSelection(!empty);
    setLinkInputUrl(previousUrl);
    setLinkInputText(selectedText);
    setShowLinkModal(true);
  }, [editor]);

  const handleLinkSubmit = useCallback(() => {
    if (!editor) return;

    const trimmedUrl = linkInputUrl.trim();
    if (!trimmedUrl) return;

    // The URL input has focus now, so restore the selection that existed
    // when the Link toolbar button was clicked.
    if (savedLinkSelection) {
      editor.commands.setTextSelection(savedLinkSelection);
    }

    if (hasSelection && savedLinkSelection) {
      editor
        .chain()
        .focus()
        .setLink({
          href: trimmedUrl,
          target: "_blank",
          rel: "noopener noreferrer",
        })
        .run();
    } else {
      const displayText = linkInputText.trim() || trimmedUrl;

      editor
        .chain()
        .focus()
        .insertContent({
          type: "text",
          text: displayText,
          marks: [
            {
              type: "link",
              attrs: {
                href: trimmedUrl,
                target: "_blank",
                rel: "noopener noreferrer",
              },
            },
          ],
        })
        .insertContent(" ")
        .run();
    }

    setShowLinkModal(false);
    setSavedLinkSelection(null);
  }, [editor, linkInputUrl, linkInputText, hasSelection, savedLinkSelection]);

  const handleUnlink = useCallback(() => {
    if (!editor) return;

    editor.chain().focus().unsetLink().run();
    setShowLinkModal(false);
  }, [editor]);

  const toggleDirection = useCallback(() => {
    if (!editor) return;

    setDirection((current) => (current === "rtl" ? "ltr" : "rtl"));
  }, [editor]);

  //UnFollow Thread function .
  const unFollow = useCallback(
    async (thread: number | null) => {
      //Return if no thread number or notify true
      if (!thread || notify) return;
      try {
        const res = await unFollowThread(thread);
        console.log(res);
      } catch (e) {
        if (e instanceof Error) console.log(e.message);
      }
    },
    [notify],
  );
  const handleSubmit = useCallback(
    (e: React.SubmitEvent<HTMLFormElement>) => {
      e.preventDefault();
      if (!editor) return;
      if (disabled) return;

      let articleFields: Pick<
        Post,
        "slug" | "image_url" | "summary" | "thread_id"
      > = {};
      if (isArticle) {
        const formData = new FormData(e.currentTarget);
        const slug = String(formData.get("slug") ?? "").trim();
        const threadInput = e.currentTarget.elements.namedItem("thread_link");
        const threadLink =
          threadInput instanceof HTMLInputElement
            ? threadInput.value.trim()
            : "";
        const threadId = threadLink ? getThreadId(threadLink) : null;
        if (!slug) return;
        if (
          threadLink &&
          threadId === null &&
          threadInput instanceof HTMLInputElement
        ) {
          threadInput.setCustomValidity("יש להזין קישור לנושא בפורום");
          threadInput.reportValidity();
          return;
        }

        articleFields = {
          slug,
          image_url: String(formData.get("image_url") ?? "").trim() || null,
          summary: String(formData.get("summary") ?? "").trim(),
          thread_id: threadId,
        };
      }

      //LTR or RTL wrapper
      const html = `
      <div dir="${direction}" style="text-align:${
        direction === "rtl" ? "right" : "left"
      }">
        ${editor.getHTML()}
      </div>
    `;

      //UnFollow thread if not notify
      if (!hideNotificationOption && !hasTitle && !notify) unFollow(threadID ?? null);
      onSubmit({
        ...articleFields,
        title: hasTitle ? title : undefined,
        content: html,
        notify,
      });
    },
    [
      threadID,
      unFollow,
      disabled,
      editor,
      hasTitle,
      hideNotificationOption,
      isArticle,
      notify,
      onSubmit,
      title,
      direction,
    ],
  );

  return (
    <>
      <style>{FORCE_CODE_LTR_CSS}</style>

      <form
        onSubmit={handleSubmit}
        dir="rtl"
        className="mx-auto mt-8 w-full max-w-[1280px] rounded-lg bg-content sm:px-4 px-1 py-8 text-primary"
      >
        {hasTitle && (
          <div className="mb-[22px]">
            <label htmlFor="post-title" className="mb-2 flex gap-1 text-[15px]">
              <span>כותרת </span>
              <span className="mr-1.5 text-danger">חובה</span>
            </label>

            <input
              max={150}
              id="post-title"
              type="text"
              value={title}
              onChange={(e) => {
                if (e.target.value.length > 150) return;
                else {
                  setTitle(e.target.value);
                }
              }}
              required
              className={`${INPUT_CLASSES} h-[60px]`}
            />
          </div>
        )}

        {isArticle && (
          <div className="mb-[22px] grid gap-4 sm:grid-cols-2">
            <label className="block text-[15px]">
              <span className="mb-2 block">
                מזהה כתובת (Slug){" "}
                <span className="mr-1.5 text-danger">חובה</span>
              </span>
              <input
                name="slug"
                dir="ltr"
                defaultValue={post?.slug ?? ""}
                required
                pattern=".*\S.*"
                className={`${INPUT_CLASSES} h-[60px]`}
              />
            </label>
            <div className="flex flex-wrap items-end gap-2">
              <label className="block min-w-0 flex-1 text-[15px]">
                <span className="mb-2 block">כתובת תמונת המאמר</span>
                <input
                  name="image_url"
                  type="url"
                  dir="ltr"
                  value={imageUrl}
                  onChange={(event) => setImageUrl(event.target.value)}
                  className={`${INPUT_CLASSES} h-[60px]`}
                />
              </label>
              <button
                type="button"
                onClick={() => setImagePromptTarget("cover")}
                className="h-[60px] rounded-[5px] theme-action px-4 text-sm font-medium hover:bg-action-hover"
              >
                העלה תמונה
              </button>
            </div>
            <label className="block text-[15px]">
              <span className="mb-2 block">קישור לנושא בפורום</span>
              <input
                name="thread_link"
                type="text"
                inputMode="url"
                dir="ltr"
                placeholder="/forum/12/345"
                defaultValue={post?.thread_url ?? ""}
                onChange={(e) => e.currentTarget.setCustomValidity("")}
                className={`${INPUT_CLASSES} h-[60px]`}
              />
            </label>
            <label className="block text-[15px] sm:col-span-2">
              <span className="mb-2 block">תקציר</span>
              <textarea
                name="summary"
                rows={3}
                defaultValue={post?.summary ?? ""}
                className={`${INPUT_CLASSES} resize-y`}
              />
            </label>
          </div>
        )}

        <div className="mb-[22px]">
          <p id="post-content-label" className="mb-2 block text-[15px]">
            תוכן <span className="mr-1.5 text-danger">חובה</span>
          </p>
          <p dir="ltr" lang="en" className="text-left mb-2">
            Enter new line after a code block.
          </p>
          <p dir="ltr" lang="en" className="text-left mb-2">
            Default is RTL ,Change to LTR as neccessery.
          </p>

          <div className="relative rounded-[5px] border border-field bg-inset">
            <div
              className="
                    flex
                    h-fit
                    flex-col
                    sm:flex-row
                    items-center
                    justify-center
                    gap-2
                    relative
                    border-b
                    border-line
                    bg-gradient-to-b
                    from-surface-muted
                    to-inset
                    p-3
                  "
            >
              <div className="flex sm:gap-3 gap-1">
                <EditorButton
                  onClick={clearFormatting}
                  title="Clear formatting"
                >
                  Tx
                </EditorButton>

                <EditorButton
                  onClick={() => toggleHeading("h3")}
                  title="Heading 3"
                  active={blockMode === "h3"}
                >
                  H3
                </EditorButton>

                <EditorButton
                  onClick={() => toggleHeading("h2")}
                  title="Heading 2"
                  active={blockMode === "h2"}
                >
                  H2
                </EditorButton>

                <EditorButton
                  onClick={toggleQuote}
                  title="Quote"
                  active={isQuoteActive}
                >
                  ❝
                </EditorButton>

                <ToolbarSeparator />

                <div className="flex-1" />

                <EditorButton
                  onClick={toggleDirection}
                  title={
                    direction === "rtl" ? "Switch to LTR" : "Switch to RTL"
                  }
                >
                  <span dir="ltr">
                    {direction === "rtl" ? "RTL → LTR" : "LTR → RTL"}
                  </span>
                </EditorButton>

                <EditorButton
                  onClick={() => executeStyle("bold")}
                  title="Bold"
                  active={bold}
                >
                  <b>B</b>
                </EditorButton>
              </div>
              <div className="flex sm:gap-3 gap-1">
                <EditorButton
                  onClick={() => executeStyle("italic")}
                  title="Italic"
                  active={italic}
                >
                  <i>I</i>
                </EditorButton>

                <EditorButton
                  onClick={() => executeStyle("underline")}
                  title="Underline"
                  active={underline}
                >
                  <u>U</u>
                </EditorButton>

                <EditorButton
                  onClick={() => toggleList("bullet")}
                  title="Bullet list"
                  active={listMode === "bullet"}
                >
                  ☷
                </EditorButton>

                <EditorButton
                  onClick={() => toggleList("numbered")}
                  title="Numbered list"
                  active={listMode === "numbered"}
                >
                  1.
                </EditorButton>

                <ToolbarSeparator />

                <div>
                  <EditorButton
                    onClick={() => setShowEmojiPicker((prev) => !prev)}
                    title="Emoji"
                  >
                    <img className="theme-icon h-6" src={`${baseUrl}mood.png`} alt="" />
                  </EditorButton>

                  {showEmojiPicker && (
                    <div className="emoji-picker absolute top-[120%] left-0 z-50 mt-2 sm:left-16">
                      <Suspense fallback={null}>
                        <EmojiPicker
                          theme={theme as EmojiTheme}
                          width="min(340px, calc(100vw - 2rem))"
                          onEmojiClick={(emojiData) => {
                            insertEmoji(emojiData.emoji);
                            setShowEmojiPicker(false);
                          }}
                        />
                      </Suspense>
                    </div>
                  )}
                </div>
                <EditorButton
                  onClick={() => setImagePromptTarget("content")}
                  title="Add image"
                >
                  🖼️
                </EditorButton>
                <EditorButton
                  onClick={toggleCode}
                  title="Code block"
                  active={isCodeActive}
                >
                  <span dir="ltr" className="[direction:ltr] inline-block">
                    {"</>"}
                  </span>
                </EditorButton>

                <EditorButton
                  onClick={openLinkModal}
                  title="Link"
                  active={isLinkActive}
                >
                  🔗
                </EditorButton>
              </div>
            </div>

            <div
              style={{ display: "block" }}
              dir={direction}
              className={`tiptap-custom-editor ${
                direction === "rtl" ? "text-right" : "text-left"
              }`}
            >
              <EditorContent editor={editor} className={EDITOR_CLASSES} />
            </div>
          </div>
        </div>

        <div
          className={`${isArticle || hideNotificationOption ? "hidden" : "flex"} min-h-[65px] items-center justify-start gap-2.5 border-b border-line px-2.5`}
        >
          <label className="relative inline-block h-[22px] w-[42px]">
            <input
              type="checkbox"
              aria-label="התראה על תגובות חדשות"
              checked={notify}
              onChange={(e) => setNotify(e.target.checked)}
              className="peer sr-only"
            />

            <span
              className="
                  absolute
                  inset-0
                  cursor-pointer
                  rounded-full
                  bg-field
                  transition
                  peer-checked:bg-action
                  peer-focus-visible:outline-2
                  peer-focus-visible:outline-offset-2
                  peer-focus-visible:outline-accent
                "
            />

            <span
              className="pointer-events-none absolute
                  left-[2px]
                  top-[2px]
                  h-[18px]
                  w-[18px]
                  rounded-full
                  bg-content
                  transition
                  peer-checked:translate-x-[20px]
                  peer-checked:bg-on-action"
            />
          </label>

          <span>{notify ? "שולח" : "לא שולח"} התראה על תגובות חדשות</span>
        </div>

        <div className="flex justify-center gap-3 py-[22px]">
          <button
            type="submit"
            disabled={disabled}
            className="
    cursor-pointer
    rounded-[5px]
    border-0
    theme-action
    px-[25px]
    py-[14px]
    text-[16px]
    transition
    hover:bg-action-hover

    disabled:cursor-not-allowed
    disabled:opacity-50
    disabled:hover:bg-action
  "
          >
            {disabled
              ? "שולח..."
              : (submitText ??
                (isArticle
                  ? "שמור מאמר"
                  : isThread
                    ? "פרסם נושא"
                    : "שלח תגובה"))}
          </button>
        </div>

        {showLinkModal && (
          <ModalDialog
            label="הוספת קישור"
            onClose={() => setShowLinkModal(false)}
            className="max-w-md rounded-lg border border-line bg-inset p-6 shadow-xl"
          >
            <h3 className="mb-4 text-lg font-bold">הוספת קישור</h3>

            <div className="mb-4">
              <label htmlFor="post-link-url" className="mb-1 block text-sm font-medium text-muted">
                כתובת URL:
              </label>

              <input
                id="post-link-url"
                type="url"
                placeholder="https://example.com"
                value={linkInputUrl}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.nativeEvent.isComposing) {
                    event.preventDefault();
                    handleLinkSubmit();
                  }
                }}
                onChange={(e) => setLinkInputUrl(e.target.value)}
                required
                data-initial-focus
                className="
                    w-full
                    rounded
                    border
                    border-line
                    bg-inset
                    p-2
                    text-sm
                    text-primary
                    outline-none
                    focus:border-accent
                  "
              />
            </div>

            {!hasSelection && (
              <div className="mb-6">
                <label htmlFor="post-link-text" className="mb-1 block text-sm font-medium text-muted">
                  טקסט להצגה (אופציונלי):
                </label>

                <input
                  id="post-link-text"
                  type="text"
                  placeholder="לחץ כאן"
                  value={linkInputText}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !event.nativeEvent.isComposing) {
                      event.preventDefault();
                      handleLinkSubmit();
                    }
                  }}
                  onChange={(e) => setLinkInputText(e.target.value)}
                  className="
                      w-full
                      rounded
                      border
                      border-line
                      bg-inset
                      p-2
                      text-sm
                      text-primary
                      outline-none
                      focus:border-accent
                    "
                />
              </div>
            )}

            <div className="flex justify-between items-center gap-3">
              {isLinkActive ? (
                <button
                  type="button"
                  onClick={handleUnlink}
                  className="
                      rounded
                      theme-danger-action
                      px-3
                      py-2
                      text-sm
                      hover:bg-danger-hover
                    "
                >
                  הסר קישור
                </button>
              ) : (
                <div />
              )}

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowLinkModal(false)}
                  className="
                      rounded
                      bg-content
                      px-4
                      py-2
                      text-sm
                      hover:bg-surface-hover
                    "
                >
                  ביטול
                </button>

                <button
                  type="button"
                  onClick={handleLinkSubmit}
                  className="
                      rounded
                      theme-action
                      px-4
                      py-2
                      text-sm
                      font-bold
                      hover:bg-action-hover
                    "
                >
                  אישור
                </button>
              </div>
            </div>
          </ModalDialog>
        )}
      </form>
      <ImagePrompt
        open={imagePromptTarget !== null}
        onClose={() => setImagePromptTarget(null)}
        onSubmit={imagePromptTarget === "cover" ? setImageUrl : addImage}
      />
    </>
  );
}
