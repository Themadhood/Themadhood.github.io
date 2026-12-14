import {loadHeaderFooter, HF_main, setText} from "/GlobalAssets/HeaderFooter/Classic/HeaderFooter.js";
import {loadBranch} from "/GlobalAssets/JS/OpenJsons.js";

function AddText(parent,tag,text,className){
  const el=document.createElement(tag);
  if(className)el.className=className;
  el.textContent=text;
  parent.appendChild(el);
  return el;
}
function AddLink(parent,href,label,className){
  const a=document.createElement("a");
  if(className)a.className=className;
  a.href=href;
  a.textContent=label;
  if(/^https?:\/\//i.test(href)){a.target="_blank";a.rel="noopener noreferrer";}
  parent.appendChild(a);
  return a;
}
function RenderHero(page,settings){
  const bg=document.querySelector("[data-hero-bg]");
  if(bg&&settings.brand?.background)bg.style.backgroundImage=`url("${settings.brand.background}")`;
  const img=document.querySelector("[data-hero-headshot]");
  if(img){
    img.hidden=!settings.brand?.logo;
    if(settings.brand?.logo){img.src=settings.brand.logo;img.alt=(settings.brand.title||"Brand")+" logo";}
  }
  setText(document.querySelector("[data-hero-headline]"),page.hero?.headline||"");
  const body=document.querySelector("[data-hero-body]");
  body.replaceChildren();
  for(const p of (Array.isArray(page.hero?.body)?page.hero.body:[])){
    if(typeof p!=="string")continue;
    if(!p.trim()){const space=document.createElement("div");space.style.height="12px";body.appendChild(space);}
    else AddText(body,"p",p);
  }
}
function RenderSectionContent(config,body){
  const paragraphs=Array.isArray(config.body)?config.body.filter(p=>typeof p==="string"&&p.trim()):[];
  const items=Array.isArray(config.items)?config.items.filter(i=>i&&typeof i==="object"):[];
  for(const p of paragraphs)AddText(body,"p",p);
  if(items.length){
    const grid=document.createElement("div");
    grid.className="grid cols-3";
    for(const item of items){
      if(!item.title&&!item.name&&!item.body&&!item.icon&&!item.note)continue;
      const card=document.createElement("div");
      card.className="card branch-item";
      if(typeof item.icon==="string"&&item.icon.trim()){
        const icon=document.createElement("img");
        icon.src=item.icon;icon.alt=item.title||item.name||"";
        card.appendChild(icon);
      }
      const content=document.createElement("div");
      if(item.title||item.name){
        const h=document.createElement("h3");
        if(item.href)AddLink(h,item.href,item.title||item.name);
        else h.textContent=item.title||item.name;
        content.appendChild(h);
      }
      if(item.body)AddText(content,"p",String(item.body));
      if(item.note)AddText(content,"div",String(item.note),"badge");
      card.appendChild(content);grid.appendChild(card);
    }
    if(grid.childElementCount)body.appendChild(grid);
  }
  return paragraphs.length>0||items.length>0&&body.querySelector(".branch-item")!==null;
}
function RenderMiddleSections(page){
  const target=document.querySelector("[data-dynamic-sections]");
  target.replaceChildren();
  const skip=new Set(["hero","contact","services"]);
  const usedIDs=new Set(["contact"]);
  let number=0;
  for(const [key,config] of Object.entries(page)){
    if(skip.has(key.toLowerCase())||!config||typeof config!=="object"||Array.isArray(config)||config.enabled===false)continue;
    if(!Array.isArray(config.body)&&!Array.isArray(config.items))continue;
    const wrap=document.createElement("div");
    wrap.className="grid classic-dynamic-section";
    const card=document.createElement("section");
    card.className="card";
    let id=key.toLowerCase().replace(/[^a-z0-9_-]+/g,"-").replace(/^-+|-+$/g,"")||"section-"+(number+1);
    if(usedIDs.has(id))id+="-"+(number+1);
    usedIDs.add(id);card.id=id;
    AddText(card,"h2",String(config.title||key));
    if(config.description)AddText(card,"p",String(config.description),"section-description");
    const body=document.createElement("div");
    body.className="classic-section-content";
    if(!RenderSectionContent(config,body))continue;
    card.appendChild(body);wrap.appendChild(card);target.appendChild(wrap);
    number++;
  }
}
function RenderContact(page,settings){
  const host=document.querySelector("#contact");
  host.replaceChildren();
  const email=String(settings.brand?.email||"").trim();
  for(const [key,config] of [["contact",page.contact],["services",page.services]]){
    if(config?.enabled!==true)continue;
    const section=document.createElement("div");
    const paragraphs=Array.isArray(config.body)?config.body.filter(p=>typeof p==="string"&&p.trim()):[];
    const links=(Array.isArray(config.links)?config.links:[]).filter(l=>typeof l?.href==="string"&&l.href.trim()&&l.label);
    const showEmail=key==="contact"&&config.showEmail===true&&email;
    if(!paragraphs.length&&!links.length&&!showEmail)continue;
    if(config.title)AddText(section,"h2",String(config.title));
    for(const p of paragraphs)AddText(section,"p",p);
    const actions=document.createElement("div");
    actions.className="contact-actions";
    if(showEmail)AddLink(actions,"mailto:"+email,email);
    for(const link of links)AddLink(actions,link.href.trim(),link.label,"contact-button");
    if(actions.childElementCount)section.appendChild(actions);
    host.appendChild(section);
  }
  host.hidden=!host.childElementCount;
}
async function Main(){
  await loadHeaderFooter();
  const {branch,settings}=await HF_main();
  const data=await loadBranch(branch,"Index")||{};
  RenderHero(data,settings);
  RenderMiddleSections(data);
  RenderContact(data,settings);
  if(location.hash&&/^#[a-zA-Z][\w-]*$/.test(location.hash)){
    document.querySelector(location.hash)?.scrollIntoView({behavior:"smooth",block:"start"});
  }
}
Main().catch(error=>window.SiteErrors.Handle(error));
