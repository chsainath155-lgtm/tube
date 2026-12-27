const $ = (id) => document.getElementById(id);
const DRAFT = "site-draft";
const read = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };

const defaults = {
  brand: "MeriTube", logo: "", tagline: "Watch our latest videos in one place.",
  footer: "© 2026 MeriTube", accent: "#e50914", theme: "dark", password: "admin123",
  adsOn: true, globalAd: "",
  homeTop: "", homeTopM: "", homeBottom: "", homeBottomM: "",
  above: "", aboveM: "", below: "", belowM: "",
  videos: ["1gh8eAUJGOryNF7_vVZswlwHHRay366jX", "1cVTc-uvBVAl2aEPbuFY9c-etpug9ehDm",
    "15V-Yf8yvUjTbH-XJLhaF6smt47DUiIii", "1OP73k6Hvq1kJNs2-TnkMnChQv9BHzZNK",
    "1inbeq8-5K-8oOtDZ6-A4bK4r_ZHlt1P7"]
    .map((id, i) => ({ id, url: "", title: `Video ${i + 1}`, desc: "", cat: "General", thumb: "" })),
};
// Admin's unpublished draft wins, then config.js, then defaults
const cfg = { ...defaults, ...(window.SITE_CONFIG || { videos: read("meri-videos") || defaults.videos }), ...read(DRAFT) };

let current = null, category = "All";
const key = (v) => v.id || v.url;
const thumb = (v) => v.thumb || (v.id ? `https://drive.google.com/thumbnail?id=${v.id}&sz=w1280` : "data:,");
const isAdmin = () => document.body.classList.contains("is-admin");

function el(tag, props = {}, ...kids) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...kids);
  return node;
}

function save() {
  try { localStorage.setItem(DRAFT, JSON.stringify(cfg)); }
  catch { alert("Browser storage is full. Use smaller images."); }
}

// Each ad runs in its own frame, so multiple Adsterra units don't clash
function loadAd(box) {
  box.replaceChildren();
  const name = box.dataset.slot;
  const code = (screen.width <= 850 && cfg[name + "M"]) || cfg[name];
  if (!cfg.adsOn || box.closest("section").hidden) return;
  if (!code) { if (isAdmin()) box.append(el("em", { textContent: `Empty ad slot: ${name}` })); return; }
  const frame = el("iframe", { title: "Advertisement", scrolling: "no" });
  frame.onload = () => {
    const body = frame.contentDocument.body;
    new ResizeObserver(() => (frame.style.height = body.scrollHeight + "px")).observe(body);
  };
  frame.srcdoc = `<base target="_blank"><body style="margin:0;display:flex;flex-direction:column;align-items:center">${code}</body>`;
  box.append(frame);
}

function card(v) {
  const img = el("img", { src: thumb(v), alt: "", loading: "lazy", referrerPolicy: "no-referrer" });
  return el("button", { className: "card", onclick: () => (location.hash = encodeURIComponent(key(v))) },
    img, el("i", { textContent: cfg.brand.charAt(0) }), el("strong", { textContent: v.title }),
    el("small", { textContent: `${cfg.brand} • ${v.cat || "General"}` }));
}

function renderGrid() {
  const q = $("search").value.toLowerCase();
  const cats = ["All", ...new Set(cfg.videos.map((v) => v.cat || "General"))];
  $("chips").replaceChildren(...cats.map((c) => el("button", {
    textContent: c, className: c === category ? "on" : "",
    onclick: () => { category = c; renderGrid(); },
  })));
  const list = cfg.videos.filter((v) =>
    (category === "All" || (v.cat || "General") === category) && v.title.toLowerCase().includes(q));
  $("grid").replaceChildren(...(list.length ? list.map(card) : [el("p", { textContent: "No videos found." })]));
}

// On small screens the Drive player is drawn at PC width, then scaled to fit
function layout() {
  document.documentElement.style.setProperty("--top", document.querySelector("header").offsetHeight + "px");
  const box = $("player"), frame = box.querySelector("iframe");
  if (!frame || !box.clientWidth) return;
  // Touch devices: always draw the player at one fixed PC size, so fullscreen looks the same
  const touch = matchMedia("(pointer: coarse)").matches;
  const w = touch ? 960 : box.clientWidth, h = touch ? 540 : box.clientHeight;
  const scale = Math.min(box.clientWidth / w, box.clientHeight / h);
  Object.assign(frame.style, {
    position: "absolute", width: w + "px", height: h + "px", transformOrigin: "0 0",
    left: (box.clientWidth - w * scale) / 2 + "px", top: (box.clientHeight - h * scale) / 2 + "px",
    transform: `scale(${scale})`,
  });
  // keep the popout cover on the video's top-right corner
  Object.assign($("shield").style, {
    right: (box.clientWidth - w * scale) / 2 + "px", top: (box.clientHeight - h * scale) / 2 + "px",
    transform: `scale(${scale})`,
  });
}
new ResizeObserver(layout).observe($("player"));

