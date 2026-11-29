export function sanitizarHtmlLegal(html) {
  if (!html) return "";
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, "text/html");
  const permitidas = new Set([
    "H1",
    "H2",
    "H3",
    "P",
    "UL",
    "OL",
    "LI",
    "STRONG",
    "B",
    "EM",
    "I",
    "A",
    "BR",
  ]);

  const limpiarNodo = (nodo) => {
    if (nodo.nodeType === Node.TEXT_NODE) return nodo.textContent;
    if (nodo.nodeType !== Node.ELEMENT_NODE) return "";

    const tag = nodo.tagName.toUpperCase();
    const hijosHtml = Array.from(nodo.childNodes).map(limpiarNodo).join("");

    if (!permitidas.has(tag)) {
      return hijosHtml;
    }

    if (tag === "BR") return "<br />";

    if (tag === "A") {
      const href = (nodo.getAttribute("href") || "").trim();
      const segura =
        href.startsWith("https://") ||
        href.startsWith("http://") ||
        href.startsWith("mailto:");
      const attrs = segura
        ? ` href="${href.replaceAll('"', "&quot;")}" target="_blank" rel="noopener noreferrer"`
        : "";
      return `<a${attrs}>${hijosHtml}</a>`;
    }

    return `<${tag.toLowerCase()}>${hijosHtml}</${tag.toLowerCase()}>`;
  };

  return Array.from(doc.body.childNodes).map(limpiarNodo).join("");
}