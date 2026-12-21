// inaza-chatbots v2.0.0 — combined bundle (V1 base + V2 proactive/SSE/multimodal patch)
// Auto-composed from bots/1.18.0/chatbot.js + decoder-agent-api V2 patch.
//
// 2.2.0 — chat identity and customer presence. A small name label shows above
// replies: the operator's first name (sender_name from the history, only when the
// chatbot turns it on) or the assistant's name. The assistant image from the
// chatbot's settings is used as the reply avatar when style.chatAvatar is not set.
// While a person has taken over, the widget reports whether the customer is typing
// and whether the chat window has focus (POST /chat/sessions/{id}/presence, at most
// one request every 3 s). Nothing changes for a chatbot with no identity set.
//
// 2.1.0 — `customer` init option ({ name, organization, organizationId }). The host
// page says who is chatting; the widget sends it as start_chat `metadata.customer`
// so operators see it on the session and in the sessions export. It is not sent to
// the assistant. Everything else is byte-identical to 2.0.7.
//
// 2.0.7 — per-agent availability hours (opening + human-staffed windows). Ports the
// availability-hours implementation from bots/1.19.0 forward onto the 2.x line so
// the widget consumes GET /api/v1/chat/{agent}/availability, renders a closed-hours
// notice or an ai_only banner as appropriate, refuses to open the composer when the
// server returns 503 with an AvailabilityStatus body, and re-checks hours once a
// minute while the panel is open. Fails open on any fetch error — the API enforces
// hours independently. Keeps every 2.x feature: start_inputs button-group, locale-
// aware UI, hidden-composer, replay hardening, cooldown timer.
//
// 2.0.6 — widget UI localization driven by the pre-chat language selector. A
// start_inputs button-group option can carry a `locale` code; picking it switches
// this.phrases (built-in chrome: placeholder, tooltips, Continue/Skip) at runtime and
// makes locale-aware config strings resolve to that language. Config UI strings
// (start_questions labels, start_questions_title/subtitle, start_inputs labels/helper/
// options, common_inputs, placeholder, welcomeMessage) accept either a plain string
// (used for every locale) or a per-locale object like { en: "...", es: "..." } that
// falls back to `en`. The value sent to the agent ("Preferred Language: Spanish") is
// unchanged — locale is widget-side only. Carries the 2.0.5 replay + cooldown fixes.

const SVG_ICONS = {
  chat: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 14H6l-2 2V4h16v12z"/></svg>',
  close: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>',
  minimize: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M19 13H5v-2h14v2z"/></svg>',
  maximize: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z"/></svg>',
  restore: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M5 16h3v3h2v-5H5v2zm3-8H5v2h5V5H8v3zm6 11h2v-3h3v-2h-5v5zm2-11V5h-2v5h5V8h-3z"/></svg>',
  share: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M18 16.08c-.76 0-1.44.3-1.96.77L8.91 12.7c.05-.23.09-.46.09-.7s-.04-.47-.09-.7l7.05-4.11c.54.5 1.25.81 2.04.81 1.66 0 3-1.34 3-3s-1.34-3-3-3-3 1.34-3 3c0 .24.04.47.09.7L8.04 9.81C7.5 9.31 6.79 9 6 9c-1.66 0-3 1.34-3 3s1.34 3 3 3c.79 0 1.5-.31 2.04-.81l7.12 4.16c-.05.21-.08.43-.08.65 0 1.61 1.31 2.92 2.92 2.92 1.61 0 2.92-1.31 2.92-2.92s-1.31-2.92-2.92-2.92z"/></svg>',
  send: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/></svg>',
  attach: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M17 8.5v6c0 2.5-2 4.5-4.5 4.5S8 17 8 14.5v-9C8 3.5 9.5 2 11.5 2S15 3.5 15 5.5v8.75c0 1.25-1 2.25-2.25 2.25S10.5 15.5 10.5 14.25V6"/></svg>',
};

const phrases = {
  en: {
    ph: "Type a message...",
    attach: "Attach a file",
    send: "Send",
    close: "Close",
    maximize: "Maximize",
    restore: "Restore",
    file: "File",
    thinking: "Thinking",
    minimize: "Minimize",
    continue: "Continue",
    skip: "Skip",
  },
  es: {
    ph: "Escribe un mensaje...",
    attach: "Adjuntar un archivo",
    send: "Enviar",
    close: "Cerrar",
    maximize: "Maximizar",
    restore: "Restaurar",
    file: "Archivo",
    thinking: "Pensando",
    minimize: "Minimizar",
    continue: "Continuar",
    skip: "Omitir",
  },
  fr: {
    ph: "Tapez un message...",
    attach: "Attacher un fichier",
    send: "Envoyer",
    close: "Fermer",
    maximize: "Maximiser",
    restore: "Restaurer",
    file: "Fichier",
    thinking: "Penser",
    minimize: "Minimiser",
    continue: "Continuer",
    skip: "Passer",
  },
};

class Chatbot {
  // customer: { name, organization, organizationId } from the host page.
  // Keeps only those three keys, as trimmed strings of at most 200 characters,
  // and returns { customer: {...} } for the start_chat metadata, or null.
  static buildCustomerMetadata(customer) {
    if (!customer || typeof customer !== "object") return null;
    const fields = { name: "name", organization: "organization", organizationId: "organization_id" };
    const out = {};
    for (const [option, key] of Object.entries(fields)) {
      const value = customer[option];
      if (typeof value !== "string" && typeof value !== "number") continue;
      const text = String(value).trim().slice(0, 200);
      if (text) out[key] = text;
    }
    return Object.keys(out).length ? { customer: out } : null;
  }

  constructor({
    id,
    assistant,
    server,
    target = undefined,
    type = "bubble",
    style = {},
    config = {},
    contextVariables = null,
    authToken = null,
    externalId = null,
    customer = null,
  }) {
    this.target = target || document.getElementById("chat-container");
    this.id = id;
    this.type = type;
    this.assistant = assistant;
    if (!this.assistant) {
      throw new Error("Assistant ID is required");
    }
    this.server = server;
    if (!this.server) {
      throw new Error("Server URL is required");
    }

    this.contextVariables = contextVariables;
    this.authToken = authToken;
    this.externalId = externalId;
    // Who is chatting, as the host page knows them. Stored on the session for
    // the operator console and reports only; never sent to the assistant.
    this.customerMetadata = Chatbot.buildCustomerMetadata(customer);

    this.style = {
      color: style.color || "#0078d4",
      font: style.font || "Arial, sans-serif",
      bubblePosition: style.bubblePosition || "right",
      bubbleSize: style.bubbleSize || "60px",
      chatWidth: style.chatWidth || (type === "embed" ? "100%" : "400px"),
      chatHeight: style.chatHeight || (type === "embed" ? "100%" : "500px"),
      secondaryFontColor: style.secondaryFontColor || "white",

      fontFamily: style.fontFamily || "system",
      googleFont: style.googleFont || "Inter",
      fontWeight: style.fontWeight || "400",

      chatAvatar: style.chatAvatar || null,
      favicon: style.favicon || null,
      bubbleIcon: style.bubbleIcon || null,
      bubbleIconImage: style.bubbleIconImage || null,

      ...style,
    };

    this.config = {
      ...config,
      lang: config.lang || "en",

      askForCookies: config.askForCookies !== false,
      enableCookies: config.enableCookies !== false,
      autoSaveSession: config.autoSaveSession !== false,

      enableSharing: config.enableSharing !== false,
      enableViewHistory: config.enableViewHistory !== false,
      maxStoredMessages: config.maxStoredMessages || 50,

      sessionExpiryMinutes: config.sessionExpiryMinutes || 720,
      cookieExpiryMinutes: config.cookieExpiryMinutes || 20160,

      newChatButton: config.newChatButton || false,
      pollingInterval: config.pollingInterval || 5000, // Poll every 5 seconds by default

      start_questions: config.start_questions || null, // Array of {display: string, prompt: string}
      start_questions_title: config.start_questions_title || null,
      start_questions_subtitle: config.start_questions_subtitle || null,

      start_inputs: config.start_inputs || null, // Array of {display: string, helper: string, required: boolean, prompt: string}

      common_inputs: config.common_inputs || null, // Array of {display: string, prompt: string} - persistent buttons above input

      fileUploadEnabled: config.fileUploadEnabled || false, // Allow pre-setting file upload enabled
      maxFiles: config.maxFiles !== undefined ? config.maxFiles : 10, // Maximum number of files allowed (1-10)
    };

    if (!this.config.lang || !phrases[this.config.lang]) {
      throw new Error("Language not supported");
    }
    // Active widget-chrome locale. Seeded from config.lang; the pre-chat language
    // selector can switch it at runtime via switchLocale(). applyLocale() copies the
    // phrases table (not a shared reference) so per-instance placeholder overrides
    // and locale switches never mutate the module-level table.
    this.locale = this.config.lang;
    this.applyLocale(this.locale);

    this.isMaximized = false;
    this.messages = [];
    this.files = {};
    this.loadingTimeout = null;
    this.sessionId = null;
    this.orgId = null;
    this.orgGroupId = null;
    this.fileUploadEnabled = this.config.fileUploadEnabled || false;
    this.cookiesEnabled = false;
    this.sessionData = null;
    this.selectedFiles = []; // Track selected files for multi-upload
    // Clamp maxFiles between 1 and 10
    this.maxFiles = Math.max(1, Math.min(10, this.config.maxFiles));
    this.uploadTimeout = 30000; // 30 seconds timeout for all uploads
    this.isMobile = this.detectMobile();
    this.pollingTimer = null;
    this.lastMessageCount = 0;
    this.seenMessageIds = new Set(); // Track message IDs to avoid duplicates
    this.lastMessageTime = 0; // For rate limiting
    this.messageCooldown = 3000; // 3 seconds cooldown
    this.cooldownTimer = null; // Single tracked handle for the cooldown placeholder restore
    this.pollingFailures = 0;
    this.maxPollingFailures = 10;
    this.isFirstMessage = true; // Track if this is the first user message
    this.sessionCreationLock = false; // Prevent race condition in session creation
    this.maxSeenMessageIds = 100; // Limit for memory leak prevention
    this.collectedInputs = {}; // Store collected start_inputs values
    // 2.2.0 chat identity: { name, avatar_url } from the history's `assistant`.
    this.assistantIdentity = null;
    this.assistantIdentityRequested = false;
    // 2.2.0 presence: reported only while a person has taken over the chat.
    this.humanActive = false;
    this.presenceTyping = false;
    this.presenceTypingTimer = null;
    this.presenceLastSentAt = 0;
    this.presencePendingTimer = null;
    this.presenceListenersAdded = false;

    // --- Availability hours ---------------------------------------------
    // Populated from GET /api/v1/chat/{agent}/availability. See
    // app/models/availability.py (AvailabilityStatus) for the shape.
    //
    // null means "not known yet" and is treated exactly like fully available:
    // the widget FAILS OPEN. A chat bubble that hides itself because one fetch
    // timed out loses the customer business silently, which is worse than a
    // bubble showing outside opening hours. The API enforces hours
    // independently, so failing open here can never actually push a message
    // through a closed window.
    this.availability = null;
    this.availabilityState = null;     // last state seen, for transition detection
    this.availabilityTimer = null;
    this.availabilityPollInterval = 60000; // re-check once a minute while open

    if (!this.target) {
      throw new Error("Target element not found");
    }
    if (!this.id) {
      throw new Error("Chatbot ID is required");
    }

    this.injectStyles();

    if (this.type === "embed") {
      this.renderEmbed();
      this.initializeSession();
    } else {
      this.renderBubble();
      // Warm the availability state while the bubble sits there. Without this,
      // the first click clears the panel and then waits on the network before
      // painting anything — up to the 2s fetch timeout of blank box. Deliberately
      // not awaited: the constructor is synchronous and the bubble must render
      // immediately.
      this.refreshAvailability(false);
    }

    this.loadFontsAndAssets();
  }

  // ==========================================================================
  // Availability hours
  //
  // A chatbot can be configured with opening hours and separate human-staffed
  // hours (admin panel -> agent -> Availability). Three states come back from
  // the API:
  //
  //   staffed  - normal operation, nothing here changes anything
  //   ai_only  - the AI answers but no human can take over; show a banner
  //   closed   - the chat does not operate; lock the composer and say when
  //              we are back
  //
  // Server-side is authoritative (see docs/decisions/0011-*.md): the visitor's
  // clock may be wrong or deliberately altered, so every render here is driven
  // by what the API said, never by a local time comparison. The only local
  // computation is formatting the returned ISO timestamps.
  //
  // Keywords: availability, business hours, opening hours, out of hours,
  // offline, closed, ai only, staffed, takeover
  // ==========================================================================

