# Music Stats (Eclipse)

Music's JSON-driven annual statistics page is implemented locally, like its
Albums, Story and Production pages. Each year is loaded independently; no other
years' data or images are fetched by the renderer.

## Directory layout

    Music/Stats/
        index.html
        index_.html
        README.md
        Assets/
            Stats.css
            Stats.js
            Stats.json
        2026/
            Stats.json
            images...
        2027/
            Stats.json
            images...

Use /Music/Stats/?year=2026 to link to a particular year. The page ensures
branch=music for the shared header and footer. index_.html redirects back to
the Stats page while preserving the requested four-digit year and fragment.

## Page Stats.json

- title: browser tab title (the selected year's title is prepended).
- description: metadata description.
- colors: page-specific color overrides; all are optional.
- hero: headline (required unless title is supplied), eyebrow, body (paragraph
  array), optional image object and buttons array.
- labels: year, viewImage, close, original, actualSize, fitImage, empty.
- years: array of four-digit years, as numbers or strings. The selector sorts
  them newest first and removes duplicates.
- defaultYear: "latest" (default), or one of the listed years. An invalid or
  unlisted requested year falls back to the configured default.

GitHub Pages does not require an API or directory enumeration: add a year to
the explicit list after making the new folder and its Stats.json.

## Annual Stats.json

- year: optional matching four-digit year.
- title: year heading (defaults to the selected year).
- period: optional source or reporting period.
- intro: optional array of paragraphs.
- sections: ordered array of sections with id, title, theme (plain/gradient,
  optional; defaults to alternating gradients and plain), enabled (false hides
  the section), and blocks. Empty sections are omitted.

Images and relative links in the annual JSON are resolved from that year's
folder. Hero assets resolve from the Stats/Assets folder. Root-relative URLs
work across the site, and URLs beginning with # link to a section on that page.

Rich text supports [linked words](/Music/Albums/), **bold**, and *italic*.
HTML is not interpreted. Encode spaces/parentheses in inline link destinations;
image src values may use filenames with spaces.

### Block types

| Type | Fields |
| --- | --- |
| paragraph | text |
| heading | text, level (3 or 4) |
| image | src, alt, title, caption, align, width, display, label |
| gallery | items (image objects) |
| stats | items ({label, value, note}) |
| breakdown | items ({label, value, percentage, color}) |
| table | columns (strings), rows (arrays of strings/numbers), optional caption |
| list | items (rich-text strings), ordered |
| buttons | items ({label, href, type: button or link}) |

All blocks can be disabled with enabled: false. Stats, breakdown, and gallery
items also support enabled: false. A statistic may have a number or display
string for its value (e.g. 111 or "2.57K"). Breakdown percentages must be numbers
between 0 and 100; display percentages and values are kept as reported.

For inline images use align left/right/center/full, and optionally a percentage
width (20–100%; floats are limited to 65% of the article width). Place a left or
right image before paragraphs to wrap text around it. Mobile layouts stack the
images. An image with display: "link" renders a button rather than an inline
preview, useful for very tall or duplicate source screenshots. Its label is
optional. All images open a larger viewer when clicked. The viewer also supports
actual-size scrolling and opening the original image file.

## Colors

The funding pages' shared color keys are reused where practical. The Stats
page can be tweaked independently; missing keys inherit the branch settings
or the related page color. The site header and footer remain controlled by
the branch Settings.json.

| Key | Controls |
| --- | --- |
| bg | Page and plain section background |
| heroBg | Hero background |
| text | Main headings |
| muted | Body text |
| eyebrowColor | Hero eyebrow |
| linkColor | Text links |
| focusColor | Keyboard focus outlines |
| border | Dividers and borders |
| card | Statistic card background |
| statValueColor | Statistic values |
| statLabelColor | Statistic labels |
| statNoteColor | Statistic notes and period |
| buttonBg | Button background |
| buttonText | Button text |
| yearBarBg | Year navigation background |
| yearHeadingColor | Selected year heading |
| yearBg | Selector background |
| yearText | Selector text |
| yearLabelColor | Selector label |
| sectionGradientStart | First gradient color |
| sectionGradientEnd | Second gradient color |
| sectionGradientDirection | LB-RT, LT-RB, LR, TB |
| barTrack | Unfilled part of breakdown bars |
| barFill | Default bar fill, when the annual item has no color |
| barLabelColor | Breakdown labels |
| barValueColor | Breakdown values and percentages |
| tableHeaderBg | Table heading background |
| tableHeaderText | Table heading text |
| tableRowBg | Table cell background |
| tableText | Table cell text |
| imageCaptionColor | Figure captions |
| lightboxBg | Image viewer panel |
| lightboxText | Image viewer text |
| lightboxBackdrop | Image viewer backdrop |
| lightboxImageBg | Viewer image area |

Only Assets/Stats.json and the corresponding yearly data JSON files need editing for
future annual updates.
