# RETRO profile cards

Edit `profile/config.json` to change the bio, toolkit, projects and links. The
header portrait uses the existing artwork in `assets/portrait.txt`. The renderer
generates the root README, two SVG themes, and the browser preview.

```sh
node profile/fetch.mjs
node profile/render.mjs
python3 profile/verify.py
```

Open `profile/preview.html` to see every card in both themes. The terminal cursor
blinks three times when motion is enabled.

The refresh reads the trailing 365 days from GitHub's public contribution
calendar, including any anonymized contributions already visible on the
profile. A current streak can run through yesterday while today is still in
progress. Stars and language bytes come from GitHub's REST API for owned,
public, non-fork repositories. Language percentages are weighted by source
bytes. The local snapshot lives in the ignored `profile/data/` directory.

**Refresh profile cards** runs daily at 04:23 UTC and can be dispatched from
GitHub Actions. Pushes affecting the profile on `main` or `profile/**` also
run validation. Only the default branch publishes refreshed graphics, and only
when the generated files change. Fetching and rendering require no personal
token. Actions uses its built-in token to commit and push. A failed fetch or
validation leaves the published cards in place.