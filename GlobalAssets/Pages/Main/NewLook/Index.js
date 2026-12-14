import {loadHeaderFooter,HF_main,setText} from "/GlobalAssets/HeaderFooter/Classic/HeaderFooter.js";
import {loadBranch} from "/GlobalAssets/JS/OpenJsons.js";

function Nonempty(items){
  return (Array.isArray(items)?items:[]).filter(value=>typeof value==="string"&&value.trim());
}
function AddText(parent,tag,value,className){
  const node=document.createElement(tag);
  if(className) node.className=className;
  node.textContent=value;
  parent.appendChild(node);
  return node;
}
function AddLink(parent,href,label,className){
  const link=document.createElement("a");
  link.className=className;
  link.href=href;
  link.textContent=label;
  if(/^https?:\/\//i.test(href)){link.target="_blank";link.rel="noopener noreferrer";}
  parent.appendChild(link);
  return link;
}
function ApplyNewLookTheme(settings){
  const colors=settings.brand?.colors||{};
  const root=document.documentElement;
  // Explicit per-page mapping avoids accidental fallback to the template palette.
  root.style.setProperty("--nl-button-bg",colors.buttonBg||"#0f0f12");
  root.style.setProperty("--nl-button-text",colors.buttonText||"#f5f5f5");
  root.style.setProperty("--nl-link-color",colors.linkColor||"#f5f5f5");
  root.style.setProperty("--nl-gradient-start",colors.sectionGradientStart||colors.card||"#171720");
  root.style.setProperty("--nl-gradient-end",colors.sectionGradientEnd||colors.bg||"#000000");
  // Gradient starts at the first named side/corner and ends at the second.
  const directions={"LB-RT":"45deg","LT-RB":"135deg","LR":"90deg","TB":"180deg"};
  const direction=String(colors.sectionGradientDirection||"LB-RT").trim().toUpperCase();
  root.style.setProperty("--nl-gradient-angle",directions[direction]||directions["LB-RT"]);
}

function RenderHero(page,settings){
  setText(document.querySelector("[data-hero-headline]"),page.hero?.headline||settings.brand?.title||"Themadhood");
  setText(document.querySelector("[data-brand-context]"),settings.brand?.brandContext||"Themadhood Network");
  const image=document.querySelector("[data-hero-image]");
  const imagePath=String(settings.brand?.background||"").trim();
  if(image){
    image.hidden=!imagePath;
    if(imagePath) image.src=imagePath;
    else image.removeAttribute("src");
  }
  const host=document.querySelector("[data-hero-body]");
  const paragraphs=Nonempty(page.hero?.body);
  host.replaceChildren();
  paragraphs.forEach(p=>AddText(host,"p",p));
  const firstLink=(settings.nav?.items||[]).find(item=>item?.href&&/projects|work|showcase/i.test(item.label||""));
  const action=document.querySelector("[data-primary-link]");
  if(firstLink){action.href=firstLink.href;action.hidden=false;}
}
function RenderAbout(page,settings){
  setText(document.querySelector("[data-about-title]"),page.about?.title||"About");
  setText(document.querySelector("[data-branch-id]"),settings.branchId||"Themadhood");
  const host=document.querySelector("[data-about-body]");
  host.replaceChildren();
  Nonempty(page.about?.body).forEach((paragraph,index)=>{
    const item=document.createElement("article");
    item.className="nl-detail";
    AddText(item,"div","DETAIL / "+String(index+1).padStart(2,"0"),"nl-detail-kicker");
    AddText(item,"p",paragraph);
    host.appendChild(item);
  });
  document.querySelector("#about").hidden=host.childElementCount===0;
}
function RenderItems(page){
  setText(document.querySelector("[data-branches-title]"),page.branches?.title||"Our work");
  const host=document.querySelector("[data-branches]");
  host.replaceChildren();
  const items=Array.isArray(page.branches?.items)?page.branches.items:[];
  items.forEach((entry,index)=>{
    if(!entry||(!entry.title&&!entry.body)) return;
    const card=document.createElement("article");
    card.className="nl-item";
    AddText(card,"div","AREA / "+String(index+1).padStart(2,"0"),"nl-item-kicker");
    const heading=document.createElement("h3");
    if(entry.href) AddLink(heading,entry.href,entry.title||"Explore"); else heading.textContent=entry.title||"";
    card.appendChild(heading);
    if(entry.body) AddText(card,"p",entry.body);
    host.appendChild(card);
  });
  document.querySelector("#work").hidden=!host.childElementCount;
  const note=document.querySelector("[data-branches-description]");
  note.textContent=items.length?"Explore the areas, projects, and services associated with this branch.":"";
}
function RenderContact(page,settings){
  const section=document.querySelector("#contact");
  const contact=page.contact?.enabled===true?page.contact:null;
  const services=page.services?.enabled===true?page.services:null;
  const visible=contact||services;
  if(!visible){section.hidden=true;return;}
  const email=String(settings.brand?.email||"").trim();
  const links=[...(Array.isArray(services?.links)?services.links:[]),...(Array.isArray(contact?.links)?contact.links:[])]
    .filter(item=>item&&typeof item.href==="string"&&item.href.trim()&&item.label);
  const actions=document.querySelector("[data-contact-actions]");
  actions.replaceChildren();
  links.forEach(item=>AddLink(actions,item.href.trim(),item.label+" ↗","nl-button"));
  if(contact?.showEmail===true&&email) AddLink(actions,"mailto:"+email,"Contact "+(settings.branchId||"us")+" ↗","nl-button");
  const copy=Nonempty([...(contact?.body||[]),...(services?.body||[])]);
  if(!copy.length&&!actions.childElementCount){section.hidden=true;return;}
  setText(document.querySelector("[data-contact-eyebrow]"),services?"PROJECT INQUIRIES":"CONTACT");
  setText(document.querySelector("[data-contact-title]"),services?.headline||contact?.headline||services?.title||contact?.title||"Get in touch.");
  setText(document.querySelector("[data-contact-description]"),copy[0]||"");
  section.hidden=false;
}
async function Main(){
  await loadHeaderFooter();
  const {branch,settings}=await HF_main();
  const page=await loadBranch(branch,"Index")||{};
  ApplyNewLookTheme(settings);
  RenderHero(page,settings);
  RenderAbout(page,settings);
  RenderItems(page);
  RenderContact(page,settings);
  const hash=location.hash;
  if(hash&&/^#[a-zA-Z][\w-]*$/.test(hash))document.querySelector(hash)?.scrollIntoView({block:"start"});
}
Main().catch(error=>window.SiteErrors.Handle(error));
