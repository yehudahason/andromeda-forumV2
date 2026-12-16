export function getPostPreview(html: string): string {
  const template = document.createElement("template");
  template.innerHTML = html;
  template.content.querySelectorAll("script, style").forEach((node) => node.remove());
  template.content.querySelectorAll("br, p, div, li").forEach((node) => node.after(" "));
  return (template.content.textContent ?? "").replace(/\s+/g, " ").trim();
}
