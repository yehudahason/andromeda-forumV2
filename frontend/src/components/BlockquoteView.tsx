import { useState } from "react";
import { NodeViewWrapper, NodeViewContent } from "@tiptap/react";
import { QUOTE_CLASS } from "./CollapsibleBlockquote";
export function BlockquoteView() {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <NodeViewWrapper className={QUOTE_CLASS}>
      <button
        type="button"
        contentEditable={false}
        aria-expanded={!collapsed}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => setCollapsed((prev) => !prev)}
        className="cursor-pointer text-warning text-sm
                   hover:text-warning hover:underline mb-2 font-bold"
      >
        {collapsed ? "▼ הצג ציטוט" : "▲ הסתר ציטוט"}
      </button>

      <NodeViewContent
        style={{
          display: collapsed ? "none" : "block",
        }}
      />
    </NodeViewWrapper>
  );
}
