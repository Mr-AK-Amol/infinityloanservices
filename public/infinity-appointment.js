window.initInfinityAppointment = () => {
  const form = document.getElementById("appointmentForm");
  if (!form) return;

  const whatsappNumber = "917045408368";

  const dateInput = document.getElementById("aptDate");
  const slotContainer = document.getElementById("aptTimeSlots");
  const slotInput = document.getElementById("aptTimeSlot");
  const modeCards = document.querySelectorAll('input[name="consultationMode"]');
  const clientLocationInput = document.getElementById("aptClientLocation");
  const clientLocationWrap = document.getElementById("aptClientLocationWrap");
  const languageSelect = document.getElementById("aptPreferredLanguage");
  const nameInput = document.getElementById("aptName");
  const mobileInput = document.getElementById("aptMobile");
  const emailInput = document.getElementById("aptEmail");
  const stateInput = document.getElementById("aptState");
  const cityInput = document.getElementById("aptCity");
  const pinCodeInput = document.getElementById("aptPinCode");
  const loanTypeInput = document.getElementById("aptLoanType");
  const amountInput = document.getElementById("aptAmount");
  const employmentInput = document.getElementById("aptEmployment");
  const notesInput = document.getElementById("aptNotes");
  const charCount = document.getElementById("aptCharCount");
  const consentInput = document.getElementById("aptConsent");
  const formError = document.getElementById("aptFormError");
  const formCard = document.getElementById("aptFormCard");
  const confirmationCard = document.getElementById("aptConfirmationCard");
  const amountChips = document.querySelectorAll(".apt-amt-chip");
  const progressItems = document.querySelectorAll("[data-progress-step]");


  // Live summary panel elements
  const sumMode = document.getElementById("sumMode");
  const sumDate = document.getElementById("sumDate");
  const sumTime = document.getElementById("sumTime");
  const sumLanguage = document.getElementById("sumLanguage");
  const sumLoan = document.getElementById("sumLoan");
  const sumAmount = document.getElementById("sumAmount");

  // Confirmation elements
  const confId = document.getElementById("confBookingId");
  const confGrid = document.getElementById("confDetailsGrid");
  const confWhatsappBtn = document.getElementById("confWhatsappBtn");
  const confWhatsappNote = document.getElementById("confWhatsappNote");
  const confCopyBtn = document.getElementById("confCopyBtn");
  const confCalendarBtn = document.getElementById("confCalendarBtn");
  const confNewBtn = document.getElementById("confNewBooking");

  const padTime = minutes => {
    const hh = Math.floor(minutes / 60);
    const mm = minutes % 60;
    const hour12 = hh % 12 || 12;
    return `${String(hour12).padStart(2, "0")}:${String(mm).padStart(2, "0")} ${hh >= 12 ? "PM" : "AM"}`;
  };
  const TIME_SLOTS = [];
  for (let minutes = 10 * 60; minutes < 22 * 60; minutes += 30) {
    const start = padTime(minutes);
    const end = padTime(minutes + 30);
    TIME_SLOTS.push({
      value: `${start} - ${end}`,
      display: `${start.replace(/^0/, "")} – ${end.replace(/^0/, "")}`,
      start24: `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`
    });
  }
  const TIME_GROUPS = [
    { label: "Morning", icon: "☀️", slots: TIME_SLOTS.filter(s => Number(s.start24.slice(0, 2)) < 12) },
    { label: "Afternoon", icon: "🌤️", slots: TIME_SLOTS.filter(s => { const h = Number(s.start24.slice(0, 2)); return h >= 12 && h < 17; }) },
    { label: "Evening", icon: "🌆", slots: TIME_SLOTS.filter(s => Number(s.start24.slice(0, 2)) >= 17) }
  ];

  const ALL_SLOTS = TIME_GROUPS.flatMap(g => g.slots);

  // Format date in IST (YYYY-MM-DD)
  const getTodayIST = () => {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }).formatToParts(new Date());
    const map = Object.fromEntries(parts.map(p => [p.type, p.value]));
    return `${map.year}-${map.month}-${map.day}`;
  };

  const getCurrentMinutesIST = () => {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Kolkata",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false
    }).formatToParts(new Date());
    const map = Object.fromEntries(parts.map(p => [p.type, p.value]));
    return Number(map.hour) * 60 + Number(map.minute);
  };

  const addDays = (isoDate, days) => {
    const [y, m, d] = isoDate.split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d + days));
    return dt.toISOString().slice(0, 10);
  };

  const formatReadableDate = isoDate => {
    if (!isoDate) return "Select a date";
    const [y, m, d] = isoDate.split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    return dt.toLocaleDateString("en-IN", {
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "UTC"
    });
  };

  const isSunday = () => false;

  const formatINR = value => {
    const num = Number(value);
    if (!value || Number.isNaN(num) || num <= 0) return "Enter amount";
    return "₹" + num.toLocaleString("en-IN");
  };

  const pickDefaultDate = () => {
    let defaultDate = todayIST;
    if (getCurrentMinutesIST() >= 22 * 60) {
      defaultDate = addDays(defaultDate, 1);
    }
    if (isSunday(defaultDate)) defaultDate = addDays(defaultDate, 1);
    return defaultDate;
  };

  const todayIST = getTodayIST();
  const maxDateIST = addDays(todayIST, 60);
  if (dateInput) {
    dateInput.min = todayIST;
    dateInput.max = maxDateIST;
    dateInput.value = pickDefaultDate();
  }

  // Inline field validation helpers
  const setFieldState = (el, state, message = "") => {
    if (!el) return;
    const shell = el.closest(".apt-input-shell");
    const msgEl = document.querySelector(`[data-msg-for="${el.id}"]`);
    if (shell) {
      shell.classList.toggle("is-valid", state === "valid");
      shell.classList.toggle("is-invalid", state === "invalid");
    }
    if (msgEl) {
      msgEl.textContent = message;
      msgEl.className = "apt-field-msg" + (state === "invalid" ? " is-error" : state === "valid" ? " is-success" : "");
    }
  };

  const validateSingleField = el => {
    if (!el) return true;
    const val = el.value.trim();
    if (el === nameInput) {
      if (!val) { setFieldState(el, "invalid", "Please enter your full name."); return false; }
      if (val.length < 2) { setFieldState(el, "invalid", "Name must be at least 2 characters."); return false; }
      setFieldState(el, "valid");
      return true;
    }
    if (el === mobileInput) {
      const digits = val.replace(/\D/g, "");
      if (!/^[6-9]\d{9}$/.test(digits)) {
        setFieldState(el, "invalid", "Enter a valid 10-digit Indian mobile number starting with 6–9.");
        return false;
      }
      setFieldState(el, "valid", "Looks good ✓");
      return true;
    }
    if (el === emailInput) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) {
        setFieldState(el, "invalid", "Please enter a valid email address.");
        return false;
      }
      setFieldState(el, "valid");
      return true;
    }
    if (el === stateInput || el === cityInput) {
      if (val.length < 2) {
        setFieldState(el, "invalid", "Please enter a valid state or city.");
        return false;
      }
      setFieldState(el, "valid");
      return true;
    }
    if (el === pinCodeInput) {
      if (!/^[0-9]{6}$/.test(val)) {
        setFieldState(el, "invalid", "Please enter a valid 6-digit PIN code.");
        return false;
      }
      setFieldState(el, "valid");
      return true;
    }
    if (el === clientLocationInput) {
      if (val.length < 8) {
        setFieldState(el, "invalid", "Please enter the complete meeting address.");
        return false;
      }
      setFieldState(el, "valid");
      return true;
    }
    if (el === loanTypeInput) {
      if (!val) { setFieldState(el, "invalid", "Please choose the loan type you need."); return false; }
      setFieldState(el, "valid");
      return true;
    }
    if (el === amountInput) {
      const num = Number(val);
      if (!val || Number.isNaN(num) || num <= 0) {
        setFieldState(el, "invalid", "Please enter a valid loan amount greater than zero.");
        return false;
      }
      setFieldState(el, "valid", `Eligible amount: ${formatINR(num)} ✓`);
      return true;
    }
    return true;
  };

  const getSelectedMode = () => {
    const checked = document.querySelector('input[name="consultationMode"]:checked');
    return checked ? checked.value : "Phone Call";
  };

  const getSelectedLanguage = () => languageSelect?.value || "";

  // Update visual 4-step progress header based on completed sections
  const updateProgressBar = () => {
    const modeDone = !!getSelectedMode();
    const dateTimeDone = !!dateInput?.value && !isSunday(dateInput.value) && !!slotInput?.value && !!getSelectedLanguage();
    const contactDone = !!nameInput?.value.trim()
      && /^[6-9]\d{9}$/.test((mobileInput?.value || "").replace(/\D/g, ""))
      && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test((emailInput?.value || "").trim())
      && (stateInput?.value || "").trim().length >= 2
      && (cityInput?.value || "").trim().length >= 2
      && /^[0-9]{6}$/.test(pinCodeInput?.value || "")
;
    const loanDone = !!loanTypeInput?.value && Number(amountInput?.value || 0) > 0;

    const states = [modeDone, dateTimeDone, contactDone, loanDone];
    const firstPending = states.findIndex(done => !done);

    progressItems.forEach((item, idx) => {
      item.classList.toggle("is-done", states[idx]);
      item.classList.toggle("is-active", idx === firstPending || (firstPending === -1 && idx === 3));
      const numEl = item.querySelector(".apt-prog-num");
      if (numEl) numEl.textContent = states[idx] ? "✓" : String(idx + 1);
    });
  };


  // Render all available 30-minute slots in one accessible dropdown.
  const renderTimeSlots = () => {
    if (!slotContainer || !slotInput) return;
    const selectedDate = dateInput?.value || "";
    const nowMins = getCurrentMinutesIST();
    const isToday = selectedDate === todayIST;
    const previousValue = slotInput.value;

    slotContainer.replaceChildren();
    slotInput.value = "";

    const select = document.createElement("select");
    select.id = "aptTimeSlotSelect";
    select.setAttribute("aria-label", "Choose a 30-minute appointment time slot");
    select.required = true;
    select.innerHTML = '<option value="">Select an available time slot</option>';

    ALL_SLOTS.forEach(slot => {
      const [hh, mm] = slot.start24.split(":").map(Number);
      const disabled = isToday && (hh * 60 + mm) <= nowMins + 30;
      const option = document.createElement("option");
      option.value = slot.value;
      option.textContent = slot.display + (disabled ? " — unavailable" : "");
      option.disabled = disabled;
      select.appendChild(option);
    });

    if (previousValue) {
      const prior = [...select.options].find(option => option.value === previousValue && !option.disabled);
      if (prior) select.value = previousValue;
    }
    if (!select.value) {
      const firstAvailable = [...select.options].find(option => option.value && !option.disabled);
      if (firstAvailable) select.value = firstAvailable.value;
    }

    slotInput.value = select.value;
    select.addEventListener("change", () => {
      slotInput.value = select.value;
      slotInput.setCustomValidity("");
      clearError();
      updateSummary();
    });
    slotContainer.appendChild(select);
    updateProgressBar();
  };

  const updateModeUI = () => {
    const mode = getSelectedMode();
    const needsClientLocation = mode === "Client Location";
    if (clientLocationWrap) {
      clientLocationWrap.hidden = !needsClientLocation;
      clientLocationWrap.classList.toggle("is-visible", needsClientLocation);
      clientLocationWrap.setAttribute("aria-hidden", String(!needsClientLocation));
    }
    if (clientLocationInput) {
      clientLocationInput.required = needsClientLocation;
      if (!needsClientLocation) {
        clientLocationInput.value = "";
        setFieldState(clientLocationInput, "none", "");
      }
    }
    updateSummary();
  };

  const syncAmountChips = () => {
    const current = (amountInput?.value || "").trim();
    amountChips.forEach(chip => {
      chip.classList.toggle("is-active", chip.dataset.amount === current);
    });
  };

  const updateSummary = () => {
    if (sumMode) sumMode.textContent = getSelectedMode();
    if (sumDate) sumDate.textContent = formatReadableDate(dateInput?.value);
    if (sumTime) sumTime.textContent = slotInput?.value || "Select a time slot";
    if (sumLanguage) sumLanguage.textContent = getSelectedLanguage() || "Select Language";
    if (sumLoan) sumLoan.textContent = loanTypeInput?.value || "Not selected";
    if (sumAmount) sumAmount.textContent = amountInput?.value ? formatINR(amountInput.value) : "Not specified";
    syncAmountChips();
    updateProgressBar();
  };

  const showError = msg => {
    if (!formError) return;
    formError.textContent = msg;
    formError.hidden = false;
  };

  const clearError = () => {
    if (!formError) return;
    formError.textContent = "";
    formError.hidden = true;
  };

  // Requested ID format: FLS-CURRENTDATE (IST YYYYMMDD)
  const generateBookingId = () => `FLS-${todayIST.replace(/-/g, "")}`;

  const buildGoogleCalendarUrl = data => {
    const matched = ALL_SLOTS.find(s => s.value === data.timeSlot);
    if (!matched || !data.rawDate) return "";
    const [hh, mm] = matched.start24.split(":").map(Number);
    const startDateCompact = data.rawDate.replace(/-/g, "");
    const startHH = String(hh).padStart(2, "0");
    const startMM = String(mm).padStart(2, "0");
    const endMinutes = hh * 60 + mm + 30;
    const endHH = String(Math.floor(endMinutes / 60)).padStart(2, "0");
    const endMM = String(endMinutes % 60).padStart(2, "0");
    const details = [
      `Booking ID: ${data.bookingId}`,
      `Consultation Mode: ${data.mode}`,
      `Preferred Language: ${data.language}`,
      data.mode === "Client Location" ? `Meeting Address: ${data.clientLocation}` : "",
      data.mode === "Office Visit" && data.office ? `Office: ${data.office}` : "",
      `Loan Type: ${data.loanType}`,
      `Required Amount: ${data.loanAmount}`,
      `Advisor Contact: +91 70454 08368 | business@fortuneloan.services`
    ].filter(Boolean).join("\n");
    const params = new URLSearchParams({
      action: "TEMPLATE",
      text: `Infinity Loan Services — ${data.loanType} Consultation`,
      dates: `${startDateCompact}T${startHH}${startMM}00/${startDateCompact}T${endHH}${endMM}00`,
      ctz: "Asia/Kolkata",
      details,
      location: data.mode === "Client Location" ? data.clientLocation : data.mode === "Office Visit" ? (data.office || "Infinity Loan Services office") : data.mode
    });
    return `https://calendar.google.com/calendar/render?${params.toString()}`;
  };

  // WhatsApp appointment request message
  const buildWhatsAppMessage = data => {
    const lines = [
      "*FORTUNE LOAN SERVICES — NEW FINANCIAL SERVICE APPOINTMENT BOOKING*",
      "",
      `*Booking ID:* ${data.bookingId}`,
      `*Client Name:* ${data.name}`,
      `*Mobile:* +91 ${data.mobile}`,
      `*Email:* ${data.email}`,
      `*State:* ${data.state}`,
      `*City:* ${data.city}`,
      `*PIN Code:* ${data.pinCode}`,
      "",
      "*APPOINTMENT DETAILS*",
      `• *Date:* ${data.readableDate}`,
      `• *Time Slot:* ${data.timeSlot} (IST)`,
      `• *Mode:* ${data.mode}`,
      ...(data.mode === "Client Location" ? [`• *Preferred Meeting Address:* ${data.clientLocation}`] : []),
      ...(data.mode === "Office Visit" && data.office ? [`• *Office Location:* ${data.office}`] : []),
      `• *Preferred Language:* ${data.language}`,
      "",
      "*LOAN REQUIREMENT*",
      `• *Loan Type:* ${data.loanType}`,
      `• *Required Amount:* ${data.loanAmount}`,
      `• *Employment / Profile:* ${data.employment}`,
      ...(data.notes ? [`• *Notes:* ${data.notes}`] : []),
      "",
      "Please confirm my appointment slot. Thank you!"
    ];
    return lines.join("\n");
  };

  let latestMessage = "";

  // Event bindings
  dateInput?.addEventListener("change", () => {
    clearError();
    renderTimeSlots();
    updateSummary();
  });

  modeCards.forEach(radio => radio.addEventListener("change", updateModeUI));
  languageSelect?.addEventListener("change", updateSummary);
  [loanTypeInput].forEach(el => {
    el?.addEventListener("change", updateSummary);
  });

  amountChips.forEach(chip => {
    chip.addEventListener("click", () => {
      if (!amountInput) return;
      amountInput.value = chip.dataset.amount;
      validateSingleField(amountInput);
      clearError();
      updateSummary();
    });
  });

  amountInput?.addEventListener("input", () => {
    clearError();
    const val = amountInput.value.trim();
    if (!val) setFieldState(amountInput, "none", "");
    else validateSingleField(amountInput);
    updateSummary();
  });
  amountInput?.addEventListener("blur", () => {
    if (amountInput.value.trim()) validateSingleField(amountInput);
  });

  notesInput?.addEventListener("input", () => {
    if (charCount) charCount.textContent = `${notesInput.value.length} / 400`;
  });

  [nameInput, emailInput, loanTypeInput, stateInput, cityInput, pinCodeInput].forEach(el => {
    el?.addEventListener("blur", () => validateSingleField(el));
    el?.addEventListener("input", () => {
      clearError();
      if (el.closest(".apt-input-shell")?.classList.contains("is-invalid")) {
        validateSingleField(el);
      }
      updateProgressBar();
    });
    el?.addEventListener("change", () => {
      validateSingleField(el);
      updateProgressBar();
    });
  });
  clientLocationInput?.addEventListener("input", () => {
    clearError();
    if (clientLocationInput.value.trim()) validateSingleField(clientLocationInput);
  });
  clientLocationInput?.addEventListener("blur", () => {
    if (clientLocationInput.value.trim()) validateSingleField(clientLocationInput);
  });

  mobileInput?.addEventListener("input", () => {
    mobileInput.value = mobileInput.value.replace(/\D/g, "").slice(0, 10);
    mobileInput.setCustomValidity("");
    clearError();
    if (mobileInput.value.length === 10) validateSingleField(mobileInput);
    else if (mobileInput.closest(".apt-input-shell")?.classList.contains("is-invalid")) {
      setFieldState(mobileInput, "none", "");
    }
    updateProgressBar();
  });
  mobileInput?.addEventListener("blur", () => validateSingleField(mobileInput));


  form.addEventListener("submit", event => {
    event.preventDefault();
    clearError();

    if (!dateInput?.value) {
      showError("Please choose a valid appointment date (Monday to Sunday).");
      dateInput?.focus();
      return;
    }
    if (!slotInput?.value) {
      showError("Please select an available 30-minute time slot.");
      slotContainer?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }


    const requiredFields = [nameInput, mobileInput, emailInput, stateInput, cityInput, pinCodeInput, loanTypeInput];
    if (getSelectedMode() === "Client Location") requiredFields.push(clientLocationInput);
    let firstBad = null;
    requiredFields.forEach(el => {
      const ok = validateSingleField(el);
      if (!ok && !firstBad) firstBad = el;
    });
    if (firstBad) {
      showError("Please check the highlighted fields above and try again.");
      firstBad.focus();
      firstBad.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    if (consentInput && !consentInput.checked) {
      showError("Please check the authorization box so our team can contact you.");
      consentInput.focus();
      return;
    }

    const mobileDigits = mobileInput.value.replace(/\D/g, "");
    const mode = getSelectedMode();
    const language = getSelectedLanguage();

    const numericAmount = Number(String(amountInput?.value || "").replace(/[^0-9.]/g, "")) || 0;
    const data = {
      bookingId: generateBookingId(),
      name: nameInput.value.trim(),
      mobile: mobileDigits,
      email: emailInput.value.trim(),
      state: stateInput?.value.trim() || "",
      city: cityInput?.value.trim() || "",
      pinCode: pinCodeInput?.value.trim() || "",
      rawDate: dateInput.value,
      readableDate: formatReadableDate(dateInput.value),
      timeSlot: slotInput.value,
      mode,
      clientLocation: clientLocationInput?.value.trim() || "",
      language,
      loanType: loanTypeInput.value,
      loanAmount: numericAmount > 0 ? formatINR(numericAmount) : "Not specified",
      employment: employmentInput?.value || "Not specified",
      notes: notesInput?.value.trim() || ""
    };

    latestMessage = buildWhatsAppMessage(data);
    const whatsappUrl = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(latestMessage)}`;

    // Open WhatsApp synchronously in the submit gesture so popup blockers allow it.
    const waWindow = window.open(whatsappUrl, "_blank");
    if (waWindow) waWindow.opener = null;

    // Also send every appointment booking to the official FormSubmit inbox.
    // The confirmation UI remains available even if the email service is temporarily unavailable;
    // its status below reports the actual delivery result.
    const appointmentEmailPayload = {
      _subject: `New Infinity Loan Services Appointment Booking - ${data.name}`,
      _template: "table",
      _captcha: "false",
      "Booking ID": data.bookingId,
      "Full Name": data.name,
      "Mobile Number": data.mobile,
      "Email Address": data.email,
      "State": data.state,
      "City": data.city,
      "PIN Code": data.pinCode,
      "Appointment Date": data.readableDate,
      "Time Slot (IST)": data.timeSlot,
      "Consultation Mode": data.mode,
      "Meeting Address": data.clientLocation || "Not applicable",
      "Preferred Language": data.language,
      "Loan Type": data.loanType,
      "Required Loan Amount": data.loanAmount,
      "Employment Type": data.employment,
      "Additional Notes": data.notes || "Not provided",
      "Consent": "Agreed"
    };
    const appointmentEmailPromise = fetch("https://formsubmit.co/ajax/official.infinityloanservices@gmail.com", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify(appointmentEmailPayload)
    }).then(async response => {
      const result = await response.json().catch(() => ({}));
      if (!response.ok || (result.success !== true && result.success !== "true")) {
        throw new Error(result.message || "FormSubmit could not confirm the appointment email.");
      }
      return result;
    });

    if (confId) confId.textContent = data.bookingId;
    if (confGrid) {
      const items = [
        ["Client Name", data.name],
        ["Mobile", `+91 ${data.mobile}`],
        ["Email", data.email],
        ["State", data.state],
        ["City", data.city],
        ["PIN Code", data.pinCode],
        ["Date", data.readableDate],
        ["Time Slot", `${data.timeSlot} (IST)`],
        ["Preferred Language", data.language],
        ["Consultation Mode", data.office ? `${data.mode} — ${data.office}` : data.mode],
        ...(data.mode === "Client Location" ? [["Meeting Address", data.clientLocation]] : []),
        ["Loan Type", data.loanType],
        ["Required Amount", data.loanAmount]
      ];
      confGrid.replaceChildren(
        ...items.map(([label, val]) => {
          const cell = document.createElement("div");
          cell.className = "apt-conf-item";
          const sm = document.createElement("small");
          sm.textContent = label;
          const strong = document.createElement("strong");
          strong.textContent = val;
          cell.append(sm, strong);
          return cell;
        })
      );
    }

    if (confWhatsappBtn) confWhatsappBtn.href = whatsappUrl;
    if (confWhatsappNote) {
      confWhatsappNote.textContent = waWindow
        ? "WhatsApp opened with your appointment summary prefilled — just tap Send to confirm. Email notification is being submitted."
        : "Your browser blocked the automatic WhatsApp tab. Tap the button below to send your appointment on WhatsApp. Email notification is being submitted.";
      appointmentEmailPromise.then(() => {
        confWhatsappNote.textContent += " Appointment details were accepted by FormSubmit for email delivery.";
      }).catch(error => {
        confWhatsappNote.textContent += " Email delivery could not be confirmed; please contact our team or retry. (" + error.message + ")";
        console.error("Appointment FormSubmit email failed:", error);
      });
    }

    const calUrl = buildGoogleCalendarUrl(data);
    if (confCalendarBtn && calUrl) {
      confCalendarBtn.href = calUrl;
      confCalendarBtn.hidden = false;
    }

    if (formCard) formCard.hidden = true;
    if (confirmationCard) {
      confirmationCard.hidden = false;
      confirmationCard.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  });

  confCopyBtn?.addEventListener("click", async () => {
    if (!latestMessage) return;
    try {
      await navigator.clipboard.writeText(latestMessage);
      const original = confCopyBtn.textContent;
      confCopyBtn.textContent = "Copied ✓";
      setTimeout(() => { confCopyBtn.textContent = original; }, 2000);
    } catch {
      confCopyBtn.textContent = "Select & Copy Manually";
    }
  });

  document.getElementById("aptConfirmClose")?.addEventListener("click", () => {
    if (confirmationCard) confirmationCard.hidden = true;
    if (formCard) { formCard.hidden = false; formCard.scrollIntoView({ behavior: "smooth", block: "start" }); }
  });

  confNewBtn?.addEventListener("click", () => {
    form.reset();
    if (charCount) charCount.textContent = "0 / 400";
    document.querySelectorAll(".apt-input-shell").forEach(s => s.classList.remove("is-valid", "is-invalid"));
    document.querySelectorAll(".apt-field-msg").forEach(m => { m.textContent = ""; m.className = "apt-field-msg"; });
    clearError();
    dateInput.value = pickDefaultDate();
    updateModeUI();
    renderTimeSlots();
    updateSummary();
    if (confirmationCard) confirmationCard.hidden = true;
    if (formCard) {
      formCard.hidden = false;
      formCard.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  });

  // Initial render
  renderTimeSlots();
  updateModeUI();
  updateSummary();
};