async function toggleFull() {
  const box = $("player");
  if (document.fullscreenElement) return document.exitFullscreen();
  if (box.requestFullscreen) {
    await box.requestFullscreen();
    screen.orientation?.lock?.("landscape").catch(() => {});
  } else { // iPhone
    box.classList.toggle("full");
  }
}

function route() {
  const wanted = decodeURIComponent(location.hash.slice(1));
  current = cfg.videos.find((v) => key(v) === wanted) || null;
  $("home").hidden = !!current;
  $("watch").hidden = !current;
  document.body.classList.toggle("watching", !!current);
  $("player").replaceChildren();
  $("player").classList.remove("full");
  if (current) {
    if (current.url) {
      $("player").append(el("video", { src: current.url, controls: true, autoplay: true, playsInline: true }));
    } else {
      const frame = el("iframe", { title: current.title, allow: "autoplay; encrypted-media" });
      frame.setAttribute("sandbox", "allow-scripts allow-same-origin allow-presentation");
      frame.src = `https://drive.google.com/file/d/${current.id}/preview?autoplay=1`;
      $("player").append(frame, el("div", { id: "shield" }));
    }
    $("player").append(el("button", { id: "fullBtn", textContent: "⛶ Full screen", onclick: toggleFull }));
    $("title").textContent = current.title;
    $("desc").textContent = current.desc;
    $("related").replaceChildren(...cfg.videos.filter((v) => v !== current).map(card));
  }
  renderGrid();
  document.querySelectorAll(".ad").forEach(loadAd);
  scrollTo(0, 0);
  layout();
}

function applyBrand() {
  document.title = cfg.brand;
  $("brand").textContent = cfg.brand;
  $("footer").textContent = cfg.footer;
  $("logoImg").hidden = !cfg.logo;
  $("logoMark").hidden = !!cfg.logo;
  if (cfg.logo) $("logoImg").src = cfg.logo;
  document.documentElement.style.setProperty("--accent", cfg.accent);
  let theme = cfg.theme;
  try { theme = localStorage.getItem("theme") || theme; } catch {}
  document.documentElement.classList.toggle("light", theme === "light");
}

// Builds a dialog form from [name, label, type] rows
function openForm(title, fields, values, onSave, extra = []) {
  const inputs = {};
  const rows = fields.map(([name, label, type = "text"]) => {
    if (type === "heading") return el("h3", { textContent: label });
    const input = el(type === "textarea" ? "textarea" : "input");
    if (type !== "textarea") input.type = type;
    if (type === "file") input.accept = "image/*";
    else if (type === "checkbox") input.checked = values[name];
    else input.value = values[name] ?? "";
    inputs[name] = input;
    return el("label", {}, label + " ", input);
  });
  $("form").replaceChildren(el("h2", { textContent: title }), ...rows,
    el("div", { className: "row" }, el("button", { className: "primary", textContent: "Save" }),
      el("button", { type: "button", textContent: "Cancel", onclick: () => $("dialog").close() }), ...extra));
  $("form").onsubmit = async (e) => {
    e.preventDefault();
    const out = {};
    for (const [name, input] of Object.entries(inputs)) {
      if (input.type === "checkbox") out[name] = input.checked;
      else if (input.type !== "file") out[name] = input.value.trim();
      else if (input.files[0]) out[name] = await shrink(input.files[0]);
    }
    if (onSave(out) === false) return;
    $("dialog").close();
  };
  $("dialog").showModal();
}

async function shrink(file) {
  const img = await createImageBitmap(file);
  const scale = Math.min(1, 640 / img.width);
  const canvas = el("canvas", { width: img.width * scale, height: img.height * scale });
  canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/webp", 0.8);
}