  /**
   * Fetch current availability. Returns the status object, or null on any
   * failure — callers treat null as "fully available" (fail open).
   *
   * A 2s timeout keeps a slow or hanging availability endpoint from delaying
   * the first paint of the chat panel.
   */
  async fetchAvailability() {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 2000);
    try {
      const response = await fetch(
        `${this.server}/api/v1/chat/${encodeURIComponent(this.assistant)}/availability`,
        { signal: controller.signal }
      );
      if (!response.ok) {
        console.warn(`Availability check returned ${response.status}; assuming available`);
        return null;
      }
      return await response.json();
    } catch (error) {
      // Includes AbortError from the timeout above.
      console.warn("Availability check failed; assuming available:", error.message);
      return null;
    } finally {
      clearTimeout(timeout);
    }
  }

  /**
   * Refresh availability and reflect any change in the UI.
   *
   * @param {boolean} announceTransition - when true, a staffed -> ai_only
   *   change injects the "our team has gone offline" message into the thread.
   *   Suppressed on the very first load, where there is no transition to
   *   announce and the banner already says the same thing.
   */
  async refreshAvailability(announceTransition = true) {
    const status = await this.fetchAvailability();
    if (!status) {
      return; // fail open; keep whatever we had
    }

    const previous = this.availabilityState;
    this.availability = status;
    this.availabilityState = status.state;

    if (
      announceTransition &&
      previous === "staffed" &&
      status.state === "ai_only" &&
      this.messages.length > 0
    ) {
      // Only worth saying if there is a conversation in progress. On an empty
      // thread the banner carries the same information without the noise.
      const text = (status.messages && status.messages.went_offline) || "";
      if (text) {
        this.addMessage(text, "bot", true);
      }
    }

    this.applyAvailabilityToUI();
  }

  /** True when the API says this agent is not operating right now. */
  isChatClosed() {
    return this.availability != null && this.availability.state === "closed";
  }

  /** True when the AI is answering but no human can take over. */
  isAiOnly() {
    return this.availability != null && this.availability.state === "ai_only";
  }

  /**
   * Format an ISO timestamp as a friendly "back at" string in the *business's*
   * timezone, not the visitor's. Someone browsing from Sydney needs to know
   * the shop opens 9am Dublin time, and being told "6pm your time" invites an
   * off-by-one-day mistake.
   */
  formatNextOpen(isoString, timezone) {
    if (!isoString) return "";
    try {
      const date = new Date(isoString);
      if (isNaN(date.getTime())) return "";
      const options = {
        weekday: "long",
        hour: "numeric",
        minute: "2-digit",
        timeZoneName: "short",
      };
      if (timezone) {
        options.timeZone = timezone;
      }
      return new Intl.DateTimeFormat(undefined, options).format(date);
    } catch (error) {
      // Intl throws RangeError on an unknown timeZone in some engines. Falling
      // back to no "back at" line beats rendering "Invalid Date" at a visitor.
      console.warn("Could not format next-open time:", error.message);
      return "";
    }
  }

  /**
   * Apply the current availability state to the rendered panel.
   *
   * Idempotent: safe to call on every refresh. Removes its own previously
   * inserted nodes before deciding what to insert, so it never stacks
   * duplicate banners.
   */
  applyAvailabilityToUI() {
    const chatBody = this.target.querySelector(".chat-body");
    if (!chatBody) {
      return; // panel not open (bubble state) — nothing to update
    }

    // Clear anything we added on a previous pass.
    chatBody.querySelectorAll(".chat-availability-notice").forEach(node => node.remove());

    if (this.isChatClosed()) {
      chatBody.appendChild(this.buildClosedNotice());
    } else if (this.isAiOnly()) {
      // Banner goes at the TOP of the body so it reads as a standing condition
      // of the conversation rather than as a message someone just sent.
      chatBody.insertBefore(this.buildAiOnlyBanner(), chatBody.firstChild);
    }

    this.setComposerEnabled(!this.isChatClosed());
  }

  /** The offline panel shown when the chat is closed. */
  buildClosedNotice() {
    const notice = document.createElement("div");
    notice.className = "chat-availability-notice chat-availability-closed";

    const icon = document.createElement("div");
    icon.className = "chat-availability-icon";
    icon.textContent = "🕐";
    notice.appendChild(icon);

    const heading = document.createElement("div");
    heading.className = "chat-availability-heading";
    heading.textContent = this.availability.message || "We're currently offline.";
    notice.appendChild(heading);

    const when = this.formatNextOpen(
      this.availability.next_open_at,
      this.availability.timezone
    );
    if (when) {
      const sub = document.createElement("div");
      sub.className = "chat-availability-sub";
      sub.textContent = `We're back ${when}`;
      notice.appendChild(sub);
    }

    return notice;
  }

  /** The standing banner shown when no human is available. */
  buildAiOnlyBanner() {
    const banner = document.createElement("div");
    banner.className = "chat-availability-notice chat-availability-ai-only";
    banner.textContent = this.availability.message || "";
    return banner;
  }

  /**
   * Enable or disable everything the visitor could use to send something.
   *
   * The send button, file upload and the common-input shortcut buttons all
   * have to be covered, not just the text field — a disabled input with a live
   * send button is a bug report waiting to happen.
   */
  setComposerEnabled(enabled) {
    const input = this.target.querySelector('.chat-input input[type="text"]');
    if (input) {
      input.disabled = !enabled;
      if (!enabled) {
        input.value = "";
        input.placeholder =
          (this.availability && this.availability.message) || "Chat unavailable";
      } else {
        input.placeholder = this.phrases.ph;
      }
    }

    this.target
      .querySelectorAll(".chat-input button, .file-upload-label, .common-input-button")
      .forEach(node => {
        if (node.tagName === "BUTTON") {
          node.disabled = !enabled;
        }
        node.style.opacity = enabled ? "" : "0.5";
        node.style.pointerEvents = enabled ? "" : "none";
      });
  }

  /** Begin the once-a-minute availability re-check while the panel is open. */
  startAvailabilityPolling() {
    this.stopAvailabilityPolling();
    this.availabilityTimer = setInterval(() => {
      this.refreshAvailability(true);
    }, this.availabilityPollInterval);
  }

  stopAvailabilityPolling() {
    if (this.availabilityTimer) {
      clearInterval(this.availabilityTimer);
      this.availabilityTimer = null;
    }
  }

  /**
   * Render a closed state from a 503 body.
   *
   * Covers the race where hours end between the 60s poll and the visitor
   * hitting send. The API's 503 detail carries the same field names as the
   * availability endpoint precisely so this needs no separate parsing.
   *
   * @returns {boolean} true if the response was an availability refusal and
   *   has been handled, false if the caller should treat it as a normal error.
   */
  handleUnavailableResponse(body) {
    const detail = body && body.detail ? body.detail : body;
    if (!detail || detail.error !== "agent_unavailable") {
      return false;
    }

    this.availability = {
      state: detail.state || "closed",
      message: detail.message || "",
      timezone: detail.timezone || null,
      next_open_at: detail.next_open_at || null,
      messages: (this.availability && this.availability.messages) || {},
    };
    this.availabilityState = this.availability.state;
    this.applyAvailabilityToUI();
    return true;
  }

  /**
   * Raise a non-retryable error when the API refuses on opening hours.
   *
   * Call this before any generic !response.ok check. A 503 from the chat
   * endpoints means the agent is outside its hours, which will still be true
   * in one second and in three — retrying it just delays the visitor seeing
   * why nothing happened.
   *
   * Returns without doing anything for every other status.
   */
  async throwIfUnavailable(response) {
    if (response.status !== 503) {
      return;
    }
    let body = null;
    try {
      body = await response.clone().json();
    } catch (parseError) {
      // A 503 from a proxy or load balancer rather than from us. Fall through
      // and let the caller's normal error handling deal with it.
      console.warn("503 with no JSON body; treating as a generic error");
      return;
    }
    if (!this.handleUnavailableResponse(body)) {
      return;
    }
    const error = new Error("Agent is outside its operating hours");
    error.noRetry = true;
    error.availabilityHandled = true;
    throw error;
  }

  async retryWithBackoff(fn, maxRetries = 3, initialDelay = 1000) {
    for (let attempt = 0; attempt < maxRetries; attempt++) {
      try {
        return await fn();
      } catch (error) {
        // Some failures are settled facts, not transient ones. Retrying a
        // closed chatbot three times with backoff just makes the visitor wait
        // longer to be told the same thing.
        if (error && error.noRetry) {
          throw error;
        }
        if (attempt === maxRetries - 1) {
          throw error;
        }
        const delay = initialDelay * Math.pow(2, attempt);
        console.warn(`Retry attempt ${attempt + 1}/${maxRetries} after ${delay}ms:`, error.message);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
  }

  // Resolve a config UI string that may be a plain string (used for every locale) or
  // a per-locale map like { en: "...", es: "..." }. Falls back to `en`, then to any
  // present value. Plain strings pass straight through, so legacy embeds are unchanged.
  localize(value, locale = this.locale) {
    if (value == null) return value;
    if (typeof value !== "object") return value;
    if (value[locale] != null) return value[locale];
    if (value.en != null) return value.en;
    const first = Object.values(value).find((v) => v != null);
    return first != null ? first : null;
  }

  // Point this.phrases at a fresh copy of the requested locale's chrome strings and
  // re-apply any (possibly localized) placeholder override on top.
  applyLocale(locale) {
    const table = phrases[locale] || phrases.en;
    this.phrases = { ...table };
    const ph = this.localize(this.config.placeholder, locale);
    if (ph) {
      this.phrases.ph = ph;
    }
  }

  // Switch the widget-chrome locale at runtime (from the pre-chat language selector).
  // Only affects widget-side UI — the value sent to the agent is unchanged.
  switchLocale(locale) {
    if (!locale || locale === this.locale || !phrases[locale]) {
      return;
    }
    this.locale = locale;
    this.applyLocale(locale);
    this.refreshChromeStrings();
  }

  // Re-apply this.phrases to already-rendered built-in chrome. Config-driven overlays
  // (start_questions, etc.) render after the gate, so they pick up the new locale on
  // first render and don't need refreshing here.
  refreshChromeStrings() {
    const q = (sel) => this.target && this.target.querySelector(sel);

    const input = q('.chat-input input[type="text"]');
    if (input && !input.disabled) {
      input.placeholder = this.phrases.ph;
    }
    const sendBtn = q('.chat-input button');
    if (sendBtn) {
      sendBtn.title = this.phrases.send;
      sendBtn.setAttribute("aria-label", this.phrases.send);
    }
    const attach = q('.file-upload-label');
    if (attach) {
      attach.title = `${this.phrases.attach} (up to ${this.maxFiles} files)`;
    }
    const minimize = q('.chat-minimize-btn');
    if (minimize) minimize.title = this.phrases.minimize;
    const close = q('.chat-close-btn');
    if (close) close.title = this.phrases.close;
    const maximize = q('.chat-maximize-btn');
    if (maximize) maximize.title = this.isMaximized ? this.phrases.restore : this.phrases.maximize;

    const gateSubmit = q('.start-inputs-submit');
    if (gateSubmit) gateSubmit.textContent = this.phrases.continue;
    const gateSkip = q('.start-inputs-skip');
    if (gateSkip) gateSkip.textContent = this.phrases.skip;
  }

  loadFontsAndAssets() {
    if (this.style.fontFamily === "google" && this.style.googleFont) {
      this.loadGoogleFont(this.style.googleFont, this.style.fontWeight);
    }

    if (this.style.favicon) {
      this.setFavicon(this.style.favicon);
    }
  }

  loadGoogleFont(fontName, weight) {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = `https://fonts.googleapis.com/css2?family=${fontName}:wght@${weight}&display=swap`;
    document.head.appendChild(link);
  }

  setFavicon(faviconUrl) {
    const link = document.createElement('link');
    link.rel = 'icon';
    link.type = 'image/x-icon';
    link.href = faviconUrl;

    const existingFavicon = document.querySelector('link[rel="icon"]');
    if (existingFavicon) {
      existingFavicon.remove();
    }

    document.head.appendChild(link);
  }

  injectStyles() {
    const bubblePosition = this.style.bubblePosition === "left" ? "left" : "right";
    const isEmbed = this.type === "embed";

    let fontFamily = this.style.font;
    if (this.style.fontFamily === "google") {
      fontFamily = `"${this.style.googleFont}", sans-serif`;
    } else if (this.style.fontFamily === "system") {
      fontFamily = this.style.font;
    }

    const styles = `
          /* Chat Bubble - only for bubble mode */
          .chat-bubble {
            position: fixed;
            bottom: 20px;
            ${bubblePosition}: 20px;
            width: ${this.style.bubbleSize};
            height: ${this.style.bubbleSize};
            background: linear-gradient(135deg, ${this.style.color} 0%, ${this.darkenColor(this.style.color, 15)} 100%);
            border-radius: 50%;
            box-shadow: 0 4px 20px ${this.hexToRgba(this.style.color, 0.4)}, 0 8px 32px rgba(0, 0, 0, 0.12);
            display: flex;
            align-items: center;
            justify-content: center;
            cursor: pointer;
            transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
            font-family: ${fontFamily};
            font-weight: ${this.style.fontWeight};
            z-index: 999;
            border: 2px solid rgba(255, 255, 255, 0.2);
          }
          .chat-bubble::before {
            content: '';
            position: absolute;
            inset: -2px;
            border-radius: 50%;
            padding: 2px;
            background: linear-gradient(135deg, rgba(255, 255, 255, 0.3), transparent);
            -webkit-mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
            -webkit-mask-composite: xor;
            mask-composite: exclude;
            opacity: 0.5;
          }
          .chat-bubble:hover {
            transform: translateY(-4px) scale(1.08);
            box-shadow: 0 8px 28px ${this.hexToRgba(this.style.color, 0.5)}, 0 12px 40px rgba(0, 0, 0, 0.18);
          }
          .chat-bubble:active {
            transform: translateY(-2px) scale(1.04);
          }
          .chat-bubble-icon {
            width: 32px;
            height: 32px;
            color: ${this.style.secondaryFontColor};
            filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.1));
          }
          .chat-bubble-icon svg {
            width: 100%;
            height: 100%;
          }
          .chat-bubble-icon-image {
            width: 36px;
            height: 36px;
            object-fit: contain;
            filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.1));
          }

          /* Chat Container */
          .chat-container {
            ${isEmbed ? `
              position: relative;
              width: 100%;
              height: 100%;
              bottom: auto;
              ${bubblePosition}: auto;
            ` : `
              position: fixed;
              bottom: 20px;
              ${bubblePosition}: 20px;
              width: ${this.style.chatWidth};
              height: ${this.style.chatHeight};
            `}
            background: #ffffff;
            display: flex;
            flex-direction: column;
            border-radius: ${isEmbed ? '0' : '12px'};
            box-shadow: ${isEmbed ? 'none' : '0 20px 60px rgba(0, 0, 0, 0.12), 0 8px 24px rgba(0, 0, 0, 0.08)'};
            font-family: ${fontFamily};
            font-weight: ${this.style.fontWeight};
            z-index: 1000;
            transition: all 0.4s cubic-bezier(0.4, 0, 0.2, 1);
            overflow: hidden;
            border: 1px solid rgba(0, 0, 0, 0.05);
          }
          .chat-container.maximized {
            bottom: 2.5%;
            ${bubblePosition}: 2.5%;
            width: 95%;
            height: 95%;
            border-radius: 12px;
          }
          .chat-container.maximized.mobile {
            bottom: 0;
            ${bubblePosition}: 0;
            width: 100%;
            height: 100%;
            border-radius: 0;
          }

          /* Chat Header */
          .chat-header {
            background: linear-gradient(135deg, ${this.style.color} 0%, ${this.darkenColor(this.style.color, 10)} 100%);
            color: ${this.style.secondaryFontColor};
            padding: 18px 20px;
            display: flex;
            justify-content: space-between;
            align-items: center;
            font-size: 16px;
            border-radius: ${isEmbed ? '0' : '12px 12px 0 0'};
            position: relative;
            z-index: 10;
            box-shadow: 0 2px 12px rgba(0, 0, 0, 0.08);
          }
          .chat-header::after {
            content: '';
            position: absolute;
            bottom: 0;
            left: 0;
            right: 0;
            height: 1px;
            background: rgba(0, 0, 0, 0.05);
          }
          .chat-header h3 {
            margin: 0;
            display: flex;
            align-items: center;
            gap: 10px;
            font-weight: 600;
            font-size: 18px;
          }
          .chat-avatar {
            width: 32px;
            height: 32px;
            border-radius: 50%;
            object-fit: cover;
            border: 2px solid rgba(255, 255, 255, 0.25);
            box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
          }
          .chat-header p {
            margin: 0;
            font-size: 13px;
            opacity: 0.9;
          }
          .chat-header button {
            background: rgba(255, 255, 255, 0.1);
            border: none;
            color: ${this.style.secondaryFontColor};
            cursor: pointer;
            transition: all 0.2s ease;
            border-radius: 6px;
            padding: 6px;
            width: 32px;
            height: 32px;
            display: flex;
            align-items: center;
            justify-content: center;
          }
          .chat-header button svg {
            width: 20px;
            height: 20px;
          }
          .chat-header button:hover {
            background: rgba(255, 255, 255, 0.25);
            transform: scale(1.05);
          }
          .chat-header button:active {
            transform: scale(0.95);
          }

          /* Chat Body */
          .chat-body {
            flex: 1;
            overflow-y: auto;
            overflow-x: hidden;
            padding: 24px 20px;
            display: flex;
            flex-direction: column;
            gap: 16px;
            font-size: 15px;
            color: #2c3e50;
            font-family: ${fontFamily};
            font-weight: ${this.style.fontWeight};
            background: linear-gradient(to bottom, #ffffff 0%, #fafbfc 100%);
          }
          /* Availability hours — see the "Availability hours" method block.
             .chat-availability-notice is the shared marker class that
             applyAvailabilityToUI() removes before each re-render, so both
             variants must carry it. */
          .chat-availability-notice {
            flex-shrink: 0;
            font-family: ${fontFamily};
          }
          .chat-availability-ai-only {
            background: ${this.hexToRgba(this.style.color, 0.08)};
            border: 1px solid ${this.hexToRgba(this.style.color, 0.2)};
            border-radius: 10px;
            padding: 10px 14px;
            font-size: 13px;
            line-height: 1.45;
            color: #2c3e50;
          }
          .chat-availability-closed {
            margin: auto 0;
            text-align: center;
            padding: 28px 20px;
            color: #55606b;
          }
          .chat-availability-closed .chat-availability-icon {
            font-size: 30px;
            line-height: 1;
            margin-bottom: 12px;
          }
          .chat-availability-closed .chat-availability-heading {
            font-size: 15px;
            font-weight: 600;
            color: #2c3e50;
            margin-bottom: 6px;
          }
          .chat-availability-closed .chat-availability-sub {
            font-size: 13.5px;
            line-height: 1.45;
          }
          .chat-body::-webkit-scrollbar {
            width: 6px;
          }
          .chat-body::-webkit-scrollbar-track {
            background: transparent;
            margin: 4px 0;
          }
          .chat-body::-webkit-scrollbar-thumb {
            background: rgba(0, 0, 0, 0.08);
            border-radius: 3px;
          }
          .chat-body::-webkit-scrollbar-thumb:hover {
            background: rgba(0, 0, 0, 0.14);
          }

          /* Chat Messages */
          .chat-message {
            padding: 12px 16px;
            border-radius: 12px;
            max-width: 85%;
            display: flex;
            align-items: flex-start;
            gap: 10px;
            white-space: pre-wrap;
            word-wrap: break-word;
            line-height: 1.6;
            animation: messageSlideIn 0.4s cubic-bezier(0.4, 0, 0.2, 1);
            position: relative;
          }
          @keyframes messageSlideIn {
            from {
              opacity: 0;
              transform: translateY(12px) scale(0.98);
            }
            to {
              opacity: 1;
              transform: translateY(0) scale(1);
            }
          }
          .chat-message.bot {
            background: linear-gradient(135deg, ${this.style.color} 0%, ${this.darkenColor(this.style.color, 8)} 100%);
            color: ${this.style.secondaryFontColor};
            align-self: flex-start;
            border-bottom-left-radius: 4px;
            box-shadow: 0 2px 12px ${this.hexToRgba(this.style.color, 0.15)};
          }
          .chat-message.user {
            background: linear-gradient(135deg, #f5f7fa 0%, #e8ecf1 100%);
            color: #2c3e50;
            align-self: flex-end;
            flex-direction: row-reverse;
            border-bottom-right-radius: 4px;
            box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
            border: 1px solid rgba(0, 0, 0, 0.04);
          }
          .message-avatar {
            width: 28px;
            height: 28px;
            border-radius: 50%;
            object-fit: cover;
            flex-shrink: 0;
            box-shadow: 0 2px 6px rgba(0, 0, 0, 0.12);
            border: 1.5px solid rgba(255, 255, 255, 0.8);
          }
          .chat-sender-name {
            font-size: 11px;
            font-weight: 600;
            opacity: 0.65;
            margin-bottom: 2px;
          }
          .message-content {
            flex: 1;
            font-size: 14px;
            line-height: 1.6;
          }
          .message-content strong {
            font-weight: 700;
          }
          .message-content em {
            font-style: italic;
          }
          .message-content ul,
          .message-content ol {
            margin: 8px 0;
            padding-left: 8px;
          }
          .message-content ul {
            list-style-type: disc;
          }
          .message-content ol {
            list-style-type: decimal;
          }
          .message-content li {
            margin: 4px 0;
            line-height: 1.5;
          }
          .message-content br {
            display: none;
          }
          .message-content h1,
          .message-content h2,
          .message-content h3,
          .message-content h4,
          .message-content h5,
          .message-content h6 {
            margin: 12px 0 8px 0;
            font-weight: 700;
            line-height: 1.3;
          }
          .message-content h1 {
            font-size: 20px;
          }
          .message-content h2 {
            font-size: 18px;
          }
          .message-content h3 {
            font-size: 16px;
          }
          .message-content h4 {
            font-size: 15px;
          }
          .message-content h5 {
            font-size: 14px;
          }
          .message-content h6 {
            font-size: 13px;
          }
          .message-content a {
            display: inline-block;
            padding: 6px 8px;
            margin: 2px 4px 2px 0;
            background: linear-gradient(135deg, rgba(255, 255, 255, 0.95) 0%, rgba(255, 255, 255, 0.85) 100%);
            border: 1.5px solid rgba(255, 255, 255, 0.5);
            border-radius: 8px;
            color: #2c3e50;
            text-decoration: none;
            font-weight: 500;
            font-size: 13px;
            transition: all 0.2s ease;
            box-shadow: 0 1px 3px rgba(0, 0, 0, 0.15);
          }
          .message-content a:hover {
            background: rgba(255, 255, 255, 1);
            border-color: rgba(255, 255, 255, 0.7);
            transform: translateY(-1px);
            box-shadow: 0 2px 6px rgba(0, 0, 0, 0.2);
            color: #1a252f;
          }
          .chat-message.user .message-content a {
            background: linear-gradient(135deg, rgba(255, 255, 255, 0.7) 0%, rgba(255, 255, 255, 0.5) 100%);
            border-color: rgba(0, 0, 0, 0.15);
            color: #2c3e50;
          }
          .chat-message.user .message-content a:hover {
            background: rgba(255, 255, 255, 0.9);
            border-color: rgba(0, 0, 0, 0.25);
            color: #1a252f;
          }
          .message-content img.inline-image {
            max-width: 100%;
            height: auto;
            border-radius: 8px;
            margin: 8px 0;
            display: block;
            box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
          }

          /* Chat Input */
          .chat-input {
            padding: 16px 20px 20px;
            display: flex;
            align-items: center;
            gap: 10px;
            background: #ffffff;
            border-top: 1px solid rgba(0, 0, 0, 0.06);
            box-shadow: 0 -4px 12px rgba(0, 0, 0, 0.02);
            flex-wrap: nowrap;
          }
          .chat-input input[type="text"] {
            flex: 1;
            padding: 13px 18px;
            border: 1.5px solid #e5e7eb;
            border-radius: 10px;
            font-size: 14px;
            font-family: ${fontFamily};
            font-weight: ${this.style.fontWeight};
            transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
            background: #f9fafb;
            color: #2c3e50;
          }
          .chat-input input[type="text"]:focus {
            outline: none;
            border-color: ${this.style.color};
            background: #ffffff;
            box-shadow: 0 0 0 3px ${this.hexToRgba(this.style.color, 0.08)}, 0 2px 8px rgba(0, 0, 0, 0.04);
            transform: translateY(-1px);
          }
          .chat-input input[type="text"]::placeholder {
            color: #9ca3af;
          }
          .chat-input input[type="text"]:disabled {
            opacity: 0.6;
            cursor: not-allowed;
            background: #f5f5f5;
          }
          .chat-input button {
            padding: 13px 20px;
            background: linear-gradient(135deg, ${this.style.color} 0%, ${this.darkenColor(this.style.color, 8)} 100%);
            color: ${this.style.secondaryFontColor};
            border: none;
            border-radius: 10px;
            cursor: pointer;
            font-family: ${fontFamily};
            font-weight: 600;
            font-size: 14px;
            transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
            box-shadow: 0 4px 14px ${this.hexToRgba(this.style.color, 0.25)};
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 6px;
            flex-shrink: 0;
            min-width: fit-content;
          }
          .chat-input button svg {
            width: 18px;
            height: 18px;
          }
          .chat-input button:hover {
            transform: translateY(-2px);
            box-shadow: 0 6px 20px ${this.hexToRgba(this.style.color, 0.35)};
          }
          .chat-input button:active {
            transform: translateY(-1px);
          }
          .chat-input button:disabled {
            opacity: 0.5;
            cursor: not-allowed;
            transform: none;
          }
          .chat-input input[type="file"] {
            display: none;
          }
          .chat-input label {
            background: #f0f0f0;
            color: ${this.style.color};
            padding: 10px 14px;
            border-radius: 10px;
            cursor: pointer;
            font-family: ${fontFamily};
            font-weight: ${this.style.fontWeight};
            transition: all 0.2s ease;
            display: flex;
            align-items: center;
            justify-content: center;
          }
          .chat-input label svg {
            width: 20px;
            height: 20px;
            stroke: ${this.style.color};
          }
          .chat-input label:hover {
            background: #e0e0e0;
            transform: scale(1.05);
          }
          .chat-input label:hover svg {
            stroke: ${this.darkenColor(this.style.color, 10)};
          }

          /* Common Inputs - First row visible, expandable */
          .common-inputs-wrapper {
            border-top: 1px solid rgba(0, 0, 0, 0.06);
            background: #fafafa;
          }
          .common-inputs-container {
            display: flex;
            gap: 8px;
            padding: 8px 12px;
            flex-wrap: wrap;
            max-height: 42px;
            overflow: hidden;
            transition: max-height 0.25s ease;
          }
          .common-inputs-wrapper.expanded .common-inputs-container {
            max-height: 200px;
          }
          .common-inputs-toggle {
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 4px;
            width: 100%;
            padding: 4px 12px 6px;
            background: transparent;
            border: none;
            cursor: pointer;
            font-family: ${fontFamily};
            font-size: 11px;
            font-weight: 500;
            color: #9ca3af;
            transition: all 0.2s ease;
          }
          .common-inputs-toggle:hover {
            color: ${this.style.color};
          }
          .common-inputs-toggle svg {
            width: 12px;
            height: 12px;
            transition: transform 0.2s ease;
          }
          .common-inputs-wrapper.expanded .common-inputs-toggle svg {
            transform: rotate(180deg);
          }
          .common-inputs-toggle.hidden {
            display: none;
          }
          .common-input-button {
            flex-shrink: 0;
            padding: 6px 12px;
            font-size: 13px;
            font-family: ${fontFamily};
            font-weight: 500;
            border-radius: 16px;
            background: #ffffff;
            border: 1px solid rgba(0, 0, 0, 0.1);
            cursor: pointer;
            white-space: nowrap;
            color: #374151;
            transition: all 0.2s ease;
          }
          .common-input-button:hover {
            background: ${this.hexToRgba(this.style.color, 0.08)};
            border-color: ${this.hexToRgba(this.style.color, 0.3)};
            color: ${this.style.color};
          }
          .common-input-button:active {
            transform: scale(0.98);
          }

          /* Loading Animation */
          .chat-loading {
            display: flex;
            align-items: center;
            gap: 12px;
            padding: 14px 18px;
            border-radius: 12px;
            max-width: 75%;
            align-self: flex-start;
            font-size: 14px;
            color: #6b7280;
            font-style: italic;
            background: linear-gradient(135deg, #f9fafb 0%, #f3f4f6 100%);
            border-bottom-left-radius: 4px;
            font-family: ${fontFamily};
            font-weight: ${this.style.fontWeight};
            animation: messageSlideIn 0.4s cubic-bezier(0.4, 0, 0.2, 1);
            box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
          }
          .chat-loading::before {
            content: '';
            width: 10px;
            height: 10px;
            background: ${this.style.color};
            border-radius: 50%;
            animation: pulse 1.4s ease-in-out infinite;
            box-shadow: 0 0 8px ${this.hexToRgba(this.style.color, 0.4)};
          }
          @keyframes pulse {
            0%, 100% {
              opacity: 0.4;
              transform: scale(0.85);
            }
            50% {
              opacity: 1;
              transform: scale(1.15);
            }
          }
          .chat-loading::after {
            content: "";
            display: inline-block;
            width: 1em;
            text-align: left;
            animation: loading-dots 1.5s infinite steps(3, end);
          }
          @keyframes loading-dots {
            0% {
              content: "";
            }
            33% {
              content: ".";
            }
            66% {
              content: "..";
            }
            100% {
              content: "...";
            }
          }

          /* Loading Overlay for File Upload */
          .loading-overlay {
            position: absolute;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            background: rgba(255, 255, 255, 0.95);
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            gap: 16px;
            z-index: 1000;
            border-radius: 16px;
          }
          .loading-spinner {
            width: 40px;
            height: 40px;
            border: 4px solid #f3f3f3;
            border-top: 4px solid ${this.style.color};
            border-radius: 50%;
            animation: spin 1s linear infinite;
          }
          @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
          }
          .loading-text {
            font-size: 14px;
            color: #666;
            font-family: ${fontFamily};
          }

          /* File Message Styles */
          .file-message {
            background: #f0f0f0 !important;
            padding: 12px 16px;
            border-radius: 12px;
            max-width: 300px;
          }
          .file-info {
            display: flex;
            flex-direction: column;
            gap: 4px;
          }
          .file-upload-badge {
            position: absolute;
            top: -4px;
            right: -4px;
            background: ${this.style.color};
            color: white;
            border-radius: 50%;
            width: 18px;
            height: 18px;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 11px;
            font-weight: bold;
            font-family: ${fontFamily};
          }
          .file-name {
            font-weight: 500;
            word-break: break-word;
          }
          .file-size {
            font-size: 0.85em;
            color: #666;
          }

          /* Start Questions Overlay */
          .start-questions-overlay {
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: flex-start;
            gap: 16px;
            padding: 24px 20px;
            animation: fadeIn 0.3s ease-in-out;
            width: 100%;
            box-sizing: border-box;
          }
          @keyframes fadeIn {
            from {
              opacity: 0;
            }
            to {
              opacity: 1;
            }
          }
          @keyframes fadeOut {
            from {
              opacity: 1;
            }
            to {
              opacity: 0;
            }
          }
          .start-questions-overlay.fade-out {
            animation: fadeOut 0.3s ease-in-out;
          }
          .start-questions-title {
            font-size: 16px;
            font-weight: 600;
            color: #2c3e50;
            margin-bottom: 6px;
            text-align: left;
            font-family: ${fontFamily};
            width: 100%;
            max-width: 340px;
          }
          .start-questions-subtitle {
            font-size: 12px;
            color: #6b7280;
            margin-bottom: 8px;
            text-align: left;
            font-family: ${fontFamily};
            width: 100%;
            max-width: 340px;
          }
          .start-questions-skip {
            padding: 8px 16px;
            background: transparent;
            border: none;
            color: #9ca3af;
            cursor: pointer;
            transition: all 0.2s ease;
            font-family: ${fontFamily};
            font-weight: ${this.style.fontWeight};
            font-size: 12px;
            margin-top: 8px;
            align-self: center;
          }
          .start-questions-skip:hover {
            color: #6b7280;
          }
          .start-questions-container {
            display: flex;
            flex-direction: column;
            gap: 10px;
            width: 100%;
            max-width: 340px;
            margin-top: 12px;
          }
          .start-question-button {
            padding: 12px 16px;
            background: linear-gradient(135deg, #ffffff 0%, #f9fafb 100%);
            border: 2px solid ${this.hexToRgba(this.style.color, 0.2)};
            border-radius: 8px;
            color: #2c3e50;
            cursor: pointer;
            transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
            font-family: ${fontFamily};
            font-weight: ${this.style.fontWeight};
            font-size: 14px;
            text-align: left;
            line-height: 1.5;
            box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
          }
          .start-question-button:hover {
            background: linear-gradient(135deg, ${this.hexToRgba(this.style.color, 0.08)} 0%, ${this.hexToRgba(this.style.color, 0.04)} 100%);
            border-color: ${this.style.color};
            transform: translateY(-2px);
            box-shadow: 0 6px 20px ${this.hexToRgba(this.style.color, 0.15)}, 0 4px 12px rgba(0, 0, 0, 0.08);
          }
          .start-question-button:active {
            transform: translateY(-1px);
          }

          /* Start Inputs Overlay */
          .start-inputs-overlay {
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: flex-start;
            gap: 16px;
            padding: 24px 20px;
            animation: fadeIn 0.3s ease-in-out;
            width: 100%;
          }
          .start-inputs-overlay.fade-out {
            animation: fadeOut 0.3s ease-in-out;
          }
          .start-inputs-container {
            display: flex;
            flex-direction: column;
            gap: 16px;
            width: 100%;
            max-width: 340px;
          }
          .start-input-field {
            display: flex;
            flex-direction: column;
            gap: 6px;
          }
          .start-input-label {
            font-size: 13px;
            font-weight: 600;
            color: #2c3e50;
            font-family: ${fontFamily};
          }
          .start-input-text {
            padding: 10px 12px;
            border: 2px solid ${this.hexToRgba(this.style.color, 0.2)};
            border-radius: 6px;
            font-family: ${fontFamily};
            font-size: 14px;
            color: #2c3e50;
            background: #ffffff;
            transition: all 0.2s ease;
            outline: none;
          }
          .start-input-text:focus {
            border-color: ${this.style.color};
            box-shadow: 0 0 0 3px ${this.hexToRgba(this.style.color, 0.1)};
          }
          .start-input-helper {
            font-size: 11px;
            color: #6b7280;
            font-family: ${fontFamily};
            margin-top: -2px;
          }
          .start-input-buttons {
            display: flex;
            gap: 8px;
            flex-wrap: wrap;
            border: 2px solid transparent;
            border-radius: 6px;
          }
          .start-input-button {
            flex: 1;
            min-width: 90px;
            padding: 10px 14px;
            border: 2px solid ${this.hexToRgba(this.style.color, 0.2)};
            border-radius: 6px;
            background: #ffffff;
            color: #2c3e50;
            font-family: ${fontFamily};
            font-size: 14px;
            cursor: pointer;
            transition: all 0.2s ease;
          }
          .start-input-button:hover {
            border-color: ${this.style.color};
          }
          .start-input-button.selected {
            background: ${this.style.color};
            border-color: ${this.style.color};
            color: #ffffff;
            font-weight: 600;
          }
          .start-inputs-button-container {
            display: flex;
            gap: 10px;
            width: 100%;
            max-width: 340px;
            margin-top: 8px;
          }
          .start-inputs-submit {
            flex: 1;
            padding: 12px 16px;
            background: linear-gradient(135deg, ${this.style.color} 0%, ${this.hexToRgba(this.style.color, 0.8)} 100%);
            border: none;
            border-radius: 8px;
            color: white;
            cursor: pointer;
            transition: all 0.3s ease;
            font-family: ${fontFamily};
            font-weight: 600;
            font-size: 14px;
            box-shadow: 0 2px 8px ${this.hexToRgba(this.style.color, 0.3)};
          }
          .start-inputs-submit:hover {
            transform: translateY(-2px);
            box-shadow: 0 6px 20px ${this.hexToRgba(this.style.color, 0.4)};
          }
          .start-inputs-submit:active {
            transform: translateY(-1px);
          }
          .start-inputs-skip {
            padding: 12px 24px;
            background: transparent;
            border: 2px solid #e5e7eb;
            border-radius: 8px;
            color: #6b7280;
            cursor: pointer;
            transition: all 0.2s ease;
            font-family: ${fontFamily};
            font-weight: 600;
            font-size: 14px;
          }
          .start-inputs-skip:hover {
            border-color: #9ca3af;
            color: #4b5563;
          }

          /* Session Ended Indicator */
          .session-ended-indicator {
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            padding: 24px;
            margin: 16px 0;
            background: linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%);
            border: 2px solid #0ea5e9;
            border-radius: 12px;
            text-align: center;
            animation: fadeIn 0.5s ease-in-out;
          }

          .ended-icon {
            width: 48px;
            height: 48px;
            background: #0ea5e9;
            color: white;
            border-radius: 50%;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 24px;
            font-weight: bold;
            margin-bottom: 12px;
            box-shadow: 0 4px 12px rgba(14, 165, 233, 0.3);
          }

          .ended-message {
            font-size: 16px;
            font-weight: 600;
            color: #0c4a6e;
            margin-bottom: 16px;
          }

          .btn-new-chat {
            padding: 10px 20px;
            background: ${this.style.color};
            color: ${this.style.secondaryFontColor};
            border: none;
            border-radius: 8px;
            font-weight: 600;
            cursor: pointer;
            transition: all 0.2s ease;
            font-family: ${fontFamily};
          }

          .btn-new-chat:hover {
            transform: translateY(-2px);
            box-shadow: 0 4px 12px ${this.hexToRgba(this.style.color, 0.3)};
          }

          /* Mobile Responsive */
          @media (max-width: 768px) {
            .chat-bubble {
              width: 64px;
              height: 64px;
              bottom: 16px;
              ${bubblePosition}: 16px;
            }
            .chat-bubble-icon {
              font-size: 32px;
            }
            .chat-bubble-icon-image {
              width: 42px;
              height: 42px;
            }
            .chat-container:not(.maximized) {
              bottom: 16px;
              ${bubblePosition}: 16px;
              width: calc(100vw - 32px);
              height: calc(100vh - 32px);
              max-width: 420px;
              max-height: 640px;
            }
            .chat-header {
              padding: 14px 16px;
            }
            .chat-header h3 {
              font-size: 16px;
            }
            .chat-header button {
              font-size: 22px;
              width: 36px;
              height: 36px;
            }
            .chat-body {
              padding: 16px;
            }
            .chat-input {
              padding: 10px 12px;
              gap: 6px;
            }
            .chat-input input[type="text"] {
              padding: 10px 12px;
              font-size: 16px;
              min-width: 0;
              flex: 1 1 auto;
            }
            .chat-input button {
              padding: 10px;
              font-size: 14px;
              flex-shrink: 0;
              min-width: 42px;
              width: 42px;
              height: 42px;
            }
            .chat-input button svg {
              width: 20px;
              height: 20px;
            }
            .chat-input label {
              padding: 12px 16px;
            }
            .chat-input label svg {
              width: 18px;
              height: 18px;
            }
            .start-questions-overlay {
              padding: 20px 16px;
            }
            .start-questions-title {
              font-size: 15px;
              max-width: 100%;
            }
            .start-questions-subtitle {
              font-size: 12px;
              margin-bottom: 12px;
              max-width: 100%;
            }
            .start-questions-container {
              max-width: 100%;
              margin-top: 0;
            }
            .start-questions-skip {
              font-size: 11px;
            }
            .start-question-button {
              padding: 14px 16px;
              font-size: 14px;
            }
            .common-inputs-container {
              padding: 6px 10px;
              gap: 6px;
              max-height: 36px;
            }
            .common-inputs-toggle {
              padding: 3px 10px 5px;
              font-size: 10px;
            }
            .common-input-button {
              padding: 5px 10px;
              font-size: 12px;
            }
          }

          /* Extra small mobile devices */
          @media (max-width: 380px) {
            .chat-input {
              padding: 8px 10px;
              gap: 5px;
            }
            .chat-input input[type="text"] {
              padding: 9px 10px;
              font-size: 14px;
              min-width: 0;
            }
            .chat-input button {
              padding: 9px;
              min-width: 38px;
              width: 38px;
              height: 38px;
            }
            .chat-input button svg {
              width: 18px;
              height: 18px;
            }
          }
        `;

    const styleSheet = document.createElement("style");
    styleSheet.type = "text/css";
    styleSheet.textContent = styles;
    document.head.appendChild(styleSheet);
  }

  darkenColor(color, percentage) {
    // Convert hex to RGB
    let r = parseInt(color.slice(1, 3), 16);
    let g = parseInt(color.slice(3, 5), 16);
    let b = parseInt(color.slice(5, 7), 16);

    // Darken by percentage
    r = Math.floor(r * (1 - percentage / 100));
    g = Math.floor(g * (1 - percentage / 100));
    b = Math.floor(b * (1 - percentage / 100));

    // Convert back to hex
    return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
  }

  hexToRgba(hex, alpha) {
    // Remove # if present
    hex = hex.replace('#', '');

    // Parse hex values
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);

    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  parseMarkdown(text) {
    // Escape HTML to prevent XSS
    const escapeHtml = (str) => {
      const div = document.createElement('div');
      div.textContent = str;
      return div.innerHTML;
    };

    // Split into lines for list processing
    const lines = text.split('\n');
    const parsed = [];
    let inList = null; // 'ul' or 'ol' or null
    let listItems = [];

    const flushList = () => {
      if (inList && listItems.length > 0) {
        const tag = inList;
        const items = listItems.map(item => `<li>${item}</li>`).join('');
        parsed.push(`<${tag}>${items}</${tag}>`);
        listItems = [];
        inList = null;
      }
    };

    lines.forEach((line, index) => {
      // Check for headers (# H1, ## H2, etc.)
      const headerMatch = line.match(/^(#{1,6})\s+(.+)$/);
      if (headerMatch) {
        flushList();
        const level = headerMatch[1].length;
        // Trim the header text and remove trailing colons
        const headerText = this.parseInlineMarkdown(escapeHtml(headerMatch[2].trim().replace(/:$/, '')));
        parsed.push(`<h${level}>${headerText}</h${level}>`);
        return;
      }

      // Check for unordered list (- or *)
      const ulMatch = line.match(/^[\s]*[-*]\s+(.+)$/);
      if (ulMatch) {
        if (inList !== 'ul') {
          flushList();
          inList = 'ul';
        }
        listItems.push(this.parseInlineMarkdown(escapeHtml(ulMatch[1])));
        return;
      }

      // Check for ordered list (1. 2. etc)
      const olMatch = line.match(/^[\s]*\d+\.\s+(.+)$/);
      if (olMatch) {
        if (inList !== 'ol') {
          flushList();
          inList = 'ol';
        }
        listItems.push(this.parseInlineMarkdown(escapeHtml(olMatch[1])));
        return;
      }

      // Not a list item, flush any pending list
      flushList();

      // Parse inline markdown for regular lines
      if (line.trim() === '') {
        parsed.push('<br>');
      } else {
        parsed.push(this.parseInlineMarkdown(escapeHtml(line)));
      }
    });

    // Flush any remaining list
    flushList();

    return parsed.join('\n');
  }

  parseInlineMarkdown(text) {
    // Images: ![alt](url) - parse first before links
    text = text.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '<img src="$2" alt="$1" class="inline-image" />');

    // Links: [text](url) - parse before bold/italic to avoid conflicts
    text = text.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');

    // Bold: **text** or __text__
    text = text.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    text = text.replace(/__(.+?)__/g, '<strong>$1</strong>');

    // Italic: *text* or _text_
    // Match * or _ that are either at word boundaries or surrounded by spaces/punctuation
    text = text.replace(/(\s|^)\*([^\*\s].*?[^\*\s]|\S)\*(\s|$|[,.!?;:])/g, '$1<em>$2</em>$3');
    text = text.replace(/(\s|^)_([^_\s].*?[^_\s]|\S)_(\s|$|[,.!?;:])/g, '$1<em>$2</em>$3');

    return text;
  }

  formatContextVariables() {
    // If no context variables are set, return empty string
    if (!this.contextVariables || typeof this.contextVariables !== 'object' || Object.keys(this.contextVariables).length === 0) {
      return '';
    }

    const contextLines = ['\n\n###START_CONTEXT###\n', '\nThe following context variables are set by the system, and are hidden from the user:\n'];

    let index = 1;
    for (const [key, config] of Object.entries(this.contextVariables)) {
      if (!config || typeof config !== 'object') continue;

      const value = config.value !== undefined ? config.value : '';
      const description = config.description || '';

      contextLines.push(`${index}. ${key}`);
      contextLines.push(`    - value: ${value}`);
      if (description) {
        contextLines.push(`    - description: "${description}"`);
      }

      index++;
    }

    contextLines.push('\n###END_CONTEXT###');

    return contextLines.join('\n');
  }

  stripContextFromMessage(text) {
    // Remove everything between ###START_CONTEXT### and ###END_CONTEXT### including the markers
    if (!text) return text;
    return text.replace(/###START_CONTEXT###[\s\S]*?###END_CONTEXT###/g, '').trim();
  }

  renderBubble() {
    const bubble = document.createElement("div");
    bubble.className = "chat-bubble";

    if (this.style.bubbleIconImage) {
      const iconImage = document.createElement("img");
      iconImage.src = this.style.bubbleIconImage;
      iconImage.alt = "Chat";
      iconImage.className = "chat-bubble-icon-image";
      bubble.appendChild(iconImage);
    } else if (this.style.bubbleIcon) {
      bubble.innerHTML = `<span class="chat-bubble-icon">${this.style.bubbleIcon}</span>`;
    } else {
      bubble.innerHTML = `<span class="chat-bubble-icon">${SVG_ICONS.chat}</span>`;
    }

    bubble.addEventListener("click", () => this.renderChatWindow());
    this.target.appendChild(bubble);
  }

  async renderChatWindow() {
    // Hours must be known before the panel paints, or a closed chat briefly
    // shows a usable composer. The constructor warms this, so on a normal
    // click there is nothing to wait for; the await only bites when the
    // warm-up is still in flight or failed. announceTransition=false because
    // opening the panel is not a transition — the banner says the same thing.
    if (this.availability === null) {
      await this.refreshAvailability(false);
    }

    this.target.innerHTML = "";

    // Don't initialize session yet - wait for first user message (lazy loading)
    // This prevents creating sessions that are never used
    if (!this.sessionId) {
      // Try to resume from URL or cookies
      const urlSessionId = this.getSessionIdFromURL();
      if (urlSessionId) {
        console.log(`Resuming session from URL: ${urlSessionId}`);
        this.sessionId = urlSessionId;
        await this.loadSessionHistory();
      } else if (this.config.enableCookies && this.cookiesEnabled) {
        this.sessionData = this.loadSessionData();
        if (this.sessionData) {
          console.log(`Resuming session from cookies: ${this.sessionData.sessionId}`);
          this.sessionId = this.sessionData.sessionId;
          await this.loadSessionHistory();
        }
      }
    }

    const chatWindow = document.createElement("div");
    chatWindow.className = "chat-container";

    const chatHeader = document.createElement("div");
    chatHeader.className = "chat-header";

    // Create header title with optional avatar
    const headerTitle = document.createElement("h3");

    if (this.style.chatAvatar) {
      const avatar = document.createElement("img");
      avatar.className = "chat-avatar";
      avatar.src = this.style.chatAvatar;
      avatar.alt = "Chat Assistant";
      headerTitle.appendChild(avatar);
    }

    // optional title
    if (this.config.headerTitle) {
      const titleText = document.createTextNode(this.localize(this.config.headerTitle));
      headerTitle.appendChild(titleText);
    }
    chatHeader.appendChild(headerTitle);

    // Create button container
    const buttonContainer = document.createElement("div");
    buttonContainer.style.display = "flex";
    buttonContainer.style.gap = "8px";

    const minimizeButton = document.createElement("button");
    minimizeButton.className = "chat-minimize-btn";
    minimizeButton.innerHTML = SVG_ICONS.minimize;
    minimizeButton.title = this.phrases.minimize;
    minimizeButton.addEventListener("click", () => {
      this.stopPolling();
      // Nothing to update once the panel is gone; the timer would leak and
      // keep hitting the API for every minimised widget on the page.
      this.stopAvailabilityPolling();
      this.target.innerHTML = "";
      this.renderBubble();
    });

    const closeButton = document.createElement("button");
    closeButton.className = "chat-close-btn";
    closeButton.innerHTML = SVG_ICONS.close;
    closeButton.title = this.phrases.close;
    closeButton.addEventListener("click", () => {
      if (confirm("Are you sure you want to close the chat? The session will be lost.")) {
        this.stopPolling();
        this.stopAvailabilityPolling();
        this.messages = [];
        this.sessionId = null;

        if (this.cookiesEnabled) {
          this.deleteCookie(`chatbot_${this.id}_session`);
        }

        this.target.innerHTML = "";
        this.renderBubble();
      }
    });

    const maximizeButton = document.createElement("button");
    maximizeButton.className = "chat-maximize-btn";
    maximizeButton.innerHTML = SVG_ICONS.maximize;
    maximizeButton.title = this.phrases.maximize;
    maximizeButton.addEventListener("click", () => {
      this.isMaximized = !this.isMaximized;
      maximizeButton.innerHTML = this.isMaximized ? SVG_ICONS.restore : SVG_ICONS.maximize;
      maximizeButton.title = this.isMaximized ? this.phrases.restore : this.phrases.maximize;
      chatWindow.classList.toggle("maximized");

      if (this.isMobile) {
        chatWindow.classList.toggle("mobile");
      }
    });

    if (this.config.newChatButton) {
      const newChatButton = document.createElement("button");
      newChatButton.innerHTML = SVG_ICONS.chat;
      newChatButton.title = "New Chat";
      newChatButton.addEventListener("click", () => this.startNewChat());
      buttonContainer.appendChild(newChatButton);
    }

    buttonContainer.appendChild(minimizeButton);
    buttonContainer.appendChild(maximizeButton);
    buttonContainer.appendChild(closeButton);

    if (this.config.enableSharing) {
      const shareButton = document.createElement("button");
      shareButton.innerHTML = SVG_ICONS.share;
      shareButton.title = "Share Session";
      shareButton.addEventListener("click", () => this.copySessionURL());
      buttonContainer.appendChild(shareButton);
    }

    chatHeader.appendChild(buttonContainer);

    const chatBody = this.createChatBody();
    const commonInputs = this.renderCommonInputs();
    const chatInput = this.createChatInput();

    chatWindow.appendChild(chatHeader);
    chatWindow.appendChild(chatBody);
    if (commonInputs) {
      chatWindow.appendChild(commonInputs);
    }
    chatWindow.appendChild(chatInput);

    this.target.appendChild(chatWindow);

    // Update file upload button visibility based on config
    this.updateFileUploadButton();

    if (this.messages.length > 0) {
      this.messages.forEach(msg => {
        // 2.2.0: replay keeps each reply's own name (a person's stays a person's).
        this.addMessage(msg.content, msg.sender, false, msg.sender === "bot" ? msg.senderName : undefined);
      });
    } else if (this.config.welcomeMessage) {
      // Store welcome message so it's tracked in message count
      this.addMessage(this.localize(this.config.welcomeMessage), "bot", true);
    }

    // Render start inputs first if configured, otherwise show start questions.
    // Skipped entirely when closed: these are prompts to start a conversation,
    // and offering a visitor a button that cannot do anything is worse than
    // offering nothing.
    if (!this.isChatClosed()) {
      const startInputsOverlay = this.renderStartInputs();
      if (startInputsOverlay) {
        chatBody.appendChild(startInputsOverlay);
        this.setComposerVisible(false);
      } else {
        // Only show start questions if no start inputs
        const startQuestionsOverlay = this.renderStartQuestions();
        if (startQuestionsOverlay) {
          chatBody.appendChild(startQuestionsOverlay);
          this.setComposerVisible(false);
        }
      }
    }

    // Reflect hours in the freshly rendered panel. Must run after the body,
    // composer and any history exist — applyAvailabilityToUI queries for them.
    this.applyAvailabilityToUI();
    this.startAvailabilityPolling();

    // Only start polling if we have a session (resumed from URL or cookies)
    // For new chats, polling will start after first message is sent
    if (this.sessionId) {
      this.startPolling();
    }
  }

  createChatBody() {
    const chatBody = document.createElement("div");
    chatBody.className = "chat-body";
    return chatBody;
  }

  updateFileUploadButton() {
    // Show or hide file upload button based on agent config
    const fileLabel = this.target.querySelector('.file-upload-label');
    if (fileLabel) {
      fileLabel.style.display = this.fileUploadEnabled ? 'flex' : 'none';
    }
  }

  async handleMultipleFileUpload(files) {
    // Show loading overlay for multiple files
    this.showLoadingOverlay(`Preparing to upload ${files.length} file(s)...`);

    // Initialize session if not already started
    if (!this.sessionId) {
      try {
        await this.startNewSessionForFileUpload();
      } catch (error) {
        this.hideLoadingOverlay();
        this.showError('Failed to initialize session for file upload. Please try again.', 'error');
        console.error('Session initialization error:', error);
        return;
      }
    }

    if (!this.orgId || !this.orgGroupId) {
      this.hideLoadingOverlay();
      this.showError('Session not properly initialized. Please refresh and try again.', 'error');
      return;
    }

    try {
      // Update loading overlay
      this.showLoadingOverlay(`Uploading ${files.length} file(s)...`);

      // Create upload promises for all files with timeout
      const uploadPromises = files.map(file => this.uploadSingleFile(file));

      // Wait for all uploads with a global timeout
      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Upload timeout - some files took too long to process')), this.uploadTimeout)
      );

      const results = await Promise.race([
        Promise.allSettled(uploadPromises),
        timeoutPromise
      ]);

      // Process results
      const successful = [];
      const failed = [];

      results.forEach((result, index) => {
        if (result.status === 'fulfilled' && result.value) {
          successful.push({ file: files[index], result: result.value });
        } else {
          failed.push({
            file: files[index],
            error: result.reason || result.value?.error || 'Upload failed'
          });
        }
      });

      this.hideLoadingOverlay();

      // Show summary
      if (successful.length > 0) {
        const fileNames = successful.map(s => s.file.name).join(', ');
        this.showError(`Successfully uploaded ${successful.length} file(s): ${fileNames}`, 'success');

        // Send notification message with all uploaded files
        const fileMetadata = successful.map(s =>
          `[FILE_ID: ${s.result.file_id}] [FILE_TYPE: ${s.result.file_type}] [FILE_NAME: ${s.file.name}] [OCR_PROCESSED: ${s.result.ocr_processed !== false}]`
        ).join('\n');

        this.addMessage(
          `📎 Uploaded ${successful.length} file(s): ${fileNames}` +
          `\n###START_CONTEXT###\n` +
          fileMetadata +
          `\n###END_CONTEXT###`,
          "user"
        );
      }

      if (failed.length > 0) {
        const failedNames = failed.map(f => f.file.name).join(', ');
        this.showError(`Failed to upload ${failed.length} file(s): ${failedNames}`, 'error');
      }

    } catch (error) {
      console.error('Multiple file upload error:', error);
      this.hideLoadingOverlay();
      this.showError(`Failed to upload files: ${error.message}`, 'error');
    }
  }

  async uploadSingleFile(file) {
    /**
     * Upload a single file without waiting for OCR processing.
     * OCR will be triggered on-demand when the agent accesses the file.
     * Returns the upload result or throws an error
     */
    try {
      // Prepare form data
      const formData = new FormData();
      formData.append('file', file);
      formData.append('session_id', this.sessionId);
      formData.append('agent_id', this.assistant);
      formData.append('org_id', this.orgId);
      formData.append('org_group_id', this.orgGroupId);

      // Upload file
      const response = await fetch(`${this.server}/api/v1/files/upload`, {
        method: 'POST',
        body: formData
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.detail || `Upload failed: ${response.statusText}`);
      }

      const result = await response.json();

      // Add file message to chat
      this.addFileMessage(file, result);

      // NOTE: We no longer wait for OCR processing here.
      // OCR is triggered on-demand when the agent calls get_file_content() or search_file_contents().
      // This makes uploads much faster and only processes files when needed.

      return result;

    } catch (error) {
      console.error(`File upload error for ${file.name}:`, error);
      throw error;
    }
  }

  async handleFileUpload(file) {
    // Legacy single file upload - now redirects to multi-file handler
    return this.handleMultipleFileUpload([file]);
  }

  async handleFileUploadLegacy(file) {
    // Kept for reference - original single file upload implementation
    // Show loading overlay immediately at the start
    this.showLoadingOverlay(`Preparing to upload ${file.name}...`);

    // Initialize session if not already started
    if (!this.sessionId) {
      try {
        await this.startNewSessionForFileUpload();
      } catch (error) {
        // FIX #13: Use centralized error method instead of alert
        this.hideLoadingOverlay();
        this.showError('Failed to initialize session for file upload. Please try again.', 'error');
        console.error('Session initialization error:', error);
        return;
      }
    }

    if (!this.orgId || !this.orgGroupId) {
      // FIX #13: Use centralized error method instead of alert
      this.hideLoadingOverlay();
      this.showError('Session not properly initialized. Please refresh and try again.', 'error');
      return;
    }

    // Update loading overlay message for upload
    this.showLoadingOverlay(`Uploading ${file.name}...`);

    try {
      // Prepare form data
      const formData = new FormData();
      formData.append('file', file);
      formData.append('session_id', this.sessionId);
      formData.append('agent_id', this.assistant);
      formData.append('org_id', this.orgId);
      formData.append('org_group_id', this.orgGroupId);

      // Upload file
      const response = await fetch(`${this.server}/api/v1/files/upload`, {
        method: 'POST',
        body: formData
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.detail || `Upload failed: ${response.statusText}`);
      }

      const result = await response.json();

      // Add file message to chat
      this.addFileMessage(file, result);

      // Check if OCR is enabled and wait for completion FIRST before notifying agent
      if (result.ocr_processed === false) {
        // Show processing overlay
        this.showLoadingOverlay(`Processing ${file.name}...`);

        // Start polling for OCR completion
        await this.pollOCRStatus(result.file_id, file.name);
      } else {
        // No OCR needed, hide loading
        this.hideLoadingOverlay();
      }

      // Send notification message AFTER file is fully processed (OCR complete)
      // This ensures the agent is triggered with the processed file data available
      // Include structured metadata hidden from user but visible to agent
      this.addMessage(
        `📎 Uploaded: ${file.name}` +
        `\n###START_CONTEXT###\n` +
        `[FILE_ID: ${result.file_id}]\n` +
        `[FILE_TYPE: ${result.file_type}]\n` +
        `[OCR_PROCESSED: ${result.ocr_processed !== false}]\n` +
        `###END_CONTEXT###`,
        "user"
      );

    } catch (error) {
      console.error('File upload error:', error);
      this.hideLoadingOverlay();
      // FIX #13: Use centralized error method instead of alert
      this.showError(`Failed to upload file: ${error.message}`, 'error');
    }
  }

  async pollOCRStatus(fileId, fileName, maxAttempts = 30, intervalMs = 2000) {
    /**
     * Poll the server to check if OCR processing is complete.
     *
     * @param {string} fileId - The file ID to check
     * @param {string} fileName - The file name (for display)
     * @param {number} maxAttempts - Maximum number of polling attempts (default: 30)
     * @param {number} intervalMs - Interval between polls in milliseconds (default: 2000ms)
     */
    let attempts = 0;

    while (attempts < maxAttempts) {
      attempts++;

      try {
        // Wait before checking (except first attempt)
        if (attempts > 1) {
          await new Promise(resolve => setTimeout(resolve, intervalMs));
        }

        // Check OCR status via public file status endpoint
        const response = await fetch(
          `${this.server}/api/v1/files/status/${fileId}?session_id=${encodeURIComponent(this.sessionId)}`,
          {
            method: 'GET',
            headers: {
              'Content-Type': 'application/json'
            }
          }
        );

        if (!response.ok) {
          console.error('Failed to check OCR status:', response.statusText);
          break;
        }

        const fileStatus = await response.json();

        if (fileStatus.ocr_processed === true) {
          // OCR is complete!
          this.hideLoadingOverlay();
          console.log(`OCR completed for ${fileName} after ${attempts} attempts`);
          return true;
        }

        // Check for OCR errors
        if (fileStatus.ocr_error) {
          this.hideLoadingOverlay();
          console.error(`OCR failed for ${fileName}: ${fileStatus.ocr_error}`);
          return false;
        }

        // Update loading message with attempt count
        if (attempts > 5) {
          this.showLoadingOverlay(`Processing ${fileName}... (${attempts * intervalMs / 1000}s)`);
        }

      } catch (error) {
        console.error('Error polling OCR status:', error);
        break;
      }
    }

    // Max attempts reached or error occurred
    this.hideLoadingOverlay();
    console.warn(`OCR polling timed out for ${fileName} after ${attempts} attempts`);

    // Don't show an error to user - file is uploaded successfully, just OCR might take longer
    return false;
  }

  addFileMessage(file, uploadResult) {
    // Display uploaded file in chat
    const messageDiv = document.createElement("div");
    messageDiv.className = "chat-message user-message file-message";

    const fileInfo = document.createElement("div");
    fileInfo.className = "file-info";

    // Check if file is an image and small enough to show inline
    const isImage = file.type.startsWith('image/');
    const isSmallImage = isImage && file.size < 5 * 1024 * 1024; // 5MB threshold

    if (isSmallImage && uploadResult.signed_url) {
      // Show small images inline
      const img = document.createElement("img");
      img.src = uploadResult.signed_url;
      img.alt = file.name;
      img.style.maxWidth = "200px";
      img.style.maxHeight = "200px";
      img.style.borderRadius = "8px";
      img.style.marginBottom = "8px";
      fileInfo.appendChild(img);
    }

    // Show filename and size
    const fileName = document.createElement("div");
    fileName.className = "file-name";
    fileName.textContent = `📎 ${file.name}`;
    fileName.style.fontWeight = "500";

    const fileSize = document.createElement("div");
    fileSize.className = "file-size";
    fileSize.textContent = this.formatFileSize(file.size);
    fileSize.style.fontSize = "0.85em";
    fileSize.style.color = "#666";

    fileInfo.appendChild(fileName);
    fileInfo.appendChild(fileSize);

    messageDiv.appendChild(fileInfo);

    const chatBody = this.target.querySelector(".chat-body");
    if (chatBody) {
      chatBody.appendChild(messageDiv);
      chatBody.scrollTop = chatBody.scrollHeight;
    }
  }

  formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
  }

  showLoadingOverlay(message) {
    // Show loading overlay with message
    let overlay = this.target.querySelector('.loading-overlay');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.className = 'loading-overlay';
      overlay.innerHTML = `
        <div class="loading-spinner"></div>
        <div class="loading-text">${message}</div>
      `;
      const chatWindow = this.target.querySelector('.chat-container');
      if (chatWindow) {
        chatWindow.appendChild(overlay);
      }
    } else {
      const loadingText = overlay.querySelector('.loading-text');
      if (loadingText) {
        loadingText.textContent = message;
      }
      overlay.style.display = 'flex';
    }
  }

  hideLoadingOverlay() {
    const overlay = this.target.querySelector('.loading-overlay');
    if (overlay) {
      overlay.style.display = 'none';
    }
  }

  // Show/hide the bottom composer. Hidden while a start_inputs gate is up so the
  // gate can't be bypassed, then revealed once the gate is submitted (Continue/Skip).
  setComposerVisible(visible) {
    const el = this.target.querySelector('.chat-input');
    if (el) el.style.display = visible ? '' : 'none';
  }

  createChatInput() {
    const chatInput = document.createElement("div");
    chatInput.className = "chat-input";

    const inputField = document.createElement("input");
    inputField.type = "text";
    inputField.placeholder = this.phrases.ph;

    // File upload feature - supports multiple files (max 10)
    const fileInput = document.createElement("input");
    fileInput.type = "file";
    fileInput.id = `fileInput-${this.id}`;
    fileInput.style.display = "none";
    fileInput.multiple = true; // Enable multiple file selection

    const fileLabel = document.createElement("label");
    fileLabel.innerHTML = SVG_ICONS.attach;
    fileLabel.title = `${this.phrases.attach} (up to ${this.maxFiles} files)`;
    fileLabel.htmlFor = `fileInput-${this.id}`;
    fileLabel.className = "file-upload-label";
    fileLabel.style.display = "none"; // Hidden by default, shown when file upload enabled
    fileLabel.style.position = "relative"; // For badge positioning

    fileInput.addEventListener("change", (e) => {
      const files = Array.from(fileInput.files);
      if (files.length > 0) {
        if (files.length > this.maxFiles) {
          this.showError(`You can only upload up to ${this.maxFiles} files at once.`, 'warning');
          fileInput.value = ""; // Reset input
          return;
        }
        this.handleMultipleFileUpload(files);
        fileInput.value = ""; // Reset input
      }
    });

    const sendButton = document.createElement("button");
    sendButton.innerHTML = SVG_ICONS.send;
    sendButton.title = this.phrases.send;
    sendButton.setAttribute("aria-label", this.phrases.send);
    sendButton.addEventListener("click", () => {
      const message = inputField.value.trim();
      if (message) {
        this.addMessage(message, "user");
        inputField.value = "";
      }
    });

    inputField.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        const message = inputField.value.trim();
        if (message) {
          this.addMessage(message, "user");
          inputField.value = "";
        }
      }
    });

    chatInput.appendChild(inputField);
    chatInput.appendChild(fileInput);
    chatInput.appendChild(fileLabel);
    chatInput.appendChild(sendButton);

    return chatInput;
  }

  renderStartInputs() {
    // Only show if configured and no messages exist yet
    if (!this.config.start_inputs || !Array.isArray(this.config.start_inputs) || this.config.start_inputs.length === 0) {
      return null;
    }

    if (this.messages.length > 0) {
      return null;
    }

    // Limit to 4 inputs max
    const inputs = this.config.start_inputs.slice(0, 4);

    const overlay = document.createElement("div");
    overlay.className = "start-inputs-overlay";

    const container = document.createElement("div");
    container.className = "start-inputs-container";

    const inputElements = {};

    inputs.forEach((input, index) => {
      if (!input.display || !input.prompt) {
        console.warn("Invalid start_input configuration:", input);
        return;
      }

      const fieldContainer = document.createElement("div");
      fieldContainer.className = "start-input-field";

      const label = document.createElement("label");
      label.className = "start-input-label";
      label.textContent = this.localize(input.display);
      label.setAttribute("for", `start-input-${index}`);
      fieldContainer.appendChild(label);

      // A field is a single-select button group when it declares options
      // (or type "buttons"); otherwise it is a free-text input. Both feed the
      // same collectedInputs channel via a uniform getValue/markInvalid interface.
      const isButtons = input.type === "buttons" || (Array.isArray(input.options) && input.options.length > 0);

      if (isButtons) {
        const group = document.createElement("div");
        group.className = "start-input-buttons";
        group.id = `start-input-${index}`;
        const state = { value: "" };

        input.options.forEach((opt) => {
          const optDisplay = opt && typeof opt === "object" ? opt.display : opt;
          const optValue = opt && typeof opt === "object" && opt.value !== undefined ? opt.value : optDisplay;
          if (!optDisplay) {
            return;
          }
          const optButton = document.createElement("button");
          optButton.type = "button";
          optButton.className = "start-input-button";
          optButton.textContent = this.localize(optDisplay);
          optButton.addEventListener("click", () => {
            state.value = String(optValue);
            group.querySelectorAll(".start-input-button").forEach((b) => b.classList.remove("selected"));
            optButton.classList.add("selected");
            group.style.borderColor = "";
            // A language-selector option carries a `locale` code — switch the widget
            // chrome to it. The collected value (state.value) is untouched, so the
            // agent still receives the same "Preferred Language: <value>".
            if (opt && typeof opt === "object" && opt.locale) {
              this.switchLocale(opt.locale);
            }
          });
          group.appendChild(optButton);
        });

        fieldContainer.appendChild(group);
        inputElements[index] = {
          config: input,
          getValue: () => state.value,
          markInvalid: () => { group.style.borderColor = "#ef4444"; },
        };
      } else {
        const textInput = document.createElement("input");
        textInput.type = "text";
        textInput.className = "start-input-text";
        textInput.id = `start-input-${index}`;
        textInput.setAttribute("autocomplete", "off");
        textInput.setAttribute("maxlength", "250");
        fieldContainer.appendChild(textInput);
        inputElements[index] = {
          config: input,
          element: textInput,
          getValue: () => textInput.value.trim(),
          markInvalid: () => { textInput.style.borderColor = "#ef4444"; },
        };
      }

      if (input.helper) {
        const helper = document.createElement("div");
        helper.className = "start-input-helper";
        helper.textContent = this.localize(input.helper);
        fieldContainer.appendChild(helper);
      }

      container.appendChild(fieldContainer);
    });

    overlay.appendChild(container);

    // Button container
    const buttonContainer = document.createElement("div");
    buttonContainer.className = "start-inputs-button-container";

    // Submit/Continue button
    const submitButton = document.createElement("button");
    submitButton.className = "start-inputs-submit";
    submitButton.textContent = this.phrases.continue;
    submitButton.setAttribute("type", "button");

    const handleSubmit = () => {
      // Collect all input values
      let hasRequired = true;
      Object.keys(inputElements).forEach((key) => {
        const field = inputElements[key];
        const value = field.getValue();

        if (field.config.required && !value) {
          hasRequired = false;
          field.markInvalid();
          return;
        }

        if (value) {
          this.collectedInputs[field.config.prompt] = value;
        }
      });

      if (!hasRequired) {
        return;
      }

      // Remove overlay and show next step
      overlay.classList.add("fade-out");
      setTimeout(() => {
        if (overlay.parentNode) {
          overlay.parentNode.removeChild(overlay);
        }

        // Show start questions if they exist — composer stays hidden until the
        // user enters the chat (picks or skips a question).
        const startQuestionsOverlay = this.renderStartQuestions();
        if (startQuestionsOverlay) {
          const chatBody = this.target.querySelector('.chat-body');
          if (chatBody) {
            chatBody.appendChild(startQuestionsOverlay);
          }
        } else {
          // No questions — chat is now available, reveal the composer
          this.setComposerVisible(true);
          const inputField = this.target.querySelector('.chat-input input[type="text"]');
          if (inputField) {
            inputField.focus();
          }
        }
      }, 300);
    };

    submitButton.addEventListener("click", handleSubmit);
    buttonContainer.appendChild(submitButton);

    // Skip button (only show if all inputs are optional)
    const allOptional = inputs.every(input => !input.required);
    if (allOptional) {
      const skipButton = document.createElement("button");
      skipButton.className = "start-inputs-skip";
      skipButton.textContent = this.phrases.skip;
      skipButton.setAttribute("type", "button");
      skipButton.addEventListener("click", () => {
        overlay.classList.add("fade-out");
        setTimeout(() => {
          if (overlay.parentNode) {
            overlay.parentNode.removeChild(overlay);
          }

          // Show start questions if they exist — composer stays hidden until the
          // user enters the chat (picks or skips a question).
          const startQuestionsOverlay = this.renderStartQuestions();
          if (startQuestionsOverlay) {
            const chatBody = this.target.querySelector('.chat-body');
            if (chatBody) {
              chatBody.appendChild(startQuestionsOverlay);
            }
          } else {
            // No questions — chat is now available, reveal the composer
            this.setComposerVisible(true);
            const inputField = this.target.querySelector('.chat-input input[type="text"]');
            if (inputField) {
              inputField.focus();
            }
          }
        }, 300);
      });
      buttonContainer.appendChild(skipButton);
    }

    overlay.appendChild(buttonContainer);

    // Handle Enter key in text inputs (button-group fields have no text element)
    Object.values(inputElements).forEach((field) => {
      if (!field.element) {
        return;
      }
      field.element.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          handleSubmit();
        }
      });
    });

    return overlay;
  }

  renderStartQuestions() {
    // Only show if configured and no messages exist yet
    if (!this.config.start_questions || !Array.isArray(this.config.start_questions) || this.config.start_questions.length === 0) {
      return null;
    }

    if (this.messages.length > 0) {
      return null;
    }

    const overlay = document.createElement("div");
    overlay.className = "start-questions-overlay";

    // Add title if provided
    if (this.config.start_questions_title) {
      const title = document.createElement("div");
      title.className = "start-questions-title";
      title.textContent = this.localize(this.config.start_questions_title);
      overlay.appendChild(title);
    }

    // Add subtitle if provided
    if (this.config.start_questions_subtitle) {
      const subtitle = document.createElement("div");
      subtitle.className = "start-questions-subtitle";
      subtitle.textContent = this.localize(this.config.start_questions_subtitle);
      overlay.appendChild(subtitle);
    }

    const container = document.createElement("div");
    container.className = "start-questions-container";

    this.config.start_questions.forEach((question) => {
      if (!question.display || !question.prompt) {
        console.warn("Invalid start_question configuration:", question);
        return;
      }

      const button = document.createElement("button");
      button.className = "start-question-button";
      button.textContent = this.localize(question.display);
      button.setAttribute("type", "button");

      button.addEventListener("click", () => {
        // User picked a question — chat is now active, reveal the composer
        this.setComposerVisible(true);
        const inputField = this.target.querySelector('.chat-input input[type="text"]');
        if (inputField) {
          // Fill the input with the prompt
          inputField.value = question.prompt;

          // Trigger the message send
          this.addMessage(question.prompt, "user");

          // Clear the input
          inputField.value = "";
        }

        // Remove the overlay with fade-out animation
        overlay.classList.add("fade-out");
        setTimeout(() => {
          if (overlay.parentNode) {
            overlay.parentNode.removeChild(overlay);
          }
        }, 300);
      });

      container.appendChild(button);
    });

    overlay.appendChild(container);

    // Add skip button at the end
    const skipButton = document.createElement("button");
    skipButton.className = "start-questions-skip";
    skipButton.textContent = this.phrases.skip;
    skipButton.setAttribute("type", "button");
    skipButton.addEventListener("click", () => {
      // User skipped the questions — chat is now available, reveal the composer
      this.setComposerVisible(true);
      overlay.classList.add("fade-out");
      setTimeout(() => {
        if (overlay.parentNode) {
          overlay.parentNode.removeChild(overlay);
        }
        // Focus on the message input after the overlay is removed
        const inputField = this.target.querySelector('.chat-input input[type="text"]');
        if (inputField) {
          inputField.focus();
        }
      }, 300);
    });
    overlay.appendChild(skipButton);

    return overlay;
  }

  renderCommonInputs() {
    if (!this.config.common_inputs || !Array.isArray(this.config.common_inputs) || this.config.common_inputs.length === 0) {
      return null;
    }

    const wrapper = document.createElement("div");
    wrapper.className = "common-inputs-wrapper";

    const container = document.createElement("div");
    container.className = "common-inputs-container";

    // Limit to max 5 buttons to avoid clutter
    const buttons = this.config.common_inputs.slice(0, 5);

    buttons.forEach((input) => {
      if (!input.display || !input.prompt) {
        console.warn("Invalid common_input configuration:", input);
        return;
      }

      const button = document.createElement("button");
      button.className = "common-input-button";
      button.textContent = this.localize(input.display);
      button.setAttribute("type", "button");

      button.addEventListener("click", () => {
        const inputField = this.target.querySelector('.chat-input input[type="text"]');
        if (inputField) {
          inputField.value = input.prompt;
          this.addMessage(input.prompt, "user");
          inputField.value = "";
        }
      });

      container.appendChild(button);
    });

    // Toggle button (show more)
    const toggle = document.createElement("button");
    toggle.className = "common-inputs-toggle";
    toggle.setAttribute("type", "button");
    toggle.innerHTML = `
      <span>Show more</span>
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <polyline points="6 9 12 15 18 9"></polyline>
      </svg>
    `;
    toggle.addEventListener("click", () => {
      const isExpanded = wrapper.classList.toggle("expanded");
      toggle.querySelector("span").textContent = isExpanded ? "Show less" : "Show more";
    });

    wrapper.appendChild(container);
    wrapper.appendChild(toggle);

    // Check if overflow exists after render, hide toggle if not needed
    requestAnimationFrame(() => {
      if (container.scrollHeight <= container.clientHeight + 2) {
        toggle.classList.add("hidden");
      }
    });

    return wrapper;
  }

  async renderEmbed() {
    this.target.innerHTML = "";

    // Before anything renders, so the start-question overlay below can be
    // skipped when the chat is closed. Same placement as renderChatWindow.
    await this.refreshAvailability(false);

    const chatContainer = document.createElement("div");
    chatContainer.className = "chat-container";

    // Create header for embed mode
    const chatHeader = document.createElement("div");
    chatHeader.className = "chat-header";

    // Create header title with optional avatar
    const headerTitle = document.createElement("h3");

    if (this.style.chatAvatar) {
      const avatar = document.createElement("img");
      avatar.className = "chat-avatar";
      avatar.src = this.style.chatAvatar;
      avatar.alt = "Chat Assistant";
      headerTitle.appendChild(avatar);
    }

    if (this.config.headerTitle) {
      const titleText = document.createTextNode(this.localize(this.config.headerTitle));
      headerTitle.appendChild(titleText);
    }
    chatHeader.appendChild(headerTitle);

    // Create button container
    const buttonContainer = document.createElement("div");
    buttonContainer.style.display = "flex";
    buttonContainer.style.gap = "8px";

    if (this.config.newChatButton) {
      const newChatButton = document.createElement("button");
      newChatButton.innerHTML = SVG_ICONS.chat;
      newChatButton.title = "New Chat";
      newChatButton.addEventListener("click", () => this.startNewChat());
      buttonContainer.appendChild(newChatButton);
    }

    if (this.config.enableSharing) {
      const shareButton = document.createElement("button");
      shareButton.innerHTML = SVG_ICONS.share;
      shareButton.title = "Share Session";
      shareButton.addEventListener("click", () => this.copySessionURL());
      buttonContainer.appendChild(shareButton);
    }

    chatHeader.appendChild(buttonContainer);

    const chatBody = this.createChatBody();
    chatBody.classList.add("embed");

    const commonInputs = this.renderCommonInputs();
    const chatInput = this.createChatInput();

    chatContainer.appendChild(chatHeader);
    chatContainer.appendChild(chatBody);
    if (commonInputs) {
      chatContainer.appendChild(commonInputs);
    }
    chatContainer.appendChild(chatInput);

    this.target.appendChild(chatContainer);

    // Update file upload button visibility based on config
    this.updateFileUploadButton();

    // Initialize session (handles cookie permissions, URL/cookie session resuming)
    await this.initializeSession();

    // Render start inputs first if configured, otherwise show start questions.
    // Skipped when closed — see the matching block in renderChatWindow.
    if (!this.isChatClosed()) {
      const startInputsOverlay = this.renderStartInputs();
      if (startInputsOverlay) {
        chatBody.appendChild(startInputsOverlay);
        this.setComposerVisible(false);
      } else {
        // Only show start questions if no start inputs
        const startQuestionsOverlay = this.renderStartQuestions();
        if (startQuestionsOverlay) {
          chatBody.appendChild(startQuestionsOverlay);
          this.setComposerVisible(false);
        }
      }
    }

    // Embed mode has no bubble to open, so hours are applied here rather than
    // in renderChatWindow. State was already fetched at the top of this method.
    this.applyAvailabilityToUI();
    this.startAvailabilityPolling();

    // Only start polling if we have a session
    if (this.sessionId) {
      this.startPolling();
    }
  }

  // =========================================================================
  // 2.2.0 — chat identity (assistant name and image) and customer presence
  // =========================================================================

  /** Build the reply avatar from the chatbot's assistant image. */
  createAssistantAvatar() {
    const avatar = document.createElement("img");
    avatar.className = "message-avatar assistant-avatar";
    avatar.src = this.assistantIdentity.avatar_url;
    avatar.alt = this.assistantIdentity.name || "Assistant";
    return avatar;
  }

  /**
   * Store the assistant identity from a history response and update replies
   * already on screen. Safe to call with undefined (no identity set).
   */
  applyAssistantIdentity(assistant) {
    if (!assistant || typeof assistant !== "object") return;
    const name = typeof assistant.name === "string" ? assistant.name : "";
    const url = typeof assistant.avatar_url === "string" ? assistant.avatar_url : "";
    if (url && !/^https:\/\//i.test(url)) return;
    const previous = this.assistantIdentity;
    if (previous && previous.name === name && previous.avatar_url === url) return;
    this.assistantIdentity = { name, avatar_url: url };
    if (!this.target) return;

    this.target.querySelectorAll(".chat-sender-assistant").forEach((label) => {
      label.textContent = name;
      label.style.display = name ? "" : "none";
    });
    if (url && !this.style.chatAvatar) {
      this.target.querySelectorAll(".chat-message.from-assistant").forEach((message) => {
        if (message.querySelector(".message-avatar")) return;
        message.insertBefore(this.createAssistantAvatar(), message.firstChild);
      });
    }
  }

  /** Fetch the assistant identity once per session, so the first replies get it. */
  async ensureAssistantIdentity() {
    if (!this.sessionId || this.assistantIdentityRequested) return;
    this.assistantIdentityRequested = true;
    try {
      const response = await fetch(
        `${this.server}/api/v1/chat/sessions/${this.sessionId}/history?format=v2`
      );
      if (!response.ok) return;
      const data = await response.json();
      this.applyAssistantIdentity(data.assistant);
    } catch (error) {
      // Names are a nicety; the chat works without them.
    }
  }

  /** Whether a history message shows that a person has joined the chat. */
  isHumanMessage(msg) {
    if (!msg) return false;
    const meta = msg.metadata || {};
    return (
      msg.message_type === "human_operator" ||
      meta.is_human === true ||
      meta.takeover_type === "started" ||
      meta.takeover_type === "transferred"
    );
  }

  /** Report typing and focus while a person has taken over. Never throws. */
  reportPresence(force = false) {
    if (!this.sessionId || !this.humanActive) return;
    const minGapMs = 3000;
    const wait = this.presenceLastSentAt + minGapMs - Date.now();
    if (wait > 0 && !force) {
      if (!this.presencePendingTimer) {
        this.presencePendingTimer = setTimeout(() => {
          this.presencePendingTimer = null;
          this.reportPresence(true);
        }, wait);
      }
      return;
    }
    this.presenceLastSentAt = Date.now();
    const focused =
      typeof document === "undefined" ||
      (document.visibilityState === "visible" && document.hasFocus());
    fetch(`${this.server}/api/v1/chat/sessions/${this.sessionId}/presence`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ typing: this.presenceTyping, focused }),
      keepalive: true,
    }).catch(() => {});
  }

  /** Listen once for typing and focus changes. */
  addPresenceListeners() {
    if (this.presenceListenersAdded || !this.target) return;
    this.presenceListenersAdded = true;

    this.target.addEventListener("input", (event) => {
      const field = event.target;
      if (!field || !field.closest || !field.closest(".chat-input")) return;
      const wasTyping = this.presenceTyping;
      this.presenceTyping = true;
      clearTimeout(this.presenceTypingTimer);
      this.presenceTypingTimer = setTimeout(() => {
        this.presenceTyping = false;
        this.reportPresence();
      }, 3000);
      if (!wasTyping) this.reportPresence();
    });

    const onFocusChange = () => {
      if (document.visibilityState === "hidden") this.presenceTyping = false;
      this.reportPresence(true);
    };
    document.addEventListener("visibilitychange", onFocusChange);
    window.addEventListener("focus", onFocusChange);
    window.addEventListener("blur", onFocusChange);
  }

  /**
   * @param {string} content
   * @param {"user"|"bot"} sender
   * @param {boolean} store
   * @param {string|null|undefined} senderName  2.2.0: name shown above a reply.
   *   undefined = an AI reply rendered locally (use the assistant name);
   *   null = from the history with no name to show.
   */
  addMessage(content, sender, store = true, senderName = undefined) {
    const chatBody = this.target.querySelector(".chat-body");
    if (!chatBody) return;

    // Remove start inputs or start questions overlay if it exists and user is sending a message
    if (sender === "user") {
      const inputsOverlay = chatBody.querySelector(".start-inputs-overlay");
      if (inputsOverlay) {
        inputsOverlay.classList.add("fade-out");
        setTimeout(() => {
          if (inputsOverlay.parentNode) {
            inputsOverlay.parentNode.removeChild(inputsOverlay);
          }
        }, 300);
      }

      const questionsOverlay = chatBody.querySelector(".start-questions-overlay");
      if (questionsOverlay) {
        questionsOverlay.classList.add("fade-out");
        setTimeout(() => {
          if (questionsOverlay.parentNode) {
            questionsOverlay.parentNode.removeChild(questionsOverlay);
          }
        }, 300);
      }

      // Inject collected inputs into first user message
      if (this.isFirstMessage && Object.keys(this.collectedInputs).length > 0) {
        const inputsText = Object.entries(this.collectedInputs)
          .map(([prompt, value]) => `${prompt}${value}`)
          .join('\n');
        content = `${content}\n\n${inputsText}`;
        this.isFirstMessage = false; // Mark that we've sent the first message
      }
    }

    // Strip context variables from displayed content
    const displayContent = this.stripContextFromMessage(content);

    const messageElement = document.createElement("div");
    messageElement.className = `chat-message ${sender}`;

    // 2.2.0: is this reply from the assistant (not a person)? A history reply
    // whose name differs from the assistant's is a person's.
    const fromAssistant =
      sender === "bot" &&
      (senderName === undefined ||
        !senderName ||
        (this.assistantIdentity && senderName === this.assistantIdentity.name));
    if (fromAssistant) messageElement.classList.add("from-assistant");

    // Add avatar for bot messages if configured
    if (sender === "bot" && this.style.chatAvatar) {
      const avatar = document.createElement("img");
      avatar.className = "message-avatar";
      avatar.src = this.style.chatAvatar;
      avatar.alt = "Bot";
      messageElement.appendChild(avatar);
    } else if (fromAssistant && this.assistantIdentity && this.assistantIdentity.avatar_url) {
      messageElement.appendChild(this.createAssistantAvatar());
    }

    // Create message content wrapper
    const messageContent = document.createElement("div");
    messageContent.className = "message-content";

    // 2.2.0: name label above the reply.
    if (sender === "bot") {
      const label = document.createElement("div");
      label.className = "chat-sender-name";
      if (senderName === undefined) {
        // Filled in when the assistant's name is known (applyAssistantIdentity).
        label.classList.add("chat-sender-assistant");
        label.textContent = (this.assistantIdentity && this.assistantIdentity.name) || "";
      } else {
        label.textContent = senderName || "";
      }
      if (!label.textContent) label.style.display = "none";
      messageContent.appendChild(label);
    }

    // Parse markdown for bot messages, plain text for user messages
    if (sender === "bot") {
      // 2.2.0: the text sits after the name label, so append rather than replace.
      const messageText = document.createElement("div");
      messageText.className = "message-text";
      messageText.innerHTML = this.parseMarkdown(displayContent);
      messageContent.appendChild(messageText);
    } else {
      messageContent.textContent = displayContent;
    }

    messageElement.appendChild(messageContent);

    chatBody.appendChild(messageElement);
    chatBody.scrollTop = chatBody.scrollHeight;

    if (store) {
      this.messages.push({ content, sender, senderName });
      this.lastMessageCount = this.messages.length;

      if (this.cookiesEnabled && this.config.autoSaveSession && this.sessionId) {
        this.updateLastMessageTime();
      }
    }

    // FIX: only POST genuinely new user messages. Render-only replays
    // (store=false — minimize/reopen, history restore) must not re-send.
    if (sender === "user" && store) {
      this.sendUserMessage(content);
    }
  }

  async sendUserMessage(message) {
    // Outside opening hours, refuse locally so the visitor gets an instant
    // answer instead of a round-trip to a 503. The API still enforces this —
    // this is UX, not the control.
    if (this.isChatClosed()) {
      this.applyAvailabilityToUI();
      return;
    }

    // FIX #14: Validate message length (max 5000 characters)
    const MAX_MESSAGE_LENGTH = 5000;
    if (!message || message.trim().length === 0) {
      this.showError('Please enter a message.', 'warning');
      return;
    }
    if (message.length > MAX_MESSAGE_LENGTH) {
      this.showError(`Message is too long. Maximum length is ${MAX_MESSAGE_LENGTH} characters (current: ${message.length}).`, 'warning');
      return;
    }

    // Rate limiting check with UI feedback
    const now = Date.now();
    const timeSinceLastMessage = now - this.lastMessageTime;
    if (timeSinceLastMessage < this.messageCooldown) {
      const remainingTime = Math.ceil((this.messageCooldown - timeSinceLastMessage) / 1000);

      // FIX: Disable send button and input during cooldown instead of just showing message
      const inputField = this.target.querySelector('.chat-input input[type="text"]');
      const sendButton = this.target.querySelector('.chat-input button');

      if (inputField && sendButton) {
        inputField.disabled = true;
        sendButton.disabled = true;
        inputField.placeholder = `Please wait ${remainingTime} seconds...`;

        // FIX: keep a single tracked timer (overlapping cooldowns clobbered each
        // other before), restore from the canonical placeholder source
        // (this.phrases.ph — what createChatInput uses) rather than a snapshot
        // that could already be the wait-text, and re-query the live DOM so a
        // mid-cooldown re-render can't orphan the restore on stale nodes.
        clearTimeout(this.cooldownTimer);
        this.cooldownTimer = setTimeout(() => {
          // Bail out if hours ended during the wait — otherwise this would
          // silently unlock a composer the availability logic had just locked.
          if (this.isChatClosed()) {
            return;
          }
          const liveInput = this.target.querySelector('.chat-input input[type="text"]');
          const liveButton = this.target.querySelector('.chat-input button');
          if (liveInput) {
            liveInput.disabled = false;
            liveInput.placeholder = this.phrases.ph;
          }
          if (liveButton) {
            liveButton.disabled = false;
          }
        }, this.messageCooldown - timeSinceLastMessage);
      }

      this.showError(`Please wait ${remainingTime} seconds before sending another message.`, 'warning');
      return;
    }
    this.lastMessageTime = now;

    // Append context variables to the first user message
    let messageToSend = message;
    if (this.isFirstMessage && this.contextVariables) {
      const contextFormatted = this.formatContextVariables();
      if (contextFormatted) {
        messageToSend = message + contextFormatted;
        console.log('Appending context variables to first message');
      }
      this.isFirstMessage = false;
    }

    this.triggerLoadingBubble();

    try {
      let data;

      // If no session exists, this is the first message - use start_chat endpoint
      if (!this.sessionId) {
        // FIX #1: Prevent race condition with session creation lock
        if (this.sessionCreationLock) {
          console.warn("Session creation already in progress, message queued");
          this.resetLoadingBubble();
          this.addMessage("Please wait, initializing session...", "bot", false);
          return;
        }

        this.sessionCreationLock = true;
        console.log("Starting new session with user's first message");

        try {
          data = await this.retryWithBackoff(async () => {
            const response = await fetch(`${this.server}/api/v1/chat/${this.assistant}/start_chat`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                message: messageToSend,
                ...(this.authToken ? { auth_token: this.authToken } : {}),
                ...(this.externalId ? { external_id: this.externalId } : {}),
                ...(this.customerMetadata ? { metadata: this.customerMetadata } : {}),
              })
            });

            await this.throwIfUnavailable(response);

            if (!response.ok) {
              throw new Error(`Failed to start chat: ${response.statusText}`);
            }

            return await response.json();
          });

          this.sessionId = data.session_id;
          this.orgId = data.org_id;
          this.orgGroupId = data.org_group_id;
          // Keep file upload enabled if it was set from config, otherwise use API value
          if (!this.fileUploadEnabled && data.file_upload_enabled) {
            this.fileUploadEnabled = data.file_upload_enabled;
          }
          console.log(`New session started: ${this.sessionId}`);

          // Save session data if cookies enabled
          if (this.cookiesEnabled && this.config.autoSaveSession) {
            this.saveSessionData();
          }

          // Update UI to show/hide file upload button if needed
          this.updateFileUploadButton();

          // Start polling now that we have a session
          this.startPolling();
        } finally {
          // Always release lock, even on error
          this.sessionCreationLock = false;
        }
      } else {
        // Continue existing conversation
        data = await this.retryWithBackoff(async () => {
          const response = await fetch(`${this.server}/api/v1/chat/${this.assistant}/chat`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              message: messageToSend,
              session_id: this.sessionId
            })
          });

          await this.throwIfUnavailable(response);

          if (!response.ok) {
            throw new Error(`Failed to send message: ${response.statusText}`);
          }

          return await response.json();
        });

        // Update org IDs and file upload flag from response (in case they changed)
        if (data.org_id) this.orgId = data.org_id;
        if (data.org_group_id) this.orgGroupId = data.org_group_id;
        // Only update fileUploadEnabled if it's not already enabled from config
        if (data.file_upload_enabled !== undefined && !this.fileUploadEnabled) {
          this.fileUploadEnabled = data.file_upload_enabled;
        }
      }

      this.resetLoadingBubble();

      this.addMessage(data.response, "bot", true);

    } catch (error) {
      this.resetLoadingBubble();

      // Hours ended between the last availability poll and this send.
      // handleUnavailableResponse has already redrawn the panel into its
      // closed state, so a "having trouble responding" message on top would
      // be both wrong and alarming.
      if (error && error.availabilityHandled) {
        console.log("Message refused: agent is outside its operating hours");
        return;
      }

      console.error("Failed to send message after retries:", error);
      this.addMessage("Sorry, I'm having trouble responding right now. Please try again.", "bot", false);
    }
  }

  async initializeSession() {
    try {
      // Handle cookie permissions
      if (this.config.enableCookies) {
        if (this.config.askForCookies && !this.cookiesEnabled) {
          const cookieAccepted = await this.askForCookiePermission();
          if (!cookieAccepted) {
            console.log('Cookies declined');
          }
        } else if (!this.config.askForCookies) {
          this.cookiesEnabled = true;
          console.log('Cookies auto-enabled based on configuration');
        }
      } else {
        this.cookiesEnabled = false;
        console.log('Cookies disabled by configuration');
      }

      // Try to resume from URL
      const urlSessionId = this.getSessionIdFromURL();
      if (urlSessionId) {
        console.log(`Resuming session from URL: ${urlSessionId}`);
        this.sessionId = urlSessionId;
        await this.loadSessionHistory();
        return;
      }

      // Try to resume from cookies
      if (this.cookiesEnabled) {
        this.sessionData = this.loadSessionData();
        if (this.sessionData) {
          console.log(`Resuming session from cookies: ${this.sessionData.sessionId}`);
          this.sessionId = this.sessionData.sessionId;
          await this.loadSessionHistory();
          return;
        }
      }

      // No existing session - don't start new one yet
      // Session will be created when user sends first message (lazy loading)
      console.log('No existing session found - will create on first user message');

    } catch (error) {
      console.error('Failed to initialize session:', error);
      this.showInitializationError();
    }
  }

  showInitializationError() {
    const chatBody = this.target.querySelector(".chat-body");
    if (!chatBody) return;

    const errorElement = document.createElement("div");
    errorElement.className = "initialization-error";
    errorElement.style.cssText = `
      padding: 16px;
      margin: 20px;
      background: #fee;
      border: 2px solid #fcc;
      border-radius: 8px;
      color: #c33;
      text-align: center;
      font-size: 14px;
    `;
    errorElement.innerHTML = `
      <div style="font-weight: 600; margin-bottom: 8px;">Failed to Initialize Chat</div>
      <div style="margin-bottom: 12px;">Unable to connect to the chat service. Please try again.</div>
      <button onclick="location.reload()" style="
        padding: 8px 16px;
        background: #c33;
        color: white;
        border: none;
        border-radius: 4px;
        cursor: pointer;
        font-size: 14px;
      ">Retry</button>
    `;

    chatBody.appendChild(errorElement);
  }

  async loadSessionHistory() {
    try {
      const response = await fetch(`${this.server}/api/v1/chat/sessions/${this.sessionId}/history`);
      if (!response.ok) {
        throw new Error('Failed to load history');
      }

      const data = await response.json();

      this.applyAssistantIdentity(data.assistant);

      if (data.messages && data.messages.length > 0) {
        this.messages = data.messages.map(msg => ({
          content: msg.content,
          sender: msg.role === 'user' ? 'user' : 'bot',
          senderName: msg.sender_name || null
        }));

        this.messages.forEach(msg => {
          this.addMessage(msg.content, msg.sender, false, msg.sender === 'bot' ? msg.senderName : undefined);
        });

        this.lastMessageCount = this.messages.length;
        console.log(`Restored ${this.messages.length} messages from history`);
      }
    } catch (error) {
      console.warn('Failed to load session history:', error);
    }
  }

  async startNewSession() {
    try {
      const data = await this.retryWithBackoff(async () => {
        const response = await fetch(`${this.server}/api/v1/chat/${this.assistant}/start_chat`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            message: "Hello",
            ...(this.authToken ? { auth_token: this.authToken } : {}),
            ...(this.externalId ? { external_id: this.externalId } : {}),
            ...(this.customerMetadata ? { metadata: this.customerMetadata } : {}),
          })
        });

        if (!response.ok) {
          throw new Error(`Failed to start session: ${response.statusText}`);
        }

        return await response.json();
      });

      this.sessionId = data.session_id;

      console.log(`New session started: ${this.sessionId}`);

      // Store the initial message so it's tracked properly
      this.addMessage(data.response, "bot", true);
      this.lastMessageCount = 1;

      if (this.cookiesEnabled && this.config.autoSaveSession) {
        this.saveSessionData();
      }

    } catch (error) {
      console.error('Failed to start new session after retries:', error);
      throw error; // Re-throw to trigger error UI in initializeSession
    }
  }

  async startNewSessionForFileUpload() {
    // Start session silently for file upload without displaying messages
    try {
      const data = await this.retryWithBackoff(async () => {
        const response = await fetch(`${this.server}/api/v1/chat/${this.assistant}/start_chat`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            message: "Session initialized for file upload",
            ...(this.authToken ? { auth_token: this.authToken } : {}),
            ...(this.externalId ? { external_id: this.externalId } : {}),
            ...(this.customerMetadata ? { metadata: this.customerMetadata } : {}),
          })
        });

        if (!response.ok) {
          throw new Error(`Failed to start session: ${response.statusText}`);
        }

        return await response.json();
      });

      this.sessionId = data.session_id;
      this.orgId = data.org_id;
      this.orgGroupId = data.org_group_id;

      // Keep file upload enabled based on config, don't override from API response
      if (!this.fileUploadEnabled && data.file_upload_enabled) {
        this.fileUploadEnabled = data.file_upload_enabled;
      }

      console.log(`Session initialized for file upload: ${this.sessionId}`);

      if (this.cookiesEnabled && this.config.autoSaveSession) {
        this.saveSessionData();
      }

      // Start polling for any responses
      this.startPolling();

    } catch (error) {
      console.error('Failed to initialize session for file upload:', error);
      throw error;
    }
  }

  startPolling() {
    if (this.pollingTimer) {
      clearInterval(this.pollingTimer);
    }

    // Re-enable input field if it was disabled due to polling errors
    const inputField = this.target.querySelector('.chat-input input[type="text"]');
    const sendButton = this.target.querySelector('.chat-input button');
    if (inputField && inputField.disabled) {
      inputField.disabled = false;
      inputField.placeholder = this.phrases.ph;
    }
    if (sendButton && sendButton.disabled) {
      sendButton.disabled = false;
    }

    this.pollingTimer = setInterval(async () => {
      await this.pollForNewMessages();
    }, this.config.pollingInterval);

    // 2.2.0: names on the first replies, and presence while a person is here.
    this.ensureAssistantIdentity();
    this.addPresenceListeners();
  }

  stopPolling() {
    if (this.pollingTimer) {
      clearInterval(this.pollingTimer);
      this.pollingTimer = null;
    }
  }

  async pollForNewMessages() {
    if (!this.sessionId) return;

    try {
      const response = await fetch(`${this.server}/api/v1/chat/sessions/${this.sessionId}/history`);
      if (!response.ok) {
        throw new Error(`Failed to poll: ${response.statusText}`);
      }

      const data = await response.json();

      // Reset failure counter on successful poll
      this.pollingFailures = 0;

      // Check if session has ended
      if (data.status && data.status !== 'active') {
        this.handleSessionEnded(data.status);
        return;
      }

      this.applyAssistantIdentity(data.assistant);

      if (data.messages && data.messages.length > 0) {
        // Check for new messages using message IDs
        data.messages.forEach(msg => {
          // Skip if we've already seen this message ID
          if (msg.id && this.seenMessageIds.has(msg.id)) {
            return;
          }

          // Skip if this message is already in our local array (for messages without IDs)
          const alreadyExists = this.messages.some(
            m => m.content === msg.content && m.sender === (msg.role === 'user' ? 'user' : 'bot')
          );

          if (!alreadyExists) {
            const sender = msg.role === 'user' ? 'user' : 'bot';
            this.addMessage(msg.content, sender, true, sender === 'bot' ? (msg.sender_name || null) : undefined);

            // Mark this message as seen
            if (msg.id) {
              this.seenMessageIds.add(msg.id);

              // FIX #4: Prevent memory leak - keep only last maxSeenMessageIds
              if (this.seenMessageIds.size > this.maxSeenMessageIds) {
                // Convert Set to Array, remove oldest (first) item, convert back
                const idsArray = Array.from(this.seenMessageIds);
                this.seenMessageIds = new Set(idsArray.slice(-this.maxSeenMessageIds));
              }
            }
          }
        });

        this.lastMessageCount = data.messages.length;
      }
    } catch (error) {
      this.pollingFailures++;
      console.warn(`Polling failure ${this.pollingFailures}/${this.maxPollingFailures}:`, error.message);

      if (this.pollingFailures >= this.maxPollingFailures) {
        this.stopPolling();
        this.showPollingError();
      }
    }
  }

  handleSessionEnded(status) {
    console.log(`Session ended with status: ${status}`);
    this.humanActive = false;

    // Stop polling
    this.stopPolling();

    // Disable input
    const inputField = this.target.querySelector('.chat-input input[type="text"]');
    const sendButton = this.target.querySelector('.chat-input button');
    const fileLabel = this.target.querySelector('.file-upload-label');

    if (inputField) {
      inputField.disabled = true;
      inputField.placeholder = "This conversation has ended";
    }
    if (sendButton) {
      sendButton.disabled = true;
    }
    if (fileLabel) {
      fileLabel.style.display = 'none';
    }

    // Show visual indicator
    const chatBody = this.target.querySelector(".chat-body");
    if (chatBody) {
      // Remove any existing ended indicator
      const existingIndicator = chatBody.querySelector(".session-ended-indicator");
      if (existingIndicator) {
        return; // Already shown
      }

      const endIndicator = document.createElement("div");
      endIndicator.className = "session-ended-indicator";
      endIndicator.innerHTML = `
        <div class="ended-icon">✓</div>
        <div class="ended-message">This conversation has ended.</div>
        ${this.config.newChatButton ?
          '<button class="btn-new-chat">Start New Chat</button>' :
          ''
        }
      `;

      // Add click handler for new chat button if it exists
      chatBody.appendChild(endIndicator);

      const newChatBtn = endIndicator.querySelector('.btn-new-chat');
      if (newChatBtn) {
        newChatBtn.addEventListener('click', () => {
          this.startNewChat();
        });
      }

      chatBody.scrollTop = chatBody.scrollHeight;
    }
  }

  showPollingError() {
    const chatBody = this.target.querySelector(".chat-body");
    if (!chatBody) return;

    const existingError = chatBody.querySelector(".polling-error");
    if (existingError) return;

    const errorElement = document.createElement("div");
    errorElement.className = "polling-error";
    errorElement.style.cssText = `
      padding: 12px;
      margin: 10px 0;
      background: #fee;
      border: 1px solid #fcc;
      border-radius: 8px;
      color: #c33;
      text-align: center;
      font-size: 14px;
    `;
    errorElement.innerHTML = `
      <div>Connection lost. Unable to receive new messages.</div>
      <div style="display: flex; gap: 8px; justify-content: center; margin-top: 8px;">
        <button class="retry-polling-btn" style="
          padding: 6px 12px;
          background: #0078d4;
          color: white;
          border: none;
          border-radius: 4px;
          cursor: pointer;
        ">Retry Connection</button>
        <button onclick="location.reload()" style="
          padding: 6px 12px;
          background: #c33;
          color: white;
          border: none;
          border-radius: 4px;
          cursor: pointer;
        ">Refresh Page</button>
      </div>
    `;

    const retryBtn = errorElement.querySelector('.retry-polling-btn');
    retryBtn.addEventListener('click', () => {
      // Reset failure count and restart polling
      this.pollingFailures = 0;
      chatBody.removeChild(errorElement);
      this.startPolling();
    });

    chatBody.appendChild(errorElement);
    chatBody.scrollTop = chatBody.scrollHeight;

    // Disable input field to prevent sending messages that won't get responses
    const inputField = this.target.querySelector('.chat-input input[type="text"]');
    const sendButton = this.target.querySelector('.chat-input button');
    if (inputField) {
      inputField.disabled = true;
      inputField.placeholder = "Connection lost...";
    }
    if (sendButton) {
      sendButton.disabled = true;
    }
  }

  triggerLoadingBubble() {
    if (this.loadingTimeout) {
      clearTimeout(this.loadingTimeout);
    }

    this.loadingTimeout = setTimeout(() => {
      this.addLoadingBubble();
    }, 1000);
  }

  addLoadingBubble() {
    const chatBody = this.target.querySelector(".chat-body");
    if (!chatBody) return;

    if (chatBody.querySelector(".chat-loading")) return;

    const loadingElement = document.createElement("div");
    loadingElement.className = "chat-loading";
    loadingElement.textContent = "Thinking";

    chatBody.appendChild(loadingElement);
    chatBody.scrollTop = chatBody.scrollHeight;
  }

  resetLoadingBubble() {
    const chatBody = this.target.querySelector(".chat-body");
    if (!chatBody) return;

    const loadingElement = chatBody.querySelector(".chat-loading");
    if (loadingElement) {
      chatBody.removeChild(loadingElement);
    }

    if (this.loadingTimeout) {
      clearTimeout(this.loadingTimeout);
      this.loadingTimeout = null;
    }
  }

  // FIX #13: Centralized error display method for consistent UX
  showError(message, type = 'error', dismissible = true) {
    const chatBody = this.target.querySelector(".chat-body");
    if (!chatBody) return;

    // Remove any existing error messages to avoid clutter
    const existingErrors = chatBody.querySelectorAll(".chatbot-error-message");
    existingErrors.forEach(err => err.remove());

    const errorElement = document.createElement("div");
    errorElement.className = `chatbot-error-message chatbot-error-${type}`;
    errorElement.style.cssText = `
      padding: 12px 16px;
      margin: 10px 0;
      background: ${type === 'error' ? '#fee' : type === 'warning' ? '#fff3cd' : '#d1ecf1'};
      border: 1px solid ${type === 'error' ? '#fcc' : type === 'warning' ? '#ffc107' : '#bee5eb'};
      border-radius: 8px;
      color: ${type === 'error' ? '#c33' : type === 'warning' ? '#856404' : '#0c5460'};
      font-size: 14px;
      line-height: 1.5;
      display: flex;
      justify-content: space-between;
      align-items: center;
      animation: slideIn 0.3s ease;
    `;

    const messageSpan = document.createElement("span");
    messageSpan.textContent = message;
    errorElement.appendChild(messageSpan);

    if (dismissible) {
      const closeBtn = document.createElement("button");
      closeBtn.innerHTML = '×';
      closeBtn.style.cssText = `
        background: none;
        border: none;
        font-size: 24px;
        line-height: 1;
        cursor: pointer;
        color: inherit;
        padding: 0 0 0 12px;
        opacity: 0.6;
      `;
      closeBtn.onclick = () => errorElement.remove();
      errorElement.appendChild(closeBtn);
    }

    chatBody.appendChild(errorElement);
    chatBody.scrollTop = chatBody.scrollHeight;

    // Auto-dismiss after 10 seconds
    if (dismissible) {
      setTimeout(() => {
        if (errorElement.parentNode) {
          errorElement.style.opacity = '0';
          errorElement.style.transition = 'opacity 0.3s ease';
          setTimeout(() => errorElement.remove(), 300);
        }
      }, 10000);
    }
  }

  setCookie(name, value, minutes = 10080) {
    try {
      const expires = new Date();
      expires.setTime(expires.getTime() + (minutes * 60 * 1000));
      document.cookie = `${name}=${value};expires=${expires.toUTCString()};path=/`;
      this.cookiesEnabled = true;
      return true;
    } catch (e) {
      console.warn('Cookies not supported:', e);
      this.cookiesEnabled = false;
      return false;
    }
  }

  getCookie(name) {
    try {
      const nameEQ = name + "=";
      const ca = document.cookie.split(';');
      for (let i = 0; i < ca.length; i++) {
        let c = ca[i];
        while (c.charAt(0) === ' ') c = c.substring(1, c.length);
        if (c.indexOf(nameEQ) === 0) {
          this.cookiesEnabled = true;
          return c.substring(nameEQ.length, c.length);
        }
      }
      return null;
    } catch (e) {
      console.warn('Cookies not accessible:', e);
      this.cookiesEnabled = false;
      return null;
    }
  }

  deleteCookie(name) {
    try {
      document.cookie = `${name}=;expires=Thu, 01 Jan 1970 00:00:00 UTC;path=/;`;
      return true;
    } catch (e) {
      console.warn('Could not delete cookie:', e);
      return false;
    }
  }

  saveSessionData() {
    if (!this.cookiesEnabled || !this.sessionId || !this.config.autoSaveSession) return false;

    const sessionData = {
      sessionId: this.sessionId,
      startTime: Date.now(),
      lastMessageTime: Date.now(),
      assistant: this.assistant,
      messages: this.config.enableViewHistory ? this.messages.slice(-this.config.maxStoredMessages) : []
    };

    return this.setCookie(`chatbot_${this.id}_session`, JSON.stringify(sessionData), this.config.cookieExpiryMinutes);
  }

  loadSessionData() {
    const sessionCookie = this.getCookie(`chatbot_${this.id}_session`);
    if (!sessionCookie) return null;

    try {
      const sessionData = JSON.parse(sessionCookie);

      const now = Date.now();
      const sessionAge = now - sessionData.startTime;
      const maxSessionAge = this.config.sessionExpiryMinutes * 60 * 1000;

      if (sessionAge > maxSessionAge) {
        this.deleteCookie(`chatbot_${this.id}_session`);
        return null;
      }

      if (sessionData.assistant !== this.assistant) {
        this.deleteCookie(`chatbot_${this.id}_session`);
        return null;
      }

      return sessionData;
    } catch (e) {
      console.warn('Invalid session data in cookie:', e);
      this.deleteCookie(`chatbot_${this.id}_session`);
      return null;
    }
  }

  updateLastMessageTime() {
    if (!this.cookiesEnabled || !this.sessionId || !this.config.autoSaveSession) return;

    const sessionCookie = this.getCookie(`chatbot_${this.id}_session`);
    if (sessionCookie) {
      try {
        const sessionData = JSON.parse(sessionCookie);
        sessionData.lastMessageTime = Date.now();
        sessionData.messages = this.config.enableViewHistory ? this.messages.slice(-this.config.maxStoredMessages) : [];
        this.setCookie(`chatbot_${this.id}_session`, JSON.stringify(sessionData), this.config.cookieExpiryMinutes);
      } catch (e) {
        console.warn('Could not update session data:', e);
      }
    }
  }

  getSessionIdFromURL() {
    const urlParams = new URLSearchParams(window.location.search);
    return urlParams.get('session_id');
  }

  askForCookiePermission() {
    return new Promise((resolve) => {
      const cookieDialog = document.createElement('div');
      cookieDialog.className = 'cookie-permission-dialog';
      cookieDialog.innerHTML = `
        <div class="cookie-dialog-content">
          <h3>Enable Chat History</h3>
          <p>Would you like to enable cookies to save your chat history? This will allow you to continue sessions even after closing your browser.</p>
          <div class="cookie-buttons">
            <button class="cookie-accept">Accept</button>
            <button class="cookie-decline">Decline</button>
          </div>
        </div>
      `;

      const styles = `
        .cookie-permission-dialog {
          position: fixed;
          top: 0;
          left: 0;
          width: 100%;
          height: 100%;
          background: rgba(0, 0, 0, 0.5);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 10000;
        }
        .cookie-dialog-content {
          background: white;
          padding: 20px;
          border-radius: 10px;
          max-width: 400px;
          text-align: center;
          box-shadow: 0 4px 6px rgba(0, 0, 0, 0.3);
        }
        .cookie-buttons {
          display: flex;
          gap: 10px;
          justify-content: center;
          margin-top: 20px;
        }
        .cookie-buttons button {
          padding: 10px 20px;
          border: none;
          border-radius: 5px;
          cursor: pointer;
          font-size: 14px;
        }
        .cookie-accept {
          background-color: ${this.style.color};
          color: white;
        }
        .cookie-decline {
          background-color: #e1e1e1;
          color: #333;
        }
      `;

      const styleSheet = document.createElement("style");
      styleSheet.type = "text/css";
      styleSheet.textContent = styles;
      styleSheet.id = "cookie-dialog-styles";
      document.head.appendChild(styleSheet);

      document.body.appendChild(cookieDialog);

      const cleanup = () => {
        document.body.removeChild(cookieDialog);
        const existingStyles = document.getElementById("cookie-dialog-styles");
        if (existingStyles) {
          document.head.removeChild(existingStyles);
        }
      };

      cookieDialog.querySelector('.cookie-accept').addEventListener('click', () => {
        cleanup();
        this.cookiesEnabled = true;
        resolve(true);
      });

      cookieDialog.querySelector('.cookie-decline').addEventListener('click', () => {
        cleanup();
        this.cookiesEnabled = false;
        resolve(false);
      });
    });
  }

  generateShareableURL() {
    if (!this.sessionId) return null;

    const currentUrl = new URL(window.location.href);
    currentUrl.searchParams.set('session_id', this.sessionId);
    return currentUrl.toString();
  }

  async copySessionURL() {
    const shareableURL = this.generateShareableURL();
    if (!shareableURL) {
      alert('No session to share');
      return;
    }

    try {
      await navigator.clipboard.writeText(shareableURL);
      alert('Session URL copied to clipboard!');
    } catch (err) {
      const textArea = document.createElement('textarea');
      textArea.value = shareableURL;
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand('copy');
      document.body.removeChild(textArea);
      alert('Session URL copied to clipboard!');
    }
  }

  async startNewChat() {
    if (confirm("Start a new chat? The current session will be lost.")) {
      this.stopPolling();

      this.messages = [];
      this.sessionId = null;
      this.sessionData = null;
      this.lastMessageCount = 0;
      this.seenMessageIds.clear(); // Clear seen message IDs
      this.lastMessageTime = 0; // Reset rate limiting
      this.pollingFailures = 0; // Reset polling failures

      if (this.cookiesEnabled) {
        this.deleteCookie(`chatbot_${this.id}_session`);
      }

      const chatBody = this.target.querySelector(".chat-body");
      if (chatBody) {
        chatBody.innerHTML = "";
      }

      // Show welcome message if configured (lazy initialization - session created on first user message)
      if (this.config.welcomeMessage) {
        this.addMessage(this.localize(this.config.welcomeMessage), "bot", true);
      }

      // Don't start a new session here - let it be created lazily when user sends first message
      // Don't start polling either - it will start when session is created
    }
  }

  detectMobile() {
    const toMatch = [
      /Android/i,
      /webOS/i,
      /iPhone/i,
      /iPad/i,
      /iPod/i,
      /BlackBerry/i,
      /Windows Phone/i
    ];
    return toMatch.some((toMatchItem) => {
      return navigator.userAgent.match(toMatchItem);
    });
  }
}

