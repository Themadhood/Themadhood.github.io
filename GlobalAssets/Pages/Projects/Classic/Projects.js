/**
 * Projects/Classic loads the existing branch tree without changing its URLs.
 * It retains Classic's sections, nested menu, image gallery and embedded pages.
 * Search now indexes every loaded descendant beneath the root branch.
 * Reusable UI / matching: /GlobalAssets/JS/SearchBar.js
 * Appearance: Projects/Classic/Projects.css and shared SearchBar.css.
 */
import { loadHeaderFooter, HF_main } from "/GlobalAssets/HeaderFooter/Classic/HeaderFooter.js";
import { loadBranch, loadPath } from "/GlobalAssets/JS/OpenJsons.js";
import { CreateSearchBar, SearchRecords, CollectSearchText } from "/GlobalAssets/JS/SearchBar.js";


function getURLParam(name){
  return new URLSearchParams(window.location.search).get(name);
}


function makeSlug(text){
  return String(text || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}


function hasSections(data){
  return Array.isArray(data?.sections) && data.sections.length > 0;
}


function isAbsoluteLike(value){
  const text = String(value || "").trim();
  return text.startsWith("/") || /^[a-z]+:/i.test(text) || text.startsWith("//");
}


function joinWebPath(base, value){
  const target = String(value || "").trim();
  if(!target || isAbsoluteLike(target)) return target;

  let root = String(base || "").trim();
  if(!root) return target;
  if(!root.startsWith("/")) root = `/${root}`;

  return `${root.replace(/\/+$/, "")}/${target.replace(/^\/+/, "")}`;
}


function normalizeBranchEntry(entry){
  if(typeof entry === "string"){
    const branch = entry.trim();
    return branch ? {
      branch,
      title: branch,
      json: "Projects",
      path: "",
      embed: "",
      page: "",
      archived: false
    } : null;
  }

  if(!entry || typeof entry !== "object") return null;

  const branch = String(entry.branch || "").trim();
  if(!branch) return null;

  return {
    branch,
    title: String(entry.title || branch).trim(),
    json: String(entry.json || "Projects").trim(),
    path: String(entry.path || "").trim(),
    embed: String(entry.embed || "").trim(),
    page: String(entry.page || "").trim(),
    archived: entry.archived === true
  };
}


function normalizeLegacyProjects(data, basePath = ""){
  if(hasSections(data)) return data;
  if(!Array.isArray(data?.projects)) return data || {};

  const items = data.projects
    .filter(project => project && typeof project === "object")
    .map(project => {
      const item = {
        id: project.key || project.id || project.name || project.title || "",
        title: project.title || project.name || project.key || "",
        image: joinWebPath(basePath, project.image || project.cover || ""),
        imageMax: project.imageMax || 320,
        description: project.description || project.shortDescription || [],
        details: project.details || {}
      };

      if(project.href){
        item.href = joinWebPath(basePath, project.href);
      }

      return item;
    });

  return {
    ...data,
    sections: [
      {
        title: data.title || "Archived Projects",
        body: data.body || "",
        items
      }
    ]
  };
}


async function loadNodeData(entry){
  if(entry.embed){
    return {};
  }

  const jsonName = entry.json || "Projects";
  const raw = entry.path
    ? await loadPath(entry.path, jsonName)
    : await loadBranch(entry.branch, jsonName);

  return normalizeLegacyProjects(raw, entry.path);
}


async function loadProjectNode(entryOrBranch, title = "", ancestry = new Set()){
  const entry = typeof entryOrBranch === "object"
    ? normalizeBranchEntry(entryOrBranch)
    : normalizeBranchEntry({ branch: entryOrBranch, title });

  if(!entry) return null;

  const identity = `${entry.branch}|${entry.path}|${entry.json}|${entry.embed}`;
  if(ancestry.has(identity)) return null;

  let data = {};

  try{
    data = await loadNodeData(entry);
  }catch(err){
    console.info(
      `Could not load project source for branch "${entry.branch}".`,
      err
    );
    return null;
  }

  const nextAncestry = new Set(ancestry);
  nextAncestry.add(identity);

  const node = {
    ...entry,
    title: String(entry.title || data?.title || entry.branch).trim(),
    data: data || {},
    children: []
  };

  const branchEntries = Array.isArray(data?.branches)
    ? data.branches.map(normalizeBranchEntry).filter(Boolean)
    : [];

  const children = await Promise.all(
    branchEntries.map(child => loadProjectNode(child, "", nextAncestry))
  );

  node.children = children.filter(Boolean);
  return node;
}


function isRenderableNode(node){
  return !!node && (hasSections(node.data) || !!node.embed || !!node.page);
}


function findFirstProjectNode(node){
  if(!node) return null;
  if(isRenderableNode(node)) return node;

  for(const child of node.children || []){
    const found = findFirstProjectNode(child);
    if(found) return found;
  }

  return null;
}


/**
 * Find a renderable project branch from ?select=branchId.
 * Searches nested branches too; an unknown selection keeps the default page.
 */
function FindSelectedProjectNode(rootNode, branchId){
  const requested = String(branchId || "").trim().toLowerCase();
  if(!requested) return null;

  function Visit(node){
    if(!node) return null;

    if(String(node.branch || "").toLowerCase() === requested && isRenderableNode(node)){
      return node;
    }

    for(const child of node.children || []){
      const found = Visit(child);
      if(found) return found;
    }

    return null;
  }

  return Visit(rootNode);
}

function getImageMax(value, fallback = 280){
  const num = Number(value);
  return Number.isFinite(num) && num > 0 ? num : fallback;
}


function normalizeGallery(entry){
  const gallery = [];

  if(entry?.image && String(entry.image).trim()){
    gallery.push({ src: entry.image, alt: entry.title || "" });
  }

  if(Array.isArray(entry?.gallery)){
    for(const item of entry.gallery){
      if(!item) continue;

      if(typeof item === "string"){
        if(item.trim()) gallery.push({ src: item, alt: entry.title || "" });
        continue;
      }

      if(typeof item === "object" && item.src){
        gallery.push({
          src: item.src,
          alt: item.alt || item.title || entry.title || ""
        });
      }
    }
  }

  return gallery;
}


function createLightbox(){
  const lightbox = document.querySelector("[data-showcase-lightbox]");
  const image = document.querySelector("[data-showcase-lightbox-image]");
  const caption = document.querySelector("[data-showcase-lightbox-caption]");
  const closeButtons = document.querySelectorAll("[data-showcase-lightbox-close]");
  const prevButton = document.querySelector("[data-showcase-prev]");
  const nextButton = document.querySelector("[data-showcase-next]");

  if(!lightbox || !image || !caption) return null;

  let gallery = [];
  let index = 0;
  let title = "";

  function render(){
    if(!gallery.length) return;

    const current = gallery[index];
    image.classList.remove("is-landscape", "is-portrait");
    image.onload = () => {
      image.classList.add(
        image.naturalWidth > image.naturalHeight ? "is-landscape" : "is-portrait"
      );
    };

    image.src = current.src;
    image.alt = current.alt || title;
    caption.textContent = gallery.length > 1
      ? `${title} (${index + 1}/${gallery.length})`
      : title;
  }

  function open(items, startIndex = 0, itemTitle = ""){
    gallery = Array.isArray(items) ? items : [];
    if(!gallery.length) return;

    index = Math.max(0, Math.min(startIndex, gallery.length - 1));
    title = itemTitle || "";
    render();
    lightbox.hidden = false;
    document.body.style.overflow = "hidden";
  }

  function close(){
    lightbox.hidden = true;
    image.src = "";
    image.alt = "";
    caption.textContent = "";
    document.body.style.overflow = "";
  }

  function previous(){
    if(!gallery.length) return;
    index = (index - 1 + gallery.length) % gallery.length;
    render();
  }

  function next(){
    if(!gallery.length) return;
    index = (index + 1) % gallery.length;
    render();
  }

  for(const button of closeButtons) button.addEventListener("click", close);
  prevButton?.addEventListener("click", previous);
  nextButton?.addEventListener("click", next);

  document.addEventListener("keydown", event => {
    if(lightbox.hidden) return;
    if(event.key === "Escape") close();
    if(event.key === "ArrowLeft") previous();
    if(event.key === "ArrowRight") next();
  });

  return { open };
}


function buildMediaBlock(entry, lightbox, fallbackMax = 280){
  const gallery = normalizeGallery(entry);
  if(!gallery.length) return null;

  const media = document.createElement("div");
  media.className = "showcase-media";
  media.style.setProperty(
    "--showcase-image-size",
    `${getImageMax(entry.imageMax, fallbackMax)}px`
  );

  const button = document.createElement("button");
  button.className = "showcase-image-button";
  button.type = "button";

  const img = document.createElement("img");
  img.className = "showcase-image";
  img.src = gallery[0].src;
  img.alt = gallery[0].alt || entry.title || "";
  img.addEventListener("error", () => { media.hidden = true; });

  button.appendChild(img);
  button.addEventListener("click", () => {
    lightbox?.open(gallery, 0, entry.title || "");
  });
  media.appendChild(button);

  if(gallery.length > 1){
    const count = document.createElement("div");
    count.className = "showcase-gallery-count";
    count.textContent = `${gallery.length} images`;
    media.appendChild(count);
  }

  return media;
}


function appendParagraphs(host, value){
  if(value === null || value === undefined || value === "") return;

  const lines = Array.isArray(value) ? value : [value];

  for(const line of lines){
    if(!String(line || "").trim()){
      const spacer = document.createElement("div");
      spacer.style.height = "10px";
      host.appendChild(spacer);
      continue;
    }

    const p = document.createElement("p");
    p.textContent = String(line);
    host.appendChild(p);
  }
}


function buildTextBlock(title, value){
  if(value === null || value === undefined || value === "") return null;
  if(Array.isArray(value) && value.length === 0) return null;

  const block = document.createElement("div");
  block.className = "showcase-block";

  if(title){
    const heading = document.createElement("h4");
    heading.textContent = title;
    block.appendChild(heading);
  }

  appendParagraphs(block, value);
  return block;
}


function buildMeta(details){
  if(!details || typeof details !== "object" || Array.isArray(details)) return null;

  const entries = Object.entries(details).filter(([, value]) => {
    if(value === null || value === undefined || value === "") return false;
    if(Array.isArray(value) && value.length === 0) return false;
    return true;
  });

  if(!entries.length) return null;

  const wrap = document.createElement("div");
  wrap.className = "showcase-meta";

  for(const [key, value] of entries){
    const row = document.createElement("div");
    row.className = "showcase-meta-row";

    const left = document.createElement("div");
    left.className = "showcase-meta-key";
    left.textContent = key;

    const right = document.createElement("div");
    right.className = "showcase-meta-value";
    right.textContent = Array.isArray(value) ? value.join(", ") : String(value);

    row.append(left, right);
    wrap.appendChild(row);
  }

  return wrap;
}


function formatBlockTitle(key){
  const text = String(key || "").trim();
  if(!text) return "";
  return text.charAt(0).toUpperCase() + text.slice(1);
}


function isReservedEntryKey(key){
  return [
    "title", "href", "image", "imagemax", "gallery", "items", "sections",
    "dropdowns", "render", "type", "content", "text", "lines",
    "_hideinnertitle", "details", "branches", "id", "description"
  ].includes(String(key || "").toLowerCase());
}


function buildDropdownValue(value){
  const host = document.createElement("div");

  if(Array.isArray(value)){
    const objectList = value.every(
      item => item && typeof item === "object" && !Array.isArray(item)
    );

    if(objectList){
      for(const item of value){
        host.appendChild(buildEntry(item, null, "h4", 220, ""));
      }
    }else{
      appendParagraphs(host, value);
    }
    return host;
  }

  if(value && typeof value === "object"){
    if(Array.isArray(value.items)){
      for(const item of value.items){
        host.appendChild(buildEntry(item, null, "h4", 220, ""));
      }
    }else{
      const meta = buildMeta(value);
      if(meta) host.appendChild(meta);
    }
    return host;
  }

  appendParagraphs(host, value);
  return host;
}


function buildDropdowns(entry){
  if(!Array.isArray(entry?.dropdowns)) return [];
  const blocks = [];

  for(const dropdown of entry.dropdowns){
    if(!dropdown || typeof dropdown !== "object") continue;

    const wrap = document.createElement("div");
    wrap.className = "showcase-dropdown";

    const toggle = document.createElement("button");
    toggle.className = "showcase-dropdown-toggle";
    toggle.type = "button";
    toggle.setAttribute("aria-expanded", "false");

    const label = document.createElement("span");
    label.textContent = dropdown.title || "More";

    const icon = document.createElement("span");
    icon.className = "showcase-dropdown-icon";
    icon.textContent = "+";

    const body = document.createElement("div");
    body.className = "showcase-dropdown-body";
    body.hidden = true;

    const value = dropdown.content ?? dropdown.text ?? dropdown.lines ?? dropdown.items ?? "";
    body.appendChild(buildDropdownValue(value));
    toggle.append(label, icon);

    toggle.addEventListener("click", () => {
      const open = toggle.getAttribute("aria-expanded") === "true";
      toggle.setAttribute("aria-expanded", String(!open));
      icon.textContent = open ? "+" : "−";
      body.hidden = open;
    });

    wrap.append(toggle, body);
    blocks.push(wrap);
  }

  return blocks;
}


function buildEntry(entry, lightbox, headingLevel = "h3", fallbackMax = 280, parentPath = ""){
  const wrap = document.createElement("div");
  wrap.className = "showcase-item-inner";
  if(parentPath) wrap.dataset.showcasePath = parentPath;

  const media = buildMediaBlock(entry, lightbox, fallbackMax);
  if(media) wrap.appendChild(media);

  const content = document.createElement("div");
  content.className = "showcase-content";

  if(!entry?._hideInnerTitle){
    const heading = document.createElement(headingLevel);
    heading.className = "showcase-title";

    if(entry?.href){
      const link = document.createElement("a");
      link.href = entry.href;
      link.textContent = entry.title || "";
      heading.appendChild(link);
    }else{
      heading.textContent = entry?.title || "";
    }

    content.appendChild(heading);
  }

  if(entry?.description !== undefined){
    const block = buildTextBlock("", entry.description);
    if(block) content.appendChild(block);
  }

  for(const [key, value] of Object.entries(entry || {})){
    if(isReservedEntryKey(key)) continue;

    const validString = typeof value === "string" && value.trim();
    const validTextList = Array.isArray(value) && value.length > 0 &&
      value.every(line => typeof line === "string");

    if(validString || validTextList){
      const block = buildTextBlock(formatBlockTitle(key), value);
      if(block) content.appendChild(block);
    }
  }

  const meta = buildMeta(entry?.details);
  if(meta) content.appendChild(meta);

  for(const dropdown of buildDropdowns(entry)) content.appendChild(dropdown);

  wrap.appendChild(content);
  return wrap;
}


function getSectionDescription(section){
  if(section?.description !== undefined) return section.description;
  if(section && Object.prototype.hasOwnProperty.call(section, "")) return section[""];
  return section?.body ?? null;
}


function clearProjectHost(){
  const host = document.querySelector("[data-projects-sections]");
  if(host) host.innerHTML = "";
  return host;
}


function renderProjects(data, lightbox){
  const host = clearProjectHost();
  if(!host) return;

  const sections = Array.isArray(data?.sections) ? data.sections : [];

  if(!sections.length){
    const empty = document.createElement("div");
    empty.className = "card projects-empty";

    const p = document.createElement("p");
    p.textContent = "No projects are listed for this branch.";
    empty.appendChild(p);
    host.appendChild(empty);
    return;
  }

  for(const section of sections){
    const sectionCard = document.createElement("section");
    sectionCard.className = "card showcase-section";

    const sectionPath = makeSlug(section?.title || "section");
    sectionCard.dataset.showcasePath = sectionPath;

    const sectionEntry = {
      ...section,
      items: undefined,
      sections: undefined,
      branches: undefined,
      _hideInnerTitle: true
    };

    const media = buildMediaBlock(sectionEntry, lightbox, 320);
    if(media) sectionCard.appendChild(media);

    const heading = document.createElement("h2");
    heading.textContent = section?.title || "Projects";
    sectionCard.appendChild(heading);

    const description = getSectionDescription(section);
    if(description){
      const descriptionHost = document.createElement("div");
      descriptionHost.setAttribute("data-showcase-body", "");
      appendParagraphs(descriptionHost, description);
      sectionCard.appendChild(descriptionHost);
    }

    const items = document.createElement("div");
    items.className = "showcase-items";

    for(const item of (section?.items || [])){
      if(!item || typeof item !== "object") continue;

      const itemCard = document.createElement("article");
      itemCard.className = "card showcase-item";

      const itemSlug = makeSlug(item.id || item.title || "item");
      const itemPath = `${sectionPath}/${itemSlug}`;
      itemCard.dataset.showcasePath = itemPath;
      itemCard.appendChild(buildEntry(item, lightbox, "h3", 280, itemPath));
      items.appendChild(itemCard);
    }

    if(items.children.length) sectionCard.appendChild(items);

    const clear = document.createElement("div");
    clear.style.clear = "both";
    sectionCard.appendChild(clear);
    host.appendChild(sectionCard);
  }

  openItemFromURL();
}


function renderEmbed(node){
  const host = clearProjectHost();
  if(!host) return;

  const wrap = document.createElement("div");
  wrap.className = "projects-embed-wrap";

  let embedUrl = String(node.embed || "").trim();

  try{
    const url = new URL(embedUrl, window.location.origin);
    url.searchParams.set("embed", "1");
    embedUrl = `${url.pathname}${url.search}${url.hash}`;
  }catch(err){
    console.info("Could not add embed mode to embedded page URL.", err);
  }

  const frame = document.createElement("iframe");
  frame.className = "projects-embed";
  frame.src = embedUrl;
  frame.title = node.title || node.branch || "Embedded page";
  frame.loading = "lazy";

  wrap.appendChild(frame);
  host.appendChild(wrap);
}


function renderPageLink(node){
  const host = clearProjectHost();
  if(!host) return;

  const card = document.createElement("div");
  card.className = "card projects-empty";

  const title = document.createElement("h2");
  title.textContent = node.title || node.branch;

  const link = document.createElement("a");
  link.href = node.page;
  link.textContent = "Open page";

  card.append(title, link);
  host.appendChild(card);
}


function renderProjectNode(node, lightbox){
  if(node.embed){
    renderEmbed(node);
  }else if(hasSections(node.data)){
    renderProjects(node.data, lightbox);
  }else if(node.page){
    renderPageLink(node);
  }else{
    renderProjects({ sections: [] }, lightbox);
  }
}


function openItemFromURL(){
  const path = getURLParam("path") || getURLParam("item");
  if(!path) return;

  const parts = String(path)
    .split("/")
    .map(part => makeSlug(part))
    .filter(Boolean);

  if(!parts.length) return;

  let currentPath = "";
  let lastTarget = null;

  for(const part of parts){
    currentPath = currentPath ? `${currentPath}/${part}` : part;

    const target = document.querySelector(
      `[data-showcase-path="${CSS.escape(currentPath)}"]`
    );

    if(!target) return;
    lastTarget = target;
  }

  lastTarget?.scrollIntoView({ behavior: "smooth", block: "center" });
}


/*-------------- Projects branch menu --------------*/

function updateActiveMenuButtons(activeNode){
  document.querySelectorAll("[data-projects-key]").forEach(button => {
    const active = button.dataset.projectsKey === activeNode?.key;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-current", active ? "page" : "false");
  });
}


function closeSiblingProjectDropdowns(details){
  const parent = details.parentElement;
  if(!parent) return;

  for(const sibling of parent.children){
    if(
      sibling !== details &&
      sibling.matches?.(".projects-menu-dropdown[open]")
    ){
      sibling.removeAttribute("open");
    }
  }
}


function selectNode(node, activeState, lightbox){
  SelectClassicNode(node, activeState, lightbox);
}


function renderMenuNode(node, activeState, lightbox){
  const hasChildren = Array.isArray(node.children) && node.children.length > 0;
  node.key = `${node.branch}|${node.path}|${node.json}|${node.embed}`;

  if(!hasChildren){
    const button = document.createElement("button");
    button.type = "button";
    button.className = "projects-menu-button";
    button.dataset.projectsKey = node.key;
    button.dataset.projectsBranch = node.branch;
    button.textContent = node.title || node.branch;

    if(node.archived) button.classList.add("is-archived");
    button.addEventListener("click", () => selectNode(node, activeState, lightbox));
    return button;
  }

  const details = document.createElement("details");
  details.className = "projects-menu-dropdown";

  const summary = document.createElement("summary");
  summary.className = "projects-menu-summary";
  summary.dataset.projectsKey = node.key;
  summary.dataset.projectsBranch = node.branch;
  summary.textContent = node.title || node.branch;
  if(node.archived) summary.classList.add("is-archived");

  details.addEventListener("toggle", () => {
    if(details.open) closeSiblingProjectDropdowns(details);
  });

  summary.addEventListener("click", event => {
    // Manage the native toggle explicitly before selecting the node.
    // This prevents the same click from closing a mobile menu mid-toggle.
    event.preventDefault();
    const willOpen = !details.open;
    details.open = willOpen;

    if (isRenderableNode(node)) {
      selectNode(node, activeState, lightbox);
    }
  });

  const body = document.createElement("div");
  body.className = "projects-menu-dropdown-body";

  for(const child of node.children){
    body.appendChild(renderMenuNode(child, activeState, lightbox));
  }

  details.append(summary, body);
  return details;
}


function renderProjectMenu(rootNode, activeState, lightbox){
  const menu = document.querySelector("[data-projects-menu]");
  const tree = document.querySelector("[data-projects-menu-tree]");

  if(!menu || !tree) return;
  tree.innerHTML = "";

  const children = Array.isArray(rootNode?.children) ? rootNode.children : [];

  if(!children.length){
    menu.hidden = true;
    return;
  }

  for(const child of children){
    tree.appendChild(renderMenuNode(child, activeState, lightbox));
  }

  menu.hidden = false;
  if(activeState.node) updateActiveMenuButtons(activeState.node);
}



// -----------------------------------------------------------------------------
// Classic display state. Selection stays inside the inherited Pequot tree.
// Do not update the URL: the root branch context is intentional.
// -----------------------------------------------------------------------------
let classicSelectedNode = null;
let classicRootNode = null;
let classicLightbox = null;

function ClassicLineage(root, target, path = []) {
  if (!root) return null;
  const lineage = [...path, root];
  if (root === target) return lineage;

  for (const child of root.children || []) {
    const found = ClassicLineage(child, target, lineage);
    if (found) return found;
  }

  return null;
}

/**
 * Present the root Pequot identity consistently with other branch names.
 * Keep every child branch's configured capitalization and title unchanged.
 */
function ClassicNodeName(node) {
  const name = String(node?.title || node?.branch || "Branch").trim();
  if (node === classicRootNode && String(node?.branch || "").toLowerCase() === "pequot") {
    return "Themadhood Pequot";
  }
  return name;
}

function RenderClassicHeading(node) {
  const data = node?.data || {};
  const heading = document.querySelector("[data-projects-heading]");
  const description = document.querySelector("[data-projects-description]");
  const breadcrumbs = document.querySelector("[data-projects-breadcrumbs]");
  const chain = ClassicLineage(classicRootNode, node) || (node ? [node] : []);

  // The JSON's top-level title and description can describe any media type.
  // If missing, use the selected branch name. Never append "Projects".
  // A generic "Projects" title should not hide the actual branch name.
  const configuredTitle = String(data.title || "").trim();
  const displayTitle = configuredTitle && configuredTitle.toLowerCase() !== "projects"
    ? configuredTitle
    : ClassicNodeName(node);
  if (heading) heading.textContent = displayTitle;
  if (description) {
    const value = data.description ?? data.body ?? "";
    const lines = Array.isArray(value) ? value : [value];
    description.textContent = lines.filter(v => typeof v === "string" && v.trim()).join(" ");
    description.hidden = !description.textContent;
  }

  if (!breadcrumbs) return;
  breadcrumbs.replaceChildren();

  // The heading already names the selected branch. Breadcrumbs show only its
  // ancestors, so visitors can navigate upward without duplicate text.
  const parents = chain.slice(0, -1);
  breadcrumbs.hidden = parents.length === 0;

  parents.forEach((entry, index) => {
    if (index > 0) {
      const separator = document.createElement("span");
      separator.textContent = "/";
      separator.setAttribute("aria-hidden", "true");
      breadcrumbs.appendChild(separator);
    }

    const label = ClassicNodeName(entry);
    if (!isRenderableNode(entry)) {
      // Organizational branches without content are breadcrumbs, not links.
      const text = document.createElement("span");
      text.textContent = label;
      breadcrumbs.appendChild(text);
      return;
    }

    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.addEventListener("click", () => {
      SelectClassicNode(entry, { node: entry }, classicLightbox);
    });
    breadcrumbs.appendChild(button);
  });
}

// -----------------------------------------------------------------------------
// Global project index
// -----------------------------------------------------------------------------
// Build this once from every loaded node below the current root branch.
// A result remembers its original node and section, so it can be presented
// without changing the user's currently selected branch or browser URL.
let classicSearchBar = null;
let classicAllProjects = [];

function BuildClassicProjectIndex(root) {
  const records = [];

  function VisitNode(node, path = []) {
    if (!node) return;

    const branchPath = [...path, ClassicNodeName(node)];

    for (const section of (Array.isArray(node.data?.sections) ? node.data.sections : [])) {
      for (const item of (Array.isArray(section?.items) ? section.items : [])) {
        if (!item || typeof item !== "object") continue;

        const status = String(
          item.details?.Status ?? item.details?.status ?? item.status ?? ""
        ).trim();

        records.push({
          node,
          section,
          item,
          status,
          branchPath: branchPath.join(" / "),
          branchName: ClassicNodeName(node),
          // An index that can match project text, branch, section, and metadata.
          searchText: CollectSearchText({
            branch: branchPath,
            section: section.title,
            title: item.title,
            name: item.name,
            description: item.description,
            about: item.about,
            details: item.details
          })
        });
      }
    }

    for (const child of node.children || []) {
      VisitNode(child, branchPath);
    }
  }

  VisitNode(root);
  return records;
}

function RefreshClassicStatuses() {
  const select = document.querySelector("[data-project-status-filter]");
  if (!select) return;

  const previous = select.value;
  const statuses = [...new Set(classicAllProjects.map(record => record.status).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b));

  select.replaceChildren(new Option("All statuses", ""));
  for (const status of statuses) {
    select.add(new Option(status, status));
  }
  select.value = statuses.includes(previous) ? previous : "";
}

/**
 * Show a global result view without changing the current branch selection.
 * The existing project renderer handles descriptions, images and metadata.
 */
function RenderClassicSearchResults(query, status) {
  const matches = SearchRecords(classicAllProjects, query, {
    fields: ["searchText"]
  }).filter(record => !status || record.status.toLowerCase() === status);

  const heading = document.querySelector("[data-projects-heading]");
  const description = document.querySelector("[data-projects-description]");
  if (heading) heading.textContent = "Search results";
  if (description) {
    description.hidden = false;
    description.textContent = matches.length + " matching project" +
      (matches.length === 1 ? "" : "s") + " across the loaded network.";
  }

  // Keep the breadcrumb as an orientation to the root of the active tree.
  const breadcrumb = document.querySelector("[data-projects-breadcrumbs]");
  if (breadcrumb) {
    breadcrumb.hidden = false;
    breadcrumb.replaceChildren();
    const crumb = document.createElement("span");
    crumb.className = "nl-current-crumb";
    crumb.textContent = ClassicNodeName(classicRootNode);
    breadcrumb.appendChild(crumb);
  }

  // Group results by their source node, using its short branch name.
  // The full hierarchy remains available to the search index but is not
  // repeated in the visible result heading.
  const grouped = new Map();
  for (const record of matches) {
    if (!grouped.has(record.node)) {
      grouped.set(record.node, {
        title: record.branchName,
        description: "",
        items: []
      });
    }
    grouped.get(record.node).items.push(record.item);
  }

  const sections = [...grouped.values()];
  if (!sections.length) {
    const host = clearProjectHost();
    const message = document.createElement("p");
    message.className = "nl-no-results";
    message.textContent = "No projects match your search and status filters.";
    host?.appendChild(message);
    return;
  }

  renderProjects({ sections }, classicLightbox);
}

/** Branch browsing remains independent of global search. */
function RenderClassicSelection() {
  if (!classicSelectedNode) return;

  const query = String(classicSearchBar?.GetValue() || "").trim();
  const status = String(
    document.querySelector("[data-project-status-filter]")?.value || ""
  ).trim().toLowerCase();

  // Typing or filtering anywhere searches the full loaded branch tree.
  if (query || status) {
    RenderClassicSearchResults(query, status);
    return;
  }

  RenderClassicHeading(classicSelectedNode);
  renderProjectNode(classicSelectedNode, classicLightbox);
}

function SelectClassicNode(node, activeState, lightbox) {
  if (!isRenderableNode(node)) return;
  classicSelectedNode = node;
  classicLightbox = lightbox;
  activeState.node = node;
  // Explicit branch selection returns to normal branch browsing.
  // Searching itself does not change which node was selected.
  classicSearchBar?.SetValue("");
  const status = document.querySelector("[data-project-status-filter]");
  if (status) status.value = "";
  RenderClassicSelection();
  updateActiveMenuButtons(node);

  // On phones the navigation closes after a selection, making room for content.
  if (window.matchMedia("(max-width: 1000px)").matches) {
    SetClassicMobileMenu(false);
  }
}

function SetClassicMobileMenu(open) {
  const menu = document.querySelector("[data-projects-menu]");
  const toggle = document.querySelector("[data-mobile-menu-toggle]");
  if (!menu || !toggle) return;
  menu.classList.toggle("is-mobile-collapsed", !open);
  toggle.setAttribute("aria-expanded", String(open));
  toggle.querySelector("span").textContent = open ? "▴" : "▾";
}

async function main(){
  await loadHeaderFooter();
  const headerState = await HF_main();

  const rootBranch = String(
    getURLParam("branch") ||
    headerState?.branch ||
    ""
  ).trim();

  if(!rootBranch){
    throw new Error("No project branch was provided.");
  }

  const rootNode = await loadProjectNode(rootBranch, "");

  if(!rootNode){
    throw new Error(`No Projects.json could be loaded for "${rootBranch}".`);
  }

  const lightbox = createLightbox();
  // ?select=videos opens that branch; missing or invalid values use the first project.
  const selectedProjectNode = FindSelectedProjectNode(rootNode, getURLParam("select"));
  const firstProjectNode = selectedProjectNode || findFirstProjectNode(rootNode);
  const activeState = { node: firstProjectNode };

  classicRootNode = rootNode;
  classicLightbox = lightbox;
  classicAllProjects = BuildClassicProjectIndex(rootNode);
  RefreshClassicStatuses();

  // The shared component owns the input; this page supplies the results.
  classicSearchBar = CreateSearchBar({
    container: document.querySelector("[data-global-search]"),
    label: "Search all projects",
    placeholder: "Search all branches and projects",
    onSearch: () => RenderClassicSelection()
  });

  SetClassicMobileMenu(false);
  document.querySelector("[data-mobile-menu-toggle]")?.addEventListener("click", () => {
    const toggle = document.querySelector("[data-mobile-menu-toggle]");
    SetClassicMobileMenu(toggle?.getAttribute("aria-expanded") !== "true");
  });
  document.querySelector("[data-project-status-filter]")?.addEventListener("change", RenderClassicSelection);

  renderProjectMenu(rootNode, activeState, lightbox);

  if (firstProjectNode) {
    SelectClassicNode(firstProjectNode, activeState, lightbox);
  } else {
    // Even a root without direct projects can have searchable descendants.
    classicSelectedNode = rootNode;
    RenderClassicHeading(rootNode);
    renderProjects({ sections: [] }, lightbox);
  }
}


main().catch(error => window.SiteErrors.Handle(error));
