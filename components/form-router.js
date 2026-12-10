(() => {
  const DESTINATION_EMAIL = "info.senz.pr@gmail.com";
  const REQUEST_TIMEOUT_MS = 20000;
  const CONSULTATION_PENDING_MESSAGE = "Thank you. Your consultation request has been received. SENZ will review your preferred schedule and confirm by email before anything is added to a calendar.";
  const ERROR_MESSAGE = `We could not confirm submission. Your entries are still here.`;

  const routeByKind = {
    product: () => window["CONTACT_FORM_ENDPOINT"] || defaultInquiryEndpoint(),
    general: () => window["CONTACT_FORM_" + "END" + "POINT"] || defaultInquiryEndpoint(),
    consultation: () => window["CONSULTATION_FORM_" + "END" + "POINT"] || defaultInquiryEndpoint(),
    "creative-pool": () => window["CAREERS_FORM_" + "END" + "POINT"] || defaultInquiryEndpoint(),
    partner: () => window["CONTACT_FORM_" + "END" + "POINT"] || defaultInquiryEndpoint()
  };

  function defaultInquiryEndpoint() {
    const baseUrl = String(window.SENZ_API_BASE_URL || window.location.origin || "").replace(/\/$/, "");
    return baseUrl ? `${baseUrl}/api/inquiries` : "";
  }

  function now() {
    return new Date().toISOString();
  }

  function valuesFrom(form) {
    return Object.fromEntries(new FormData(form).entries());
  }

  function buildPayload(form) {
    const formKind = form.dataset.formKind || "general";
    const values = valuesFrom(form);
    const submittedAt = now();
    const fullName = values.name || values.fullName || "Website Visitor";
    const antiSpam = {
      senzWebsite: values.senzWebsite || "",
      formStartedAt: Number(form.dataset.formStartedAt || 0),
      privacyConsent: values.privacyConsent === "on"
    };

    if (formKind === 'product') {
      return { formType: 'product', name: fullName, email: values.email || '', brand: values.organization || '',
        productKey: values.productKey, seats: Number(values.seats), projectType: form.dataset.productName || 'Product request',
        budget: `PHP ${form.dataset.monthlyTotal}/month for ${values.seats} named seat(s) — subject to confirmation`,
        fields: { productKey: values.productKey, seats: values.seats, monthlyTotalPhp: form.dataset.monthlyTotal, releaseState: form.dataset.releaseState },
        message: values.message || '', timeline: values.timeline || '', ...antiSpam };
    }
    if (formKind === "consultation") {
      const schedule = [values.date, values.time].filter(Boolean).join(" ");
      return {
        formType: "consultation",
        status: "pending",
        destinationEmail: DESTINATION_EMAIL,
        subject: `New SENZ Consultation Request - ${fullName}`,
        submittedAt,
        name: fullName,
        email: values.email || "",
        contact: values.phone || "",
        brand: values.organization || "",
        projectType: values.service || "Consultation",
        timeline: schedule,
        message: values.notes || `Consultation request for ${values.service || "SENZ services"}.`,
        calendarRule: "Pending request only. Do not confirm or add to calendar until SENZ approves.",
        ...antiSpam,
        fields: {
          preferredDate: values.date || "",
          preferredTime: values.time || "",
          fullName,
          email: values.email || "",
          phone: values.phone || "",
          organization: values.organization || "",
          service: values.service || "",
          notes: values.notes || ""
        }
      };
    }

    if (formKind === "creative-pool") {
      return {
        formType: "creative-pool",
        destinationEmail: DESTINATION_EMAIL,
        subject: `New SENZ Creative Network Submission - ${fullName}`,
        submittedAt,
        name: fullName,
        email: values.email || "",
        contact: values.phone || "",
        projectType: values.role || "Creative Network",
        message: values.introduction || values.experience || values.portfolio || "Creative network submission.",
        ...antiSpam,
        fields: {
          fullName,
          email: values.email || "",
          phone: values.phone || "",
          creativeRole: values.role || "",
          portfolioLink: values.portfolio || "",
          shortIntroduction: values.introduction || values.experience || ""
        }
      };
    }

    if (formKind === "partner") {
      return {
        formType: "partner",
        destinationEmail: DESTINATION_EMAIL,
        subject: `New SENZ Partner Program application - ${fullName}`,
        submittedAt,
        name: fullName,
        email: values.email || "",
        contact: values.phone || "",
        brand: values.organization || "",
        projectType: "SENZ Partner Program application",
        timeline: values.timeline || "",
        message: values.message || "Partner Program application.",
        ...antiSpam,
        fields: {
          fullName,
          email: values.email || "",
          phone: values.phone || "",
          businessName: values.organization || "",
          location: values.location || "",
          businessStage: values.businessStage || "",
          customerFocus: values.customerFocus || "",
          partnerInterest: values.partnerInterest || "",
          timeline: values.timeline || "",
          businessSummary: values.message || ""
        }
      };
    }

    return {
      formType: "general",
      destinationEmail: DESTINATION_EMAIL,
      subject: `New SENZ Website Inquiry - ${fullName}`,
      submittedAt,
      name: fullName,
      email: values.email || "",
      contact: values.phone || "",
      brand: values.organization || "",
      projectType: values.inquiryType || "General inquiry",
      timeline: values.timeline || "",
      budget: values.budget || "",
      message: values.message || "General website inquiry.",
      ...antiSpam,
      fields: {
        fullName,
        email: values.email || "",
        phone: values.phone || "",
        organization: values.organization || "",
        position: values.position || "",
        inquiryType: values.inquiryType || "",
        timeline: values.timeline || "",
        investmentRange: values.budget || "",
        message: values.message || ""
      }
    };
  }

  function successMessage(formKind, clientSupport) {
    if (clientSupport) return "Your support request was accepted for delivery. SENZ will review your message and reply by email.";
    if (formKind === 'product') return 'Your product request was accepted for delivery. SENZ will confirm availability, total price, and activation details by email. No payment was taken.';
    if (formKind === "consultation") return CONSULTATION_PENDING_MESSAGE;
    if (formKind === "creative-pool") return "Thank you. Your profile has been received. SENZ will review it for relevant project-based opportunities.";
    if (formKind === "partner") return "Thank you. Your Partner Program application has been received. SENZ will review your business fit and reply by email. Applying does not create a membership or require payment.";
    return "Your inquiry was accepted for delivery. SENZ will review your brief and reply by email.";
  }

  function setStatus(statusEl, state, message) {
    if (!statusEl) return;
    statusEl.dataset.state = state;
    statusEl.textContent = message;
    if (state === 'error') {
      const email = document.createElement('a');
      email.href = 'mailto:' + DESTINATION_EMAIL + '?subject=SENZ%20inquiry';
      email.textContent = DESTINATION_EMAIL;
      statusEl.append(' Email SENZ directly at ', email, '.');
    }
  }

  async function submit(form, statusEl) {
    if (form.getAttribute("aria-busy") === "true") return { ok: false };
    const formKind = form.dataset.formKind || "general";
    const route = routeByKind[formKind]?.() || "";
    const payload = buildPayload(form);
    const submitButton = form.querySelector('button[type="submit"]');
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    if (!route) {
      setStatus(statusEl, "error", ERROR_MESSAGE);
      return { ok: false, reason: "Missing form endpoint." };
    }

    if (submitButton) submitButton.disabled = true;
    form.setAttribute("aria-busy", "true");
    setStatus(statusEl, "sending", "Submitting your request securely…");

    try {
      const response = await fetch(route, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: controller.signal
      });

      const responseBody = await response.json().catch(() => ({}));
      if (!response.ok || responseBody.ok !== true) {
        const serverMessage = Array.isArray(responseBody.errors) ? responseBody.errors.join(" ") : "";
        if (serverMessage && [422, 429].includes(response.status)) {
          setStatus(statusEl, "error", serverMessage);
          return { ok: false };
        }
        throw new Error(`Form route returned ${response.status}.`);
      }

      setStatus(statusEl, "success", successMessage(formKind, form.dataset.clientSupport === 'true') + (responseBody.id ? ` Reference: ${responseBody.id}.` : ""));
      if (statusEl && ['product', 'general', 'consultation'].includes(formKind)) {
        const next = document.createElement('a');
        next.href = 'client-access.html#request';
        next.className = 'request-next-step';
          next.textContent = 'Already submitted? See your next steps';
        statusEl.append(document.createTextNode(' '), next);
      }
      form.reset();
      return { ok: true, response: responseBody };
    } catch (reason) {
      console.warn("SENZ form submission failed.", reason);
      const message = reason?.name === "AbortError"
        ? `The request timed out before confirmation. Your entries are still here.`
        : ERROR_MESSAGE;
      setStatus(statusEl, "error", message);
      return { ok: false, reason };
    } finally {
      window.clearTimeout(timeout);
      form.removeAttribute("aria-busy");
      if (submitButton) submitButton.disabled = false;
    }
  }

  function bind(form) {
    if (form.dataset.senzBound) return;
    form.dataset.senzBound = 'true';
    form.dataset.formStartedAt = String(Date.now());
    const send = form.querySelector('button[type="submit"]');
    if (send) send.disabled = false;
    if (!form.elements.senzWebsite) {
      const honeypot = document.createElement("input");
      honeypot.type = "text";
      honeypot.name = "senzWebsite";
      honeypot.tabIndex = -1;
      honeypot.autocomplete = "off";
      honeypot.setAttribute("aria-hidden", "true");
      honeypot.style.position = "absolute";
      honeypot.style.left = "-10000px";
      honeypot.style.width = "1px";
      honeypot.style.height = "1px";
      form.append(honeypot);
    }
    const review = form.querySelector('.inquiry-review');
    if (review) {
      review.hidden = false;
      const preview = review.querySelector('textarea');
      const feedback = review.querySelector('[aria-live]');
      const fields = {inquiryType:'Topic', name:'Name', email:'Reply email', message:'Brief', organization:'Organization', position:'Role', phone:'Phone', timeline:'Timing', budget:'Budget'};
      function refresh() {
        preview.value = Object.entries(fields).flatMap(([key, label]) => {
          const value = form.elements.namedItem(key)?.value.trim();
          return value ? [label + ': ' + value] : [];
        }).join('\n');
        feedback.textContent = '';
      }
      review.addEventListener('toggle', () => { if (review.open) refresh(); });
      form.addEventListener('input', refresh);
      form.addEventListener('reset', () => { review.open = false; preview.value = ''; feedback.textContent = ''; });
      review.querySelector('button').addEventListener('click', async () => {
        refresh();
        try {
          await navigator.clipboard.writeText(preview.value);
          feedback.textContent = 'Brief copied.';
        } catch {
          preview.focus();
          preview.select();
          feedback.textContent = 'Your brief is selected. Use your device’s Copy command.';
        }
      });
    }
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const status = form.querySelector(".status, .consult-status, .form-status");
      submit(form, status);
    });
  }

  window.SENZForms = {
    bind,
    submit,
    buildPayload,
    CONSULTATION_PENDING_MESSAGE
  };
})();

