import { chromium } from "playwright";
import { preview } from "vite";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, mkdir, readFile, rm } from "node:fs/promises";
const server = process.env.SITE
  ? null
  : await preview({ preview: { host: "127.0.0.1" } });
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage();
  p.setDefaultTimeout(8000);
  p.on("pageerror", console.error);
  p.on("console", (m) => {
    if (["warning", "error"].includes(m.type()))
      console.log(m.text().slice(0, 300));
  });
  await p.goto(process.env.SITE || server.resolvedUrls.local[0]);
  await p.waitForFunction(
    () => document.querySelector("#output img")?.naturalWidth > 0,
  );
  await p.setInputFiles("#file", {
    name: "teste.md",
    mimeType: "text/markdown",
    buffer: Buffer.from("# Teste\n\n```mermaid\nflowchart LR\n A --> B\n```"),
  });
  await p.click("#visual");
  assert.equal(await p.isVisible("#preview"), false);
  await p.waitForFunction(
    () => document.querySelector("#rich .diagram img")?.naturalWidth > 0,
  );
  await p.click(".diagram button");
  await p.waitForFunction(() =>
    document.activeElement.classList.contains("tiptap"),
  );
  await p.keyboard.press("End");
  await p.keyboard.type(" --> C");
  await p.click(".diagram button");
  await p.click(".tiptap h1");
  await p.keyboard.press("End");
  await p.keyboard.type(" editado");
  await p.click("#code");
  const md = await p.inputValue("#source");
  console.log(md);
  assert.match(md, /Teste editado/);
  assert.match(md, /B --> C/);
  assert.match(md, /```mermaid/);
  await p.fill("#source", md + "\n\n**fim**");
  await p.waitForSelector("#output strong");
  await p.waitForFunction(
    () => document.querySelector("#output img")?.naturalWidth > 0,
  );
  const d = p.waitForEvent("download");
  await p.click("#save");
  const download = await d;
  assert.equal(download.suggestedFilename(), "teste.md");
  assert.equal(
    await readFile(await download.path(), "utf8"),
    md + "\n\n**fim**",
  );
  const root = await mkdtemp("/tmp/folha-test-");
  try {
    await mkdir(root + "/docs");
    await writeFile(
      root + "/README.md",
      "# Início\n\n![Mapa](meu%20mapa.svg)\n\n[Guia](docs/guia.md)",
    );
    await writeFile(
      root + "/meu mapa.svg",
      '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><circle r="12" cx="16" cy="16"/></svg>',
    );
    await writeFile(
      root + "/docs/guia.md",
      "# Guia\n\n![Mapa](../meu%20mapa.svg)\n\n[Início](../README.md)",
    );
    await p.setInputFiles("#directory", root);
    const imageReady = (selector) =>
      p.waitForFunction(
        (s) => document.querySelector(s)?.naturalWidth === 32,
        selector,
      );
    await imageReady("#output img");
    await p.click("#visual");

    await imageReady("#rich img[alt=Mapa]");
    await p.click(".tiptap h1");
    await p.keyboard.press("End");
    await p.keyboard.type(" alterado");
    assert.match(await p.inputValue("#source"), /meu%20mapa.svg/);
    await p.click("#rich a");
    await p.waitForSelector('#rich h1:text("Guia")');
    await p.click("#code");
    await p.waitForSelector('#output h1:text("Guia")');
    await imageReady("#output img");
    await p.click("#back");
    await p.waitForSelector('#output h1:text("alterado")');
    await p.click("#output a");
    await p.waitForSelector('#output h1:text("Guia")');
    await p.click("#output a");
    await p.waitForSelector('#output h1:text("alterado")');
  } finally {
    await rm(root, { recursive: true });
  }
  let hits = 0;
  await p.route("https://example.org/mapa.svg", (route) => {
    hits++;
    return route.fulfill({
      contentType: "image/svg+xml",
      headers: { "access-control-allow-origin": "*" },
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"/>',
    });
  });
  await p.fill("#source", "![Mapa](https://example.org/mapa.svg)");
  await p.waitForSelector("#output button");
  assert.equal(hits, 0);
  await p.click("#output button");
  await p.waitForFunction(
    () => document.querySelector("#output img")?.naturalWidth === 32,
  );
  assert.equal(hits, 1);
  await p.fill(
    "#source",
    Array.from(
      { length: 32 },
      (_, i) =>
        "## Parte " +
        i +
        "\n\n" +
        (i === 3
          ? "```mermaid\nflowchart TD\n A --> B --> C\n```"
          : i === 8
            ? "![Mapa](https://example.org/mapa.svg)"
            : "Texto longo ".repeat(25)),
    ).join("\n\n"),
  );
  await p.waitForSelector("#output h2:nth-of-type(32)");
  await p.waitForFunction(
    () => document.querySelector("#output img")?.naturalWidth > 0,
  );
  const scroll = async (from, to, ratio) => {
    await p
      .locator(from)
      .evaluate(
        (el, r) => (el.scrollTop = r * (el.scrollHeight - el.clientHeight)),
        ratio,
      );
    await p.waitForFunction(
      ([selector, r]) => {
        const el = document.querySelector(selector);
        return (
          Math.abs(el.scrollTop / (el.scrollHeight - el.clientHeight) - r) <
          (r === 1 || r === 0 ? 0.002 : 0.09)
        );
      },
      [to, ratio],
    );
  };
  await scroll("#source", "#output", 0.42);
  await scroll("#output", "#source", 0.75);
  await scroll("#source", "#output", 1);
  await scroll("#output", "#source", 0);
  await p.setViewportSize({ width: 390, height: 800 });
  await p.click("#visual");
  assert.equal(await p.isVisible("#mobile"), false);
  assert.equal(await p.isVisible("#rich"), true);
  console.log("OK");
} finally {
  await browser.close();
  await server?.close();
}
