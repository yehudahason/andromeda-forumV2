import DOMPurify from "dompurify";
export function makeQuotesCollapsible(html: string): string {
  const doc = new DOMParser().parseFromString(
    DOMPurify.sanitize(html),
    "text/html",
  );

  doc.querySelectorAll("blockquote").forEach((quote) => {
    const details = doc.createElement("details");
    const summary = doc.createElement("summary");

    details.open = true;

    const author = quote.querySelector(":scope > p:first-child > strong");

    if (author) {
      summary.textContent = author.textContent;
      author.parentElement?.remove();
    } else {
      summary.textContent = "ציטוט";
    }

    while (quote.firstChild) {
      details.appendChild(quote.firstChild);
    }

    details.prepend(summary);
    quote.appendChild(details);
  });

  return doc.body.innerHTML;
}
