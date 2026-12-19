# cccc1000 · The Evening Program

The live agenda for ENGL C1000, Academic Reading and Writing (Spring 2027, Mondays and Wednesdays, 6:00–8:05 p.m.). It's a plain static site with no build step and no database. Everything uses relative paths, so it runs from any address.

Each evening is a playbill:

| View | Address | Use it for |
|---|---|---|
| **Program** | `#/program/2027-01-20` | The agenda: program, curtain raiser, objectives, SLOs, vocabulary, what's due. Students can print it. |
| **Stage** | `#/stage/2027-01-20` | The projector. Slides for the title, curtain raiser (with timer), goals, live program, words, and curtain call. Keys: ← → to move, **F** for full screen, **L** for the lobby. |
| **Lobby** | `#/lobby/2027-01-20` | The settle-in carousel before 6:00 and at intermission. It mixes a "Tonight" card (with a live countdown to curtain or back from intermission) with lobby cards tagged for that evening. Keys: **Space** or **P** to pause, ← →. `#/lobby/modernism` shuffles every card. |
| **Season** | `#/season` | The semester as a wall of tickets. |

`#/` opens tonight's program, or the next evening's if there's no class today. Times are always Pacific.

To preview any moment, add `?now=` before the `#`. For example, `index.html?now=2027-01-20T19:20#/stage` shows opening night at 7:20 p.m. (intermission).

## Hosting

**Vercel with GitHub (recommended).** Make this folder its own repository (for example `cccc1000`), import it in Vercel with **Framework: Other**, and leave the build command empty. Add the domain `cccc1000.gerbsed.com`. Every push redeploys.

**Your own site (gerbsed.com).** Upload the whole folder (for example to `/cccc1000/`). On Apache hosts, the included `.htaccess` lets Canvas embed the page and keeps the data file fresh.

**In Canvas.** Embed the program in a page:

```html
<iframe src="https://cccc1000.gerbsed.com/#/" title="Tonight's program" style="width:100%;height:900px;border:0"></iframe>
```

## Updating

Don't edit `data/program.js` by hand. In the private workspace, edit `agenda/meetings.yaml` (evenings) or `agenda/lobby.yaml` (cards), run `python3 tools/agendagen.py`, then push or upload again.

Fonts are Fraunces, Source Serif 4 and JetBrains Mono, self-hosted under the SIL Open Font License. Each image is credited on its card. Images are public domain unless noted.
