import { loadBranch} from "/GlobalAssets/JS/OpenJsons.js";


// set value functions
function qs(name){
	const url = new URL(window.location.href);
	return url.searchParams.get(name);
}


function setFaviconFromLogo(settings){
	const favicon = document.querySelector("[data-site-favicon]");
	const logo = settings.brand?.logo;

	if(favicon && logo){
		favicon.href = logo;
	}

}


function applyBranchColors(settings){
	const colors = settings.brand?.colors || {};

	const root = document.documentElement;
	root.style.setProperty("--brand-context-color", colors.brandContextColor || "#ffffff");

	if(colors.bg) root.style.setProperty("--bg", colors.bg);
	if(colors.text) root.style.setProperty("--text", colors.text);
	if(colors.muted) root.style.setProperty("--muted", colors.muted);
	if(colors.card) root.style.setProperty("--card", colors.card);
	if(colors.border) root.style.setProperty("--border", colors.border);
	if(colors.accent) root.style.setProperty("--accent", colors.accent);
	if(colors.accentSoft) root.style.setProperty("--accent-soft", colors.accentSoft);
	if(colors.topbarBg) root.style.setProperty("--topbar-bg", colors.topbarBg);
	if(colors.footerBg) root.style.setProperty("--footer-bg", colors.footerBg);
	if(colors.linkColor) root.style.setProperty("--link-color", colors.linkColor);
	if(colors.buttonBg) root.style.setProperty("--button-bg", colors.buttonBg);
	if(colors.buttonText) root.style.setProperty("--button-text", colors.buttonText);
	if(colors.heroOverlay) root.style.setProperty("--hero-overlay", colors.heroOverlay);
	if(colors.topbarText) root.style.setProperty("--topbar-text", colors.topbarText);
	if(colors.footerText) root.style.setProperty("--footer-text", colors.footerText);
}


export function setText(el, txt){ if(el) el.textContent = txt ?? ""; }



// navigation
function applyNavMode() {
	updateHeaderHeight();
}


function setupNavToggle() {
	const toggle = document.querySelector("[data-nav-toggle]");
	const nav = document.querySelector("[data-nav]");

	if (!toggle || !nav) return;

	function SetMenuOpen(isOpen) {
		nav.classList.toggle("is-open", isOpen);
		toggle.classList.toggle("is-open", isOpen);
		toggle.setAttribute("aria-expanded", String(isOpen));
	}

	toggle.addEventListener("click", () => {
		SetMenuOpen(!nav.classList.contains("is-open"));
	});

	// Close on any click other than the toggle, including menu links.
	document.addEventListener("click", (event) => {
		if (!toggle.contains(event.target)) SetMenuOpen(false);
	});

	document.addEventListener("keydown", (event) => {
		if (event.key === "Escape" && nav.classList.contains("is-open")) {
			SetMenuOpen(false);
			toggle.focus();
		}
	});

	window.addEventListener("resize", applyNavMode);
}


// render
function renderNav(settings){
	const brandLogo = document.querySelector("[data-brand-logo]");
	const brandName = document.querySelector("[data-brand-name]");
	const nav = document.querySelector("[data-nav]");

	RenderBrand(settings.brand || {}, brandLogo, brandName, document.querySelector("[data-brand-context]"));
	const brandHome = document.querySelector("[data-brand-home]");
	if (brandHome) {
		brandHome.href = settings.nav?.homePath || "index.html";
	}

	//navigation on right of header
	if(nav){
		nav.innerHTML = "";
		for(const item of (settings.nav?.items || [])){
			const a = document.createElement("a");
			a.href = item.href;
			a.textContent = item.label;
			nav.appendChild(a);
		}
	}
}



function renderLegalLink(element, legalSetting){
	if(!element) return;

	const href = legalSetting?.href || "";
	const label = legalSetting?.label || "";

	if(!href){
		element.hidden = true;
		element.removeAttribute("href");
		element.textContent = "";
		return;
	}

	element.href = href;
	element.textContent = label;
	element.hidden = false;

	// Published Google Docs and other external legal pages
	// open separately from the main site.
	if(/^https?:\/\//i.test(href)){
		element.target = "_blank";
		element.rel = "noopener noreferrer";
	}else{
		element.removeAttribute("target");
		element.removeAttribute("rel");
	}
}


