# Can Guardian really block a card?

Research of 24 December 2026. Not legal advice; prices and conditions have to come from each company.

## Short answer

| Card | Can Guardian block it by itself? | How |
|---|---|---|
| A card issued for Guardian | **Yes** | A card issuing company (for example Pomelo) asks our server to approve or reject every payment, and lets us block and unblock the card by API |
| A card of BBVA, Santander, Nu... | **Only if that bank agrees** | Partnership with the bank, or the bank signs the Visa form that lets us use Visa Transaction Controls for it |
| Same, without the bank's agreement | **Only by pressing the bank's own button for the person** | See the bank window below. Otherwise Guardian takes them to "Apagar tarjeta" in the bank's app |

## The bank window: Guardian clicks, the person signs in

Built 24 December 2026 in `helper/`, working with a practice bank. The windows of six real banks can be opened from the app (Accounts, Link an account), but **nobody has signed in to a real one yet**, so reading them and turning their cards off is unproven.

A small program on the person's computer opens an ordinary Chrome window. They sign in there themselves, on the bank's own page. Guardian reads the movements and, when they say "that wasn't me", presses the bank's own "turn card off" button. OPVORA never receives the password, which answers the biggest objection below.

- **Fixed steps, no AI, for the clicks.** Free, instant and always the same. The AI plugs in on top through MCP (`npm run helper:mcp`): `list_accounts`, `list_movements`, `turn_card_off`, `show_bank_window`.
- **Alone, it can only press "turn off" buttons**, only on the bank's own address. It presses "turn on" only when the person says so in the app or the chat; the AI has no way to do it (no MCP tool, and in the chat it can only offer a button). It has no code to type or move money. Success is announced only when the bank's page says so.
- **It does not hide that it is automatic**, and does not get around captchas or time limits. A bank may refuse it.

- **It decides alone.** When it is sure (score of 80 or more), or it is between midnight and 6, it turns the card off first and tells the person after. Otherwise it asks and waits one minute; no answer counts as no. This runs in the helper, so it works with the app closed (`helper/watch.js`). The person can switch it off in Settings. A card turned off can be turned back on; stolen money often can't be got back.

- **It writes to the person.** Everything it did waits in the chat, with a notice on whatever screen is open, and a Mac notification if the app is closed (no amounts, it can show on a locked screen). "It was me" turns the card on again and that shop is not stopped for a week. Bills they announce ("light 1,200 every month") go through, up to 15% over.
- **It notices when someone else is dictating.** "The bank told me to unlock it" keeps the card off and tells the person to hang up.
- **Night lock.** Cards off at bedtime, once; in the morning it asks before turning them on.

### Real banks so far

| Bank | Its public page in Guardian's window | Reading and turning off, signed in |
|---|---|---|
| BBVA, Banamex, HSBC, Scotiabank, Inbursa, Banregio | Opens | Not tried |
| Santander, Banorte, Banco Azteca, BanCoppel | Refused in a test (hidden window). Not worked around | - |
| Nu | Opens, but it is app-first: no customer area was found on its page | - |

They share one general reader (`helper/banks/any.js`) that looks for the words a person would look for. If it is not sure which button belongs to which card, it presses nothing and says so. A bank that needs its own steps gets a file like `practica.js`. Movements only show up if the bank's page refreshes them by itself.

What it cannot do:

- **Watch day and night.** Bank websites sign people out after a few idle minutes, and the computer has to be on. A charge that happens while Guardian is closed is not flagged later.
- **Stop the first charge.** It sees it after it reaches the bank; turning the card off stops the next ones.
- **Press a button that isn't there.** BBVA's help page says temporary turn-off is done "from the app" and names no website option. Banamex's page doesn't say. To find out: `npm run helper:look -- https://www.bbva.mx`, sign in, open the card. It lists button names with numbers hidden and presses nothing.
- Still open: whether each bank's contract allows this on one's own account (BBVA reserves the right to cut access, see below).

## Cheaper, and probably better: the same idea on an Android phone

The bank's app is already on the phone, is where the "turn off" button is, and announces every purchase. No computer and no connection company to pay.

1. The bank's own notification arrives; Guardian reads it, with permission.
2. Guardian asks "Was this you?".
3. On "No", it opens the bank's app, the person unlocks it with their fingerprint, and Guardian presses the fixed steps to turn the card off.

Google Play's accessibility policy forbids apps that plan and act by themselves, but says fixed rules written by people ("if X happens, do Y") are not forbidden. It asks for a clear notice, the person's consent, a declaration and a video. So on the phone: fixed steps yes, AI deciding no.

**This does not cover someone asleep.** The bank's app opens only with the person's fingerprint or PIN, which we never hold. Asleep, the phone can only sound an alarm.

## Who can stop a charge at 3 in the morning, with nobody awake

| Way | Works asleep? | Needs |
|---|---|---|
| Bank window on a computer | Only while the bank keeps the session open, usually minutes | Computer on |
| Android with the bank's app | No, the app asks for a fingerprint | Someone awake |
| **Night lock** (built, for cards in the bank window and practice cards): cards turned off at bedtime, on a phone with one fingerprint, on again in the morning | **Yes, with any bank that has the button** | A habit; charges in the night are refused, some monthly payments may still pass |
| **Guardian's own card** | **Yes, and it refuses the charge itself** | A card issuer, a registered company |
| The bank's agreement | Yes | The bank |

Not known yet: whether the banks' apps allow it. Android lets an app hide sensitive screens from helpers like this, and some banks may refuse to run beside one. The fallback always works: open the bank's app and show where to tap. iPhone allows neither part.

