# Cats Lab website

The Cats Lab site reuses the layout and base styling of the RAIR template, not its roster, publications, projects, or lab descriptions. Actual Cats Lab records belong in `scripts/cats-content.mjs`.

With Node.js 20 or newer:

```sh
npm test
npm run dev
```

The local dev server runs at http://127.0.0.1:4174/ and rebuilds and reloads on source edits. Use `npm run build` for a static export.

The homepage builds semantic tableaux for formulas and inferences. Enter a formula or a comma-separated list of premises followed by `⊨` (or `|-`) and a conclusion. Prove runs the tableau live; Step applies one rule or marks a finished branch. Select a numbered line for its justification and source lines. The default 3D view uses RAIR’s scene and alternates the floor axis at each fork. It opens on the default example or tour. Select **2D** for the numbered tableau, which is also the fallback if WebGL is unavailable. Named challenges are in `src/cats/challenges.js`.

The tour starts automatically on a desktop homepage visit, respecting reduced motion and formula or challenge links. Elsewhere select **Tour** to browse 50 examples without repeating a stop before the next round. Each stop gives a short description, runs the tableau, and slowly orbits the result before advancing. Pause, Next, and Back allow manual exploration. Exiting restores your formula and tableau.

The challenge collection draws on [Schwarz’s modal logic course](https://www.umsu.de/logic2/), [Fitch’s knowability argument](https://academic.oup.com/book/12513/chapter-abstract/162171131), [the .2 and .3 principles discussed by Hamkins, Leibman, and Löwe](https://www.cambridge.org/core/services/aop-cambridge-core/content/view/B27885BC5F1D9860585F070B5DE1D53A/S1755020311000359a.pdf/settheoretic_multiverse.pdf), and [Priest’s Logic of Paradox](https://doi.org/10.1007/BF00258428).

- Classical logic, LP, and FDE support propositional formulas and Kripke frames for K, KD, T, KB, KTB, K4, K5, S4, and S5. In modal LP and FDE, the accessibility relation aggregates truth and falsity support separately.
- Basic relevance logic B uses Restall’s simplified Routley–Meyer frames, with an involutive star and a ternary relation. It does not use the modal frame selector.
- Analytic containment (AC) uses Ferguson’s nine-valued propositional matrix. A single outer arrow is shorthand for the first-degree containment query; nested arrows and modal operators are outside this mode.

The tableau accepts up to 12 distinct atoms. The current limits are 24 worlds per branch and 1,600 rule steps. An exhausted limit leaves the result inconclusive. An open branch produces a countermodel checked against the input; a proof requires all branches to close. In 3D, the tree grows upward from the grid and keeps its spacing as it grows. Use **Pan**, zoom, or **Fit** to move between local details and the full tableau.

To run the homepage browser regression checks, build the site and run `python3 scripts/test-home-browser.py` with Firefox and geckodriver installed. This exercises WebGL, animated and paused camera behavior, both views, theorem and countermodel controls, and a 360-pixel mobile viewport.

The static export lives in `cats-dist/` and contains the Cats Lab pages and assets. GitHub Actions tests and builds the site on pushes to `main`, then publishes that export to [GitHub Pages](https://cats-laboratory.github.io/catslab/).

Refresh the ORCID snapshot with `node scripts/sync-cats-orcid.mjs`. The importer omits known namesake records and fills author lines from Crossref where a DOI is available. The offline build lists works from 2024 onward that credit Thomas Macaulay Ferguson and at least one other person on the Cats Lab roster.

Use `content/cats-publication-metadata.json` for venue names and first publication dates verified against publisher records. The keys are publication DOIs. A `firstPublished` date takes precedence over the ORCID date when a work first appeared in a different year from its proceedings volume or journal issue.
