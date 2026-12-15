/**
 * Links / Eclipse — full-width directory design.
 *
 * Uses the same Links.json format and external-branch merging rules as Classic.
 * Only the presentation differs: alternating editorial sections, clean link
 * rows and responsive columns instead of Classic's nested cards.
 *
 * Branch colors are provided by HeaderFooter.js from Settings.json.
 */
import { loadHeaderFooter, HF_main } from "/GlobalAssets/HeaderFooter/Classic/HeaderFooter.js";
import { loadBranch } from "/GlobalAssets/JS/OpenJsons.js";

// Set gradients using the same branch keys as the Eclipse homepage.
function ApplyEclipseTheme(settings) {
    const colors = settings.brand?.colors || {};
    const root = document.documentElement;
    const directions = {
        "LB-RT": "45deg",
        "LT-RB": "135deg",
        "LR": "90deg",
        "TB": "180deg"
    };
    const direction = String(colors.sectionGradientDirection || "LB-RT").trim().toUpperCase();
    root.style.setProperty("--el-gradient-start", colors.sectionGradientStart || colors.card || "#171720");
    root.style.setProperty("--el-gradient-end", colors.sectionGradientEnd || colors.bg || "#000000");
    root.style.setProperty("--el-gradient-angle", directions[direction] || directions["LB-RT"]);
    root.style.setProperty("--el-foreground", colors.linkColor || colors.text || "#f5f5f5");
    root.style.setProperty("--el-accent", colors.text || "#f1f1f3");
}

// Preserve Classic's alphabetical link sorting, with Coming Soon entries last.
function SortLinks(links) {
    return [...(Array.isArray(links) ? links : [])].sort((a, b) => {
        const nameA = normalizeText(a?.label).toLowerCase();
        const nameB = normalizeText(b?.label).toLowerCase();
        const aComingSoon = nameA.includes("coming soon");
        const bComingSoon = nameB.includes("coming soon");
        if (aComingSoon !== bComingSoon) return aComingSoon ? 1 : -1;
        return nameA.localeCompare(nameB);
    });
}

function RenderLink(item) {
    const label = normalizeText(item?.label);
    if (!label) return null;

    const isComingSoon = label.toLowerCase().includes("coming soon");
    const href = normalizeText(item?.href);
    const available = !isComingSoon && Boolean(href);

    const row = document.createElement(available ? "a" : "div");
    row.className = "el-link" + (available ? "" : " el-link-unavailable");

    if (available) {
        row.href = href;
        if (/^https?:\/\//i.test(href)) {
            row.target = "_blank";
            row.rel = "noopener noreferrer";
        }
    }

    const name = document.createElement("span");
    name.className = "el-link-name";
    name.textContent = label;
    row.appendChild(name);

    const icon = document.createElement("span");
    icon.className = "el-link-arrow";
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = available ? "↗" : "—";
    row.appendChild(icon);
    return row;
}

// Every JSON section becomes one full-width region in the original section order.
function renderLinks(linksData) {
    const page = linksData || {};
    const host = document.querySelector("[data-links-sections]");
    if (!host) return;
    host.replaceChildren();

    const title = normalizeText(page.title) || "Find us across the network.";
    const description = page.body || page.description ||
        "Social platforms, resources, and destinations connected to the Themadhood network.";
    const titleNode = document.querySelector("[data-links-title]");
    const introNode = document.querySelector("[data-links-intro]");
    if (titleNode) titleNode.textContent = title;
    if (introNode) {
        introNode.replaceChildren();
        const lines = Array.isArray(description) ? description : [description];
        for (const line of lines) {
            if (!String(line || "").trim()) continue;
            const paragraph = document.createElement("p");
            paragraph.textContent = String(line);
            introNode.appendChild(paragraph);
        }
    }

    let visibleSection = 0;
    for (const sec of (Array.isArray(page.sections) ? page.sections : [])) {
        if (!sec || typeof sec !== "object") continue;
        const links = SortLinks(sec.links);
        if (!links.length) continue;

        const section = document.createElement("section");
        section.className = "el-section " + (
            visibleSection % 2 === 0 ? "el-section-gradient" : "el-section-plain"
        );
        const shell = document.createElement("div");
        shell.className = "el-shell";

        const heading = document.createElement("div");
        heading.className = "el-section-heading";
        const label = document.createElement("p");
        label.className = "el-section-index";
        label.textContent = String(visibleSection + 1).padStart(2, "0") + " / " + String(sec.title || "Links").toUpperCase();
        heading.appendChild(label);
        if (sec.description) {
            const descriptionNode = document.createElement("p");
            descriptionNode.className = "el-section-description";
            descriptionNode.textContent = String(sec.description);
            heading.appendChild(descriptionNode);
        }
        shell.appendChild(heading);

        const grid = document.createElement("div");
        grid.className = "el-links-grid";
        for (const item of links) {
            const element = RenderLink(item);
            if (element) grid.appendChild(element);
        }
        if (!grid.childElementCount) continue;

        shell.appendChild(grid);
        section.appendChild(shell);
        host.appendChild(section);
        visibleSection++;
    }

    const empty = document.querySelector("[data-links-empty]");
    if (empty) empty.hidden = visibleSection !== 0;
}

