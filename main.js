import { diagram, VisualCodeBlock } from "./diagrams.js";
import { syncPanes } from "./scroll.js";
import { clearFolder, setupFolder, fetchImage, imageURL } from "./local.js";
import "./style.css";
import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { Markdown } from "@tiptap/markdown";
import { TableKit } from "@tiptap/extension-table";
import { TaskList, TaskItem } from "@tiptap/extension-list";
import Image from "@tiptap/extension-image";
import { marked } from "marked";
import DOMPurify from "dompurify";
import {
  createIcons,
  Layers,
  FilePlus,
  FolderOpen,
  Download,
  Code,
  PenLine,
  Workflow,
  Eye,
  Maximize,
  Lock,
} from "lucide";
createIcons({
  icons: {
    Layers,
    FilePlus,
    FolderOpen,
    Download,
    Code,
    PenLine,
    Workflow,
    Eye,
    Maximize,
    Lock,
  },
});
const $ = (id) => document.getElementById(id);
const source = $("source"),
  output = $("output");
const flow =
  "flowchart LR\n  A(Ideia) --> B[Escrever]\n  B --> C{Revisado?}\n  C -->|Sim| D(Publicar)\n  C -->|Não| B";
const block = "\n\n```mermaid\n" + flow + "\n```\n";
let saved = "",
  filename,
  timer;
const measure = syncPanes(source, output);
const editor = new Editor({
  element: $("rich"),
  extensions: [
    VisualCodeBlock,
    StarterKit.configure({ codeBlock: false, link: { openOnClick: false } }),
    Markdown,
    TableKit,
    TaskList,
    TaskItem.configure({ nested: true }),
    Image.extend({
      addNodeView() {
        return ({ node }) => {
          const img = document.createElement("img");
          img.alt = node.attrs.alt || node.attrs.src;
          const url = imageURL(node.attrs.src);
          if (url) {
            img.src = url;
            return { dom: img };
          }
          const dom = document.createElement("span");
          dom.contentEditable = "false";
          showImage(img, node.attrs.src, dom);
          return { dom, stopEvent: () => true, ignoreMutation: () => true };
        };
      },
      renderHTML({ HTMLAttributes: attrs }) {
        const src = imageURL(attrs.src);
        return [
          "img",
          { alt: attrs.alt || attrs.src, title: attrs.title, src },
        ];
      },
    }).configure({ inline: true }),
  ],
  onUpdate({ editor }) {
    if (!source.hidden) return;
    source.value = editor.getMarkdown();
    update();
  },
});
for (const [label, title, cmd, arg] of [
  ["H1", "Título", "toggleHeading", { level: 1 }],
  ["H2", "Subtítulo", "toggleHeading", { level: 2 }],
  ["N", "Negrito", "toggleBold"],
  ["I", "Itálico", "toggleItalic"],
  ["• Lista", "Lista", "toggleBulletList"],
  ["1.", "Lista numerada", "toggleOrderedList"],
  ["❝", "Citação", "toggleBlockquote"],
  ["</>", "Bloco de código", "toggleCodeBlock"],
  ["↶", "Desfazer", "undo"],
  ["↷", "Refazer", "redo"],
]) {
  const btn = document.createElement("button");
  btn.textContent = label;
  btn.title = title;
  btn.onclick = () => editor.chain().focus()[cmd](arg).run();
  $("tools").append(btn);
}
function mode(visual, opening = false) {
  if (visual === source.hidden) return;
  const previous = visual ? source : $("rich");
  const fraction =
    previous.scrollTop /
    Math.max(1, previous.scrollHeight - previous.clientHeight);
  document.querySelector("main").classList.toggle("visual", visual);
  clearTimeout(timer);
  if (visual) {
    editor.commands.setContent(source.value, {
      contentType: "markdown",
      emitUpdate: false,
    });
    const state = editor.state;
    editor.view.updateState(
      state.constructor.create({ doc: state.doc, plugins: state.plugins }),
    );
  }
  source.hidden = visual;
  $("rich").hidden = $("tools").hidden = !visual;
  const active = visual ? $("rich") : source;
  active.scrollTop = fraction * (active.scrollHeight - active.clientHeight);
  if (!visual && !opening) preview();
  $("visual").classList.toggle("active", visual);
  $("code").classList.toggle("active", !visual);
}
$("visual").onclick = () => mode(true);
$("code").onclick = () => mode(false);
$("code").classList.add("active");
$("diagram").onclick = () => {
  if (source.hidden) {
    editor
      .chain()
      .focus()
      .insertContent({
        type: "codeBlock",
        attrs: { language: "mermaid" },
        content: [{ type: "text", text: flow }],
      })
      .run();
  } else {
    source.setRangeText(
      block,
      source.selectionStart,
      source.selectionEnd,
      "end",
    );
    source.focus();
    update();
  }
};
function showImage(img, ref, host) {
  const url = imageURL(ref);
  if (url) img.src = url;
  else if (URL.canParse(ref) && /^https:\/\//i.test(ref)) {
    const button = document.createElement("button");
    button.textContent = "Carregar imagem de " + new URL(ref).hostname;
    button.title = ref;
    button.onclick = async (e) => {
      e.preventDefault();
      e.stopPropagation();
      button.disabled = true;
      try {
        img.src = await fetchImage(ref);
        button.replaceWith(img);
      } catch {
        button.textContent =
          "Servidor indisponível ou acesso bloqueado. Tentar novamente";
        button.disabled = false;
      }
    };
    if (host === img) img.replaceWith(button);
    else host.append(button);
  } else
    (host === img
      ? img.replaceWith.bind(img)
      : host.replaceChildren.bind(host))(
      document.createTextNode(
        "🖼 " +
          (img.alt || ref) +
          " — " +
          (/^https?:/i.test(ref)
            ? "imagem externa bloqueada"
            : "abra a pasta que contém a imagem"),
      ),
    );
}

