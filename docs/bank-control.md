# Can Guardian really block a card?

Research of 24 December 2026. Not legal advice; prices and conditions have to come from each company.

## Short answer

| Card | Can Guardian block it by itself? | How |
|---|---|---|
| A card issued for Guardian | **Yes** | A card issuing company (for example Pomelo) asks our server to approve or reject every payment, and lets us block and unblock the card by API |
| A card of BBVA, Santander, Nu... | **Only if that bank agrees** | Partnership with the bank, or the bank signs the Visa form that lets us use Visa Transaction Controls for it |
| Same, without the bank's agreement | **No** | Guardian warns and takes the person to "Apagar tarjeta" in the bank's app |

## Why not log in to BBVA as if we were the customer

- The customer can turn cards on and off inside BBVA's app (contract, page 7), so the button exists. BBVA publishes no way for other companies to press it.
- The BBVA contract (Contrato Único Digital, page 6) calls the user name, passwords and token personal, non-transferable and confidential, and makes the customer the only one responsible for their misuse. If we held them and something went wrong, the customer could lose their protection.
- Since April 2025 BBVA may cut access to its app when it detects actions or apps that could weaken its security.
- According to a guide to its rules, Google Play does not allow apps that plan and carry out actions on their own through the accessibility service, which is how an Android app would "press" another app's buttons. Google's own text still has to be read.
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
- [Google Play accessibility rules, third-party guide](https://howtopublishanapp.com/policies/google-play/accessibility-api/)
- Syncfy, [coverage](https://syncfy.com/en/coverage), [documentation](https://syncfy.com/w/en/sync/public/app/(section:docs/mx/sync/intro)), [security](https://syncfy.com/en/security)
- Belvo, [connector for people](https://belvo.com/blog/belvo-claude-official-connector/)
- Plata, [security page](https://bancoplata.mx/es/security)
- Nu, [what you can do in the app](https://blog.nu.com.mx/nubank/que-puedo-hacer-desde-la-app-nu/)
- OFI, [open banking in Mexico today](https://openfinance.institute/noticias/hay-open-banking-en-mexico)
- [MCP Banks](https://mcpbanks.com/): no personal-account MCP at the big US banks it lists
