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
- `colors`: funding-page color overrides (see below).
- `hero`: required `headline`; optional `eyebrow`, `body` (paragraph array),
  `image` (image object), and `buttons` (button array).
- `sections`: ordered array. Each section may include `id` (unique anchor),
  `title`, `enabled` (false hides it), and `blocks` (ordered array).

Rich text supports `[linked words](/Codes/)`, `**bold**`, and `*italic*`.
Use URL-encoded spaces/parentheses in inline link destinations. HTML is not
interpreted. Relative links and images resolve from the branch's Fund folder;
root-relative URLs work throughout the site. `#section-id` scrolls within
the current page.

## Colors

Each branch's Fund.json has its own `colors` object. All fields are optional;
omitted fields inherit the current branch's Settings.json colors (headings
default to the branch link color, and the hero background defaults to the
page background). Header and footer remain controlled by Settings.json.

| Key | Controls |
| --- | --- |
| bg | Page and plain section background |
| heroBg | Hero background |
| text | Main text, headings and goal amounts |
| muted | Body paragraphs, captions and secondary text |
| eyebrowColor | Hero eyebrow label (defaults to muted) |
| linkColor | Inline links, text links and focus outlines |
| card | Goal card background |
| border | Section dividers, card, image and button borders |
| accent | Progress bar accent |
| buttonBg | Button background |
| buttonText | Button text |
| sectionGradientStart | First gradient color |
| sectionGradientEnd | Second gradient color |
| sectionGradientDirection | LB-RT, LT-RB, LR or TB |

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
displayed in JSON order; funding colors are set in Fund.json, with defaults
and the shared header/footer theme from the current Settings.json.
