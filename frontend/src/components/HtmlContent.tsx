import { useMemo } from "react";
import type { HTMLAttributes } from "react";
import DOMPurify from "dompurify";

interface HtmlContentProps extends HTMLAttributes<HTMLDivElement> {
  html: string;
}

function makeQuotesCollapsible(html: string): string {
  const doc = new DOMParser().parseFromString(
    DOMPurify.sanitize(html),
    "text/html",
  );

  doc.querySelectorAll("blockquote").forEach((quote) => {
    const details = doc.createElement("details");
    const summary = doc.createElement("summary");

    // Expanded by default
    details.open = true;

    // Find the author's name
    const author = quote.querySelector(":scope > p:first-child > strong");

    if (author && author.textContent?.trim().endsWith("כתב:")) {
      summary.textContent = author.textContent;
      author.parentElement?.remove();
    } else {
      summary.textContent = "ציטוט";
    }

    // Move the quotation content into details
    while (quote.firstChild) {
      details.appendChild(quote.firstChild);
    }

    // Insert the collapse button
    details.prepend(summary);

    // Keep details inside the quotation box
    quote.appendChild(details);
  });

  return doc.body.innerHTML;
}

export default function HtmlContent({
  html,
  className = "",
  ...props
}: HtmlContentProps) {
  const formattedHtml = useMemo(() => makeQuotesCollapsible(html), [html]);

  return (
    <div
      {...props}
      className={`
        flex 
        flex-col
        justify-center
        w-full
        max-w-full
        min-w-0
        overflow-hidden
        break-all

        [&_p:empty]:min-h-lh

        [&_a]:text-accent
        [&_a]:underline

        [&_details]:m-0
        [&_details]:p-0

        [&_summary]:cursor-pointer
        [&_summary]:select-none
        [&_summary]:text-muted
        [&_summary]:text-sm
        [&_summary]:font-bold
        [&_summary]:leading-normal
        [&_summary]:m-0
        [&_summary]:p-0
        [&_summary]:hover:text-accent-hover
        [&_summary]:transition-colors

        [&_blockquote]:my-1
        [&_blockquote]:px-3
        [&_blockquote]:py-2
        [&_blockquote]:rounded-md
        [&_blockquote]:border
        [&_blockquote]:border-line
        [&_blockquote]:border-r-[3px]
        [&_blockquote]:border-r-accent
        [&_blockquote]:bg-quote

        [&_blockquote_blockquote]:my-1
        [&_blockquote_blockquote]:px-2
        [&_blockquote_blockquote]:py-1

        [&_ul]:list-disc
        [&_ul]:ps-6
        [&_ul]:list-outside

        [&_ol]:list-decimal
        [&_ol]:ps-6
        [&_ol]:list-outside

        [&_li]:my-1

        [&>div]:w-full
        [&>div]:max-w-full
        [&>div]:min-w-0

        [&_pre]:w-full
        [&_pre]:max-w-full
        [&_pre]:min-w-0
        [&_pre]:overflow-x-auto
        [&_pre]:whitespace-pre
        [&_pre]:rounded-md
        [&_pre]:border
        [&_pre]:border-line
        [&_pre]:bg-inset
        [&_pre]:text-accent
        [&_pre]:[direction:ltr]

        [&_code]:block
        [&_code]:max-w-full
        [&_code]:min-w-0
        [&_code]:[direction:ltr]
        [&_pre_code]:bg-inset
        [&_pre_code]:text-accent

        ${className}
      `}
      dangerouslySetInnerHTML={{ __html: formattedHtml }}
    />
  );
}
