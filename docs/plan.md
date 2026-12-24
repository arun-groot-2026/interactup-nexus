# InteractUp redesign: "Turncoat" (Round 1 closes 23:59 IST tonight)

**Idea:** The visitor argues one side for 30 seconds, a bell rings, then they argue the other. Turncoat is a debate format InteractUp already runs, so the site demonstrates the organisation instead of describing it.

## What the research found
- **Brief:** one .docx holding public links to the live site, source, Drive folder and video, plus documentation and AI disclosure. No judging criteria are published.
- **Current site:** 11 equal menu items, 17 clickable things on the first screen, and a quote where the explanation should be. The 13 initiative cards link nowhere.
- **Not real:** "active peers online" is empty, and booth relevance shows 100% for any speech that passes its basic checks. Announcements date from May 2026.
- **Photos:** no real event photos in the sample viewed; the hero scenes look AI-generated. The online JAM recordings are the best proof.

## Pages, and where each new interaction goes
- **Home:** a debate motion split FOR / AGAINST. Picking a side starts the round.
- **The round (signature moment):** at the bell the page turns on a centre hinge to the other colour. This happens nowhere else.
- **Result:** speaking time per side, longest pause, and seconds taken to change sides. No confidence or "AI" score.
- **No microphone:** hold Space or a button while speaking; results are labelled "timed by you".
- **Programmes:** choose an obstacle ("I freeze", "I need experience", "I have an idea") and the list reorders. Each links to its real form where one exists. Founders start here.
- **Partner:** colleges and companies fill in a short brief that opens a prefilled WhatsApp message. Includes Delhi Immersion facts and the six project tracks.
- **Everything else stays still:** plain text, one cropped JAM clip, and links to the existing certificate check and member login.

## Look
- Yellow `#FFC629` means FOR, green `#0E4B3C` means AGAINST, and neither is used as decoration. Page `#EDF1EF`, ink `#17211B`.
- Anek Latin type: the active side widens and the other narrows. The logo's speech bubbles and lectern are redrawn as SVG.
- No emoji icons, gradients, glass, shadows, pills, card grids, scroll reveals or AI-made people.
- Leave out the profit endowment, testimonials and unsourced statistics. Attribute "6,000+ members" to InteractUp. Mark the ₹2,500 LinkedIn programme as paid.

## Build and schedule
- **Stack:** Astro and TypeScript, React for the interactive parts, Motion for animation. Our own CSS tokens, no ready-made UI kit. No backend; round audio is not uploaded or stored.
- **Hosting:** GitHub Pages, serving the built site from a `gh-pages` branch.
- **Step 1, on `main`, one agent:** scaffold, layout, header/footer, colours, type and shared data file. Then these are locked.
- **Step 2, three sub-agents in parallel, each with its own branch and git worktree:** `feat/round` (Home and the debate round), `feat/programmes`, `feat/partner`. Each edits only its own files.
- **Step 3, one validation agent per branch, separate from its builder:** runs the build and tests the feature in a browser at 360px and desktop, by keyboard and with reduced motion. `feat/round` is also tested with the mic denied. Failures go back to the builder; only a pass can merge.
- **Step 4, merging:** I merge one passed branch at a time. Each remaining branch first pulls in the new `main`, fixes any conflict there and rebuilds.
- **Step 5:** one last check of the whole merged site: conflicts, links between pages, consistent style, live URL. Only I change shared files or dependencies.
- **By 21:45:** placeholder live, to prove hosting works. Full research saved to `docs/research.md`.
- **By 22:35:** features frozen after checks at 360px, by keyboard, with the mic denied and with reduced motion.
- **By 23:00:** you record and upload a 2–3 minute video. I supply the shot list.
- **By 23:15:** I generate the .docx, including a truthful Claude Code disclosure. **23:30:** you submit.
- **If late, cut in this order:** the brief form (plain WhatsApp links instead), the obstacle filter, then the 3D turn (colour swap instead).

## Needed from you
- **Done:** Unstop registration is confirmed (team of 1) and the submission form is open. It asks for one .doc/.docx only. No separate Rules & Guidelines document appears on the event page, FAQ or form.
- **Now:** check the hackathon WhatsApp group for any rules posted there.
- **Now:** create the Drive folder with "Anyone with the link: Viewer".
- **Approval:** starting means I create a public GitHub repo, `interactup-nexus`, on your logged-in account and publish the site from it.
