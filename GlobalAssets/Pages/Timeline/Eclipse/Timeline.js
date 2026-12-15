/**
 * Reusable Eclipse Timeline.
 *
 * URL: Timeline.html?branch=pequot&data-json=MyStory
 * Embedded: add &embed=1 (hides shared header/footer for an iframe).
 * Optional overrides: &title=... and &eyebrow=...
 *
 * Accepts existing Showcase JSON:
 *   {title?, body?, sections:[{title, items:[{title, Story, details, image, gallery}]}]}
 * Also accepts a simpler {title?, body?, events:[...]} shape.
 * Each event's date is taken from "date", "timeFrame", "year", or
 * details["Time Frame"] (in that order). Year filter groups are generated.
 */
import { loadHeaderFooter, HF_main } from "/GlobalAssets/HeaderFooter/Classic/HeaderFooter.js";
import { loadBranch } from "/GlobalAssets/JS/OpenJsons.js";

const PARAMS = new URLSearchParams(location.search);
const CURRENT_YEAR = new Date().getFullYear();
const RESERVED = new Set([
    "title", "id", "date", "year", "timeFrame", "href", "image",
    "gallery", "imageMax", "details", "sections", "items", "dropdowns"
]);

function AddText(parent, tag, value, className) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    node.textContent = String(value);
    parent.appendChild(node);
    return node;
}

function GetLines(value) {
    if (typeof value === "string") return value.trim() ? [value] : [];
    return Array.isArray(value)
        ? value.filter(line => typeof line === "string" && line.trim())
        : [];
}

function DateInfo(entry) {
    const source = entry.date ?? entry.timeFrame ?? entry.year ??
        entry.details?.["Time Frame"] ?? entry.details?.["Date"] ?? "";
    const label = String(source).trim();
    const years = [...label.matchAll(/\b(?:19|20)\d{2}\b/g)].map(match => Number(match[0]));
    const start = years[0] ?? null;
    const end = years[1] ?? (/\b(current|present|ongoing|now)\b/i.test(label) ? CURRENT_YEAR : start);
    return { label: label || "Undated", start, end };
}

function GetEvents(data) {
    const entries = Array.isArray(data?.events)
        ? data.events.map(entry => ({ ...entry }))
        : (Array.isArray(data?.sections) ? data.sections : []).flatMap(
            section => (Array.isArray(section.items) ? section.items : []).map(
                entry => ({ ...entry, _section: section.title || "" })
            )
        );

    return entries.map((entry, index) => ({
        entry,
        index,
        date: DateInfo(entry)
    })).sort((a,b) => (a.date.start ?? Infinity) - (b.date.start ?? Infinity) || a.index-b.index);
}

function GetStoryBlocks(entry) {
    const blocks = [];
    for (const [key,value] of Object.entries(entry)) {
        if (RESERVED.has(key) || key.startsWith("_")) continue;
        const lines = GetLines(value);
        if (lines.length) blocks.push({ title: key, lines });
    }
    return blocks;
}

function GalleryItems(entry) {
    const gallery = [];
    const append = item => {
        if (typeof item === "string" && item.trim()) gallery.push({src:item,alt:entry.title||""});
        else if (item?.src && typeof item.src === "string") gallery.push({src:item.src,alt:item.alt||entry.title||""});
    };
    append(entry.image);
    if (Array.isArray(entry.gallery)) entry.gallery.forEach(append);
    return gallery.filter((item,index,list) => index===list.findIndex(other=>other.src===item.src));
}

function SetupGallery() {
    const dialog = document.querySelector("[data-timeline-dialog]");
    const image = dialog.querySelector("[data-timeline-image]");
    const caption = dialog.querySelector("[data-timeline-caption]");
    let gallery = [], current = 0, label = "";

    function Show() {
        if (!gallery.length) return;
        image.src = gallery[current].src;
        image.alt = gallery[current].alt;
        caption.textContent = label + " · " + (current+1) + "/" + gallery.length;
    }
    function Move(delta) {
        current = (current+delta+gallery.length)%gallery.length;
        Show();
    }
    dialog.querySelector("[data-timeline-close]").addEventListener("click",()=>dialog.close());
    dialog.querySelector("[data-timeline-prev]").addEventListener("click",()=>Move(-1));
    dialog.querySelector("[data-timeline-next]").addEventListener("click",()=>Move(1));
    dialog.addEventListener("keydown",event=>{
        if(event.key==="ArrowLeft"){event.preventDefault();Move(-1);}
        if(event.key==="ArrowRight"){event.preventDefault();Move(1);}
    });
    dialog.addEventListener("click",event=>{if(event.target===dialog)dialog.close();});
    return (images,index,title)=>{
        gallery=images;current=index;label=title;
        Show();dialog.showModal();
    };
}