// The merging/filtering logic below matches Classic to preserve existing data.
const normalizeText = (value) => String(value || "").trim();

const isBranchLink = (href, branchName) => {
	const cleanHref = normalizeText(href);
	return cleanHref.includes(`.html?branch=${branchName}`);
};

async function mergeExternalSections(linksData, currentBranch) {
  const page = linksData || {};


  const hasDuplicateLink = (links, candidateLink) => {
    const candidateLabel = normalizeText(candidateLink?.label);
    const candidateHref = normalizeText(candidateLink?.href);

    return links.some((existingLink) => {
      const existingLabel = normalizeText(existingLink?.label);
      const existingHref = normalizeText(existingLink?.href);

      return (
        existingLabel === candidateLabel &&
        existingHref === candidateHref
      );
    });
  };

  //Ensure sections exists so we can append safely
  if (!Array.isArray(page.sections)) {
    page.sections = [];
  }

  //If no external list, just return original page
  if (!Array.isArray(page.external) || page.external.length === 0) {
    return page;
  }

	const externalResults = await Promise.all(
		page.external.map(async (ext) => {
			const branchName = ext?.branch;
			const wantedSections = Array.isArray(ext?.sections) ? ext.sections : [];

			if(!branchName || wantedSections.length === 0){
				return null;
			}

			try{
				const externalLinksData = await loadBranch(branchName, "Links");
				const externalSections = Array.isArray(externalLinksData?.sections)
					? externalLinksData.sections
					: [];

				return {
					branchName,
					wantedSections,
					externalSections
				};
			}catch(err){
				console.warn(`Failed to load external branch "${branchName}" Links.json`, err);
				return null;
			}
		})
	);

	for(const result of externalResults){
		if(!result){
			continue;
		}

		const { branchName, wantedSections, externalSections } = result;

		for(const sectionName of wantedSections){
			const matchedSection = externalSections.find(
				(sec) => sec?.title === sectionName
			);

			if(!matchedSection){
				continue;
			}

			const existingSection = page.sections.find(
				(sec) => sec?.title === sectionName
			);

			if(existingSection){
				if(!Array.isArray(existingSection.links)){
					existingSection.links = [];
				}

				for(const link of (matchedSection.links || [])){
					if(isBranchLink(link?.href, branchName)){
						continue;
					}

					if(hasDuplicateLink(existingSection.links, link)){
						continue;
					}

					existingSection.links.push(structuredClone(link));
				}
			}else{
				const filteredLinks = [];

				for(const link of (matchedSection.links || [])){
					if(isBranchLink(link?.href, branchName)){
						continue;
					}

					if(hasDuplicateLink(filteredLinks, link)){
						continue;
					}

					filteredLinks.push(structuredClone(link));
				}

				if(filteredLinks.length > 0){
					page.sections.push({
						...structuredClone(matchedSection),
						links: filteredLinks
					});
				}
			}
		}
	}

  return page;
}


async function main() {
	await loadHeaderFooter();
	const { branch, settings } = await HF_main();
    ApplyEclipseTheme(settings);

	let linksData = await loadBranch(branch, "Links");

	//Load and merge any external sections before rendering
	linksData = await mergeExternalSections(linksData, branch);
	
	//Remove links in local sections that point to the current branch
	if(Array.isArray(linksData.sections)){
		for(const sec of linksData.sections){
			if(!Array.isArray(sec.links)) continue;

			sec.links = sec.links.filter(link=>{
				return !isBranchLink(link?.href, branch);
			});
		}
	}

	//Force "Other Business Links" section to the bottom
	if (Array.isArray(linksData.sections)) {
	  const index = linksData.sections.findIndex(
		(s) => s?.title === "Other Business Links"
	  );

	  if (index !== -1) {
		const [section] = linksData.sections.splice(index, 1);
		linksData.sections.push(section);
	  }
	}

	renderLinks(linksData);

	//If URL has a #hash (ex: #contact), scroll after dynamic render finishes
	if (window.location.hash) {
		const target = document.querySelector(window.location.hash);
		if (target) {
		  target.scrollIntoView({ behavior: "smooth", block: "start" });
		}
	}
}

main().catch(error => window.SiteErrors.Handle(error));
