# INTERNAL_PIPELINE.md — Black-Box Orchestration & Rubrics

## 1. Purpose
The user selects a **Goal** (e.g., `positioning-brief`, `landing-page`, `launch-kit`, `outreach`, `release-note`) and provides minimal context. `@gtm-sdk/core` executes the necessary internal stages automatically so the founder never has to manually copy-paste or chain prompts.

---

## 2. Goal-to-Stage Mapping

| User Goal | Internal Stages Executed | Output File (`.gtm/out/`) |
| :--- | :--- | :--- |
| `positioning-brief` | S1 -> S2 -> S5 | `positioning-brief.md` |
| `landing-page` | S1 -> S2 -> S3 -> S5 | `landing-page-copy.md` |
| `launch-kit` | S1 -> S2 -> S3 -> S4 -> S5 | `launch-kit.md` |
| `outreach` | S1 -> S2 -> S4 -> S5 | `outreach-messages.md` |
| `release-note` | S1 (git diff mode) -> S4 -> S5 | `release-note-<tag>.md` |

---

## 3. The 5 Internal Stages

### Stage 1: Signal Extraction (`S1`)
**Objective:** Produce a strictly factual inventory of what the software currently does.
* **Inputs:** `README.md`, package manifests, API/route schemas, UI copy, docs (or `git diff <last-tag>..HEAD` for `release-note`).
* **Rules:**
  * Skip all files matching `.gtm/ignore`.
  * Cite exact file paths and symbol/route names for every capability.
  * Separate **Implemented** features from **Partial / Planned** items.
  * Document hard constraints (what the tool intentionally does *not* do, required runtime/environment).

### Stage 2: Market Framing & Positioning (`S2`)
**Objective:** Map extracted signals to real buyer progress and status-quo alternatives using neutral, copyright-safe concepts.
* **Framework Dimensions:**
  1. **Status-Quo Alternatives:** What the buyer uses today if this product disappears (manual scripts, spreadsheets, incumbent tools, doing nothing).
  2. **Forces of Change:** Push (current frustration), Pull (desired improvement), Anxiety (switching risk), Habit (comfort with existing workflow).
  3. **Differentiating Capabilities:** Verified features from `S1` that alternatives lack.
  4. **Tangible Progress Outcomes:**
     * *Practical:* Time, cost, or error reduction.
     * *Confidence:* Lower risk, predictability, peace of mind.
     * *Team/Peer:* How the buyer looks to leadership or customers.
  5. **Best-Fit Buyer & Plain-English Category:** Exact operator profile and the clearest category name they already understand.

### Stage 3: Concise Narrative & Page Copy (`S3`)
**Objective:** Translate the positioning brief into crisp, story-driven copy.
* **Narrative Arc:** Current Reality -> Friction -> New Approach -> Concrete Proof -> Next Step.
* **Deliverables:**
  * **3-Minute Executive Pitch** (spoken/written).
  * **Landing Page Wireframe Copy:** Value-first hero headline, subheadline, 3 capability-to-outcome blocks, 3-step "How it works," and objection-handling FAQ.
* **Tone Gate:** Automatically flag and replace any term listed in `.gtm/brand.yaml -> voice.banned_buzzwords`.

### Stage 4: Channel-Specific Assets (`S4`)
**Objective:** Adapt the narrative for distribution stages (Awareness -> Activation -> Retention -> Expansion).
* **Deliverables:**
  * **Awareness Post:** Problem-led social/community post tailored for technical founders (zero hype).
  * **Direct Outreach:** Cold email/DM under 100 words anchored on status-quo friction with a single low-friction question.
  * **Release Note:** Plain-English summary linking technical diffs to buyer outcomes.

### Stage 5: Grounded Claim Verification (`S5`)
**Objective:** Prevent hallucinations before showing output to the user.
* **Audit Rules:**
  * Cross-check every product claim in `S3`/`S4` against `S1` citations.
  * Assign each claim a status: `Verified`, `Exaggerated`, or `Unsupported`.
  * Automatically rewrite `Exaggerated` claims and strip `Unsupported` promises, appending a concise verification table to the bottom of the output file.

---

## 4. Rubric Design Rules (Copyright Safety)
* Never use proprietary third-party acronyms in code, comments, UI labels, or output templates.
* Use neutral descriptive labels:
  * "Task Progress & Switching Forces" instead of branded job-theory acronyms.
  * "Market Framing" instead of branded positioning canvas names.
  * "Concise Narrative Arc" instead of branded keynote/talk titles.
  * "Revenue Stages" instead of branded funnel acronyms.