function RenderBrand(brand,logo,title,context){
 if(logo){
  logo.hidden=!brand.logo;
  if(brand.logo){logo.src=brand.logo;logo.alt=brand.title||"Logo";}
  else logo.removeAttribute("src");
 }
 if(title){
  const name=String(brand.title||"").trim();
  const split=name.indexOf(" ");
  title.replaceChildren();
  const first=document.createElement("span");
  first.className="footer-brand-primary";
  first.textContent=split<0?name:name.slice(0,split);
  title.appendChild(first);
  if(split>=0){
   const second=document.createElement("span");
   second.className="footer-brand-secondary";
   second.textContent=name.slice(split+1).trim();
   title.appendChild(second);
  }
  title.hidden=!name;
 }
 if(context){context.textContent=brand.brandContext||"";context.hidden=!brand.brandContext;}
}

function renderFooter(settings){
 const brand=settings?.brand||{};
 const logo=document.querySelector("[data-footer-logo]");
 const title=document.querySelector("[data-footer-title]");
 const context=document.querySelector("[data-footer-brand-context]");
 RenderBrand(brand,logo,title,context);
 const brandHost=document.querySelector("[data-footer-brand]");
 if(brandHost)brandHost.hidden=!(brand.logo||brand.title||brand.brandContext);
 const nav=document.querySelector("[data-footer-nav]");
 if(nav){
  nav.replaceChildren();
  for(const item of (Array.isArray(settings?.nav?.items)?settings.nav.items:[])){
   if(!item?.label||!item?.href)continue;
   const a=document.createElement("a");a.href=item.href;a.textContent=item.label;nav.appendChild(a);
  }
  nav.hidden=!nav.childElementCount;
 }
 const legal=settings?.legal||{};
 renderLegalLink(document.querySelector("[data-footer-privacy]"),legal.privacyPolicy);
 renderLegalLink(document.querySelector("[data-footer-terms]"),legal.termsAndConditions);
 renderLegalLink(document.querySelector("[data-footer-error]"),legal.reportSiteError);
 renderLegalLink(document.querySelector("[data-footer-suggestion]"),legal.makeSuggestion);
 const legalHost=document.querySelector("[data-footer-legal]");
 if(legalHost)legalHost.hidden=![...legalHost.querySelectorAll("a")].some(a=>!a.hidden);
 const copy=document.querySelector("[data-footer-copy]");
 if(copy){copy.textContent=brand.copyright||"";copy.hidden=!brand.copyright;}
 const meta=document.querySelector("[data-footer-meta]");
 if(meta)meta.hidden=(!legalHost||legalHost.hidden)&&(!copy||copy.hidden);
}


//Header Height tracker so body starts under it not behind
function updateHeaderHeight() {
	const header = document.querySelector(".topbar");

	if (!header) {
		return;
	}

	document.documentElement.style.setProperty(
		"--header-height",
		`${header.offsetHeight}px`
	);
}


function watchHeaderHeight() {
	const header = document.querySelector(".topbar");

	if (!header) {
		return;
	}

	updateHeaderHeight();

	const resizeObserver = new ResizeObserver(() => {
		updateHeaderHeight();
	});

	resizeObserver.observe(header);

	window.addEventListener("resize", updateHeaderHeight);
}



export async function HF_main(){
	const branch = qs("branch") || "pequot";

	const settings = await loadBranch(branch,'Settings');

	document.title = settings.brand?.title
		? `${settings.brand?.title}`
		: document.title;

	const meta = document.querySelector('meta[name="description"]');

	if(meta && settings.site?.metaDescription){
		meta.setAttribute("Content", settings.site.metaDescription);
	}

	renderNav(settings);
	setupNavToggle();
	applyNavMode();
	renderFooter(settings);

	applyBranchColors(settings);
	setFaviconFromLogo(settings);

	window.SiteErrors?.Ready(settings);
	return {branch, settings};
}


const CLASSIC_TEMPLATE = "/GlobalAssets/HeaderFooter/Classic/HeaderFooter.html";

export async function loadHeaderFooter(){
    const headerHost = document.querySelector("#shared-header");
    const footerHost = document.querySelector("#shared-footer");

    if (!headerHost || !footerHost) {
        throw new Error("Page is missing shared-header or shared-footer.");
    }

    const response = await fetch(CLASSIC_TEMPLATE);
    if (!response.ok) {
        throw new Error(`Failed to load ${CLASSIC_TEMPLATE}: ${response.status}`);
    }

    const documentFragment = new DOMParser().parseFromString(
        await response.text(), "text/html"
    );

    const header = documentFragment.querySelector(".topbar");
    const footer = documentFragment.querySelector(".footer");
    if (!header || !footer) {
        throw new Error("Classic template is missing .topbar or .footer.");
    }

    headerHost.replaceChildren(header);
    footerHost.replaceChildren(footer);
    watchHeaderHeight();
}