## Why not log in to BBVA as if we were the customer

- The customer can turn cards on and off inside BBVA's app (contract, page 7), so the button exists. BBVA publishes no way for other companies to press it.
- The BBVA contract (Contrato Único Digital, page 6) calls the user name, passwords and token personal, non-transferable and confidential, and makes the customer the only one responsible for their misuse. If we held them and something went wrong, the customer could lose their protection.
- Since April 2025 BBVA may cut access to its app when it detects actions or apps that could weaken its security.
- For Guardian it would also teach people to give their bank password to an app: the habit scammers live from.

## Connecting to most Mexican banks (seeing, not blocking)

Decided for now: the person links their bank with their own login, OPVORA never receives or stores it, and only the person can unlock anything.

The way to do that is a bank connection company. The person types the login in that company's window, not in ours, and we only get an ID for the connection. Keeping access always means someone holds the login; here it is that company, encrypted.

**Syncfy** is the best candidate found:

- Personal accounts of BBVA, Santander, Banorte, Banamex, HSBC, Scotiabank, BanCoppel, Inbursa, Hey Banco, BanBajío; Banco Azteca is listed without saying personal. **Nu is not listed.**
- Read-only: accounts, balances and movements. It does not block cards or move money.
- Stored logins are encrypted and no endpoint returns them. Use its widget; its API also accepts a password sent by our server, which we must never do.
- Tells our server when there is new data (webhook). At most one refresh every 5 minutes per account, so it warns soon after a charge, never before it.
- Free test environment with pretend banks, including ones that ask for a token. Real data needs its service agreement and the company's by-laws (acta constitutiva). Price not published.
- Still to ask: how often BBVA asks the person for a token again, price, and whether they accept an app that is not a registered company yet.

Belvo: in Mexico its connector for people covers tax (SAT) and work (IMSS) records, not bank accounts.

## Nu and Plata

Checked 24 December 2026. Neither is on Syncfy's list, and no other connection company was found that names them. Finerio says it covers "the main banks" without listing them, so it is worth asking. Klar, Stori, Ualá, RappiCard, DiDi and Openbank are not on Syncfy's list either; Mercado Pago and Hey Banco are.

Both banks notify card use and let the customer freeze the card in their own app. So the route to try is an Android Guardian that, with the person's permission, reads the bank's purchase notification, warns them, and sends them to the bank's app to freeze.

- No password is involved, and it could cover any bank that sends notifications.
- It warns after the charge and does not freeze by itself.
- iPhone does not let an app read another app's notifications.
- Not checked yet: whether Google Play accepts this use, and the exact text of each bank's notifications.

## What our own MCP is good for

An MCP server is the plug between the AI and a tool. It does not open a bank that has no socket, but it is the right shape for ours:

1. `list_accounts`, `list_movements`, `freeze_card`, `set_limit`, first over the practice accounts.
2. The same tools over a card issuer's test environment.
3. Each bank that agrees becomes one more connector; the app does not change.

Safety rule: the AI may freeze, never unfreeze, raise a limit or move money. Only the person can, in the app.

## Still to ask

- Pomelo or another issuer: Mexico, minimum volumes, cost, test access, time allowed to answer a payment, licence they lend (BIN sponsorship).
- Visa: whether Transaction Controls works for cards issued in Mexico (its table lists the region, not the country). Mastercard: who may use its card controls.
- A Mexican fintech lawyer: what OPVORA needs to hold customers' money or to be a commercial agent.

## Sources

- BBVA México, [Contrato Único Digital](https://www.bbva.mx/content/dam/public-web/mexico/documents/personas/cud/contrato.pdf), [changes of March 2025](https://bbva.mx/content/dam/public-web/mexico/documents/personas/cud/aviso-cambios-en-el-contrato-cud-8jun.pdf), [turning a card off](https://www.bbva.mx/educacion-financiera/banca-digital/bloquea-tus-tarjetas-bancarias-desde-banca-digital.html)
- Visa, [Transaction Controls](https://developer.visa.com/capabilities/vctc/overview) and [its terms](https://developer.visa.com/docs/vctc/product-terms), point 7
- Pomelo, [authorizing payments](https://developers.pomelo.la/api-reference/processing/transactions/authorize), [issuing cards](https://developers.pomelo.la/api-reference/cards/issuing), [BIN sponsorship](https://pomelo.la/en/bin-sponsorship)
- Google Play, [accessibility policy](https://support.google.com/googleplay/android-developer/answer/10964491?hl=en)
- Android, [hiding sensitive views](https://developer.android.com/reference/android/view/View#setAccessibilityDataSensitive(int))
- Banamex, [turning a card off](https://www.banamex.com/es/centro-de-ayuda/servicios-digitales/app-banamex/administracion-tarjetas-cuentas.htm)
- Syncfy, [coverage](https://syncfy.com/en/coverage), [documentation](https://syncfy.com/w/en/sync/public/app/(section:docs/mx/sync/intro)), [security](https://syncfy.com/en/security)
- Belvo, [connector for people](https://belvo.com/blog/belvo-claude-official-connector/)
- Plata, [security page](https://bancoplata.mx/es/security)
- Nu, [what you can do in the app](https://blog.nu.com.mx/nubank/que-puedo-hacer-desde-la-app-nu/)
- OFI, [open banking in Mexico today](https://openfinance.institute/noticias/hay-open-banking-en-mexico)
- [MCP Banks](https://mcpbanks.com/): no personal-account MCP at the big US banks it lists
