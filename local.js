const docs = /\.(md|markdown|mdx|txt)$/i;
const images = /\.(png|jpe?g|gif|webp|svg|avif|bmp|ico)$/i;
const files = new Map();
const urls = new Map();
const drafts = new Map();
const history = [];
let current = "";
export function resolve(ref) {
  try {
    if (!ref || /^(?:[a-z][\w+.-]*:|\/\/)/i.test(ref)) return null;
    const relative = decodeURIComponent(ref.split(/[?#]/)[0]).replaceAll(
      "\\",
      "/",
    );
    if (!relative) return current;
    const parts = relative.startsWith("/")
      ? []
      : current.split("/").slice(0, -1);
    for (const part of relative.split("/")) {
      if (part === "..") {
        if (!parts.length) return null;
        parts.pop();
      } else if (part && part !== ".") parts.push(part);
    }
    return parts.join("/").normalize();
  } catch {
    return null;
  }
}
export async function fetchImage(ref) {
  const response = await fetch(ref, {
    credentials: "omit",
    referrerPolicy: "no-referrer",
    redirect: "error",
  });
  if (
    !response.ok ||
    !response.headers.get("content-type")?.startsWith("image/")
  )
    throw Error();
  const blob = await response.blob();
  if (!urls.has(ref)) urls.set(ref, URL.createObjectURL(blob));
  return urls.get(ref);
}
export function imageURL(ref) {
  if (/^https:\/\//i.test(ref)) return urls.get(ref);
  if (/^data:image\/(png|jpeg|gif|webp|avif);base64,/i.test(ref)) return ref;
  const path = resolve(ref);
  if (!images.test(path) || !files.has(path)) return null;
  if (!urls.has(path)) urls.set(path, URL.createObjectURL(files.get(path)));
  return urls.get(path);
}
export function clearFolder() {
  urls.forEach((url) => URL.revokeObjectURL(url));
  urls.clear();
  files.clear();
  drafts.clear();
  history.length = 0;
  current = "";
  document.getElementById("library").hidden = true;
}
export function setupFolder({ canReplace, load, snapshot }) {
  const $ = (id) => document.getElementById(id);
  async function visit(path, back = false) {
    if (!files.has(path) || !docs.test(path)) {
      alert(
        "Arquivo indisponível. Use Pasta para abrir a pasta que contém o documento e os arquivos vinculados.",
      );
      return;
    }
    try {
      const draft = drafts.get(path);
      const text = draft?.text ?? (await files.get(path).text());
      if (current) {
        drafts.set(current, snapshot());
        if (back) history.pop();
        else history.push(current);
      }
      current = path;
      $("documents").value = path;
      $("back").disabled = !history.length;
      load(path.split("/").pop(), text, draft?.saved);
    } catch {
      $("documents").value = current;
      alert("Não foi possível ler esse arquivo.");
    }
  }
  $("folder").onclick = () => $("directory").click();
  $("directory").onchange = async (e) => {
    const list = Array.from(e.target.files);
    e.target.value = "";
    if (!list.length) return;
    const entries = list.map((f) => [
      f.webkitRelativePath.split("/").slice(1).join("/").normalize(),
      f,
    ]);
    const names = entries
      .map(([path]) => path)
      .filter((path) => docs.test(path))
      .sort();
    if (!names.length)
      return alert("Nenhum arquivo Markdown ou de texto encontrado.");
    if (!canReplace()) return;
    clearFolder();
    for (const [path, file] of entries)
      if (docs.test(path) || images.test(path)) files.set(path, file);
    $("documents").replaceChildren(
      ...names.map((path) => new Option(path, path)),
    );
    $("library").hidden = false;
    await visit(
      names.find((n) => /^readme\.md$/i.test(n)) ||
        names.find((n) => /\.md$/i.test(n)) ||
        names[0],
    );
  };
  $("back").onclick = () => visit(history.at(-1), true);
  $("documents").onchange = (e) => visit(e.target.value);
  function follow(e) {
    const link = e.target.closest("a[href]");
    if (!link) return;
    const href = link.getAttribute("href");
    if (/^https?:\/\//i.test(href)) {
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      return;
    }
    e.preventDefault();
    const path = resolve(href);
    if (path === current && href.startsWith("#")) {
      const slug = decodeURIComponent(href.slice(1)).toLowerCase();
      Array.from(e.currentTarget.querySelectorAll("h1,h2,h3,h4,h5,h6"))
        .find((h) => h.textContent.toLowerCase().replace(/\s+/g, "-") === slug)
        ?.scrollIntoView();
    } else if (path !== current) visit(path);
  }
  for (const id of ["output", "rich"])
    $(id).addEventListener("click", follow, true);
  return () =>
    Array.from(drafts).some(
      ([key, d]) => key !== current && d.text !== d.saved,
    );
}
