# Handover notes

Written on 29 December 2026 (NZ) so that someone new, or a new Claude account, can pick this site up. The main [README](../../README.md) says how each feature works. These notes hold what the code can't tell you: what was decided and why, what is unproven, what goes out of date, and traps already fallen into.

This repository is public. Private points were left out on purpose, and James2 has a list of them to pass on. Never add secrets, email addresses, account details, anyone's home or position, or a landowner's details here.

Notes age. Check anything that may have changed before relying on it.

| File | Read it before |
|---|---|
| [rules-and-decisions.md](rules-and-decisions.md) | Any work. James2's rules, what is hidden on purpose, what has and hasn't been tried |
| [running-the-site.md](running-the-site.md) | Deploys, sign-in, syncing, backups, offline, speed, tests |
| [maps-and-tracks.md](maps-and-tracks.md) | Map layers, tracks, areas, old maps, road ends |
| [guided-routes.md](guided-routes.md) | Adding a GPX file, or changing a plan's hours |
| [plans-and-record.md](plans-and-record.md) | Plans, sharing, tramps, photos, badges |
| [places-on-the-maps.md](places-on-the-maps.md) | Waterfalls, bridges, wrecks, lost huts and other signs |
| [guides-and-stories.md](guides-and-stories.md) | Birds, plants, rock, sky, Ice Age, histories, emergency guide |
| [hut-research.md](hut-research.md) | Researching a hut, or the monthly recheck |
| [ideas.md](ideas.md) | Suggesting or building a new feature |

## Starting prompt

Paste this into the new account, once it can reach this repository:

```
You're taking over my tramping website from another Claude account. You can't see that account's chats or notes, so start with this.

THE SITE
- Live: https://tramping.vercel.app
- Code: https://github.com/bleedingrobot/tramping (public, so never commit secrets or private details)
- It's for hut bagging and tramp planning across New Zealand. The home areas are the Tararua, Aorangi and Ruahine ranges and Mt Taranaki. I use it on a computer and an Android phone.

START HERE
1. Fetch the main branch and work from origin/main. GitHub's default branch may be an old one.
2. Read CLAUDE.md, then docs/handover/README.md and docs/handover/rules-and-decisions.md. Read the other handover notes when a job touches them, not all at once.
3. Look at recent merged and open pull requests, then run the tests.
4. Save the rules and where the notes live to your memory.
5. Tell me briefly what you understand and which access is missing. Don't change anything yet.

I'll tell you some private points myself. Keep those out of the repository.

Talk to me in short, plain English.
```
