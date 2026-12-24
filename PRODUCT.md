# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Two audiences, weighted equally:
- Competition judges, who see the demo first and must see the AI working, fast and credible, within seconds.
- Everyday, non-technical people (the README examples point to Mexico: MXN fees, Spanish bank look-alikes) who are worried about a scam, a threat or a strange alert and want calm, plain help on what to do first.

## Product Purpose

OPVORA is an AI security analyst for a person's browsing, PC and connected accounts. It reads a security alert, a link or a message the way an analyst would, rates how serious it is, explains why in plain words, and lists what to do first. A small assistant answers follow-up questions with the console's context. Success: a visitor understands one real verdict and tries the scanner or the console.

## Positioning

Two independent layers judge every item: a deterministic rule engine (29 checks) and an AI analyst (Llama 3.3 70B on Cloudflare Workers AI). When they disagree the stricter one wins, and strong rule hits set a floor the AI cannot argue below. Results are never faked: if the AI fails, the UI says the verdict is rule-based.

## Operating Context

Release: public beta v0.1.0. The showcase at `/` stays; "Get started" leads to the app at `/app/`.

- App look: one loud thing per screen (the main card on Home, the 3D Guardian behind everything) and the rest quiet: solid sheets, two corner radii, peach only for what you press, no glows, no blur, no tilting tiles. Cards carry fine engraved lines like a banknote. Touching the main card deals the bank cards out of it and they return into it. The 3D is drawn at full screen sharpness; a slow device loses scenery, never the shield's sharpness. Guardian doesn't need permission to protect: when it is sure, or nobody is awake or answers in a minute, it turns the card off first and tells the person after (they can switch this off; a card goes on again only when they say so, by button or in the chat). What it did waits as a message in Chat, with a calm notice on top of any screen: the danger is over, so nothing covers the page. Chat is one of the five main tabs: the person answers in their own words, announces bills so they are let through, or says good night to turn every card off. Code decides what touches a card; the AI talks, may turn a card off when someone is being scammed, and can only offer a button to turn one on. The alarm opens at once and nothing in it moves: a red engraved field, the person's own card with the strange receipt (or the unknown phone) on it, was it you, and what each answer does. Afterwards the card is shown off, on green, with the steps on paper. Neither flashy nor bare text. Its two answers always stay on screen, even with extra-large text.
- App colours: the sky just after sunset. Dusk blue all around (`#232f48`, never near-black), one line of rose at the horizon behind the shield, warm white words, sky light (`#b4d6f7`) for the Guardian and where you are, peach light (`#ffdac4`) for what you press. Orange and red only ever mean trouble. The first version, near-black with acid green, looked like a hacker tool. The showcase, privacy and terms pages and the logo use the same palette (`public/base.css`).
- App (`/app/`, Operate mode): made first for older people and scam victims, who should have to do almost nothing. Home is the Guardian, the logo as a live 3D object that does the work: payments fly in, get checked at the ring and drop into the activity list; anything unusual opens a plain red warning at once, and the person answers "Was this you?" with two big buttons. The bank is a pretend one and the screen always says so; the real bank is not connected yet. Saying why ("I'm just buying many things") relaxes it for a while, but something really strange is still stopped, and a denial never unlocks anything. Far-away sign-ins are stopped unless the person was trusted first. Check is one big button that pastes and checks; typing is the second choice. The verdict screen turns one colour (red, yellow, blue, green), says it in a few words and gives three steps, plus read aloud, send to someone I trust and ask. The score, rule chart and AI evidence sit behind "See the full analysis". Also: History kept only in the browser (on by default), "It already happened" guides, Settings (language, text size, colours, data, about). A single pasted word that is not a link is never sent without asking, because it may be a password.
- Privacy and Terms pages: plain-language beta drafts in EN and ES. A contact address still needs to be added before a wide launch.
- Linked accounts are practice accounts. Guardian must manage, not only notify: per card it can turn it off, stop online or foreign payments and cap a payment. With real banks this needs a bank partnership or a card issued for OPVORA (see `docs/bank-control.md`); reading balances can come from an aggregator. The app says so on each account and never asks for a bank password.
- Next stage (not built): sign-up, real bank connections, and read-only connections to the browser, PC and online accounts.
- Guardian console: 12 scripted sample alerts (staged account takeover) stream into the real AI analyst; a Guardian score and three area tiles (Browsing, PC security, Accounts) update.
- Scanner: paste a link or a message, get a verdict with rule hits plus the AI explanation.
- Assistant chat panel that can see the console's analyzed events and the latest scan.
- Dark theme by default, with Light and Auto options.

## Capabilities and Constraints

- Static HTML/CSS/JS in `public/`, no build step; Cloudflare Pages Functions `functions/api/analyze.js` and `chat.js` (streaming).
- OPVORA is NOT connected to the visitor's device or accounts. The console feed is simulated; the analysis is real. Every surface must keep this honest labeling.
- Nothing pasted is stored on OPVORA's servers. The app's History is kept only in the user's browser and every surface that mentions it says so. Never invite users to paste passwords.
- Copy must be available in English and Spanish with a language switch (EN / ES).

## Brand Commitments

- Owner: Z-Corp. OPVORA is proprietary (all rights reserved; see `LICENSE`). Footers, Terms and Privacy name Z-Corp.
- Name: OPVORA. Logo: the shield with the broken ring and center dot (`public/logo.svg`); its shape is fixed, its colors may change to fit the brand.
- Voice: plain words, calm, specific, no fear-mongering, no hype.

## Evidence on Hand

- A real verdict for the coercive-threat sample (Critical, 95/100) used as the hero sample.
- Eval script result: 14/14 real-model cases (`scripts/eval.mjs`).
- No customers, testimonials, user counts or press exist; do not invent them.

## Product Principles

1. Show the analysis working, don't describe it.
2. Honest about what is live and what is simulated, every time.
3. Plain language first; technical detail is available but secondary.
4. Calm under alarm: severity is clear without panic.

## Accessibility & Inclusion

Non-technical and possibly stressed users; WCAG AA contrast, keyboard access, reduced-motion support, bilingual copy.
