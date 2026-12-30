# Eclipse Funding Page

The shared template is loaded by each branch's `Fund/index.html` redirect. The
`branch` query parameter selects the branch's existing Settings.json and its
new `/<Branch>/Fund/Fund.json`. No funding page content is required in
Assets/JSONs.

`Pequot/Fund/` is the first working example. Its `index_.html` redirects back
to the local branch's Fund redirect to support direct-link chains.

## Fund.json

- `title`: browser tab title.
- `description`: page metadata description.
- `hero`: required `headline`; optional `eyebrow`, `body` (paragraph array),
  `image` (image object), and `buttons` (button array).
- `sections`: ordered array. Each section may include `id` (unique anchor),
  `title`, `enabled` (false hides it), and `blocks` (ordered array).

Rich text supports `[linked words](/Codes/)`, `**bold**`, and `*italic*`.
Use URL-encoded spaces/parentheses in inline link destinations. HTML is not
interpreted. Relative links and images resolve from the branch's Fund folder;
root-relative URLs work throughout the site. `#section-id` scrolls within
the current page.

## Block types

| Type | Fields |
| --- | --- |
| paragraph | text |
| heading | text, level (3 or 4) |
| image | src, alt, caption, align (left/right/center/full), width (percentage, optional) |
| list | items (rich-text strings), ordered (optional) |
| buttons | items (button objects) |
| platforms | items (platform objects) |
| goals | items (goal objects) |

Place an image block before the paragraphs you want to wrap around it. Left
and right images float on desktop and stack above their text on small screens.
An image caption is optional. Width is clamped to 20–100%; floats are limited
to 65% of the article width.

Button objects: label, href, type (button or link).

Platform objects: title, body (paragraph array), href, buttonText, optional logo.

Goal objects: title, description, target (number), optional raised (number),
currency (ISO currency code; defaults to USD), period, href, buttonText.
Progress is only shown when target and raised are both present and valid.

A block can be disabled with enabled: false. Sections and platforms are
displayed in JSON order; branch colors and shared header/footer come from
the current Settings.json.
