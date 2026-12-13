import Blockquote from "@tiptap/extension-blockquote";
import { ReactNodeViewRenderer } from "@tiptap/react";
import { BlockquoteView } from "./BlockquoteView";
export const QUOTE_CLASS =
  "border border-line border-r-[3px] border-r-warning " +
  "rounded-md bg-accent-soft px-4 py-3 my-3";

export const CollapsibleBlockquote = Blockquote.extend({
  addNodeView() {
    return ReactNodeViewRenderer(BlockquoteView);
  },
}).configure({
  HTMLAttributes: {
    class: QUOTE_CLASS,
  },
});
