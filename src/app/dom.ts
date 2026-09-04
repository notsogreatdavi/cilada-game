/** Ajudantes de DOM. Sem framework: a interface e pequena e direta. */

export function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = "",
  text = "",
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

export function button(
  label: string,
  onClick: () => void,
  className = "",
): HTMLButtonElement {
  const node = element("button", className, label);
  node.addEventListener("click", onClick);
  return node;
}

export function require<T extends Element>(selector: string): T {
  const node = document.querySelector<T>(selector);
  if (!node) throw new Error(`elemento ${selector} nao encontrado`);
  return node;
}

export function chips(count: number, total = 3): string {
  return "●".repeat(Math.max(0, count)) + "○".repeat(Math.max(0, total - count));
}
