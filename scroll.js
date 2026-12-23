// Match heading positions across panes, interpolating within each section.
export function syncPanes(source, output) {
  const mirror = document.createElement("div");
  mirror.setAttribute("aria-hidden", "true");
  document.body.append(mirror);
  let offsets = [],
    points = [],
    frame,
    expected = new WeakMap();
  const range = (el) => Math.max(0, el.scrollHeight - el.clientHeight);
  function rebuild() {
    if (!source.clientHeight || !output.clientHeight) return;
    const xMax = range(source),
      yMax = range(output);
    points = [[0, 0]];
    const headings = output.querySelectorAll(":scope > :is(h1,h2,h3,h4,h5,h6)");
    if (offsets.length && offsets.length === headings.length) {
      const css = getComputedStyle(source);
      Object.assign(mirror.style, {
        position: "fixed",
        visibility: "hidden",
        left: "0",
        top: "0",
        width: source.clientWidth + "px",
        font: css.font,
        lineHeight: css.lineHeight,
        padding: css.padding,
        whiteSpace: "pre-wrap",
        overflowWrap: "break-word",
        tabSize: css.tabSize,
      });
      const marks = [];
      let start = 0;
      for (const offset of offsets) {
        const mark = document.createElement("span");
        mirror.append(source.value.slice(start, offset), mark);
        marks.push(mark);
        start = offset;
      }
      mirror.append(source.value.slice(start));
      const top = output.getBoundingClientRect().top - output.scrollTop;
      headings.forEach((heading, i) => {
        const x = marks[i].offsetTop - parseFloat(css.paddingTop);
        const y =
          heading.getBoundingClientRect().top -
          top -
          parseFloat(getComputedStyle(output).paddingTop);
        const last = points.at(-1);
        if (
          x > last[0] + 10 &&
          y > last[1] + 10 &&
          x < xMax - 10 &&
          y < yMax - 10
        )
          points.push([x, y]);
      });
      mirror.replaceChildren();
    }
    points.push([xMax, yMax]);
    sync(source);
  }
  function sync(from) {
    if (!source.clientHeight || !output.clientHeight || !range(from)) return;
    const i = from === source ? 0 : 1,
      j = 1 - i,
      to = i ? source : output;
    const pos = from.scrollTop;
    const index = points.findIndex((point, k) => k > 0 && point[i] >= pos);
    const a = points[index - 1],
      b = points[index];
    const ratio = a && b[i] > a[i] ? (pos - a[i]) / (b[i] - a[i]) : 0;
    const target =
      pos >= range(from) - 1
        ? range(to)
        : a
          ? a[j] + ratio * (b[j] - a[j])
          : (pos / range(from)) * range(to);
    if (Math.abs(to.scrollTop - target) < 0.5) return;
    to.scrollTop = target;
    expected.set(to, to.scrollTop);
  }
  for (const pane of [source, output]) {
    pane.addEventListener("scroll", () => {
      const skip = expected.get(pane) === pane.scrollTop;
      expected.delete(pane);
      if (!skip) sync(pane);
    });
  }
  function schedule() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(rebuild);
  }
  const resize = new ResizeObserver(schedule);
  resize.observe(source);
  resize.observe(output);
  output.addEventListener("load", schedule, true);
  return (tokens) => {
    let offset = 0;
    offsets = [];
    for (const token of tokens) {
      if (token.type === "heading") offsets.push(offset);
      offset += token.raw.length;
    }
    schedule();
  };
}
