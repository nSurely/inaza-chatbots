# inaza-chatbots

Public repo for the client-side chat widget, served to client sites via jsDelivr.

## Versions

- **V2 (`bots/2.0.x`) is the production line.** It is the V1 base plus SSE real-time delivery,
  proactive messages, multimodal (image) rendering, and sub-agent task indicators. All new work
  lands here.
  - `2.2.0` — chat identity and customer presence (minor bump: nothing changes for a chatbot
    with no identity set). Shows a small name above replies: the operator's first name (only when
    the chatbot turns it on in the console) or the assistant's name; uses the chatbot's assistant
    image as the reply avatar when `style.chatAvatar` is not set. While a person has taken over,
    reports typing and window focus to `POST /api/v1/chat/sessions/{id}/presence` (at most one
    request every 3 s). Needs decoder-agent-api with `visitor_identity`.
  - `2.1.0` — `customer` init option (minor bump: a new option, nothing changes for existing embeds): `customer: { name, organization, organizationId }`. The
    widget sends it as `metadata.customer` on `start_chat` (strings only, at most 200 characters
    each, other keys dropped). The operator console shows it on the session and the sessions export
    has a column per field. It is never sent to the assistant. Otherwise identical to `2.0.7`.
  - `2.0.7` — per-agent availability hours. Reads `GET /api/v1/chat/{agent}/availability`, renders
    a closed-hours notice or an ai_only banner, refuses to open the composer when the server
    returns 503 with an AvailabilityStatus body, and re-checks hours once a minute while the panel
    is open. Fails open on any fetch error (the API enforces hours independently). Ports the
    `1.19.0` implementation forward onto the 2.x line.
  - `2.0.3` — extends `2.0.2`: the composer also stays hidden through the `start_questions` step,
    and is revealed only once the user enters the chat (picks or skips a question; or, when there
    are no `start_questions`, submits/skips the gate).
  - `2.0.2` — hides the bottom composer (message input + upload) while a `start_inputs` gate is
    showing, and reveals it once the gate is submitted (Continue/Skip). Prevents typing past a
    required pre-chat gate.
  - `2.0.1` — first production V2 pin (full V1 parity + close/reopen session-state reset).
- **V1 (`bots/1.x`) is at `1.19.0`.** `1.18.1` was intended as the freeze point but `1.19.0` added
  availability hours before the same work was ported to `2.x`. Prefer `2.1.0+` for new embeds.

## Embedding

Pin to an explicit version — do not rely on the moving root:

```html
<script src="https://cdn.jsdelivr.net/gh/nSurely/inaza-chatbots@main/bots/2.0.1/chatbot.min.js" type="module"></script>
<script type="module">
  import Chatbot from "https://cdn.jsdelivr.net/gh/nSurely/inaza-chatbots@main/bots/2.0.1/chatbot.min.js";
  // new Chatbot({ id, assistant, server, authToken, config })
</script>
```

The root `chatbot.min.js` (what `@main/chatbot.min.js` resolves to) is the **frozen V1 `1.18.1`**,
kept for existing unpinned embeds. It will be moved to V2 only as a deliberate, separately-validated
step — not automatically.

## Building

```bash
node minify.js
```

- (Re)minifies each `bots/<version>/chatbot.js` whose `.min` is missing or older than the source
  (untouched released versions are left as-is).
- Copies **`ROOT_VERSION`** (default `1.18.1`) to the root `chatbot.min.js` and `bots/latest/` —
  the root is an explicit choice, **not** the numerically-highest folder, so a new major can't
  silently become every unpinned client's bundle. Override with `ROOT_VERSION=2.0.1 node minify.js`.