if (typeof window !== 'undefined') {
  window.Chatbot = Chatbot;
}


/* ===== V2 patch (SSE, proactive messages, multimodal, sub-agent indicators) ===== */
/**
 * Decoder Chatbot V2
 *
 * Extends V1 chatbot with:
 * - SSE (Server-Sent Events) for real-time proactive message delivery
 * - Multimodal message rendering (images in chat)
 * - Sub-agent task status indicators
 * - Proactive message display with typing indicator
 * - V2 history format support (?format=v2)
 *
 * V1 chatbot.js must be loaded BEFORE this file.
 * This file monkey-patches the Chatbot class to add V2 capabilities
 * while preserving all V1 behavior as a fallback.
 *
 * Keywords: chatbot, v2, sse, multimodal, proactive, sub-agent, real-time
 * Notes: V1 exports `class Chatbot` and sets `window.Chatbot`.
 *        V1 uses `.chat-body` for the message container (not `.chat-messages`).
 *        V1's markdown method is `parseMarkdown()` (not `renderMarkdown()`).
 */

(function () {
  'use strict';

  // Ensure V1 Chatbot is loaded — V1 sets window.Chatbot
  if (typeof window.Chatbot === 'undefined') {
    console.error('[DecoderChat V2] V1 chatbot.js must be loaded first (window.Chatbot not found)');
    return;
  }

  const OriginalChatbot = window.Chatbot;

  /**
   * DecoderChatV2 — extends the V1 Chatbot with SSE, multimodal, and proactive messages.
   */
  class DecoderChatV2 extends OriginalChatbot {
    constructor(options) {
      super(options);

      // V2 state
      this.eventSource = null;
      this.sseConnected = false;
      this.sseReconnectAttempts = 0;
      this.sseMaxReconnectAttempts = 5;
      this.sseReconnectTimer = null;
      this.pendingTasks = new Map(); // task_name → {status, dispatchedAt}
      this.isPolling = false; // Mutex to prevent concurrent polls (SSE + timer race)
      this.chatbotVersion = '2.0.0';
    }

    // =========================================
    // SSE CONNECTION
    // =========================================

    /**
     * Connect to SSE endpoint after session is established.
     * Falls back to polling-only mode if SSE fails.
     * Includes automatic reconnection with exponential backoff.
     */
    connectSSE() {
      if (!this.sessionId || this.eventSource) return;

      try {
        const sseUrl = `${this.server}/api/v1/chat/sessions/${this.sessionId}/events`;
        this.eventSource = new EventSource(sseUrl);

        this.eventSource.addEventListener('connected', (event) => {
          this.sseConnected = true;
          this.sseReconnectAttempts = 0; // Reset on successful connection
          console.log('[DecoderChat V2] SSE connected');
        });

        this.eventSource.addEventListener('new_message', (event) => {
          // Proactive message notification — immediately poll for the actual content
          console.log('[DecoderChat V2] SSE: new_message notification');
          this.handleProactiveNotification(event);
        });

        this.eventSource.addEventListener('heartbeat', () => {
          // Connection alive — no action needed
        });

        // Handle SSE errors with reconnection logic instead of permanent shutdown.
        // EventSource has built-in reconnection, but onerror fires on each failure.
        // We track attempts and only give up after sseMaxReconnectAttempts.
        this.eventSource.onerror = (error) => {
          console.warn('[DecoderChat V2] SSE error', error);

          // Close current broken connection
          if (this.eventSource) {
            this.eventSource.close();
            this.eventSource = null;
          }
          this.sseConnected = false;

          // Attempt reconnection with exponential backoff
          this.sseReconnectAttempts++;
          if (this.sseReconnectAttempts <= this.sseMaxReconnectAttempts) {
            // Exponential backoff: 1s, 2s, 4s, 8s, 16s
            const delay = Math.min(1000 * Math.pow(2, this.sseReconnectAttempts - 1), 30000);
            console.log(`[DecoderChat V2] SSE reconnecting in ${delay}ms (attempt ${this.sseReconnectAttempts}/${this.sseMaxReconnectAttempts})`);
            this.sseReconnectTimer = setTimeout(() => {
              this.connectSSE();
            }, delay);
          } else {
            console.warn('[DecoderChat V2] SSE max reconnect attempts reached, falling back to polling only');
            // V1 polling continues as fallback — no further action needed
          }
        };
      } catch (e) {
        console.warn('[DecoderChat V2] SSE not available, using polling only', e);
      }
    }

    /**
     * Disconnect SSE cleanly.
     */
    disconnectSSE() {
      // Clear any pending reconnection timer
      if (this.sseReconnectTimer) {
        clearTimeout(this.sseReconnectTimer);
        this.sseReconnectTimer = null;
      }
      if (this.eventSource) {
        this.eventSource.close();
        this.eventSource = null;
        this.sseConnected = false;
      }
    }

    /**
     * Handle a proactive message notification from SSE.
     * Shows typing indicator briefly, then polls for the actual message.
     */
    async handleProactiveNotification(event) {
      try {
        const data = JSON.parse(event.data);

        // Show typing indicator briefly for natural feel
        this.showTypingIndicator();

        // Small delay for natural typing feel
        await new Promise(resolve => setTimeout(resolve, 800));

        // Poll for the actual message content
        await this.pollForNewMessages();

        // Remove pending task indicators — try task_name, event_name, and execution_id.
        // Indicators are created with dataset.taskName which may match any of these
        // depending on how the task was dispatched.
        if (data.task_name) {
          this.removePendingTaskIndicator(data.task_name);
        }
        if (data.event_name) {
          this.removePendingTaskIndicator(data.event_name);
        }
        if (data.execution_id) {
          this.removePendingTaskIndicator(data.execution_id);
        }
      } catch (e) {
        console.error('[DecoderChat V2] Error handling proactive notification:', e);
        // Still poll as fallback
        await this.pollForNewMessages();
      } finally {
        this.hideTypingIndicator();
      }
    }

    // =========================================
    // OVERRIDE: Polling with V2 format
    // =========================================

    /**
     * Override V1 polling to use ?format=v2 for full multimodal content.
     */
    async pollForNewMessages() {
      if (!this.sessionId) return;
      // Prevent concurrent polls — SSE notification + polling timer can race
      if (this.isPolling) return;
      this.isPolling = true;

      try {
        // V2: Use format=v2 for multimodal content support
        const url = `${this.server}/api/v1/chat/sessions/${this.sessionId}/history?format=v2`;
        const headers = { 'X-Chatbot-Version': this.chatbotVersion };

        const response = await fetch(url, { headers });
        if (!response.ok) {
          throw new Error(`Failed to poll: ${response.statusText}`);
        }

        const data = await response.json();

        // Reset failure counter on successful poll
        this.pollingFailures = 0;

        // Check if session has ended
        if (data.status && data.status !== 'active') {
          this.handleSessionEnded(data.status);
          return;
        }

        this.applyAssistantIdentity(data.assistant);

        if (data.messages && data.messages.length > 0) {
          data.messages.forEach(msg => {
            // 2.2.0: a person has joined, so presence reports are useful now.
            if (this.isHumanMessage(msg) && !this.humanActive) {
              this.humanActive = true;
              this.reportPresence(true);
            }

            // Skip if we've already seen this message ID
            if (msg.id && this.seenMessageIds.has(msg.id)) {
              return;
            }

            // Skip if this message is already in our local array
            const contentText = this.extractTextContent(msg.content);
            const alreadyExists = this.messages.some(
              m => m.content === contentText && m.sender === (msg.role === 'user' ? 'user' : 'bot')
            );

            if (!alreadyExists) {
              const sender = msg.role === 'user' ? 'user' : 'bot';

              // V2: Render multimodal content
              if (Array.isArray(msg.content)) {
                this.addMultimodalMessage(msg.content, sender, msg.message_type);
              } else {
                this.addMessage(msg.content, sender, true, sender === 'bot' ? (msg.sender_name || null) : undefined);

                // V2: Subtle label for proactive messages
                if (msg.message_type === 'proactive') {
                  this.markLastMessageAsProactive();
                }
              }

              if (msg.id) {
                this.seenMessageIds.add(msg.id);
                if (this.seenMessageIds.size > this.maxSeenMessageIds) {
                  const idsArray = Array.from(this.seenMessageIds);
                  this.seenMessageIds = new Set(idsArray.slice(-this.maxSeenMessageIds));
                }
              }
            }
          });

          this.lastMessageCount = data.messages.length;
        }
      } catch (error) {
        this.pollingFailures++;
        console.warn(`Polling failure ${this.pollingFailures}/${this.maxPollingFailures}:`, error.message);

        if (this.pollingFailures >= this.maxPollingFailures) {
          this.stopPolling();
          this.showPollingError();
        }
      } finally {
        this.isPolling = false;
      }
    }

    // =========================================
    // MULTIMODAL MESSAGE RENDERING
    // =========================================

    /**
     * Extract text from multimodal content (for deduplication and fallback).
     */
    extractTextContent(content) {
      if (typeof content === 'string') return content;
      if (Array.isArray(content)) {
        return content
          .filter(block => block.type === 'text')
          .map(block => block.text || '')
          .join(' ');
      }
      return String(content);
    }

    /**
     * Render a multimodal message (text + images) in the chat.
     * V1 uses `.chat-body` as the messages container (not `.chat-messages`).
     */
    addMultimodalMessage(contentBlocks, sender, messageType) {
      // Build HTML from content blocks
      const parts = contentBlocks.map(block => {
        if (block.type === 'text') {
          return this.renderMarkdownSafe(block.text || '');
        }
        if (block.type === 'image_url' && block.image_url) {
          const url = block.image_url.url || '';
          // Sanitize URL: block javascript: protocol to prevent XSS
          if (url.toLowerCase().startsWith('javascript:')) {
            return '';
          }
          return `<img src="${this.escapeHtml(url)}" class="chat-image" style="max-width: 100%; border-radius: 8px; margin: 8px 0;" loading="lazy" alt="Uploaded image" />`;
        }
        return '';
      });

      const htmlContent = parts.join('');

      // Store text-only version for local array (matches V1's addMessage storage pattern)
      const textContent = this.extractTextContent(contentBlocks);
      this.messages.push({ content: textContent, sender: sender });

      // Trigger cookie update — V1's addMessage does this but we bypass it here
      if (this.cookiesEnabled && this.config && this.config.autoSaveSession && this.sessionId) {
        if (typeof this.updateLastMessageTime === 'function') {
          this.updateLastMessageTime();
        }
      }

      // Render the message bubble with multimodal HTML
      // V1 uses `.chat-body` for the messages container
      const chatBody = this.target.querySelector('.chat-body');
      if (chatBody) {
        const msgDiv = document.createElement('div');
        msgDiv.className = `chat-message ${sender === 'user' ? 'user-message' : 'bot-message'}`;
        msgDiv.innerHTML = htmlContent;

        // Add proactive label if applicable
        if (messageType === 'proactive') {
          const label = document.createElement('span');
          label.className = 'proactive-label';
          label.textContent = 'update';
          label.style.cssText = 'font-size: 10px; color: #888; margin-left: 8px; font-style: italic;';
          msgDiv.appendChild(label);
        }

        chatBody.appendChild(msgDiv);
        chatBody.scrollTop = chatBody.scrollHeight;
      }
    }

    /**
     * Mark the last bot message as proactive (subtle "update" label).
     */
    markLastMessageAsProactive() {
      const chatBody = this.target.querySelector('.chat-body');
      if (!chatBody) return;

      const botMessages = chatBody.querySelectorAll('.bot-message');
      const lastBot = botMessages[botMessages.length - 1];
      if (lastBot && !lastBot.querySelector('.proactive-label')) {
        const label = document.createElement('span');
        label.className = 'proactive-label';
        label.textContent = 'update';
        label.style.cssText = 'font-size: 10px; color: #888; margin-left: 8px; font-style: italic;';
        lastBot.appendChild(label);
      }
    }

    // =========================================
    // SUB-AGENT TASK INDICATORS
    // =========================================

    /**
     * Show a subtle "Working on: {task}" indicator in the chat.
     */
    showPendingTaskIndicator(taskName) {
      this.pendingTasks.set(taskName, { status: 'working', dispatchedAt: Date.now() });

      const chatBody = this.target.querySelector('.chat-body');
      if (!chatBody) return;

      const indicator = document.createElement('div');
      indicator.className = 'pending-task-indicator';
      indicator.dataset.taskName = taskName;
      indicator.innerHTML = `
        <span style="font-size: 12px; color: #666; font-style: italic; display: flex; align-items: center; gap: 6px; padding: 4px 12px;">
          <span class="task-spinner" style="display: inline-block; width: 12px; height: 12px; border: 2px solid #ddd; border-top: 2px solid #666; border-radius: 50%; animation: spin 1s linear infinite;"></span>
          Working on: ${this.escapeHtml(taskName)}...
        </span>
      `;
      chatBody.appendChild(indicator);
      chatBody.scrollTop = chatBody.scrollHeight;

      // Add spinner animation CSS if not already present
      if (!document.querySelector('#decoder-v2-styles')) {
        const style = document.createElement('style');
        style.id = 'decoder-v2-styles';
        style.textContent = '@keyframes spin { to { transform: rotate(360deg); } }';
        document.head.appendChild(style);
      }
    }

    /**
     * Remove a pending task indicator when results arrive.
     */
    removePendingTaskIndicator(taskNameOrId) {
      const indicators = this.target.querySelectorAll('.pending-task-indicator');
      indicators.forEach(el => {
        if (el.dataset.taskName === taskNameOrId || el.dataset.executionId === taskNameOrId) {
          el.remove();
        }
      });
      this.pendingTasks.delete(taskNameOrId);
    }

    // =========================================
    // TYPING INDICATOR
    // =========================================

    showTypingIndicator() {
      const chatBody = this.target.querySelector('.chat-body');
      if (!chatBody || chatBody.querySelector('.typing-indicator-v2')) return;

      const indicator = document.createElement('div');
      indicator.className = 'typing-indicator-v2 bot-message';
      indicator.innerHTML = '<span style="color: #888; font-style: italic;">typing...</span>';
      chatBody.appendChild(indicator);
      chatBody.scrollTop = chatBody.scrollHeight;
    }

    hideTypingIndicator() {
      const indicator = this.target?.querySelector('.typing-indicator-v2');
      if (indicator) indicator.remove();
    }

    // =========================================
    // LIFECYCLE OVERRIDES
    // =========================================

    /**
     * Override startPolling to also connect SSE.
     */
    startPolling() {
      super.startPolling();
      this.connectSSE();
    }

    /**
     * Override stopPolling to also disconnect SSE.
     */
    stopPolling() {
      super.stopPolling();
      this.disconnectSSE();
    }

    // =========================================
    // UTILITY
    // =========================================

    /**
     * Simple HTML escaping for XSS prevention.
     */
    escapeHtml(text) {
      const div = document.createElement('div');
      div.textContent = text;
      return div.innerHTML;
    }

    /**
     * Safe markdown rendering.
     * V1's markdown method is parseMarkdown() — delegates to that if available,
     * otherwise falls back to basic HTML escaping with newline conversion.
     */
    renderMarkdownSafe(text) {
      // V1 has parseMarkdown() — use it if available
      if (typeof this.parseMarkdown === 'function') {
        return this.parseMarkdown(text);
      }
      // Basic fallback: escape HTML and convert newlines
      return this.escapeHtml(text).replace(/\n/g, '<br>');
    }
  }

  // Replace global Chatbot with V2 version
  // V1 sets window.Chatbot, so we override that
  window.Chatbot = DecoderChatV2;
  // Also expose as DecoderChatV2 for explicit V2 reference
  window.DecoderChatV2 = DecoderChatV2;

  console.log('[DecoderChat V2] Loaded successfully');
})();

// Export the (now V2-patched) global as the ES module default so `import Chatbot from ...` gets V2
export default window.Chatbot;
