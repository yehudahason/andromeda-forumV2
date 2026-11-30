import Blockquote from "@tiptap/extension-blockquote";
import { ReactNodeViewRenderer } from "@tiptap/react";
import { BlockquoteView } from "./BlockquoteView";
export const QUOTE_CLASS =
  "border border-white/10 border-r-[3px] border-r-yellow-400 " +
  "rounded-md bg-black/20 px-4 py-3 my-3";

export const CollapsibleBlockquote = Blockquote.extend({
  addNodeView() {
    return ReactNodeViewRenderer(BlockquoteView);
  },
}).configure({
  HTMLAttributes: {
    class: QUOTE_CLASS,
  },
});
