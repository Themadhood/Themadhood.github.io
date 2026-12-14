(() => {
  let ready = false, settings = null, embedded = false, failed = false;
  const fatalPath = "/GlobalAssets/Pages/Error/Fatal.html";
  function Fatal(code) {
    if (failed) return;
    failed = true;
    const url = new URL(fatalPath, location.origin);
    url.searchParams.set("code", code || "SITE_INITIALIZATION_FAILED");
    url.searchParams.set("from", location.pathname + location.search + location.hash);
    location.replace(url.href);
  }
  function Ready(value, embed = false) {
    settings = value; embedded = embed; ready = true;
  }
  function Handle(error) {
    console.error(error);
    if (failed) return;
    if (!ready) { Fatal("SITE_INITIALIZATION_FAILED"); return; }
    try {
      const header = document.getElementById("shared-header");
      const footer = document.getElementById("shared-footer");
      if (!embedded && (!header?.childElementCount || !footer?.childElementCount)) {
        Fatal("SITE_INITIALIZATION_FAILED"); return;
      }
      const panel = document.createElement("main");
      panel.className = "site-error-panel";
      panel.setAttribute("role", "alert");
      panel.style.cssText = "box-sizing:border-box;width:min(760px,92%);margin:40px auto;padding:48px 24px;text-align:center;border:1px solid var(--border,#333);border-radius:18px;background:var(--card,#171720);color:var(--text,#fff);min-height:280px;";
      const title = document.createElement("h1"); title.textContent = "Page Failed to Load";
      const message = document.createElement("p"); message.textContent = "An unexpected error occurred while loading this page. Please try again or report the issue."; message.style.color = "var(--muted,#bbb)";
      const actions = document.createElement("div"); actions.style.cssText = "display:flex;flex-wrap:wrap;justify-content:center;gap:12px;margin:24px 0";
      function link(label, href) {
        const a = document.createElement("a"); a.textContent = label; a.href = href;
        a.style.cssText = "padding:10px 16px;border:1px solid var(--border,#555);border-radius:8px;color:var(--link-color,#fff);text-decoration:none";
        actions.append(a);
      }
      link("Try Again", location.href);
      link("Return Home", settings?.nav?.homePath || "/Pequot/");
      if (settings?.legal?.reportSiteError?.href) link("Report Error", settings.legal.reportSiteError.href);
      const code = document.createElement("small"); code.textContent = "Error Code: PAGE_LOAD_FAILED";
      panel.append(title,message,actions,code);
      for (const child of [...document.body.children]) {
        if (child !== header && child !== footer && child.tagName !== "SCRIPT") child.remove();
      }
      document.body.insertBefore(panel, footer || null);
      document.title = "Page Failed to Load";
      failed = true;
    } catch (err) { console.error(err); Fatal("ERROR_HANDLER_FAILED"); }
  }
  window.SiteErrors = { Ready, Handle, Fatal };
})();