async function preview() {
  const tokens = marked.lexer(source.value);
  const fragment = DOMPurify.sanitize(marked.parser(tokens), {
    RETURN_DOM_FRAGMENT: true,
    USE_PROFILES: { html: true },
    FORBID_TAGS: ["style", "form", "button", "picture", "source"],
    FORBID_ATTR: ["style", "id", "name", "srcset"],
  });
  for (const img of fragment.querySelectorAll("img"))
    showImage(img, img.getAttribute("src"), img);
  output.replaceChildren(fragment);
  measure(tokens);
  for (const node of output.querySelectorAll("pre > code.language-mermaid")) {
    if (!node.isConnected) return;
    try {
      const img = await diagram(node.textContent);
      if (!node.isConnected) return;
      node.parentElement.replaceWith(img);
    } catch (e) {
      node.parentElement.before("Confira a sintaxe do diagrama Mermaid.");
      console.warn(e);
    }
  }
}
function update() {
  $("status").textContent =
    source.value === saved ? "Sem alterações" : "Alterações não salvas";
  $("count").textContent =
    (source.value.match(/\S+/g)?.length || 0) + " palavras";
  clearTimeout(timer);
  if (!source.hidden) timer = setTimeout(preview, 160);
}
source.oninput = update;
function load(name, text, original) {
  const visual = source.hidden;
  mode(false, true);
  filename = $("name").textContent = name;
  saved = source.value = text.replace(/\r\n?/g, "\n");
  saved = original ?? saved;
  output.replaceChildren();
  source.setSelectionRange(0, 0);
  output.scrollTop = source.scrollTop = 0;
  if (visual) mode(true);
  update();
}
const canReplace = () =>
  (saved === source.value && !otherChanges()) ||
  confirm("Descartar as alterações não salvas de todos os documentos?");
const otherChanges = setupFolder({
  load,
  canReplace,
  snapshot: () => ({ text: source.value, saved }),
});
$("reset").onclick = () => {
  if (canReplace()) {
    clearFolder();
    load("novo.md", "");
  }
};
$("open").onclick = () => $("file").click();
$("file").onchange = async (e) => {
  const file = e.target.files[0];
  e.target.value = "";
  if (!file) return;
  try {
    const text = await file.text();
    if (canReplace()) {
      clearFolder();
      load(file.name, text);
    }
  } catch {
    alert("Não foi possível ler o arquivo.");
  }
};
function save() {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([source.value], { type: "text/markdown;charset=utf-8" }),
  );
  link.download =
    filename.replace(/\.(txt|mdx)$/i, "") +
    (/\.(md|markdown)$/i.test(filename) ? "" : ".md");
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  saved = source.value;
  $("status").textContent = "Download solicitado";
}
$("save").onclick = save;
window.onbeforeunload = (e) => {
  if (source.value !== saved || otherChanges()) e.preventDefault();
};
window.onkeydown = (e) => {
  if ((e.metaKey || e.ctrlKey) && ["s", "o"].includes(e.key.toLowerCase())) {
    e.preventDefault();
    $(e.key.toLowerCase() === "s" ? "save" : "open").click();
  }
};
$("expand").onclick = $("mobile").onclick = () => {
  $("mobile").textContent = document
    .querySelector("main")
    .classList.toggle("wide")
    ? "Editar"
    : "Prévia";
};
load(
  "exemplo.md",
  "# Do rascunho à publicação\n\nEscreva em **Markdown** ou use o modo **Visual** para editar o texto formatado.\n\n## Fluxo de trabalho" +
    block +
    "\n## Primeiros passos\n\n- Abra um arquivo do seu computador.\n- Edite o texto ou as etapas do diagrama.\n- Use **Salvar** para baixar uma cópia em Markdown.",
);
