# NEUROX

A learning workspace that puts an AI chat, a cybersecurity lab, a C++ reference and a mission system in one place. Built by Yahia Alsharif.

Built with plain **HTML, CSS and JavaScript** — no framework, no build step, no backend. Drop the folder on GitHub Pages and it runs.

![NEUROX dashboard](screenshot.png)

---

## What is inside

| Module | What it actually does |
| --- | --- |
| **Dashboard** | Live stats (XP, level, streak, quiz best), learning-progress bars, recent activity feed and quick access to every module. |
| **AI Assistant** | Full chat UI with real answers: paste your own provider key and it talks to Google Gemini (or any OpenAI-compatible API) straight from the browser. Without a key it says so instead of inventing an answer. |
| **Cyber Lab** | Password strength analyzer (entropy, crack-time estimate, 8 checks), phishing simulator with six fictional emails and explained red flags, 12-question knowledge quiz, eight security habits. |
| **Code Playground** | Eight annotated C++ examples with real syntax highlighting and copy buttons, plus five challenges (beginner → advanced) with hints and revealed solutions. |
| **Learning Missions** | Three rotating daily missions that complete themselves when you do the work, XP and levels, eight achievement badges, streak tracking and a full activity log. |

Progress, the chosen language and your API key (if you add one) are stored in `localStorage` under the key `neurox.state.v1`.

## Typefaces

The interface is set in the **IBM Plex** superfamily, self-hosted in `fonts/`. No CDN, no Google Fonts request, no external dependency: the same files render in the browser, offline, on GitHub Pages and inside a sandboxed preview.

| Role | Family | Files |
| --- | --- | --- |
| Latin text and headings | IBM Plex Sans | `IBMPlexSans-Variable.woff2` (variable, weight 100-700) |
| Arabic interface | IBM Plex Sans Arabic | Regular, Medium, SemiBold, Bold |
| Labels, numbers, code | IBM Plex Mono | Regular, Medium, SemiBold |

IBM ships a variable build of Plex Sans only; Plex Sans Arabic and Plex Mono have no variable axis upstream, so those two are self-hosted as the individual weights the interface actually uses. Every face is declared with `font-display: swap`, so text is readable before the fonts arrive. Arabic is set in Plex Sans Arabic with all letter-spacing removed (tracking breaks the joins) and a slightly larger label size; Latin runs inside the Arabic interface keep Plex Mono.

The three families are licensed under the **SIL Open Font License 1.1**, which permits bundling and redistribution inside a public repository. The full licence text and IBM's copyright notice are in [`fonts/OFL.txt`](fonts/OFL.txt). The MIT licence in `LICENSE` covers the code, not the fonts.

## Languages

The interface ships in **English and Arabic**. The EN / عربي switch sits in the sidebar (and in the top bar on mobile). Arabic flips the whole layout to RTL — sidebar to the right, mirrored icons and progress — and translates the interface, the quizzes, the phishing scenarios, the missions and the study tips. Code, C++ examples and model replies stay in their original language.

Each visitor supplies their own API key, and here is why: this is a static site, so a key written into the source would be readable by every visitor. The key field keeps it in the local storage of the browser that typed it, and sends it only to the provider that person picked. Anyone else who opens the site uses their own key and their own quota.

### Turning the assistant on

1. Open **Assistant → Connection**.
2. Pick a provider (Google Gemini is free to start).
3. Get a key at <https://aistudio.google.com/apikey>, paste it, press **Save**.
4. Press **Check key** to list the models your key can use, or just send a message.

The key never touches this repository, and it is never written into `index.html` or `app.js`.

## Project structure

```
neurox/
├── index.html      # App shell: metadata, favicon, font preloads, mount point
├── style.css       # Design system: @font-face, tokens, hairline rules, layout
├── app.js          # All logic: state, router, views, lab, playground, missions
├── fonts/          # IBM Plex woff2 files + OFL.txt
├── screenshot.png  # Preview image used by this README
├── LICENSE         # MIT
├── .gitignore
└── README.md
```

Everything is deliberately flat: three files are the whole application, so it can be uploaded, edited or forked from any device. The only binaries are the fonts, and they are loaded from `fonts/` with a relative path, so the site works offline and on any host.

## Run it locally

Open `index.html` directly, or serve the folder (recommended, because `app.js` is an ES module):

```bash
# Python 3
python3 -m http.server 8080

# or Node
npx serve .
```

Then open <http://localhost:8080>.

## Deploy on GitHub Pages

1. Create a new public repository, for example `neurox`.
2. Upload `index.html`, `style.css`, `app.js`, the `fonts/` folder, `screenshot.png`, `README.md`, `LICENSE` and `.gitignore`.
3. Open **Settings → Pages**.
4. Under **Source**, choose **Deploy from a branch**, branch `main`, folder `/ (root)`, then **Save**.
5. Wait a minute and open `https://<your-username>.github.io/neurox/`.

No build step, no workflow file, no environment variables.

## Connecting the AI assistant (optional)

A static site cannot hold an API key — anyone can read the source. The assistant therefore calls **your own endpoint**, which keeps the key on the server.

The page sends:

```json
{ "messages": [{ "role": "user", "content": "hello" }] }
```

and expects:

```json
{ "reply": "the model's answer" }
```

A minimal server (Flask + any provider) looks like this:

```python
import os
from flask import Flask, request, jsonify
from flask_cors import CORS

app = Flask(__name__)
CORS(app)  # or restrict to your Pages origin

@app.post("/api/chat")
def chat():
    history = request.get_json(force=True).get("messages", [])
    # call your provider here with os.environ["API_KEY"]
    answer = "..."
    return jsonify(reply=answer)
```

Run it, expose it over HTTPS, then paste its URL into **Assistant → Connection → Endpoint**. Requests that fail show the real error in the chat, not a pretend answer.

## Design notes

- Matte near-black ground (#0b0b0a), off-white text (#ece9df), one acid accent (#d6ff3c).
- Hairline 1px rules instead of cards with shadows; square corners; no blur, no gradients, no glow.
- A six-step type scale, tight tracking on display sizes, a grotesk for text and monospace only for labels, numbers and code.
- Three surface levels with 1px borders and a faint top highlight, a low-opacity grain over the page, one soft shadow under the raised panels.
- Real data drawn from state: a seven-day XP sparkline, quiz results as bars, module completion as a donut, the streak as a calendar strip.
- Motion between 150 and 200 ms, numbers that count up, bars that fill on entry, and a skeleton between modules. Reduced motion is respected.
- Asymmetric grids: the stat row and the progress/activity pair are deliberately uneven.
- Fluid layout: sidebar on desktop, off-canvas drawer on mobile, grids collapse at 1080 / 860 / 620 px.
- `prefers-reduced-motion` is respected.
- Self-hosted IBM Plex: three families, no external font request, no CDN, no trackers. The app makes zero network requests until you configure an endpoint.
- Type: a six-step scale with line-height set per size, tracking pulled in on the display sizes, tabular figures on every counter, meter and chart.

## Keyboard and accessibility

- All navigation and controls are real `<button>` elements with visible focus rings.
- Tabs, quiz options and mission rows expose their state in text, not colour alone.
- The mobile drawer closes on scrim tap or after choosing a page.

## Roadmap ideas

- Real code execution through the Judge0 API.
- Accounts and a server-side leaderboard.
- More question banks per topic (networking, Linux, web security).

## License

MIT — see [LICENSE](LICENSE).