function videoForm(video) {
  openForm(video ? "Edit video" : "Upload video", [
    ["link", "Google Drive or MP4 link", "url"], ["title", "Title"], ["desc", "Description", "textarea"],
    ["cat", "Category"], ["thumb", "Thumbnail", "file"], ["featured", "Show first on home page", "checkbox"],
  ], video ? { ...video, link: video.url || `https://drive.google.com/file/d/${video.id}/view` } : { cat: "General" },
  ({ link, featured, ...data }) => {
    const url = /^https:\/\/.+\.(mp4|webm)(\?.*)?$/i.test(link) ? link : "";
    const id = url ? "" : (link.match(/(?:\/d\/|[?&]id=)([\w-]{20,})/) || [])[1];
    if (!url && !id) { alert("Enter a valid Google Drive or MP4 link."); return false; }
    if (!data.title) { alert("Enter a title."); return false; }
    const item = { thumb: "", ...video, ...data, id: id || "", url };
    const i = cfg.videos.indexOf(video);
    if (i >= 0) cfg.videos.splice(i, 1);
    cfg.videos.splice(featured || i < 0 ? 0 : i, 0, item);
    save(); applyBrand(); route();
  });
}

function settingsForm() {
  const fields = [
    ["", "Branding", "heading"], ["brand", "Brand name"], ["logo", "Brand logo", "file"],
    ["removeLogo", "Remove logo", "checkbox"], ["footer", "Footer text"],
    ["accent", "Theme color", "color"], ["theme", "Default theme (dark or light)"], ["password", "Admin password"],
    ["", "Adsterra ads (paste the full code)", "heading"], ["adsOn", "Show ads", "checkbox"],
  ];
  const slots = { homeTop: "Home top", homeBottom: "Home bottom", above: "Above video", below: "Below video" };
  for (const [k, name] of Object.entries(slots)) {
    fields.push([k, `${name}: desktop code`, "textarea"], [k + "M", `${name}: mobile code`, "textarea"]);
  }
  fields.push(["globalAd", "Social Bar / Popunder script (whole site)", "textarea"]);
  const download = el("button", { type: "button", textContent: "Download config.js", onclick: () => {
    const blob = new Blob([`window.SITE_CONFIG = ${JSON.stringify(cfg)};`], { type: "text/javascript" });
    el("a", { href: URL.createObjectURL(blob), download: "config.js" }).click();
  } });
  const discard = el("button", { type: "button", textContent: "Discard draft", onclick: () => {
    if (!confirm("Delete all unpublished changes in this browser?")) return;
    localStorage.removeItem(DRAFT); location.reload();
  } });
  openForm("Settings", fields, cfg, ({ removeLogo, ...data }) => {
    Object.assign(cfg, data);
    if (removeLogo) cfg.logo = "";
    save(); applyBrand(); route();
    alert("Saved in this browser. Open Settings and download config.js to publish.");
  }, [download, discard]);
}

// 5 quick clicks on the logo open the admin login
let taps = [];
$("logo").onclick = () => {
  const now = Date.now();
  taps = taps.filter((t) => now - t < 3000).concat(now);
  if (taps.length < 5) { if (taps.length === 1) location.hash = ""; return; }
  taps = [];
  openForm("Admin login", [["pass", "Password", "password"]], {}, ({ pass }) => {
    if (pass !== cfg.password) { alert("Wrong password."); return false; }
    document.body.classList.add("is-admin");
    route();
  });
};

$("lockBtn").onclick = () => { document.body.classList.remove("is-admin"); route(); };
$("addBtn").onclick = () => videoForm();
$("editBtn").onclick = () => videoForm(current);
$("settingsBtn").onclick = settingsForm;
$("delBtn").onclick = () => {
  if (!confirm("Delete this video?")) return;
  cfg.videos.splice(cfg.videos.indexOf(current), 1);
  save(); applyBrand(); location.hash = "";
};
$("search").oninput = () => { if (current) location.hash = ""; renderGrid(); };
$("homeBtn").onclick = () => (location.hash = "");
$("nextBtn").onclick = () =>
  (location.hash = encodeURIComponent(key(cfg.videos[(cfg.videos.indexOf(current) + 1) % cfg.videos.length])));
$("shareBtn").onclick = () => navigator.clipboard.writeText(location.href)
  .then(() => alert("Link copied."), () => alert("Could not copy the link."));
$("themeBtn").onclick = () => {
  const light = document.documentElement.classList.toggle("light");
  try { localStorage.setItem("theme", light ? "light" : "dark"); } catch {}
};
window.onhashchange = route;

applyBrand();
route();
if (cfg.adsOn && cfg.globalAd) document.body.append(document.createRange().createContextualFragment(cfg.globalAd));
