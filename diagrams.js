import CodeBlock from "@tiptap/extension-code-block";

let sequence = 0;
export async function diagram(text) {
  const { render } = await import("mermaid");
  const { svg } = await render("flow" + ++sequence, text);
  const img = document.createElement("img");
  img.alt = "Diagrama Mermaid";
  img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  return img;
}

export const VisualCodeBlock = CodeBlock.extend({
  addNodeView() {
    return ({ node, editor, getPos }) => {
      const pre = document.createElement("pre");
      const contentDOM = document.createElement("code");
      pre.append(contentDOM);
      if (node.attrs.language !== "mermaid")
        return {
          dom: pre,
          contentDOM,
          update(next) {
            return (
              next.type === node.type &&
              next.attrs.language === node.attrs.language
            );
          },
        };
      const dom = document.createElement("div");
      dom.className = "diagram";
      const panel = document.createElement("div");
      panel.contentEditable = "false";
      const toggle = document.createElement("button");
      toggle.type = "button";
      const view = document.createElement("div");
      panel.append(view, toggle);
      dom.append(panel, pre);
      function edit(open) {
        pre.hidden = !open;
        toggle.textContent = open ? "Ocultar código" : "Editar diagrama";
        toggle.setAttribute("aria-expanded", String(open));
      }
      edit(false);
      toggle.onclick = () => {
        edit(pre.hidden);
        if (!pre.hidden) editor.commands.focus(getPos() + node.nodeSize - 1);
        else editor.commands.setNodeSelection(getPos());
      };
      let timer,
        revision = 0;
      function draw() {
        clearTimeout(timer);
        const version = ++revision;
        timer = setTimeout(async () => {
          try {
            const img = await diagram(node.textContent);
            if (version === revision) view.replaceChildren(img);
          } catch {
            if (version === revision) {
              view.textContent = "Confira a sintaxe do diagrama Mermaid.";
              edit(true);
            }
          }
        }, 160);
      }
      draw();
      return {
        dom,
        contentDOM,
        update(next) {
          if (next.type !== node.type || next.attrs.language !== "mermaid")
            return false;
          const changed = node.textContent !== next.textContent;
          node = next;
          if (changed) draw();
          return true;
        },
        stopEvent: (event) => panel.contains(event.target),
        ignoreMutation: (m) =>
          m.type !== "selection" && !contentDOM.contains(m.target),
        destroy() {
          clearTimeout(timer);
          revision++;
        },
      };
    };
  },
});
