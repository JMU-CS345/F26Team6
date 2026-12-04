# Sprint Review Report: Sprint 3
*Copy this file into `scrum/review/` using your team's naming format. Fill in every
field. Replace the italic guidance with your team's information.*
---
## 1. Meeting Details
**Date:** 12/4/2026
**Scrum Master:** Brennan Sweet
**Attendees:** Caden McBeth, Ian Gassner, Brennan Sweet, Chase Lingafelt
**Absent:** Zeven King
**Deployed build reviewed:** *https://github.com/JMU-CS345/F26Team6/tree/production*
**Release PR into `production`:** *(https://github.com/JMU-CS345/F26Team6/pull/112)*
---
## 2. Sprint Goal
**The goal we set:** 32 Points; Create and integrate Shop; Create all remaining artwork for the other 2 levels (Cliffs and Cathedral); Create
sprites for weapons, shields, and all other related items; Create artwork related to attacking, and battling generally; Replace all filler or temporary
spritework with updated versions.

**Did we meet it?** *(Yes / Partly / No, and one sentence explaining why)*
YES
---
## 3. Committed Items: Done or Not Done
*Done means the item meets every point of your Definition of Done, including "works
in the deployed build." There is no "mostly done."*
| Issue # | User story | Estimate | Owner | Done? | Demoed by |
|---------|------------|----------|-------|-------|-----------|
|88|Create and integrate Tavern|8|Brennan|YES| 
|91|Battling Enemies and a turn based system|8|Ian|YES|
|101|Create backgrounds + sprites for Cliffs and Cathedral|5|Caden|YES|
|102|Create Weapons, Shields, and consumables Sprites|3|Caden|YES|
|103|Create Attack Sprite work and Animations|3|Caden|YES|
|104|Puts all finished sprites into the game, no more filler sprites|5|Chase|YES|
---
## 4. Metrics
| | Points |
|---|---|
| Committed |32|
| Completed |32|
| Completion rate | 100% |
**Velocity history:**
| Sprint | Committed | Completed |
|--------|-----------|-----------|
|1|22|6|
|2|34|34|
|3|32|32|
|4| | |
|5| | |
**Burndown or board snapshot:** *IN REVIEW FOLDER*
---
## 5. Demo
*For each completed story, list the acceptance criteria and show that each one
passed in the deployed build.*
### Issue #88: *(Tavern in Dungeon)*
- [ ] *(Make art for the Tavern and its display)*
- [ ] *(Create the scripts for the tavern and spending gold systems)*
- [ ] *(Test using oberservers to make sure spending properly works)*
- [ ] *(Review heavily with ian since a large part of the game relies on switching between combat and tavern)*
### Issue #91: *(Battling Enemies)*
- [ ] *(Create a system that tracks battling enemies, player goes first then back and forth)*
- [ ] *(Create a system for having enemies attack, doesn't need animations but should signify whos turn it is)*
- [ ] *(Test that enemies deal damage, player kills enemies, nothing breaks with enemy attacks)*
- [ ] *(Review heavily with Brennan since the system relies on the shop and combat relies on items)*
### Issue #102: *(Drawing Weapons, Shields, and items)*
- [ ] *(Create sprites for the Weapons, Shields, and items)*
- [ ] *(Review artwork aligns with team vision)*
### Issue #101: *(Drawing all remaining artwork for CLIFFS and CATHEDRAL)*
- [ ] *(Create sprites for the remaining 2 areas, cliffs and cathedral dungeons)*
- [ ] *(Review artwork aligns with team vision)*
### Issue #103: *(Draw Attacks + Animations for everything remaining)*
- [ ] *(Create sprites for the enemies, and animations for attacks)*
- [ ] *(Review artwork aligns with team vision)*
### Issue #104: *(Incorporating Art)*
- [ ] *(Get rid of all place holder sprites and fully incorporate art into game)*
- [ ] *(Review artwork aligns with team vision and review artwork meshes together)*
---
## 6. Incomplete Work
*What happens to each item that is not done? Return it to the backlog and re-
estimate it if needed.*
| Issue # | What remains | New estimate | Back in backlog? |
|---------|--------------|--------------|------------------|
N/A
---
## 7. Stakeholder Feedback
*Record what the instructor said: what they liked, what should change, and any new
priorities.*
Looks amazing, and to mainly focus on polish going forward, rather than implementing new
major mechanics.
_
---
## 8. Backlog Changes
**New stories added:** Not at current
**Priorities changed:** Yes, focusing on polishing currently implemented work rather than implementing new bosses,
enemies, and areas.
**Stories removed:** No
---
## 9. Quality
**CI status on `production`:** *(passing)*
**Number of specs:** 0
**Known bugs in the deployed build:** 0
---
## 10. Checklist
- [Y] Demo given from the deployed GitHub Pages build
- [Y] Every committed item marked Done or Not Done
- [Y] Metrics filled in
- [Y] Product Owner feedback recorded
- [Y] Backlog updated
- [Y] Report committed to `scrum/review/` via pull request
