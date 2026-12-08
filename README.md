# Anatomy of a Grid

An interactive atlas and learning resource on how electricity grids work, from flipping a switch to the
European system and the models (PyPSA, PyPSA-Eur) that represent it. Same spirit as *Anatomy of an Aircraft*:
clickable cutaways, layered explanations (Simple, Engineer, Model), installable offline PWA, light stack.

## Run

```bash
npm install
npm run dev      # compile content, start Vite
npm run build    # compile content, type-check, build to dist/
npm run check    # only run the content rules
```

## Layout

```
content/              all text, as YAML with Markdown fields
  chapters.yaml       the learning path (12 chapters, positions on the space and time scales)
  ch01/chapter.yaml   chapter 1: intro, history note, the 12 stops with three layers each
  ch01/transformer.yaml  parts of the 3D transformer
  ch01/quiz.yaml      prediction questions
  glossary.yaml       terms with German equivalents
  sources.yaml        literature library with verification status
scripts/build-content.mjs   rule checker and compiler -> src/generated/content.json
src/                  TypeScript app (no framework): views/, ui/, style.css
public/               manifest, service worker, icons
```

## Writing content

- Markdown fields support `$inline$` and `$$display$$` maths (compiled to MathML, no runtime library),
  citations `[@key]` or `[@a; @b]`, and glossary links `[[term]]` or `[[term|label]]`.
- `[@derived]` marks a value computed in the text from cited inputs; `[@assume]` marks a value chosen for a
  worked example.

## House rules (enforced by the build)

1. No em dash or en dash anywhere.
2. Every sentence that states a number carries a citation in the same sentence. Names of the standard
   voltage levels (380 kV, 220 kV, 110 kV, 20 kV, 230/400 V) count as labels once introduced with a source.
3. Every citation key and glossary link resolves; every glossary term has a German equivalent; every stop
   has all three layers.

Each source records a `status`: `checked` (confirmed against the source text), `excerpt` (confirmed against a
quoted excerpt) or `to-check` (standard reference cited from knowledge, still to verify). The Sources page
shows the status and every place a source is cited.

## Deploy

`npm run build` writes a self-contained static site to `dist/` with relative paths, so it can be served from
any sub-path. The service worker precaches every built file, so the atlas works offline after one visit.
