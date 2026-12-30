# Eclipse AI Usage Page

The shared AI template is selected by each branch's `AI-Usage/index.html` redirect.
The branch query parameter selects the existing Settings.json and the branch's
`/<Branch>/AI-Usage/AI-Usage.json`. `index_.html` points back to the local AI-Usage redirect.
Codes and Goods are the first examples. Goods may use this Eclipse template
without changing the Classic template used on its other pages.

## AI-Usage.json

- `title`: browser tab title.
- `description`: page metadata description.
- `colors`: optional page color overrides.
- `hero`: required `headline`; optional `eyebrow`, `body` (paragraph array),
  `image` (image object), and `buttons` (button array).
- `contents`: optional object with `title` and `enabled` (false hides it).
  Automatically links the visible sections that have both a valid ID and title.
- `sections`: ordered array; optional. Each section may include `id` (unique
  anchor), `title`, `enabled` (false hides it), and `blocks` (ordered array).

Short pages can use only the hero. Long pages can add sections and a contents
navigation. Empty sections and empty button groups are omitted.

Rich text supports `[linked words](/Codes/Projects)`, `**bold**`, and
`*italic*`. HTML is not interpreted. Root-relative URLs work throughout the
site. Relative links and images resolve from the branch's AI-Usage folder.
Fragment links such as `#my-approach` scroll to their section.

## Colors

All fields are optional. Missing values inherit the branch's Settings.json
where applicable. The shared header and footer remain controlled by Settings.json.

| Key | Controls |
| --- | --- |
| bg | Page and plain section background |
| heroBg | Hero background |
| text | Headings and primary foreground |
| muted | Body paragraphs, captions and secondary text |
| eyebrowColor | Hero eyebrow label (defaults to muted) |
| linkColor | Inline and text links, contents links, focus outlines |
| border | Section dividers, image and button borders |
| buttonBg | Button background |
| buttonText | Button text |
| contentsBg | Contents navigation background (defaults to bg) |
| contentsText | Contents heading (defaults to text) |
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

Place an image block before paragraphs to wrap text around it. Left and right
images float on desktop and stack above text on small screens. Width is clamped
to 20–100%; floats are limited to 65% of the article width.

Button objects: label, href, type (button or link).

Any block may be hidden with enabled: false.
