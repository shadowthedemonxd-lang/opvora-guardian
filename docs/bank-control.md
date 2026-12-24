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
- [MCP Banks](https://mcpbanks.com/): no personal-account MCP at the big US banks it lists
