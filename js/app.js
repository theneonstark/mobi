/**
 * Pehunt B2B Travel & Rail Portal Interactive Logic
 */

(function () {
  "use strict";

  // 1. Conditional Popover Polyfill
  if (!Object.hasOwn(HTMLElement.prototype, "popover")) {
    const script = document.createElement("script");
    script.type = "module";
    script.src =
      "https://unpkg.com/@oddbird/popover-polyfill@latest/dist/popover.min.js";
    document.head.appendChild(script);
  }

  const STORAGE_KEY = "pehunt_partner_session_v1";

  const escapeHtml = (value) =>
    String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");

  // --- Centralized Polite Live Region & Toast ---
  let liveRegion = null;
  let toastEl = null;
  let toastTimer = null;

  const ensureLiveRegion = () => {
    if (!liveRegion) {
      liveRegion = document.createElement("div");
      liveRegion.setAttribute("aria-live", "polite");
      liveRegion.className = "visually-hidden";
      document.body.appendChild(liveRegion);
    }
    return liveRegion;
  };

  const announce = (msg) => {
    const region = ensureLiveRegion();
    region.textContent = "";
    setTimeout(() => {
      region.textContent = msg;
    }, 60);
  };

  const showToast = (msg) => {
    if (!toastEl) {
      toastEl = document.createElement("div");
      toastEl.className = "toast-banner";
      toastEl.setAttribute("role", "status");
      toastEl.hidden = true;
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.hidden = false;
    announce(msg);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      if (toastEl) toastEl.hidden = true;
    }, 3500);
  };

  // --- Adaptive Navbar (ResizeObserver + Popover) ---
  function initAdaptiveNavbar() {
    const header = document.querySelector(".site-header");
    const inner = header?.querySelector(".header-inner");
    const menu = document.getElementById("site-menu");
    const menuBtn = header?.querySelector(".menu-button");
    if (!header || !inner || !menu || !menuBtn) return;

    let lastWidth = 0;
    let isWide = false;

    const measureLayout = () => {
      const wasOpen = !isWide && menu.matches(":popover-open");
      header.classList.add("is-measuring");
      header.classList.add("is-wide");
      menu.removeAttribute("popover");
      const fits = inner.scrollWidth <= inner.clientWidth + 1;
      isWide = fits;
      header.classList.toggle("is-wide", fits);

      if (fits) {
        menu.removeAttribute("popover");
      } else {
        menu.setAttribute("popover", "auto");
        if (wasOpen && typeof menu.showPopover === "function") {
          try {
            menu.showPopover();
          } catch {
            // ignore
          }
        }
      }
      requestAnimationFrame(() => header.classList.remove("is-measuring"));
    };

    measureLayout();

    const ro = new ResizeObserver((entries) => {
      const currentWidth = entries[0]?.contentRect?.width ?? inner.clientWidth;
      if (!isWide && currentWidth <= lastWidth) {
        lastWidth = currentWidth;
        return;
      }
      lastWidth = currentWidth;
      measureLayout();
    });
    ro.observe(header);
    ro.observe(menu);
  }

  // --- Dialog Light-Dismiss Fallback ---
  function attachDialogEnhancements(dialog) {
    if (!dialog || dialog.dataset.enhanced === "true") return;
    dialog.dataset.enhanced = "true";

    dialog.addEventListener("close", () => {
      dialog.returnValue = "";
    });

    if (
      !("closedBy" in HTMLDialogElement.prototype) &&
      dialog.getAttribute("closedby") === "any"
    ) {
      let pressedOutside = false;
      const isOutside = (e) => {
        const rect = dialog.getBoundingClientRect();
        return (
          e.clientX < rect.left ||
          e.clientX > rect.right ||
          e.clientY < rect.top ||
          e.clientY > rect.bottom
        );
      };
      dialog.addEventListener("pointerdown", (e) => {
        pressedOutside = isOutside(e);
      });
      dialog.addEventListener("pointerup", (e) => {
        if (pressedOutside && isOutside(e)) dialog.close();
        pressedOutside = false;
      });
    }
  }

  // --- Accessible Form Validation Sync ---
  function initFormValidationSync() {
    const supportsUserInvalid = CSS.supports("selector(:user-invalid)");
    const dirtyState = new WeakMap();
    const flagged = new WeakSet();
    const announced = new WeakSet();
    let announceTimer = null;
    let announcedField = null;

    const spokenText = (node) => {
      const copy = node.cloneNode(true);
      copy.querySelectorAll('[aria-hidden="true"]').forEach((n) => n.remove());
      copy.querySelectorAll('[role="img"][aria-label]').forEach((n) =>
        n.replaceWith(`${n.getAttribute("aria-label")}: `)
      );
      return copy.textContent.replace(/\s+/g, " ").trim();
    };

    const linkError = (el, shown) => {
      const errorId = el.dataset.error;
      if (!errorId) return;
      const ids = (el.getAttribute("aria-describedby") || "")
        .split(/\s+/)
        .filter((id) => id && id !== errorId);
      if (shown) ids.push(errorId);
      if (ids.length) el.setAttribute("aria-describedby", ids.join(" "));
      else el.removeAttribute("aria-describedby");
    };

    const announceFieldError = (el) => {
      const errorEl = el.dataset.error
        ? document.getElementById(el.dataset.error)
        : null;
      if (!errorEl) return;
      const label = el.labels?.[0] ? `${spokenText(el.labels[0])}: ` : "";
      clearTimeout(announceTimer);
      announcedField = el;
      announceTimer = setTimeout(() => {
        announce(label + spokenText(errorEl));
      }, 450);
    };

    const syncAria = (el, shouldAnnounce = false) => {
      if (!el?.matches?.("input, select, textarea")) return;
      const invalid = supportsUserInvalid
        ? el.matches(":user-invalid")
        : el.classList.contains("user-invalid-fallback");

      if (invalid) {
        if (shouldAnnounce && !announced.has(el)) {
          announceFieldError(el);
          announced.add(el);
        }
        el.setAttribute("aria-invalid", "true");
        linkError(el, true);
        flagged.add(el);
      } else if (flagged.has(el) || el.getAttribute("aria-invalid") !== "true") {
        el.setAttribute("aria-invalid", "false");
        linkError(el, false);
        flagged.delete(el);
        announced.delete(el);
        if (announcedField === el) clearTimeout(announceTimer);
      }
    };

    document
      .querySelectorAll("input, select, textarea")
      .forEach((el) => syncAria(el));

    if (!supportsUserInvalid) {
      const updateFallback = (input) => {
        const valid = input.validity.valid;
        input.classList.toggle("user-invalid-fallback", !valid);
        input.classList.toggle("user-valid-fallback", valid);
      };

      document.addEventListener(
        "blur",
        (e) => {
          const input = e.target;
          if (!input?.checkValidity) return;
          const st = dirtyState.get(input) || {
            hasInteracted: false,
            hasBlurred: false
          };
          st.hasBlurred = true;
          dirtyState.set(input, st);
          if (st.hasInteracted) {
            updateFallback(input);
            syncAria(input, true);
          }
        },
        true
      );

      document.addEventListener("input", (e) => {
        const input = e.target;
        if (!input?.checkValidity) return;
        const st = dirtyState.get(input) || {
          hasInteracted: false,
          hasBlurred: false
        };
        st.hasInteracted = true;
        dirtyState.set(input, st);
        if (st.hasBlurred) {
          updateFallback(input);
          syncAria(input, false);
        }
      });

      document.addEventListener(
        "invalid",
        (e) => {
          const input = e.target;
          if (!input?.checkValidity) return;
          dirtyState.set(input, { hasInteracted: true, hasBlurred: true });
          updateFallback(input);
          announced.add(input);
          syncAria(input, false);
        },
        true
      );
    } else {
      document.addEventListener("blur", (e) => syncAria(e.target, true), true);
      document.addEventListener("input", (e) => {
        if (e.target?.hasAttribute?.("aria-invalid")) syncAria(e.target, false);
      });
      document.addEventListener("change", (e) => syncAria(e.target, true), true);
      document.addEventListener(
        "invalid",
        (e) => {
          announced.add(e.target);
          syncAria(e.target, false);
        },
        true
      );
    }
  }

  // --- Partner Session Helper ---
  const getSession = () => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  };

  const saveSession = (data) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // ignore
    }
  };

  // --- Shared B2B Agent Login & Agency Registration Modals ---
  function injectPortalDialogs() {
    if (document.getElementById("login-dialog")) return;

    const html = `
      <dialog id="login-dialog" closedby="any" aria-labelledby="login-dialog-title">
        <div class="dialog-shell">
          <div class="dialog-head">
            <h1 id="login-dialog-title">Pehunt Partner Agent Login</h1>
            <button type="button" class="dialog-close-btn" data-close-dialog="login-dialog" aria-label="Close agent login" autofocus>✕</button>
          </div>
          <div class="dialog-body" id="login-dialog-body"></div>
        </div>
      </dialog>

      <dialog id="register-dialog" closedby="any" aria-labelledby="register-dialog-title">
        <div class="dialog-shell">
          <div class="dialog-head">
            <h1 id="register-dialog-title">Register Your Travel Agency (Free)</h1>
            <button type="button" class="dialog-close-btn" data-close-dialog="register-dialog" aria-label="Close agency registration" autofocus>✕</button>
          </div>
          <div class="dialog-body" id="register-dialog-body"></div>
        </div>
      </dialog>
    `;

    document.body.insertAdjacentHTML("beforeend", html);
    attachDialogEnhancements(document.getElementById("login-dialog"));
    attachDialogEnhancements(document.getElementById("register-dialog"));
  }

  function openLoginModal() {
    const dialog = document.getElementById("login-dialog");
    const body = document.getElementById("login-dialog-body");
    if (!dialog || !body) return;

    const existing = getSession();
    if (existing) {
      renderSignedInAgentView(body, existing, dialog);
      dialog.showModal();
      return;
    }

    body.innerHTML = `
      <form id="agent-login-form" class="form-grid" novalidate>
        <p class="muted" style="font-size:var(--text-sm);">
          Sign in to access SmartPay B2B Wallet, live Vande Bharat &amp; rail bookings, wholesale net INR hotel rates, and GST invoices.
        </p>

        <div class="field">
          <label for="login-email">Registered Agency Email or Partner ID <span aria-hidden="true">*</span></label>
          <span id="login-email-hint" class="hint">Format: desk@youragency.in</span>
          <input
            type="email"
            id="login-email"
            name="email"
            required
            autocomplete="username"
            autocorrect="off"
            autocapitalize="none"
            spellcheck="false"
            aria-describedby="login-email-hint"
            data-error="login-email-err"
          >
          <div id="login-email-err" class="error-msg">
            <span role="img" aria-label="Error">⚠</span> Enter a valid agency email address.
          </div>
        </div>

        <div class="field">
          <label for="login-password">Password <span aria-hidden="true">*</span></label>
          <span id="login-pass-hint" class="hint">Minimum 6 characters</span>
          <div class="password-wrap">
            <input
              type="password"
              id="login-password"
              name="password"
              required
              minlength="6"
              autocomplete="current-password"
              aria-describedby="login-pass-hint"
              data-error="login-pass-err"
            >
            <button
              type="button"
              id="toggle-login-password"
              class="btn btn-outline-light"
              aria-pressed="false"
              aria-label="Show password"
              aria-describedby="toggle-pass-warn"
            >
              Show
            </button>
          </div>
          <span id="toggle-pass-warn" class="visually-hidden">Warning: this displays your password on screen.</span>
          <div id="login-pass-err" class="error-msg">
            <span role="img" aria-label="Error">⚠</span> Password must be at least 6 characters.
          </div>
        </div>

        <button type="submit" class="btn btn-amber" style="min-block-size:48px;">Sign In to Partner Desk</button>
        <p class="muted" style="font-size:var(--text-xs); text-align:center;">
          New travel agency?
          <button type="button" id="switch-to-register" style="background:none; border:0; color:var(--color-orange-deep); font-weight:700; cursor:pointer; text-decoration:underline;">
            Register Free in 3 Minutes
          </button>
        </p>
      </form>
    `;

    const form = document.getElementById("agent-login-form");
    form
      .querySelectorAll("input")
      .forEach((el) => el.setAttribute("aria-invalid", "false"));

    const pwdInput = document.getElementById("login-password");
    const toggleBtn = document.getElementById("toggle-login-password");
    toggleBtn?.addEventListener("click", () => {
      const showing = pwdInput.type === "text";
      pwdInput.type = showing ? "password" : "text";
      toggleBtn.setAttribute("aria-pressed", String(!showing));
      toggleBtn.textContent = showing ? "Show" : "Hide";
      toggleBtn.setAttribute(
        "aria-label",
        showing ? "Show password" : "Hide password"
      );
    });

    document
      .getElementById("switch-to-register")
      ?.addEventListener("click", () => {
        dialog.close();
        openRegisterModal();
      });

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      if (!form.checkValidity()) {
        form.reportValidity();
        form.querySelector(":invalid")?.focus();
        return;
      }
      const fd = new FormData(form);
      const email = String(fd.get("email") || "").trim();
      const session = {
        email,
        agencyName: email.split("@")[0].toUpperCase() + " TRAVELS",
        partnerId: "PH-AGT-2026-481",
        wallet: "₹1,45,000",
        agentCash: "₹18,450"
      };
      saveSession(session);
      renderSignedInAgentView(body, session, dialog);
      showToast(`Signed in as ${session.partnerId}`);
    });

    dialog.showModal();
  }

  function renderSignedInAgentView(container, session, dialog) {
    container.innerHTML = `
      <div class="stack-md">
        <div class="info-panel" style="background:var(--color-success-soft); border-color:var(--color-success);">
          <strong>Active Partner Session:</strong> ${escapeHtml(session.agencyName)}<br>
          <span class="muted" style="font-size:var(--text-xs);">Partner ID: <code>${escapeHtml(session.partnerId)}</code> • 100% GST ITC Enabled</span>
        </div>

        <div class="form-row-2">
          <div class="info-panel">
            <span class="muted" style="font-size:var(--text-xs);">SmartPay Wallet Balance</span>
            <p style="font-size:1.35rem; font-weight:800; color:var(--color-text);">${escapeHtml(session.wallet)}</p>
          </div>
          <div class="info-panel">
            <span class="muted" style="font-size:var(--text-xs);">AgentCash Rewards</span>
            <p style="font-size:1.35rem; font-weight:800; color:var(--color-orange-deep);">${escapeHtml(session.agentCash)}</p>
          </div>
        </div>

        <div style="display:flex; flex-wrap:wrap; gap:0.65rem;">
          <a href="xml-api.html" class="btn btn-amber">Open XML/API Hub</a>
          <button type="button" id="agent-logout-btn" class="btn btn-outline-light">Sign Out</button>
        </div>
      </div>
    `;

    document
      .getElementById("agent-logout-btn")
      ?.addEventListener("click", () => {
        localStorage.removeItem(STORAGE_KEY);
        dialog.close();
        showToast("Signed out of Pehunt Partner Desk.");
      });
  }

  function openRegisterModal() {
    const dialog = document.getElementById("register-dialog");
    const body = document.getElementById("register-dialog-body");
    if (!dialog || !body) return;

    body.innerHTML = `
      <form id="agency-register-form" class="form-grid" novalidate>
        <p class="muted" style="font-size:var(--text-sm);">
          Zero annual subscription fee. Complete verification in under 3 minutes to unlock net INR rail, tour &amp; hotel rates.
        </p>

        <div class="form-row-2">
          <div class="field">
            <label for="reg-agency">Agency / Company Name <span aria-hidden="true">*</span></label>
            <input type="text" id="reg-agency" name="agency" required autocomplete="organization" data-error="reg-agency-err">
            <div id="reg-agency-err" class="error-msg"><span role="img" aria-label="Error">⚠</span> Enter your travel agency name.</div>
          </div>
          <div class="field">
            <label for="reg-contact">Authorized Contact Name <span aria-hidden="true">*</span></label>
            <input type="text" id="reg-contact" name="contactName" required autocomplete="name" data-error="reg-contact-err">
            <div id="reg-contact-err" class="error-msg"><span role="img" aria-label="Error">⚠</span> Enter your full name.</div>
          </div>
        </div>

        <div class="form-row-2">
          <div class="field">
            <label for="reg-phone">Mobile Number (10 digits) <span aria-hidden="true">*</span></label>
            <span id="reg-phone-hint" class="hint">Used for OTP &amp; 24/7 desk alerts</span>
            <input type="tel" id="reg-phone" name="phone" required inputmode="numeric" pattern="[0-9]{10}" maxlength="10" autocomplete="tel-national" aria-describedby="reg-phone-hint" data-error="reg-phone-err">
            <div id="reg-phone-err" class="error-msg"><span role="img" aria-label="Error">⚠</span> Enter a valid 10-digit mobile number.</div>
          </div>
          <div class="field">
            <label for="reg-email">Business Email <span aria-hidden="true">*</span></label>
            <span id="reg-email-hint" class="hint">Format: desk@agency.in</span>
            <input type="email" id="reg-email" name="email" required autocomplete="email" autocorrect="off" autocapitalize="none" spellcheck="false" aria-describedby="reg-email-hint" data-error="reg-email-err">
            <div id="reg-email-err" class="error-msg"><span role="img" aria-label="Error">⚠</span> Enter a valid email address.</div>
          </div>
        </div>

        <div class="form-row-2">
          <div class="field">
            <label for="reg-city">City &amp; State <span aria-hidden="true">*</span></label>
            <input type="text" id="reg-city" name="city" required autocomplete="address-level2" data-error="reg-city-err">
            <div id="reg-city-err" class="error-msg"><span role="img" aria-label="Error">⚠</span> Enter your operating city/state.</div>
          </div>
          <div class="field">
            <label for="reg-gst">GSTIN (Optional for 100% ITC)</label>
            <input type="text" id="reg-gst" name="gstin" maxlength="15" autocapitalize="characters" autocorrect="off" spellcheck="false">
          </div>
        </div>

        <button type="submit" class="btn btn-amber" style="min-block-size:48px;">REGISTER YOUR AGENCY (FREE)</button>
      </form>
    `;

    const form = document.getElementById("agency-register-form");
    form
      .querySelectorAll("input")
      .forEach((el) => el.setAttribute("aria-invalid", "false"));

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      if (!form.checkValidity()) {
        form.reportValidity();
        form.querySelector(":invalid")?.focus();
        return;
      }
      const fd = new FormData(form);
      const agency = String(fd.get("agency") || "").trim();
      const email = String(fd.get("email") || "").trim();
      const refId = `PH-AGT-${Math.floor(10000 + Math.random() * 89999)}`;

      saveSession({
        email,
        agencyName: agency,
        partnerId: refId,
        wallet: "₹0 (Ready for UPI/IMPS Top-Up)",
        agentCash: "₹0"
      });

      body.innerHTML = `
        <div class="stack-md" style="text-align:center; padding-block:1rem;">
          <div style="font-size:2rem; color:var(--color-success);" aria-hidden="true">✓</div>
          <h2>Agency Registered!</h2>
          <p class="muted" style="font-size:var(--text-sm);">Welcome to Pehunt B2B, <strong>${escapeHtml(agency)}</strong>.</p>
          <div class="info-panel" style="background:var(--color-surface-subtle);">
            <p><strong>Partner Reference ID:</strong> <code>${escapeHtml(refId)}</code></p>
            <p class="muted" style="font-size:var(--text-xs); margin-block-start:0.25rem;">Zero subscription fee • UPI/IMPS top-up &amp; 100% GST ITC activated.</p>
          </div>
          <div style="display:flex; justify-content:center; gap:0.75rem;">
            <a href="xml-api.html" class="btn btn-amber">Explore XML/API Connect</a>
            <button type="button" class="btn btn-outline-light" data-close-dialog="register-dialog">Done</button>
          </div>
        </div>
      `;
      announce(`Agency ${agency} registered with ID ${refId}.`);
    });

    dialog.showModal();
  }

  // --- XML / API Interactive Viewer ---
  function initApiViewer() {
    const codeBlock = document.getElementById("api-code-display");
    const copyBtn = document.getElementById("copy-api-sample");
    const tabGroup = document.querySelector(".code-tab-group");
    if (!codeBlock || !tabGroup || !window.PEHUNT_API_SAMPLES) return;

    let currentTab = "json";
    codeBlock.textContent = window.PEHUNT_API_SAMPLES[currentTab];

    tabGroup.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-api-tab]");
      if (!btn) return;
      currentTab = btn.getAttribute("data-api-tab");
      tabGroup.querySelectorAll("[data-api-tab]").forEach((t) => {
        t.setAttribute("aria-pressed", String(t === btn));
      });
      codeBlock.textContent = window.PEHUNT_API_SAMPLES[currentTab] || "";
    });

    copyBtn?.addEventListener("click", () => {
      navigator.clipboard?.writeText(codeBlock.textContent || "").catch(() => {});
      showToast(`Copied ${currentTab.toUpperCase()} sample payload.`);
    });

    const apiForm = document.getElementById("api-key-form");
    if (apiForm) {
      apiForm.addEventListener("submit", (e) => {
        e.preventDefault();
        if (!apiForm.checkValidity()) {
          apiForm.reportValidity();
          apiForm.querySelector(":invalid")?.focus();
          return;
        }
        const status = document.getElementById("api-key-status");
        const token = `ph_live_${Math.random().toString(36).slice(2, 12)}`;
        if (status) {
          status.hidden = false;
          status.innerHTML = `<strong>Sandbox Key Provisioned!</strong> Key: <code>${escapeHtml(token)}</code> (JSON &amp; XML feeds enabled).`;
        }
        apiForm.reset();
        announce("Sandbox API key provisioned.");
      });
    }
  }

  // --- Global Listeners & Page Forms ---
  function initGlobalInteractions() {
    document.addEventListener("click", (e) => {
      const closeBtn = e.target.closest("[data-close-dialog]");
      if (closeBtn) {
        document.getElementById(closeBtn.getAttribute("data-close-dialog"))?.close();
        return;
      }

      if (e.target.closest("[data-open-login]")) {
        openLoginModal();
        return;
      }

      if (e.target.closest("[data-open-register]")) {
        openRegisterModal();
      }
    });

    // Footer Newsletter Form
    document.querySelectorAll(".footer-subscribe-form").forEach((form) => {
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        if (!form.checkValidity()) {
          form.reportValidity();
          form.querySelector(":invalid")?.focus();
          return;
        }
        form.reset();
        showToast("Subscribed to Pehunt B2B net rate alerts & travel insights!");
      });
    });

    // Contact Form
    const contactForm = document.getElementById("contact-form");
    if (contactForm) {
      contactForm.addEventListener("submit", (e) => {
        e.preventDefault();
        if (!contactForm.checkValidity()) {
          contactForm.reportValidity();
          contactForm.querySelector(":invalid")?.focus();
          return;
        }
        const fd = new FormData(contactForm);
        const name = String(fd.get("name") || "").trim();
        const lang = String(fd.get("language") || "English");
        const status = document.getElementById("contact-status");
        if (status) {
          status.hidden = false;
          status.innerHTML = `<strong>Ticket Logged for ${escapeHtml(name)}!</strong> Our 24/7 ${escapeHtml(lang)} regional agent desk will respond shortly.`;
        }
        contactForm.reset();
        announce("Contact inquiry submitted.");
      });
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    injectPortalDialogs();
    initAdaptiveNavbar();
    initFormValidationSync();
    initApiViewer();
    initGlobalInteractions();
  });
})();
