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
  const actions=document.querySelector("[data-hero-actions]");
  actions.replaceChildren();
  // Current format: hero.buttons = [{label, href, type:"button"|"link"}].
  // Legacy pages without the key keep the previous two default actions.
  const configured=page.hero?.buttons;
  const legacyProject=(settings.nav?.items||[]).find(item=>item?.href&&/projects|work|showcase/i.test(item.label||""));
  const buttons=Array.isArray(configured)?configured:[
    ...(legacyProject?[{label:"Explore our work ↗",href:legacyProject.href,type:"button"}]:[]),
    {label:"About this branch →",href:"#about",type:"link"}
  ];
  for(const button of buttons){
    if(typeof button?.href!=="string"||!button.href.trim()||typeof button.label!=="string"||!button.label.trim())continue;
    const type=String(button.type||"button").toLowerCase();
    const style=(type==="link"||type==="text")?"nl-text-link":"nl-button";
    AddLink(actions,button.href.trim(),button.label.trim(),style);
  }
}
// Top-level sections between hero and contact are data-driven and ordered
// exactly as they appear in each branch's Index.json.
function SectionID(key,index){
  const slug=String(key).toLowerCase().replace(/[^a-z0-9_-]+/g,"-").replace(/^-+|-+$/g,"");
  return slug||"section-"+String(index+1);
}
function HasContent(value){
  return typeof value==="string"?Boolean(value.trim()):Boolean(value);
}
function RenderSectionContents(section,host){
  const body=Nonempty(section.body);
  const items=Array.isArray(section.items)?section.items.filter(entry=>entry&&typeof entry==="object"):[];

  if(items.length){
    host.className="nl-item-grid";
    for(const [index,entry] of items.entries()){
      if(!HasContent(entry.title)&&!HasContent(entry.name)&&!HasContent(entry.body)&&!HasContent(entry.note)&&!HasContent(entry.icon))continue;
      const card=document.createElement("article");
      card.className="nl-item";
      AddText(card,"div",String(entry.label||"AREA / "+String(index+1).padStart(2,"0")),"nl-item-kicker");
      if(entry.icon){
        const icon=document.createElement("img");
        icon.className="nl-item-icon";
        icon.src=entry.icon;
        icon.alt=entry.title||entry.name||"";
        card.appendChild(icon);
      }
      if(entry.title||entry.name){
        const heading=document.createElement("h3");
        if(entry.href)AddLink(heading,entry.href,String(entry.title||entry.name));
        else heading.textContent=String(entry.title||entry.name);
        card.appendChild(heading);
      }
      if(HasContent(entry.body))AddText(card,"p",String(entry.body));
      if(HasContent(entry.note))AddText(card,"p",String(entry.note),"nl-item-note");
      host.appendChild(card);
    }
  }else{
    host.className="nl-editorial-details";
    for(const [index,paragraph] of body.entries()){
      const detail=document.createElement("article");
      detail.className="nl-detail";
      AddText(detail,"div","DETAIL / "+String(index+1).padStart(2,"0"),"nl-detail-kicker");
      AddText(detail,"p",paragraph);
      host.appendChild(detail);
    }
  }
  // Sections can contain both an intro/body and an item collection.
  if(items.length&&body.length){
    const intro=document.createElement("div");
    intro.className="nl-section-body";
    body.forEach(paragraph=>AddText(intro,"p",paragraph));
    host.prepend(intro);
  }
  return host.childElementCount>0;
}
function RenderMiddleSections(page,settings){
  const container=document.querySelector("[data-dynamic-sections]");
  container.replaceChildren();
  const reserved=new Set(["hero","contact","services"]);
  const usedIDs=new Set(["contact","work"]);
  let visibleIndex=0;
  for(const [key,section] of Object.entries(page)){
    if(reserved.has(key.toLowerCase())||!section||typeof section!=="object"||Array.isArray(section)||section.enabled===false)continue;
    if(!Array.isArray(section.body)&&!Array.isArray(section.items))continue;
    const host=document.createElement("div");
    if(!RenderSectionContents(section,host))continue;
    const wrapper=document.createElement("section");
    wrapper.className="nl-section "+(visibleIndex%2===0?"nl-section-tinted":"nl-section-black");
    let id=SectionID(key,visibleIndex);
    if(usedIDs.has(id))id+="-"+String(visibleIndex+1);
    usedIDs.add(id);
    wrapper.id=id;
    wrapper.setAttribute("aria-label",String(section.title||key));
    const shell=document.createElement("div");
    shell.className="nl-shell nl-editorial-layout";
    const intro=document.createElement("div");
    intro.className="nl-section-intro";
    AddText(intro,"p",String(section.eyebrow||key+" / "+(settings.branchId||"THEMADHOOD")),"nl-eyebrow");
    AddText(intro,"h2",String(section.title||key));
    if(HasContent(section.description))AddText(intro,"p",String(section.description),"nl-intro-note");
    shell.append(intro,host);
    wrapper.appendChild(shell);
    container.appendChild(wrapper);
    visibleIndex++;
  }
}
async function CopyEmailAddress(email,status){
  let copied=false;
  try{
    if(navigator.clipboard?.writeText){
      await navigator.clipboard.writeText(email);
      copied=true;
    }
  }catch(error){console.warn("Clipboard API unavailable",error);}
  if(!copied){
    const field=document.createElement("textarea");
    field.value=email;
    field.setAttribute("readonly","");
    field.style.cssText="position:fixed;left:-9999px;top:0;opacity:0";
    document.body.appendChild(field);
    field.select();
    try{copied=document.execCommand("copy");}
    catch(error){console.warn("Clipboard fallback unavailable",error);}
    field.remove();
  }
  status.textContent=copied?"Email address copied! Paste it into your email app.":"Unable to copy automatically. Select the email address shown above to copy it.";
}
function AddEmailActions(actions,email,contact,settings){
  const group=document.createElement("div");
  group.className="nl-email-actions";
  const address=AddText(group,"span",email,"nl-email-address");
  address.title="Email address";
  AddLink(group,"mailto:"+email,contact?.emailLabel||"Open email app ↗","nl-button");
  const copy=document.createElement("button");
  copy.type="button";
  copy.className="nl-button nl-copy-email";
  copy.textContent="Copy email";
  const status=AddText(group,"span","","nl-email-status");
  status.setAttribute("role","status");
  status.setAttribute("aria-live","polite");
  copy.addEventListener("click",()=>{void CopyEmailAddress(email,status);});
  group.insertBefore(copy,status);
  actions.appendChild(group);
}
function RenderContact(page,settings){
  const section=document.querySelector("#contact");
  const contact=page.contact?.enabled===true?page.contact:null;
  const services=page.services?.enabled===true?page.services:null;
  if(!contact&&!services){section.hidden=true;return;}

  // Unified format: everything lives in contact. Legacy format merges
  // contact + services, preferring the historical services headline.
  const unified=Boolean(contact&&!services);
  const primary=unified?contact:(services||contact);
  const email=String(settings.brand?.email||"").trim();
  const actions=document.querySelector("[data-contact-actions]");
  actions.replaceChildren();
  const links=[...(Array.isArray(primary?.links)?primary.links:[]),
    ...(!unified&&primary!==contact&&Array.isArray(contact?.links)?contact.links:[])];
  for(const item of links){
    if(typeof item?.href!=="string"||!item.href.trim()||typeof item.label!=="string"||!item.label.trim())continue;
    const type=String(item.type||"button").toLowerCase();
    AddLink(actions,item.href.trim(),item.label.trim()+(item.arrow===false?"":" ↗"),
      type==="link"||type==="text"?"nl-text-link":"nl-button");
  }
  if(contact?.showEmail===true&&email){
    AddEmailActions(actions,email,contact,settings);
  }
  const copy=unified?Nonempty(contact.body):Nonempty([...(contact?.body||[]),...(services?.body||[])]);
  if(!copy.length&&!actions.childElementCount){section.hidden=true;return;}
  setText(document.querySelector("[data-contact-eyebrow]"),primary?.eyebrow||(services?"PROJECT INQUIRIES":"CONTACT"));
  setText(document.querySelector("[data-contact-title]"),primary?.headline||primary?.title||"Get in touch.");
  setText(document.querySelector("[data-contact-description]"),copy.join(" "));
  section.hidden=false;
}
async function Main(){
  await loadHeaderFooter();
  const {branch,settings}=await HF_main();
  const page=await loadBranch(branch,"Index")||{};
  ApplyNewLookTheme(settings);
  RenderHero(page,settings);
  RenderMiddleSections(page,settings);
  RenderContact(page,settings);
  const hash=location.hash;
  if(hash&&/^#[a-zA-Z][\w-]*$/.test(hash))document.querySelector(hash)?.scrollIntoView({block:"start"});
}
Main().catch(error=>window.SiteErrors.Handle(error));
