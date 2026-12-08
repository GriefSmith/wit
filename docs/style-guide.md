# Engine style

This guide is the source for the engine chrome. Page measure, opener, and scene break stay in the inherited style sheet. Control-specific behavior stays in the chrome specs.

## Files

- `frontend/src/tokens.css` — default palette, type metrics, and the alias block. Each `--pico-*` name points at one wit token.
- `frontend/src/index.css` — typeface, size, light, dark, accent, and named-background selectors, plus component rules. Theme selectors assign `--wit-*` names.
- `frontend/src/chrome.css` — element baseline for buttons, links, fields, articles, containers, focus, and a transparent `dialog`.
- `frontend/src/lib/witAppearance.ts` — settings. It sets `data-accent`, `data-typeface`, `data-size-bump`, `data-bg-theme`, and `data-hide-ui` on `<html>`.

Mantine styles BlockNote only. It is not a source of chrome color.

## Color

Paper is warm (`--wit-paper` `#f7f4eb`, ink `#252219`). Dark is matte charcoal (`--wit-dark-bg` `#1c1c1c`), not pure black.

Accents: Default, Pine, Mint, Cyan, Violet, Scarlet, Amber. Default is the absence of `data-accent`. A named accent sets `data-accent`.

Landscapes: Forest, Steppe, Mountain, Ocean, Dune, Wasteland. Each sets `data-bg-theme` and forces the dark scheme. System is the absence of `data-bg-theme` and follows the OS.

## Type

The editor face and the sidebar face are different. Presets are literary, document, and blog, via `data-typeface`. The unset preset is Atkinson Hyperlegible for the editor and IBM Plex Sans for the sidebar.

Size bump (`none`, `x1.15`, `x1.3`, `x1.5`) changes the editor body only. Chrome keeps its rem steps.

Code is JetBrains Mono (`--wit-font-code`).

## Chrome

- Radius is `2px` (`--wit-radius`).
- A disabled button stays at opacity `0.45`.
- Reload's fill and border are `#3d5688` on every background. Enabled hover is `#4a679c`. The label is `--wit-paper`.
- Save stays outlined on System. On a named background its fill is the dark accent.
- Focus rings on the existing chrome controls stay as those controls define them.

See [the chrome bar](superpowers/specs/2026-11-15-chrome-bar-design.md), [the chrome layout](superpowers/specs/2026-11-15-chrome-layout-design.md), and [the path and button fills](superpowers/specs/2026-11-15-chrome-path-and-button-fills-design.md).

## A new color

Add a `--wit-*` token. Put the default on `:root` in `tokens.css`. Put theme-specific values on the light or dark selector in `index.css`. If a component still reads a `--pico-*` name, add one alias in `tokens.css`: `--pico-…: var(--wit-…)`. A component rule does not introduce a raw color of its own. Reload's steel blue is the exception already named in the path spec, and it stays on that rule.
