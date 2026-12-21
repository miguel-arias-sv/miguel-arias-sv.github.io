# Miguel Arias Rodas: portfolio

[![Checks](https://github.com/miguel-arias-sv/miguel-arias-sv.github.io/actions/workflows/checks.yml/badge.svg)](https://github.com/miguel-arias-sv/miguel-arias-sv.github.io/actions/workflows/checks.yml)
[![Website](https://img.shields.io/badge/open-the%20website-1f5f99)](https://miguel-arias-sv.github.io/)

The source of my one-page portfolio: who I am, the projects, my resume and how to reach me.
**Open it at <https://miguel-arias-sv.github.io/>, or in Spanish at <https://miguel-arias-sv.github.io/es/>.**

## Start here

| I want to | Go to | Needs |
| --- | --- | --- |
| **See the portfolio** | [miguel-arias-sv.github.io](https://miguel-arias-sv.github.io/) | A browser |
| **Leerlo en español** | [miguel-arias-sv.github.io/es/](https://miguel-arias-sv.github.io/es/) | Un navegador |
| **Download the resume** | [`files/Miguel-Arias-Rodas-Resume.pdf`](files/Miguel-Arias-Rodas-Resume.pdf) | Nothing |
| **See the projects' code** | The links on each project card, or [github.com/miguel-arias-sv](https://github.com/miguel-arias-sv) | Nothing |
| **Check the page** | `python tests/check_site.py` (also runs on every push, on Windows, macOS and Linux) | Python 3 |
| **Preview it on my computer** | `python -m http.server 8000`, then open http://localhost:8000 | Python 3 |

## How it is built

One page of plain HTML and CSS, in English ([`index.html`](index.html)) and Spanish ([`es/index.html`](es/index.html)),
with one style sheet ([`assets/style.css`](assets/style.css)), no framework, no build step, no web fonts, no trackers and
no cookies: nothing is loaded from other sites. It works on phones.

Two buttons in the top bar ([`assets/theme.js`](assets/theme.js)): one switches between dark (the default) and light, and
the choice stays in your browser; the other opens the same section in the other language.

To change the text, edit both pages: the checks compare them and fail if a section, link, picture or number is in only one.

| Folder | What it holds |
| --- | --- |
| [`assets/`](assets) | Styles, my drawn icon, the maple leaf, the social preview card, the project pictures and my photos (`assets/photos/`) |
| [`es/`](es) | The Spanish page |
| [`files/`](files) | The resume (PDF) |
| [`tests/`](tests) | The page checks: links and files exist, preview card, alt text, wording, no private data, both languages carry the same facts |
| [`tools/`](tools) | `make_images.py`, which made the pictures from my other projects' own images (Pillow) |

GitHub Pages publishes the `main` branch as it is.

## License

The code (HTML, CSS, Python) is under the [MIT License](LICENSE). The text, the resume and the pictures are
© Miguel Arias Rodas; the project pictures come from each project's repository.
The LinkedIn, GitHub, ORCID and Credly logos are trademarks of their owners and only mark the links to those sites; their
shapes come from [Simple Icons](https://simpleicons.org/).
