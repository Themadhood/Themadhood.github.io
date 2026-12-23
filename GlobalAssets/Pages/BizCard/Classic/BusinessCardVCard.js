// vCard generation for the shared Classic business-card template.
// Uses only brand.title, brand.email, brand.logo, and the branch home URL.
import { getBusinessCardURL } from "./BusinessCardQR.js";

function EscapeText(value){
    return String(value ?? "").replace(/\\/g, "\\\\").replace(/\r\n|\r|\n/g, "\\n")
        .replace(/,/g, "\\,").replace(/;/g, "\\;");
}

function GetHomeURL(branch){
    // Keep the same branch capitalization/validation as the existing card QR.
    return getBusinessCardURL(branch).replace(/\/BizCard\/?$/, "/");
}

function GetContact(settings, branch){
    const name = String(settings?.brand?.title || "").trim();
    const email = String(settings?.brand?.email || "").trim();
    if(!name) throw new Error("Missing brand.title for vCard");
    return {
        name,
        email,
        url: GetHomeURL(settings?.branchId || branch),
        logo: String(settings?.brand?.logo || "").trim()
    };
}

function FoldLine(line){
    const encoder = new TextEncoder();
    const out = [];
    let current = "";
    for(const char of line){
        const addition = encoder.encode(char).length;
        if(encoder.encode(current).length + addition > 75){
            out.push(current);
            current = " " + char;
        }else{
            current += char;
        }
    }
    out.push(current);
    return out.join("\r\n");
}

function BuildVCard(contact, photo = null){
    const lines = [
        "BEGIN:VCARD", "VERSION:3.0",
        "FN:" + EscapeText(contact.name),
        "N:;;;;",
        "URL:" + contact.url
    ];
    if(contact.email) lines.push("EMAIL;TYPE=WORK:" + EscapeText(contact.email));
    if(photo) lines.push("PHOTO;ENCODING=b;TYPE=" + photo.type + ":" + photo.base64);
    lines.push("END:VCARD");
    return lines.map(FoldLine).join("\r\n") + "\r\n";
}

async function GetPhoto(url){
    if(!url) return null;
    try{
        const resolved = new URL(url, window.location.href);
        if(resolved.origin !== window.location.origin || !["http:", "https:"].includes(resolved.protocol)) return null;
        const response = await fetch(resolved.href, {cache:"force-cache"});
        if(!response.ok) return null;
        const blob = await response.blob();
        const type = blob.type.toLowerCase();
        if(!["image/jpeg","image/png"].includes(type) || blob.size > 1024 * 1024) return null;
        // Contact-file image is optional; QR deliberately has no image payload.
        const bytes = new Uint8Array(await blob.arrayBuffer());
        let binary = "";
        for(const byte of bytes) binary += String.fromCharCode(byte);
        return { type: type === "image/png" ? "PNG" : "JPEG", base64: btoa(binary) };
    }catch(error){
        console.warn("Could not include contact image", error);
        return null;
    }
}

function ContactFilename(name){
    return (name.normalize("NFKD").replace(/[^A-Za-z0-9_-]+/g,"_").replace(/^_+|_+$/g,"") || "Contact") + ".vcf";
}

export async function renderCardVCard(branch, settings){
    const wrap = document.querySelector("[data-card-vcard]");
    const download = document.querySelector("[data-card-vcard-download]");
    if(!wrap || !download) return;

    const contact = GetContact(settings, branch);
    const qrData = BuildVCard(contact);
    const accent = settings?.brand?.colors?.accent || "#ffffff";
    const configuredBackground = settings?.brand?.colors?.qrBackground;
    const background = typeof configuredBackground === "string" && /^#[0-9a-f]{3}(?:[0-9a-f]{3})?$/i.test(configuredBackground) ? configuredBackground : "#ffffff";
    // Match the website QR background and accent settings.
    wrap.style.setProperty("--qr-accent", /^#[0-9a-f]{3}(?:[0-9a-f]{3})?$/i.test(accent) ? accent : "#ffffff");
    wrap.style.setProperty("--qr-background", background);

    try{
        const module = await import("/GlobalAssets/JS/vendor/qrcode.min.js");
        const qr = module.default || module;
        const svg = qr.generateSVG(qrData,{ecclevel:"M",margin:4,color:"#000000",background});
        svg.setAttribute("role","img");
        svg.setAttribute("aria-label", "QR code for saving " + contact.name + " as a contact");
        svg.setAttribute("width","220");
        svg.setAttribute("height","220");
        wrap.replaceChildren(svg);
    }catch(error){
        console.error("Unable to generate vCard QR code",error);
        const message = document.createElement("p");
        message.textContent = "Contact QR unavailable. Use Save Contact below.";
        wrap.replaceChildren(message);
    }

    download.addEventListener("click", async event => {
        event.preventDefault();
        const photo = await GetPhoto(contact.logo);
        const text = BuildVCard(contact, photo);
        const blob = new Blob([text],{type:"text/vcard;charset=utf-8"});
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = ContactFilename(contact.name);
        document.body.appendChild(link);
        link.click();
        link.remove();
        // Allow the browser to capture the file before revoking its URL.
        setTimeout(() => URL.revokeObjectURL(url), 15000);
    });
}