function RenderEvent(record, openGallery) {
    const {entry,date,index} = record;
    const article = document.createElement("article");
    article.className = "tl-event";
    article.id = entry.id || "timeline-event-"+index;

    AddText(article,"div",date.label,"tl-date");
    const content=document.createElement("div");
    content.className="tl-entry";
    const heading=document.createElement("h2");
    if (entry.href) {
        const link=document.createElement("a");
        link.href=entry.href;
        link.textContent=entry.title||"Untitled event";
        if (/^https?:\/\//i.test(entry.href)){link.target="_blank";link.rel="noopener noreferrer";}
        heading.appendChild(link);
    } else {
        heading.textContent=entry.title||"Untitled event";
    }
    content.appendChild(heading);

    const blocks=GetStoryBlocks(entry);
    const firstLine=blocks.flatMap(block=>block.lines)[0]||"";
    const preview=entry.summary||entry.preview||firstLine;
    if (preview) {
        const short=String(preview).length>170?String(preview).slice(0,167).trimEnd()+"…":preview;
        AddText(content,"p",short,"tl-preview");
    }

    const images=GalleryItems(entry);
    const hasDetails=blocks.length||images.length||Object.keys(entry.details||{}).length;
    if(hasDetails) {
        const toggle=document.createElement("button");
        toggle.type="button";
        toggle.className="tl-expand";
        toggle.textContent="Read full entry ⌄";
        toggle.setAttribute("aria-expanded","false");
        const details=document.createElement("div");
        details.className="tl-details";
        details.hidden=true;
        details.id="timeline-detail-"+index;
        toggle.setAttribute("aria-controls",details.id);

        for(const block of blocks) {
            if(blocks.length>1 || block.title.toLowerCase()!=="story")AddText(details,"h3",block.title);
            for(const line of block.lines)AddText(details,"p",line);
        }
        if(images.length) {
            const gallery=document.createElement("div");
            gallery.className="tl-gallery";
            images.forEach((image,itemIndex)=>{
                const button=document.createElement("button");
                button.type="button";
                button.className="tl-image-button";
                button.setAttribute("aria-label","Open "+(image.alt||"image")+" in gallery");
                const img=document.createElement("img");
                img.src=image.src;img.alt=image.alt;img.loading="lazy";
                img.addEventListener("error",()=>button.hidden=true);
                button.appendChild(img);
                button.addEventListener("click",()=>openGallery(images,itemIndex,entry.title||"Gallery"));
                gallery.appendChild(button);
            });
            details.appendChild(gallery);
        }
        if(entry.details&&typeof entry.details==="object") {
            const meta=document.createElement("dl");
            meta.className="tl-meta";
            for(const [key,value] of Object.entries(entry.details)) {
                if(value===null||value===undefined||value==="")continue;
                AddText(meta,"dt",key);
                AddText(meta,"dd",Array.isArray(value)?value.join(", "):value);
            }
            if(meta.childElementCount)details.appendChild(meta);
        }

        toggle.addEventListener("click",()=>{
            details.hidden=!details.hidden;
            toggle.setAttribute("aria-expanded",String(!details.hidden));
            toggle.textContent=details.hidden?"Read full entry ⌄":"Collapse entry ⌃";
        });
        content.append(toggle,details);
    }
    article.appendChild(content);
    return article;
}

function FilterGroups(records, container) {
    const nav=document.querySelector("[data-timeline-filters]");
    const status=document.querySelector("[data-timeline-status]");
    const dated=records.filter(record=>record.date.start!==null);
    const years=dated.map(record=>record.date.start);
    const min=Math.min(...years), max=Math.max(...dated.map(record=>record.date.end??record.date.start));
    const groups=[];
    if(years.length) {
        const groupStart=Math.floor(min/5)*5;
        for(let start=groupStart;start<=max;start+=5) {
            if(records.some(record=>record.date.start!==null &&
                record.date.start<=start+4 && (record.date.end??record.date.start)>=start))
                groups.push({start,end:start+4,label:start+"–"+(start+4)});
        }
    }
    const buttons=[];
    function Activate(group) {
        let shown=0;
        for(const record of records) {
            const match=!group || (record.date.start!==null &&
                record.date.start<=group.end && (record.date.end??record.date.start)>=group.start);
            record.element.hidden=!match;
            if(match)shown++;
        }
        buttons.forEach(({button,value})=>button.setAttribute("aria-pressed",String(value===group)));
        status.textContent=shown+" "+(shown===1?"entry":"entries");
    }
    function AddFilter(label,value) {
        const button=document.createElement("button");
        button.type="button";
        button.className="tl-filter";
        button.textContent=label;
        button.addEventListener("click",()=>Activate(value));
        nav.appendChild(button);
        buttons.push({button,value});
    }
    AddFilter("All years",null);
    groups.forEach(group=>AddFilter(group.label,group));
    if(!groups.length)nav.hidden=true;
    Activate(null);
}

function RenderTimeline(data) {
    const page=data||{};
    const intro=document.querySelector("[data-timeline-body]");
    const title=PARAMS.get("title")||page.title||"Timeline";
    const eyebrow=PARAMS.get("eyebrow")||page.eyebrow||"THEMADHOOD / TIMELINE";
    document.querySelector("[data-timeline-title]").textContent=title;
    document.querySelector("[data-timeline-eyebrow]").textContent=eyebrow;
    document.title=title+" — Themadhood";
    const description=page.body??page.description??"";
    GetLines(description).forEach(line=>AddText(intro,"p",line));

    const container=document.querySelector("[data-timeline-events]");
    const openGallery=SetupGallery();
    const records=GetEvents(page);
    for(const record of records) {
        record.element=RenderEvent(record,openGallery);
        container.appendChild(record.element);
    }
    FilterGroups(records,container);
}

async function Main() {
    const embedded=PARAMS.get("embed")==="1";
    if(embedded)document.body.classList.add("timeline-embedded");
    await loadHeaderFooter();
    const {branch}=await HF_main();
    const file=PARAMS.get("data-json")||"Timeline";
    const data=await loadBranch(branch,file);
    RenderTimeline(data);
}
Main().catch(error=>window.SiteErrors.Handle(error));
