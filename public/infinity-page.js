window.initInfinityPage = () => {
  // Quick Inquiry promo verification uses Vercel; email delivery uses FormSubmit.
  const prepareFormSubmitPayload = payload => {
    const randomId = (window.crypto && typeof window.crypto.randomUUID === "function")
      ? window.crypto.randomUUID().split("-")[0].toUpperCase()
      : Math.random().toString(36).slice(2, 10).toUpperCase();
    const inquiryId = `${Date.now()}-${randomId}`;
    payload._subject = `${String(payload._subject || "Website Inquiry").replace(/[\r\n]+/g, " ")} | Inquiry ID ${inquiryId}`;
    payload._captcha = "false";
    payload._template = payload._template || "table";
    return payload;
  };
  const FORM_SUBMIT_ENDPOINT = "https://formsubmit.co/ajax/official.infinityloanservices@gmail.com";
  const QUICK_FORM_VALIDATE_ENDPOINT = "/api/formsubmit";
  const PROMO_VALIDATE_ENDPOINT = "/api/validate-promo";
  const sendWhatsAppNotification = async payload => {
    const response = await fetch("/api/whatsapp", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify(payload)
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || result.success !== true) {
      throw new Error(result.message || "Automatic WhatsApp notification could not be confirmed.");
    }
    return result;
  };

  // Resolve any valid Indian PIN code through the live India Post directory.
  // This avoids a stale, manually maintained list of PIN codes in the website.
  const attachPincodeLookup = (pinField, { stateField = null, cityField = null } = {}) => {
    if (!pinField || pinField.dataset.pinLookupBound === "true") return;
    pinField.dataset.pinLookupBound = "true";
    pinField.inputMode = "numeric";
    pinField.maxLength = 6;
    let lookupTimer = null;
    let lookupController = null;
    let lastLookupPin = "";
    let status = document.getElementById(`${pinField.id}Status`);
    if (!status) {
      status = document.createElement("small");
      status.id = `${pinField.id}Status`;
      status.className = "pincode-lookup-status";
      status.setAttribute("role", "status");
      status.setAttribute("aria-live", "polite");
      pinField.insertAdjacentElement("afterend", status);
    }

    const setFieldValue = (field, value) => {
      if (!field || !value) return;
      if (field.tagName === "SELECT") {
        let option = [...field.options].find(item => item.value.trim().toLowerCase() === value.trim().toLowerCase());
        if (!option) {
          option = new Option(value, value, true, true);
          field.add(option);
        }
        field.value = option.value;
      } else {
        field.value = value;
      }
      field.dispatchEvent(new Event("input", { bubbles: true }));
      field.dispatchEvent(new Event("change", { bubbles: true }));
    };

    const lookup = async pin => {
      lookupController?.abort();
      lookupController = new AbortController();
      status.textContent = "Checking PIN code…";
      status.dataset.state = "loading";
      try {
        const response = await fetch(`/api/pincode?pin=${encodeURIComponent(pin)}`, {
          method: "GET", headers: { Accept: "application/json" },
          cache: "no-store", signal: lookupController.signal
        });
        const result = await response.json().catch(() => ({}));
        if (pinField.value.replace(/\D/g, "") !== pin) return;
        if (!response.ok || result.success !== true || !result.data) {
          lastLookupPin = "";
          status.textContent = result.message || "PIN code not found. Please check or enter the location manually.";
          status.dataset.state = "error";
          return;
        }
        setFieldValue(stateField, result.data.state);
        setFieldValue(cityField, result.data.district || result.data.city || result.data.division);
        status.textContent = `Location found: ${result.data.district || result.data.city}, ${result.data.state}`;
        status.dataset.state = "success";
      } catch (error) {
        if (error.name === "AbortError") return;
        lastLookupPin = "";
        status.textContent = "Location lookup is temporarily unavailable. You can enter State and City manually.";
        status.dataset.state = "error";
      }
    };

    const handleInput = () => {
      const pin = pinField.value.replace(/\D/g, "").slice(0, 6);
      if (pinField.value !== pin) pinField.value = pin;
      clearTimeout(lookupTimer);
      if (pin.length < 6) {
        lookupController?.abort();
        lastLookupPin = "";
        status.textContent = pin.length ? "Enter all 6 digits to find your location." : "";
        status.dataset.state = "";
        return;
      }
      if (!/^[1-9]\d{5}$/.test(pin)) {
        status.textContent = "Enter a valid 6-digit Indian PIN code.";
        status.dataset.state = "error";
        return;
      }
      if (pin === lastLookupPin) return;
      lastLookupPin = pin;
      lookupTimer = setTimeout(() => lookup(pin), 300);
    };
    pinField.addEventListener("input", handleInput);
    pinField.addEventListener("change", handleInput);
    if (pinField.value.trim()) handleInput();
  };

  attachPincodeLookup(document.getElementById("qiPincode"), {
    stateField: document.getElementById("qiState"), cityField: document.getElementById("qiCity")
  });
  attachPincodeLookup(document.getElementById("inqPin"), {
    stateField: document.getElementById("inqState"), cityField: document.getElementById("inqCity")
  });
  attachPincodeLookup(document.getElementById("inqBusinessPin"), {
    cityField: document.getElementById("inqBusinessCity")
  });
  attachPincodeLookup(document.getElementById("inqOfficePin"), {
    cityField: document.getElementById("inqOfficeCity")
  });
  attachPincodeLookup(document.getElementById("pfPin"), {
    stateField: document.getElementById("pfState"), cityField: document.getElementById("pfCity")
  });
  const isFormSubmitRequest = input => String(input).includes("formsubmit.co");
  // Submission confirmation + per-submission reference ID for the four requested forms.
  let activeSubmission = null;
  const makeApplicationId = (code, form) => {
    const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
    const dateParts = Object.fromEntries(parts.map(part => [part.type, part.value]));
    const date = `${dateParts.year}${dateParts.month}${dateParts.day}`;
    const mobileSelectors = {
      quickInquiryForm: 'input[name="mobile"]',
      inquiryForm: '#inqContact, input[name="contact"]',
      partnerForm: '#pfMobile, input[name="mobile"]',
      referForm: '#clientMobile'
    };
    const mobileInput = form?.querySelector(mobileSelectors[form.id] || 'input[type="tel"]');
    const mobileDigits = String(mobileInput?.value || "").replace(/\D/g, "");
    const mobileLastFour = mobileDigits.slice(-4).padStart(4, "0");
    return `ILS-${code}-${date}-${mobileLastFour}`;
  };
  const showSubmissionSuccess = (form, id, paymentNote = "") => {
    let modal = document.getElementById("ilsSubmissionSuccess");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "ilsSubmissionSuccess";
      modal.hidden = true;
      const successDetails = {
        quickInquiryForm: { subtitle: "Your inquiry has been received. Next step: upload your documents.", action: '<a class="ils-success-ok" href="/documents-upload" target="_blank" rel="noopener noreferrer">UPLOAD DOCUMENTS NOW ↗</a>' },
        inquiryForm: { subtitle: "Your loan application has been submitted successfully.", action: '<a class="ils-success-ok" href="/documents-upload">DOCUMENTS UPLOAD</a>' },
        partnerForm: { subtitle: "Your partner registration has been submitted successfully.", action: '<a class="ils-success-ok" href="/">BACK TO HOME</a>' },
        referForm: { subtitle: "Your referral has been submitted successfully.", action: '<a class="ils-success-ok" href="/">BACK TO HOME</a>' }
      };
      const details = successDetails[form?.id] || successDetails.quickInquiryForm;
      const quickPaymentNote = form?.id === "quickInquiryForm"
        ? "Payment is marked as Paid and will be manually verified by our team. You do not need to wait for verification to continue. Please proceed to upload your documents."
        : "Thank you for submitting your details. Our team will review your submission and contact you soon.";
      modal.innerHTML = `<div class="ils-success-backdrop"></div><section class="ils-success-card" role="dialog" aria-modal="true" aria-labelledby="ilsSuccessTitle"><div class="ils-success-check" aria-hidden="true">✓</div><h2 id="ilsSuccessTitle">Submission Successful!</h2><p class="ils-success-subtitle">${details.subtitle}</p><strong class="ils-success-id"></strong><p class="ils-success-note">${form?.id === "quickInquiryForm" ? quickPaymentNote : "Thank you for submitting your details. Our team will review your submission and contact you soon."}</p>${details.action}</section>`;
      const style = document.createElement("style");
      style.textContent = `#ilsSubmissionSuccess{position:fixed;inset:0;z-index:999999;display:flex;align-items:center;justify-content:center;padding:18px}#ilsSubmissionSuccess[hidden]{display:none}#ilsSubmissionSuccess .ils-success-backdrop{position:absolute;inset:0;background:rgba(20,32,49,.58);backdrop-filter:blur(8px)}#ilsSubmissionSuccess .ils-success-card{position:relative;width:min(100%,500px);box-sizing:border-box;background:#fff;border-radius:22px;padding:28px 24px;text-align:center;box-shadow:0 24px 80px #0004;color:#132b50}#ilsSubmissionSuccess .ils-success-check{margin:0 auto 20px;width:60px;height:60px;border-radius:50%;display:grid;place-items:center;background:#e8f7ee;color:#16834a;font-size:48px;font-weight:500}#ilsSubmissionSuccess h2{margin:0 0 12px;font-size:30px;line-height:1.18;font-weight:800;color:#132b50}#ilsSubmissionSuccess p{line-height:1.5;color:#637087;font-size:16px;margin:0}#ilsSubmissionSuccess .ils-success-subtitle{margin:0 0 22px}#ilsSubmissionSuccess .ils-success-id{display:block;background:#fffaf1;border:1px dashed #e5a83e;border-radius:13px;padding:15px 10px;margin:0 0 20px;overflow-wrap:anywhere;font-size:18px;color:#12345c}#ilsSubmissionSuccess .ils-success-note{margin:0 auto 28px;max-width:510px;font-size:21px;line-height:1.5}#ilsSubmissionSuccess .ils-success-ok{display:inline-block;min-width:282px;box-sizing:border-box;margin:0 auto;border:0;border-radius:13px;padding:13px 24px;background:#0b2f5b;color:#fff;font-weight:800;font-size:17px;text-decoration:none;text-align:center;cursor:pointer}#ilsSubmissionSuccess .ils-success-ok:hover{background:#09264a}@media(max-width:560px){#ilsSubmissionSuccess .ils-success-card{padding:30px 20px;border-radius:22px}#ilsSubmissionSuccess h2{font-size:29px}#ilsSubmissionSuccess p,#ilsSubmissionSuccess .ils-success-note{font-size:17px}#ilsSubmissionSuccess .ils-success-id{font-size:18px}#ilsSubmissionSuccess .ils-success-ok{min-width:0;width:100%;font-size:17px;padding:15px 18px}}`;
      document.head.appendChild(style);
      document.body.appendChild(modal);
    }
    const showAppointmentButton = form?.id === "quickInquiryForm"
      && ["professional", "premium", "elite"].includes(form.dataset.applicationPlan);
    let appointmentButton = modal.querySelector(".ils-success-appointment");
    if (showAppointmentButton && !appointmentButton) {
      appointmentButton = document.createElement("a");
      appointmentButton.className = "ils-success-appointment";
      appointmentButton.href = "/book-appointment";
      appointmentButton.target = "_blank";
      appointmentButton.rel = "noopener noreferrer";
      appointmentButton.textContent = "BOOK APPOINTMENT ↗";
      modal.querySelector(".ils-success-ok")?.insertAdjacentElement("afterend", appointmentButton);
    } else if (!showAppointmentButton) {
      appointmentButton?.remove();
    }
    modal.querySelector(".ils-success-id").textContent = id;
    modal.hidden = false;
    modal.style.display = "flex";
    document.body.classList.add("ils-success-open");
  };
  document.addEventListener("submit", e=>{ const f=e.target; if(!f || !["quickInquiryForm","inquiryForm","partnerForm","referForm"].includes(f.id)) return; const code={quickInquiryForm:"QI",inquiryForm:"LA",partnerForm:"PR",referForm:"RE"}[f.id]; activeSubmission={form:f,id:makeApplicationId(code,f)}; window.__ilsActiveSubmissionId=activeSubmission.id; },true);
  const originalFetch=window.fetch.bind(window);
  window.fetch=async function(input, init){
    if(activeSubmission && init && typeof init.body==="string" && isFormSubmitRequest(input)){
      try{const data=JSON.parse(init.body); data["Application ID"]=activeSubmission.id; for(const k of Object.keys(data)){if(typeof data[k]==="string" && /inquiryMessage|message/i.test(k) && !data[k].includes(activeSubmission.id)) data[k]+=`\nApplication ID: ${activeSubmission.id}`;} init={...init,body:JSON.stringify(data)};}catch{}
    }
    const response=await originalFetch(input,init);
    if(activeSubmission && activeSubmission.form?.id !== "quickInquiryForm" && isFormSubmitRequest(input) && response.ok){const copy=response.clone(); let ok=false; try{const result=await copy.json();ok=result.success===true||result.success==="true";}catch{} if(ok){const pending=activeSubmission; activeSubmission=null; showSubmissionSuccess(pending.form,pending.id);}}
    return response;
  };
  const preloader = document.getElementById("preloader");
  const header = document.getElementById("header");
  const progressBar = document.getElementById("progressBar");
  const backTop = document.getElementById("backTop");
  const menuToggle = document.getElementById("menuToggle");
  const navLinks = document.getElementById("navLinks");

  if (preloader) {
    setTimeout(() => {
      preloader.style.opacity = "0";
      preloader.style.pointerEvents = "none";
      setTimeout(() => preloader.remove(), 650);
    }, 700);
  }

  // Mobile navigation
  if(menuToggle && navLinks){
  menuToggle.addEventListener("click", () => {
    const open = navLinks.classList.toggle("open");
    menuToggle.setAttribute("aria-expanded", open);
    menuToggle.querySelectorAll("span")[0].style.transform = open ? "translateY(7px) rotate(45deg)" : "";
    menuToggle.querySelectorAll("span")[1].style.opacity = open ? "0" : "1";
    menuToggle.querySelectorAll("span")[2].style.transform = open ? "translateY(-7px) rotate(-45deg)" : "";
  });
  navLinks.querySelectorAll("a").forEach(a => a.addEventListener("click", () => {
    navLinks.classList.remove("open");
    menuToggle.setAttribute("aria-expanded", "false");
    menuToggle.querySelectorAll("span")[0].style.transform = "";
    menuToggle.querySelectorAll("span")[1].style.opacity = "1";
    menuToggle.querySelectorAll("span")[2].style.transform = "";
  }));
  }

  // Scroll UI
  function onScroll(){
    const y = window.scrollY;
    if(header) header.classList.toggle("scrolled", y > 25);
    if(backTop) backTop.classList.toggle("show", y > 500);
    const doc = document.documentElement;
    const progress = (y / (doc.scrollHeight - doc.clientHeight)) * 100;
    if(progressBar) progressBar.style.width = progress + "%";
  }
  window.addEventListener("scroll", onScroll, {passive:true});
  onScroll();
  if(backTop) backTop.addEventListener("click", () => window.scrollTo({top:0,behavior:"smooth"}));

  // Reveal animations
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if(entry.isIntersecting){
        entry.target.classList.add("visible");
        observer.unobserve(entry.target);
      }
    });
  }, {threshold:.12});
  document.querySelectorAll(".reveal").forEach(el => observer.observe(el));

  // Animated counters
  const counterObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if(!entry.isIntersecting) return;
      const el = entry.target;
      const target = Number(el.dataset.target || 0);
      let current = 0;
      const step = Math.max(1, Math.ceil(target / 55));
      const timer = setInterval(() => {
        current += step;
        if(current >= target){ current = target; clearInterval(timer); }
        el.textContent = current.toLocaleString();
      }, 22);
      counterObserver.unobserve(el);
    });
  }, {threshold:.8});
  document.querySelectorAll(".counter").forEach(el => counterObserver.observe(el));

  // Loan category filter — scope to the product grid (not decorative hero cards).
  const filters = document.querySelectorAll(".product-filters .filter");
  const productGrid = document.getElementById("loanGrid");
  const productCards = productGrid ? Array.from(productGrid.querySelectorAll(".product-card")) : [];
  const productCounts = {};
  ["all", "individual", "business", "property", "specialized"].forEach(category => {
    productCounts[category] = category === "all" ? productCards.length : productCards.filter(card => card.dataset.category === category).length;
    document.querySelectorAll(`[data-filter-count="${category}"]`).forEach(el => el.textContent = productCounts[category]);
  });
  const applyProductFilter = category => {
    if (!productGrid) return;
    filters.forEach(button => {
      const active = button.dataset.filter === category;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    productCards.forEach((card, index) => {
      const visible = category === "all" || card.dataset.category === category;
      card.hidden = !visible;
      card.classList.toggle("filter-enter", visible);
      if (visible) card.style.animationDelay = `${Math.min(index % 4, 3) * 35}ms`;
    });
  };
  filters.forEach(button => button.addEventListener("click", () => applyProductFilter(button.dataset.filter)));
  if (filters.length) applyProductFilter(document.querySelector(".product-filters .filter.active")?.dataset.filter || "all");

  // Accessible viewport-triggered process timeline.
  const processSection = document.querySelector("#process");
  if (processSection) {
    const activateProcess = () => processSection.classList.add("process-animated");
    if ("IntersectionObserver" in window) {
      const processObserver = new IntersectionObserver(entries => {
        if (entries.some(entry => entry.isIntersecting)) {
          activateProcess();
          processObserver.disconnect();
        }
      }, { threshold: 0.25 });
      processObserver.observe(processSection);
    } else activateProcess();
  }

  const moreProductsToggle = document.getElementById("moreProductsToggle");
  const moreProducts = document.getElementById("moreProducts");
  if(moreProductsToggle && moreProducts){
    moreProductsToggle.addEventListener("click", () => {
      const expanded = moreProductsToggle.getAttribute("aria-expanded") !== "true";
      moreProductsToggle.setAttribute("aria-expanded", String(expanded));
      moreProducts.hidden = !expanded;
      moreProductsToggle.textContent = expanded ? "Show Less" : "Know More";
    });
  }

  // Animated partner directory: exactly two horizontal rows per active category.
  // Existing partner cards are split across two tracks, then duplicated for seamless looping.
  document.querySelectorAll(".partner-panel .partner-logo-grid").forEach(grid => {
    const cards = Array.from(grid.querySelectorAll(":scope > .partner-logo-card"));
    if (!cards.length) return;
    const marquee = document.createElement("div");
    marquee.className = "partner-marquee";
    [0, 1].forEach(rowIndex => {
      const row = document.createElement("div");
      row.className = "partner-marquee-row" + (rowIndex === 1 ? " partner-marquee-reverse" : "");
      row.style.setProperty("--partner-duration", `${Math.max(24, 30 + cards.length * 1.15 + rowIndex * 5)}s`);
      const track = document.createElement("div");
      track.className = "partner-marquee-track";
      const rowCards = cards.filter((_, index) => index % 2 === rowIndex);
      rowCards.forEach(card => track.appendChild(card));
      rowCards.forEach(card => {
        const clone = card.cloneNode(true);
        clone.setAttribute("aria-hidden", "true");
        clone.querySelectorAll("a,button").forEach(el => el.setAttribute("tabindex", "-1"));
        track.appendChild(clone);
      });
      row.appendChild(track);
      marquee.appendChild(row);
    });
    grid.replaceWith(marquee);
  });

  // Partner tabs
  const tabs = document.querySelectorAll(".partner-tab");
  const panels = document.querySelectorAll(".partner-panel");
  tabs.forEach(tab => {
    tab.addEventListener("click", () => {
      tabs.forEach(t => t.classList.remove("active"));
      panels.forEach(p => p.classList.remove("active"));
      tab.classList.add("active");
      document.getElementById(tab.dataset.partner).classList.add("active");
    });
  });

  // Seamless right-to-left lender-logo streams in the hero (inspired by the reference layout).
  // Logo icons use domain favicons; text labels remain readable if a favicon cannot load.
  const bankStreams = document.getElementById("heroBankStreams");
  if (bankStreams) {
    const lenders = [
      { name: "Tata Capital", domain: "tatacapital.com", short: "TATA" },
      { name: "Shriram Finance", domain: "shriramfinance.in", short: "SF" },
      { name: "HDFC Bank", domain: "hdfcbank.com", short: "HDFC" },
      { name: "ICICI Bank", domain: "icicibank.com", short: "ICICI" },
      { name: "Bajaj Finance", domain: "bajajfinserv.in", short: "BAJAJ" },
      { name: "State Bank of India", domain: "sbi.co.in", short: "SBI" },
      { name: "Axis Bank", domain: "axisbank.com", short: "AXIS" },
      { name: "L&T Finance", domain: "ltfinance.com", short: "L&T" },
      { name: "Aditya Birla Finance", domain: "adityabirlacapital.com", short: "AB" },
      { name: "Kotak Mahindra Bank", domain: "kotak.com", short: "KOTAK" },
      { name: "IDFC FIRST Bank", domain: "idfcfirstbank.com", short: "IDFC" },
      { name: "Mahindra Finance", domain: "mahindrafinance.com", short: "MF" },
      { name: "Poonawalla Fincorp", domain: "poonawallafincorp.com", short: "PF" },
      { name: "IndusInd Bank", domain: "indusind.com", short: "INDUS" },
      { name: "Muthoot Finance", domain: "muthootfinance.com", short: "MUTHOOT" },
      { name: "Yes Bank", domain: "yesbank.in", short: "YES" }
    ];
    const makeTrack = (items, laneIndex) => {
      const lane = document.createElement("div");
      lane.className = "bank-stream-lane" + (laneIndex % 2 === 1 ? " bank-stream-reverse" : "");
      lane.style.setProperty("--stream-duration", `${38 + laneIndex * 3}s`);
      const track = document.createElement("div");
      track.className = "bank-stream-track";
      const repeated = [...items, ...items];
      repeated.forEach((lender, i) => {
        const card = document.createElement("div");
        card.className = "bank-stream-card";
        card.setAttribute("aria-hidden", "true");
        const logo = document.createElement("span");
        logo.className = "bank-stream-logo";
        const img = document.createElement("img");
        img.alt = "";
        img.loading = "lazy";
        img.referrerPolicy = "no-referrer";
        img.src = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(lender.domain)}&sz=64`;
        img.onerror = () => { img.remove(); logo.textContent = lender.short; };
        logo.appendChild(img);
        const name = document.createElement("span");
        name.className = "bank-stream-name";
        name.textContent = lender.name;
        card.append(logo, name);
        track.appendChild(card);
      });
      lane.appendChild(track);
      bankStreams.appendChild(lane);
    };
    makeTrack(lenders.slice(0, 10), 0);
    makeTrack(lenders.slice(4, 14), 1);
    makeTrack(lenders.slice(2, 12), 2);
    makeTrack(lenders.slice(6, 16), 3);
    makeTrack(lenders.slice(0, 10), 4);
  }

  // Homepage hero carousel (rotation is enabled only when multiple slides exist).
  const heroCarousel = document.getElementById("heroSlides");
  if (heroCarousel) {
    const heroSlides = Array.from(heroCarousel.querySelectorAll("[data-hero-slide]"));
    const heroSection = heroCarousel.closest(".hero");
    const heroPrev = heroSection?.querySelector("[data-hero-prev]");
    const heroNext = heroSection?.querySelector("[data-hero-next]");
    const navratriHero = heroCarousel.querySelector(".navratri-hero");
    const cityCards = Array.from(heroCarousel.querySelectorAll(".city-preview-card"));
    const cityPrevButton = heroCarousel.querySelector("[data-city-prev]");
    const cityNextButton = heroCarousel.querySelector("[data-city-next]");
    let cityRotationTimer = null;
    let activeCityIndex = 0;
    const showCity = index => {
      if (!cityCards.length) return;
      // Strict source-order cycle: each of the 18 city cards appears once, then the cycle restarts at city 1.
      activeCityIndex = ((index % cityCards.length) + cityCards.length) % cityCards.length;
      cityCards.forEach((card, cardIndex) => {
        const active = cardIndex === activeCityIndex;
        card.classList.toggle("is-city-active", active);
        card.setAttribute("aria-hidden", String(!active));
        card.style.zIndex = active ? "2" : "0";
        const image = card.querySelector("img");
        if (image) {
          image.loading = "eager";
          image.decoding = "async";
          image.onerror = () => {
            image.style.display = "none";
            const stage = image.parentElement;
            if (stage) {
              stage.style.background = "linear-gradient(135deg,#eef3f9,#dce6f3)";
              stage.dataset.imageFallback = `${image.alt || "City"} image unavailable`;
            }
          };
        }
      });
    };
    const startCityRotation = () => {
      window.clearInterval(cityRotationTimer);
      showCity(0);
      cityRotationTimer = window.setInterval(() => showCity(activeCityIndex + 1), 3000);
    };
    const stopCityRotation = () => {
      window.clearInterval(cityRotationTimer);
      cityRotationTimer = null;
    };
    let startNavratriAnimation = () => {};
    let stopNavratriAnimation = () => {};
    let activeSlideIndex = heroSlides.findIndex(slide => slide.classList.contains("is-active"));
    let navratriTimers = [];
    let navratriFrame = null;
    let heroRotationTimer = null;

    if (activeSlideIndex < 0) activeSlideIndex = 0;

    if (navratriHero && navratriHero.querySelector(".loan-card") && navratriHero.querySelector("[data-navratri-amount]")) {
      const cards = Array.from(navratriHero.querySelectorAll(".loan-card"));
      const amount = navratriHero.querySelector("[data-navratri-amount]");
      const count = navratriHero.querySelector("[data-navratri-count]");
      const due = navratriHero.querySelector("[data-navratri-due]");
      const center = navratriHero.querySelector(".center-card");
      const centerLabel = navratriHero.querySelector(".center-label");
      const savingNote = navratriHero.querySelector("[data-navratri-saving]");
      const bars = Array.from(navratriHero.querySelectorAll(".bars span"));
      const existingTotal = 65600;
      const singleEmi = 15000;

      const formatINR = value => "₹" + Math.round(value).toLocaleString("en-IN");
      const scheduleNavratri = (callback, delay) => {
        const timer = window.setTimeout(callback, delay);
        navratriTimers.push(timer);
      };
      const clearNavratriAnimation = () => {
        navratriTimers.forEach(window.clearTimeout);
        navratriTimers = [];
        if (navratriFrame !== null) {
          window.cancelAnimationFrame(navratriFrame);
          navratriFrame = null;
        }
      };
      const setExistingState = () => {
        center.classList.remove("single-emi", "amount-settled");
        centerLabel.textContent = "Your EMIs today";
        count.textContent = "5 EMIs";
        due.textContent = "5 due dates";
        savingNote.textContent = "Illustrative comparison only. Actual EMIs vary by lender.";
        bars.forEach(bar => {
          bar.style.opacity = "1";
          bar.style.flex = "1";
        });
      };
      const setSingleState = () => {
        center.classList.add("single-emi", "amount-settled");
        centerLabel.textContent = "One simple EMI";
        count.textContent = "1 EMI";
        due.textContent = "1 due date";
        savingNote.textContent = "Illustration only; EMI and savings vary by lender.";
        bars.forEach((bar, index) => {
          bar.style.opacity = index === 0 ? "1" : ".22";
          bar.style.flex = index === 0 ? "1.6" : "1";
        });
      };
      const resetNavratriAnimation = () => {
        clearNavratriAnimation();
        cards.forEach(card => {
          card.classList.remove("to-background", "from-background", "hidden", "depth-front", "depth-back");
          card.style.transitionDelay = "";
        });
        amount.classList.remove("amount-roll-in", "amount-roll-out", "amount-fade-in", "amount-fade-out");
        amount.textContent = formatINR(existingTotal);
        setExistingState();
      };
      stopNavratriAnimation = resetNavratriAnimation;
      const smoothCount = (from, to, duration, callback) => {
        if (navratriFrame !== null) window.cancelAnimationFrame(navratriFrame);
        amount.classList.remove("amount-roll-in", "amount-roll-out");
        void amount.offsetWidth;
        amount.classList.add("amount-roll-out");
        scheduleNavratri(() => {
          amount.textContent = formatINR(from);
          amount.classList.remove("amount-roll-out");
          amount.classList.add("amount-roll-in");
          const start = performance.now();
          const frame = now => {
            const progress = Math.min((now - start) / duration, 1);
            const eased = progress < .5
              ? 4 * progress * progress * progress
              : 1 - Math.pow(-2 * progress + 2, 3) / 2;
            amount.textContent = formatINR(from + (to - from) * eased);
            if (progress < 1) {
              navratriFrame = window.requestAnimationFrame(frame);
            } else {
              amount.textContent = formatINR(to);
              amount.classList.remove("amount-roll-in");
              navratriFrame = null;
              callback?.();
            }
          };
          navratriFrame = window.requestAnimationFrame(frame);
        }, 160);
      };
      const moveCardsBehind = () => {
        cards.forEach((card, index) => {
          card.classList.remove("from-background", "hidden", "depth-front", "depth-back");
          card.style.transitionDelay = `${index * 18}ms`;
          card.classList.add("to-background");
        });
      };
      const bringCardsForward = () => {
        cards.forEach((card, index) => {
          card.classList.remove("to-background", "hidden", "depth-back");
          card.style.transitionDelay = `${index * 12}ms`;
          card.classList.add("from-background");
        });
        scheduleNavratri(() => {
          cards.forEach(card => {
            card.classList.remove("from-background");
            card.style.transitionDelay = "";
          });
        }, 950);
      };
      startNavratriAnimation = () => {
        resetNavratriAnimation();
        scheduleNavratri(moveCardsBehind, 250);
        scheduleNavratri(() => {
          setSingleState();
          smoothCount(existingTotal, singleEmi, 850);
        }, 1350);
        scheduleNavratri(() => {
          smoothCount(singleEmi, existingTotal, 750, setExistingState);
          bringCardsForward();
        }, 3550);
      };

      amount.textContent = formatINR(existingTotal);
    }

    const scheduleHeroRotation = () => {
      window.clearTimeout(heroRotationTimer);
      if (heroSlides.length < 2) return;
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      // Swap automatically between hero slides every 15 seconds.
      const dwellTime = 15000;
      heroRotationTimer = window.setTimeout(() => {
        showSlide(activeSlideIndex + 1);
      }, dwellTime);
    };

    const showSlide = index => {
      if (!heroSlides.length) return;
      if (activeSlideIndex === 1 && index % heroSlides.length !== 1) {
        stopNavratriAnimation();
      }
      activeSlideIndex = (index + heroSlides.length) % heroSlides.length;
      if (activeSlideIndex === 1 && cityCards.length) startCityRotation();
      else stopCityRotation();
      heroSlides.forEach((slide, slideIndex) => {
        const isActive = slideIndex === activeSlideIndex;
        slide.classList.toggle("is-active", isActive);
        slide.setAttribute("aria-hidden", String(!isActive));
        slide.inert = !isActive;
      });
      if (activeSlideIndex === 1 && navratriHero) {
        startNavratriAnimation();
      }
      if (heroSection) heroSection.classList.toggle("is-city-slide", activeSlideIndex === 1);
      scheduleHeroRotation();
    };

    if (heroPrev) heroPrev.addEventListener("click", () => showSlide(activeSlideIndex - 1));
    if (heroNext) heroNext.addEventListener("click", () => showSlide(activeSlideIndex + 1));
    heroSection?.addEventListener("click", event => {
      if (!(event.target instanceof Element) || event.target.closest("a, button, input, select, textarea, [role='button'], .hero-carousel-controls")) return;
      const bounds = heroSection.getBoundingClientRect();
      showSlide(event.clientX < bounds.left + bounds.width / 2 ? activeSlideIndex - 1 : activeSlideIndex + 1);
    });
    // Manual navigation changes the active city only; the 3-second interval continues.
    cityPrevButton?.addEventListener("click", () => {
      if (activeSlideIndex === 1) showCity(activeCityIndex - 1);
    });
    cityNextButton?.addEventListener("click", () => {
      if (activeSlideIndex === 1) showCity(activeCityIndex + 1);
    });
    scheduleHeroRotation();
  }

  // Particle field
  const particleWrap = document.getElementById("particles");
  if (particleWrap) {
    for(let i=0;i<42;i++){
      const p = document.createElement("span");
      p.className = "particle";
      p.style.left = Math.random()*100 + "%";
      p.style.top = (45 + Math.random()*55) + "%";
      p.style.animationDuration = (7 + Math.random()*10) + "s";
      p.style.animationDelay = (-Math.random()*10) + "s";
      particleWrap.appendChild(p);
    }
  }

  const year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();

  const quickModal = document.getElementById("quickInquiryModal");
  // Format loan amount for customer-facing inquiry exports (email and WhatsApp).
  // Example: 600000 -> "6 Lakh"; 12500000 -> "1.25 Crore".
  const formatQuickLoanAmount = rawValue => {
    const amount = Number(String(rawValue ?? "").replace(/,/g, "").trim());
    if (!Number.isFinite(amount) || amount <= 0) return String(rawValue ?? "").trim();
    const formatUnit = value => Number(value.toFixed(2)).toString();
    if (amount >= 10000000) return `${formatUnit(amount / 10000000)} Crore`;
    if (amount >= 100000) return `${formatUnit(amount / 100000)} Lakh`;
    return `₹${Math.round(amount).toLocaleString("en-IN")}`;
  };

  const quickForm = document.getElementById("quickInquiryForm");
  if (quickModal && quickForm) {
    const qiPlanSelector = document.getElementById("qiPlanSelector");
    const qiSelectedPlanBar = document.getElementById("qiSelectedPlanBar");
    const qiSelectedPlanLabel = document.getElementById("qiSelectedPlanLabel");
    const qiPlanTitle = document.getElementById("quickInquiryTitle");
    const qiPlanIntro = document.getElementById("qiFormIntro");
    const qiApplicationPlan = document.getElementById("qiApplicationPlan");
    const qiPlanDetails = {
      free: { name: "Free Application", fee: 0, label: "FREE APPLICATION · ₹0" },
      professional: { name: "Professional Application", fee: 2999, label: "PROFESSIONAL APPLICATION · ₹2,999" },
      premium: { name: "Premium Application", fee: 5999, label: "PREMIUM APPLICATION · ₹5,999" },
      elite: { name: "Elite Application", fee: 14999, label: "ELITE APPLICATION · ₹14,999" }
    };
    const qiPlanFee = () => qiPlanDetails[qiApplicationPlan?.value]?.fee ?? 0;
    const qiChoosePlan = plan => {
      const selected = qiPlanDetails[plan];
      if (!selected) return;
      qiApplicationPlan.value = plan;
      quickForm.dataset.applicationPlan = plan;
      if (promoInterest) { promoInterest.required = plan !== "free"; if (plan === "free") promoInterest.value = "No"; }
      if (qiPlanSelector) qiPlanSelector.hidden = true;
      if (qiSelectedPlanBar) qiSelectedPlanBar.hidden = false;
      if (qiSelectedPlanLabel) qiSelectedPlanLabel.textContent = `Selected: ${selected.label}`;
      if (qiPlanTitle) qiPlanTitle.hidden = false;
      if (qiPlanIntro) qiPlanIntro.hidden = false;
      quickForm.hidden = false;
      quickForm.querySelectorAll("[data-plan-terms]").forEach(node => { node.hidden = node.dataset.planTerms !== (plan === "free" ? "free" : "paid"); });
      quickForm.querySelectorAll("[data-terms-plan-name]").forEach(node => { node.textContent = selected.name; });
      quickForm.querySelectorAll("[data-terms-plan-fee]").forEach(node => { node.textContent = selected.fee.toLocaleString("en-IN"); });
      quickForm.querySelectorAll("[data-terms-plan-timeline]").forEach(node => { node.textContent = plan === "elite" ? "As agreed (no fixed timeline)" : plan === "premium" ? "up to 25 days" : "up to 45 days"; });
      const feeNode = document.getElementById("qiTermsFinalAmount");
      if (feeNode) feeNode.textContent = selected.fee.toLocaleString("en-IN");
      promoInterest?.dispatchEvent(new Event("change", { bubbles: true }));
      if (typeof window.flsSyncPlan === "function") window.flsSyncPlan();
      quickForm.querySelector('input[name="fullName"]')?.focus();
    };
    quickModal.querySelectorAll("[data-select-plan]").forEach(button => button.addEventListener("click", () => qiChoosePlan(button.dataset.selectPlan)));
    document.getElementById("qiChangePlan")?.addEventListener("click", () => {
      quickForm.hidden = true;
      if (qiSelectedPlanBar) qiSelectedPlanBar.hidden = true;
      if (qiPlanTitle) qiPlanTitle.hidden = true;
      if (qiPlanIntro) qiPlanIntro.hidden = true;
      if (qiPlanSelector) qiPlanSelector.hidden = false;
      qiPlanSelector?.querySelector("[data-select-plan]")?.focus();
    });
    document.getElementById("qiGoWebsite")?.addEventListener("click", () => {
      quickModal.classList.remove("is-open");
      quickModal.setAttribute("aria-hidden", "true");
      document.body.classList.remove("quick-inquiry-open");
    });

    const quickCard = quickModal.querySelector(".quick-inquiry-card");
    // Keep submission feedback elements present even if an older cached HTML page is served.
    const ensureQuickStatus = (id, className) => {
      let element = document.getElementById(id);
      if (!element) {
        element = document.createElement("p");
        element.id = id;
        element.className = className;
        element.setAttribute("role", "status");
        element.setAttribute("aria-live", "polite");
        const actions = quickForm.querySelector(".qi-action-row");
        if (actions) actions.insertAdjacentElement("afterend", element);
        else quickForm.appendChild(element);
      }
      return element;
    };
    const quickStatus = ensureQuickStatus("quickInquiryStatus", "quick-inquiry-status");
    const quickEmailStatus = ensureQuickStatus("quickInquiryEmailStatus", "quick-inquiry-email-status");
    const quickSubmit = quickForm.querySelector('button[type="submit"]');
    const quickPanInput = quickForm.querySelector('input[name="panNo"]');
    const employmentTypeSelect = quickForm.elements.namedItem("employmentType");
    const gstRegistrationField = quickForm.querySelector(".qi-gst-field");
    const gstRegistrationSelect = quickForm.elements.namedItem("gstRegistered");
    const employerBusinessNameField = quickForm.querySelector(".qi-employer-business-field");
    const employerBusinessNameLabel = document.getElementById("qiEmployerBusinessNameLabel");
    const employerBusinessNameInput = quickForm.elements.namedItem("employerBusinessName");
    quickPanInput?.addEventListener("input", () => {
      const cursor = quickPanInput.selectionStart;
      quickPanInput.value = quickPanInput.value.toUpperCase();
      if (cursor !== null) quickPanInput.setSelectionRange(cursor, cursor);
    });
    let previousFocus = null;
    let quickSubmitting = false;
    const quickFocusableSelector = "a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex='-1'])";
    const openQuickInquiry = () => {
      previousFocus = document.activeElement;
      quickModal.classList.add("is-open");
      quickModal.setAttribute("aria-hidden", "false");
      document.body.classList.add("quick-inquiry-open");
      quickModal.querySelector("#qiPlanSelector [data-select-plan]")?.focus();
    };
    const closeQuickInquiry = () => {
      quickModal.classList.remove("is-open");
      quickModal.setAttribute("aria-hidden", "true");
      document.body.classList.remove("quick-inquiry-open");
      if (previousFocus instanceof HTMLElement) previousFocus.focus();
    };
    quickModal.querySelector(".quick-inquiry-close")?.addEventListener("click", closeQuickInquiry);
    quickModal.querySelector("[data-close-quick]")?.addEventListener("click", closeQuickInquiry);
    document.addEventListener("keydown", event => {
      if (!quickModal.classList.contains("is-open")) return;
      if (event.key === "Escape") {
        closeQuickInquiry();
        return;
      }
      if (event.key !== "Tab") return;
      const focusable = Array.from(quickModal.querySelectorAll(quickFocusableSelector))
        .filter(element => element.getClientRects().length);
      if (!focusable.length) {
        event.preventDefault();
        quickCard?.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });
    window.setTimeout(openQuickInquiry, preloader ? 1400 : 0);
    const paymentConsent = quickForm.elements.namedItem("paymentTermsConsent");
    const paymentStatusSelect = quickForm.elements.namedItem("paymentStatus");
    const paymentStatusField = quickForm.querySelector(".qi-payment-status-field");
    const promoWaivedPaymentStatus = "Waived by Promo Code";
    const promoInterest = quickForm.elements.namedItem("promoCodeInterest");
    const promoCodeInput = quickForm.elements.namedItem("promoCode");
    const promoCodeField = quickForm.querySelector(".qi-promo-code-field");
    const promoCodeStatus = document.getElementById("qiPromoStatus");
    const promoHelpDialog = document.getElementById("qiPromoHelpDialog");
    const promoHelpClose = document.getElementById("qiPromoHelpClose");
    const finalSubmitButton = document.getElementById("qiFinalSubmit");
    const paymentStatusMessage = document.getElementById("qiPaymentStatus");
    const paymentTitle = document.getElementById("qiPaymentInlineTitle");
    const paymentInstructions = document.getElementById("qiPaymentInstructions");
    const paymentCard = quickForm.querySelector(".qi-payment-inline");
    const paymentQrWrap = document.getElementById("qiPaymentQrWrap");
    const paymentConsentCopy = quickForm.querySelector(".qi-payment-terms .quick-inquiry-consent span");
    let validatedPromo = null;
    let appliedPromo = null;
    let lastPromoInputValue = null;
    let promoValidationVersion = 0;
    let promoValidationTimer = null;
    let promoValidationController = null;
    const showPromoHelp = () => {
      if (!promoHelpDialog) return;
      if (!promoHelpDialog.open) {
        promoHelpDialog.showModal();
        promoHelpClose?.focus();
      }
    };
    promoHelpClose?.addEventListener("click", () => promoHelpDialog?.close());
    promoHelpDialog?.addEventListener("click", event => {
      if (event.target === promoHelpDialog) promoHelpDialog.close();
    });
    const showPromoMessage = (message, kind = "") => {
      if (!promoCodeStatus) return;
      promoCodeStatus.textContent = message;
      promoCodeStatus.classList.toggle("is-error", kind === "error");
      promoCodeStatus.classList.toggle("is-success", kind === "success");
    };
    const updateQuickFeeDisplay = () => {
      const mode = String(promoInterest?.value || "").trim().toLowerCase();
      const baseFee = qiPlanFee();
      const discountPercent = Number(appliedPromo?.discountPercent || 0);
      const discountAmount = Number(appliedPromo?.discountAmount || 0);
      const finalAmount = appliedPromo ? Number(appliedPromo.finalConsultancyFee) : baseFee;
      const isFreePlan = quickForm.dataset.applicationPlan === "free";
      const waitingForPromo = !isFreePlan && (mode === "yes" || mode === "aamin khan") && !appliedPromo;
      const qrImage = document.getElementById("qiDynamicQr");
      const qrAmountText = document.getElementById("qiQrAmountText");
      if (paymentTitle) {
        paymentTitle.innerHTML = isFreePlan
          ? "FREE APPLICATION – NO CONSULTANCY FEE"
          : waitingForPromo
          ? "Verify promo code to reveal payment details"
          : appliedPromo
            ? `<span class="qi-payment-choice">${mode === "yes" ? "YES – SPECIAL OFFER" : "AAMIN KHAN – SPECIAL OFFER"}</span><br><s class="qi-original-fee">Base amount ₹${baseFee.toLocaleString("en-IN")}</s><br><span class="qi-discount-line">Discount: ${discountPercent}% (−₹${discountAmount.toLocaleString("en-IN")})</span><br><span class="qi-final-fee">Final payable amount: ₹${finalAmount.toLocaleString("en-IN")}</span>`
            : `<span class="qi-payment-choice">NO – STANDARD PAYMENT</span><br><span class="qi-final-fee">Final payable amount: ₹${finalAmount.toLocaleString("en-IN")}</span>`;
      }
      if (paymentInstructions) paymentInstructions.textContent = isFreePlan
        ? "Your Free Application has no consultancy fee. No payment is required."
        : waitingForPromo
        ? "Enter the promo code provided by Infinity Loan Services to verify the discount against your selected application plan."
        : finalAmount === 0
          ? "100% discount applied. No consultancy fee payment is required."
          : `Scan the QR code below; it encodes exactly ₹${finalAmount.toLocaleString("en-IN")}.`;
      const qrVisible = !waitingForPromo && finalAmount > 0;
      if (paymentCard) paymentCard.hidden = waitingForPromo || finalAmount === 0;
      if (paymentQrWrap) paymentQrWrap.hidden = !qrVisible;
      if (qrVisible && qrImage) {
        const upiId = qrImage.dataset.upiId || "official.infinityloanservices@gmail.com";
        const uri = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent("Infinity Loan Services")}&am=${finalAmount.toFixed(2)}&cu=INR&tn=${encodeURIComponent("Consultancy Fee")}`;
        qrImage.src = `https://api.qrserver.com/v1/create-qr-code/?size=260x260&margin=8&data=${encodeURIComponent(uri)}`;
        if (qrAmountText) qrAmountText.textContent = `Scan to pay ₹${finalAmount.toLocaleString("en-IN")} exactly.`;
      }
      const termsFinalAmount = document.getElementById("qiTermsFinalAmount");
      if (termsFinalAmount) termsFinalAmount.textContent = finalAmount.toLocaleString("en-IN");
      if (paymentStatusField) paymentStatusField.hidden = finalAmount === 0;
      if (paymentStatusSelect) {
        paymentStatusSelect.required = finalAmount > 0;
        if (finalAmount === 0) paymentStatusSelect.value = promoWaivedPaymentStatus;
        else if (paymentStatusSelect.value === promoWaivedPaymentStatus) paymentStatusSelect.value = "";
      }
      if (paymentConsentCopy) paymentConsentCopy.textContent = "I have read and agree to these Terms & Conditions. Any applicable promotional discount will be applied to the prevailing consultancy fee.";
    };
    const showPromoCongratulations = () => {
      const modal = document.createElement("div");
      modal.className = "qi-promo-success-modal";
      const percent = Number(appliedPromo?.discountPercent || 0);
      const selectedPlan = quickForm.dataset.applicationPlan === "elite" ? "Elite" : quickForm.dataset.applicationPlan === "premium" ? "Premium" : "Professional";
      modal.innerHTML = `<div class="qi-promo-success-backdrop"></div><section class="qi-promo-success-card" role="dialog" aria-modal="true" aria-labelledby="qiPromoSuccessTitle" tabindex="-1"><div class="qi-promo-success-sparkles" aria-hidden="true"><span></span><span></span><span></span></div><header class="qi-promo-success-header"><span class="qi-promo-success-icon" aria-hidden="true">✓</span><div class="qi-promo-success-meta"><span class="qi-promo-success-brand">INFINITY LOAN SERVICES</span><span class="qi-promo-success-status"><span class="qi-promo-success-status-dot" aria-hidden="true"></span>Promo code verified</span></div></header><h2 id="qiPromoSuccessTitle">Congratulations</h2><div class="qi-promo-success-offer" role="group" aria-label="${percent}% off consultancy fee"><span class="qi-promo-success-offer-label">YOUR PROMOTIONAL SAVING</span><strong><span>${percent}%</span><small>OFF</small></strong><span class="qi-promo-success-offer-detail">on your consultancy fee</span></div><p class="qi-promo-success-copy">Your ${selectedPlan} Application discount has been applied to the consultancy fee.</p><button class="qi-promo-continue" type="button">CONTINUE</button></section>`;
      document.body.appendChild(modal);
      document.body.classList.add("qi-promo-open");
      const continueButton = modal.querySelector(".qi-promo-continue");
      continueButton.addEventListener("click", () => {
        modal.remove();
        document.body.classList.remove("qi-promo-open");
        promoCodeInput.focus();
      }, { once: true });
      modal.querySelector(".qi-promo-success-card").focus();
    };
    const syncQuickInquiryForm = () => {
      const agreed = !!paymentConsent?.checked;
      const paymentStatus = paymentStatusSelect?.value;
      const selectedMode = String(promoInterest?.value || "").trim().toLowerCase();
      const baseFee = qiPlanFee();
      const finalPayable = appliedPromo ? Number(appliedPromo.finalConsultancyFee) : baseFee;
      const paymentAccepted = finalPayable === 0
        ? (paymentStatus === promoWaivedPaymentStatus || quickForm.dataset.applicationPlan === "free")
        : paymentStatus === "Paid";
      const promoReady = quickForm.dataset.applicationPlan === "free" || String(promoInterest.value || "").trim().toLowerCase() === "no" || appliedPromo !== null;
      const valid = quickForm.checkValidity();
      if (finalSubmitButton) finalSubmitButton.disabled = !agreed || !paymentAccepted || !promoReady || !valid || quickSubmitting;
      if (paymentStatusMessage) {
        if (!agreed) paymentStatusMessage.textContent = "Agree to the Terms & Conditions to enable submission.";
        else if (!paymentAccepted) paymentStatusMessage.textContent = appliedPromo ? "Your consultancy fee is waived by the valid promo code." : "Select Paid after completing payment to enable submission.";
        else if (!promoReady) paymentStatusMessage.textContent = "Verify your promo code and click CONTINUE to apply the discount.";
        else if (!valid) paymentStatusMessage.textContent = "Complete all required fields and verify any promo code to enable submission.";
        else if (finalPayable === 0) paymentStatusMessage.textContent = "100% consultancy fee discount applied. No consultancy fee payment is due.";
        else paymentStatusMessage.textContent = "Payment marked as Paid; it is still subject to manual verification.";
      }
    };
    let previousEmploymentCategory = "";
    const refreshQuickGstFields = () => {
      const employmentType = String(employmentTypeSelect?.value || "");
      const employmentCategory = employmentType === "Salaried" ? "salaried" : employmentType ? "business" : "";
      if (previousEmploymentCategory && employmentCategory !== previousEmploymentCategory && employerBusinessNameInput) {
        employerBusinessNameInput.value = "";
      }
      const showEmployerBusinessName = !!employmentType;
      if (employerBusinessNameField) employerBusinessNameField.hidden = !showEmployerBusinessName;
      if (employerBusinessNameInput) {
        employerBusinessNameInput.required = showEmployerBusinessName;
        employerBusinessNameInput.placeholder = employmentType === "Salaried"
          ? "Enter company name"
          : "Enter business or firm name";
      }
      if (employerBusinessNameLabel) {
        employerBusinessNameLabel.textContent = employmentType === "Salaried"
          ? "Company Name *"
          : "Business / Firm Name *";
      }
      previousEmploymentCategory = employmentCategory;
      const showGstRegistration = !!employmentType && employmentType !== "Salaried";
      if (gstRegistrationField) gstRegistrationField.hidden = !showGstRegistration;
      if (gstRegistrationSelect) gstRegistrationSelect.required = showGstRegistration;
      if (!showGstRegistration && gstRegistrationSelect) gstRegistrationSelect.value = "";
      syncQuickInquiryForm();
    };
    employmentTypeSelect?.addEventListener("change", refreshQuickGstFields);
    gstRegistrationSelect?.addEventListener("change", refreshQuickGstFields);
    refreshQuickGstFields();
    const refreshPromoCode = () => {
      const promoMode = String(promoInterest.value || "").trim().toLowerCase();
      const wantsPromo = quickForm.dataset.applicationPlan !== "free" && (promoMode === "yes" || promoMode === "aamin khan");
      promoCodeField.hidden = !wantsPromo;
      promoCodeInput.required = wantsPromo;
      if (!wantsPromo) {
        promoCodeInput.value = "";
        promoCodeInput.setCustomValidity("");
        lastPromoInputValue = null;
        validatedPromo = null;
        appliedPromo = null;
        promoValidationVersion += 1;
        clearTimeout(promoValidationTimer);
        promoValidationController?.abort();
        showPromoMessage("");
        updateQuickFeeDisplay();
        syncQuickInquiryForm();
        return;
      }

      promoCodeInput.value = promoCodeInput.value.toUpperCase();
      const code = promoCodeInput.value.trim();
      if (code === lastPromoInputValue) {
        syncQuickInquiryForm();
        return;
      }
      lastPromoInputValue = code;
      promoValidationVersion += 1;
      const requestVersion = promoValidationVersion;
      clearTimeout(promoValidationTimer);
      promoValidationController?.abort();
      promoValidationController = null;
      validatedPromo = null;
      appliedPromo = null;
      promoCodeInput.setCustomValidity("");
      updateQuickFeeDisplay();

      if (!code) {
        showPromoMessage("");
        syncQuickInquiryForm();
        return;
      }
      if (code.length < 10) {
        const message = "Please enter correct promo code.";
        promoCodeInput.setCustomValidity(message);
        showPromoMessage(message, "error");
        syncQuickInquiryForm();
        return;
      }
      if (!/^(?:(AM|KM|MH)(100|70|50|30|0)\d{7,8}|ILS\d{8}30)$/.test(code)) {
        const message = "Please enter correct promo code.";
        promoCodeInput.setCustomValidity(message);
        showPromoMessage(message, "error");
        syncQuickInquiryForm();
        return;
      }

      promoCodeInput.setCustomValidity("Verifying promo code...");
      showPromoMessage("Checking today's promo code…");
      promoValidationTimer = window.setTimeout(async () => {
        const controller = new AbortController();
        promoValidationController = controller;
        try {
          const response = await fetch(PROMO_VALIDATE_ENDPOINT, {
            method: "POST",
            headers: { "Content-Type": "application/json", "Accept": "application/json" },
            body: JSON.stringify({ promoCode: code, promoChoice: promoInterest.value, applicationPlan: quickForm.dataset.applicationPlan || "professional" }),
            signal: controller.signal
          });
          const result = await response.json().catch(() => ({}));
          if (requestVersion !== promoValidationVersion || code !== promoCodeInput.value.trim().toUpperCase()) return;
          if (!response.ok || result.success !== true || result.valid !== true) {
            const message = response.status === 400 && result.valid === false
              ? "Please enter correct promo code."
              : "Promo code could not be verified. Please try again.";
            promoCodeInput.setCustomValidity(message);
            showPromoMessage(message, "error");
            syncQuickInquiryForm();
            return;
          }
          promoCodeInput.setCustomValidity("");
          validatedPromo = result;
          appliedPromo = result;
          updateQuickFeeDisplay();
          showPromoMessage(`Verified for today — ${result.employee}.`, "success");
          showPromoCongratulations();
          syncQuickInquiryForm();
        } catch (error) {
          if (error.name === "AbortError" || requestVersion !== promoValidationVersion) return;
          promoCodeInput.setCustomValidity("Promo code could not be verified. Please try again.");
          showPromoMessage("Promo code could not be verified. Please try again.", "error");
          syncQuickInquiryForm();
        }
      }, 250);
      syncQuickInquiryForm();
    };
    promoInterest.addEventListener("change", () => {
      refreshPromoCode();
      const wantsPromo = quickForm.dataset.applicationPlan !== "free"
        && String(promoInterest.value || "").trim().toLowerCase() === "yes";
      if (wantsPromo) showPromoHelp();
      else if (promoHelpDialog?.open) promoHelpDialog.close();
    });
    promoCodeInput.addEventListener("input", refreshPromoCode);
    quickForm.addEventListener("input", syncQuickInquiryForm);
    quickForm.addEventListener("change", syncQuickInquiryForm);
    paymentConsent?.addEventListener("change", syncQuickInquiryForm);
    paymentStatusSelect?.addEventListener("change", syncQuickInquiryForm);
    quickForm.elements.namedItem("panNo")?.addEventListener("input", event => {
      const field = event.currentTarget; const cursor = field.selectionStart;
      field.value = field.value.toUpperCase();
      if (cursor !== null) field.setSelectionRange(cursor, cursor);
    });
    quickForm.elements.namedItem("mobile")?.addEventListener("input", event => { event.currentTarget.value = event.currentTarget.value.replace(/\D/g, "").slice(0, 10); });
    quickForm.elements.namedItem("pincode")?.addEventListener("input", event => { event.currentTarget.value = event.currentTarget.value.replace(/\D/g, "").slice(0, 6); });
    syncQuickInquiryForm();

    quickForm.addEventListener("submit", event => {
      event.preventDefault();
      if (window.location.protocol === "file:") {
        if (quickStatus) quickStatus.textContent = "Form submission requires the hosted website or a local Vercel server; opening index.html directly cannot access the form API.";
        return;
      }
      if (quickSubmitting || !quickForm.reportValidity()) return;
      const selectedMode = String(promoInterest?.value || "").trim().toLowerCase();
      const baseFee = qiPlanFee();
      const finalPayable = appliedPromo ? Number(appliedPromo.finalConsultancyFee) : baseFee;
      const validPaymentStatus = finalPayable === 0
        ? paymentStatusSelect?.value === promoWaivedPaymentStatus
        : paymentStatusSelect?.value === "Paid";
      if (!paymentConsent?.checked || !validPaymentStatus) { syncQuickInquiryForm(); return; }
      quickSubmitting = true;
      syncQuickInquiryForm();
      if (quickSubmit) quickSubmit.textContent = "Submitting…";
      if (quickStatus) quickStatus.textContent = "";
      if (quickEmailStatus) quickEmailStatus.textContent = "";

      const data = new FormData(quickForm);
      const value = name => String(data.get(name) || "").trim();
      const applicationId = window.__ilsActiveSubmissionId || activeSubmission?.id || makeApplicationId("QI", quickForm);
      const paymentVerificationStatus = finalPayable === 0
        ? "Not required - consultancy fee waived by promo code"
        : "Pending manual verification";
      const orderedFields = [
        ["Inquiry Type", "Quick Inquiry"],
        ["Application Plan", ({ free: "Free Application", professional: "Professional Application", premium: "Premium Application", elite: "Elite Application" })[quickForm.dataset.applicationPlan] || "Free Application"],
        ["Full Name", value("fullName")], ["Primary Mobile Number", value("mobile")],
        ["State", value("state")], ["City / District", value("city")],
        ["Residential PIN Code", value("pincode")], ["Residential Address", value("residentialAddress")],
        ["Loan Type", value("loanType")], ["Required Loan Amount (₹)", formatQuickLoanAmount(value("loanAmount"))],
        ["Email ID", value("email")], ["PAN No.", value("panNo").toUpperCase()],
        ["Employment Type", value("employmentType")],
        [value("employmentType") === "Salaried" ? "Company Name" : "Business / Firm Name", value("employerBusinessName")],
        ["CIBIL Issue?", value("cibilIssue")],
        ...(value("employmentType") !== "Salaried" ? [
          ["GST Registered?", value("gstRegistered")]
        ] : []),
        ["Company / Firm Type", value("companyFirmType")],
        ["Payment Status", value("paymentStatus")], ["Payment Verification Status", paymentVerificationStatus],
        ["Terms & Conditions Consent", paymentConsent.checked ? "Agreed" : "Not agreed"],
        ["Do You Have a Promo Code", promoInterest.value],
        ["Promo Code", appliedPromo?.code || "Not provided"],
        ["Promo Code Employee", appliedPromo?.employee || "Not applicable"],
        ["Promo Code Status", appliedPromo ? "VALID" : "NOT APPLIED"],
        ["Consultancy Fee Base Amount", `₹${baseFee.toLocaleString("en-IN")}`],
        ["Consultancy Fee Discount", appliedPromo ? `${appliedPromo.discountPercent}%` : "0%"],
        ["Discount Amount", appliedPromo ? `₹${Number(appliedPromo.discountAmount).toLocaleString("en-IN")}` : "₹0"],
        ["Final Consultancy Fee", `₹${finalPayable.toLocaleString("en-IN")}`]
      ];
      const emailPayload = {
        _subject: `New Infinity Loan Services Quick Inquiry - ${applicationId} - ${value("fullName")}`,
        "Application ID": applicationId
      };
      orderedFields.forEach(([label, fieldValue]) => { emailPayload[label] = fieldValue; });
      // Build the WhatsApp hand-off from the already validated browser form data.
      // Open it immediately during the submit gesture; email validation/delivery runs independently.
      const buildQuickWhatsAppUrl = payload => {
        const entries = Object.entries(payload || {}).filter(([key, val]) =>
          val !== null && val !== undefined && String(val).trim() !== "" &&
          !/^_/.test(key) && !/consent.*(text|paragraph)/i.test(key)
        );
        const lines = [
          "*INFINITY LOAN SERVICES*",
          "*NEW QUICK LOAN INQUIRY*",
          "━━━━━━━━━━━━━━━━━━━━",
          `*Application ID:* ${applicationId}`,
          "",
          "*CUSTOMER DETAILS*",
          ...entries
            .filter(([key]) => !/^application id$/i.test(key))
            .map(([key, val]) => `*${String(key).trim()}:* ${String(val).trim()}`),
          "",
          "━━━━━━━━━━━━━━━━━━━━",
          "Please review this inquiry and contact the customer."
        ];
        return `https://wa.me/917045408368?text=${encodeURIComponent(lines.join("\n"))}`;
      };
      const chatUrl = buildQuickWhatsAppUrl(emailPayload);
      const whatsappChatWindow = window.open(chatUrl, "_blank");
      if (quickStatus) {
        quickStatus.innerHTML = whatsappChatWindow
          ? "WhatsApp opened with your inquiry details. Please tap <strong>Send</strong> in WhatsApp. Email notification is processing separately."
          : `WhatsApp is ready. <a href="${chatUrl}" target="_blank" rel="noopener noreferrer">Open prefilled WhatsApp chat</a> and tap <strong>Send</strong>. Email notification is processing separately.`;
      }

      // One click starts both actions: WhatsApp was opened synchronously above,
      // while email validation and FormSubmit delivery continue asynchronously.
      // Do not impose a client-side timeout or abort: FormSubmit may take longer
      // to respond even when it ultimately accepts the email.
      const emailDelivery = fetch(QUICK_FORM_VALIDATE_ENDPOINT, {
        method: "POST", headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify(emailPayload)
      }).then(async response => {
        const result = await response.json().catch(() => ({}));
        if (!response.ok || result.success !== true || !result.payload || typeof result.payload !== "object") {
          throw new Error(result.message || "Inquiry could not be verified. Please try again.");
        }
        const formSubmitRequest = fetch(FORM_SUBMIT_ENDPOINT, {
          method: "POST",
          headers: { "Content-Type": "application/json", "Accept": "application/json" },
          body: JSON.stringify(result.payload),
          keepalive: true
        });
        // Server validation accepted the inquiry and confirmed the payment is
        // marked Paid (manual verification remains a back-office task). Let the
        // customer continue to document upload without waiting for email delivery.
        showSubmissionSuccess(quickForm, applicationId, paymentVerificationStatus);
        return formSubmitRequest;
      }).then(async response => {
        const result = await response.json().catch(() => ({}));
        if (!response.ok || (result.success !== true && result.success !== "true")) {
          throw new Error(result.message || "Email could not be submitted.");
        }
        return result;
      });

      emailDelivery.then(() => {
        if (quickEmailStatus) quickEmailStatus.textContent = "Email notification accepted by the email service.";
      }).catch(error => {
        const errorMessage = String(error?.message || "Email delivery could not be confirmed.");
        const safeError = errorMessage.slice(0, 180);
        // Keep the email error in its own status line. Do not repeat it in the main
        // inquiry status or overwrite the separate payment-verification message.
        if (quickEmailStatus) quickEmailStatus.textContent = `Email status: ${safeError}`;
        console.error("Quick inquiry email submission failed:", error);
      }).finally(() => {
        quickSubmitting = false;
        if (activeSubmission?.form === quickForm) activeSubmission = null;
        if (window.__ilsActiveSubmissionId === applicationId) window.__ilsActiveSubmissionId = null;
        if (quickSubmit) quickSubmit.textContent = "Submit Loan Inquiry ↗";
        syncQuickInquiryForm();
      });
    });
  }

  // Full loan application form behavior for the standalone application page.
  const inquiryModal = document.getElementById("inquiryModal");
  const inquiryForm = document.getElementById("inquiryForm");
  const dateOfBirthInput = document.getElementById("inqDateOfBirth");
  if (dateOfBirthInput) {
    const today = new Date();
    dateOfBirthInput.max = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  }
  // Show only the applicant's selected income-source section and relevant conditional fields.
  const incomeSourceSelect = document.getElementById("inqIncomeSource");
  const businessFields = document.getElementById("businessFields");
  const salariedFields = document.getElementById("salariedFields");
  const gstFields = document.getElementById("gstFields");
  const setSectionVisibility = (section, visible) => {
    if (!section) return;
    section.hidden = !visible;
    section.querySelectorAll("[data-required-when-visible]").forEach(field => {
      field.required = visible && !field.closest("[hidden]");
      if (!field.required) field.removeAttribute("aria-invalid");
    });
  };
  const toggleConditional = (wrap, visible) => {
    if (!wrap) return;
    wrap.hidden = !visible;
    wrap.querySelectorAll("[data-required-when-visible]").forEach(field => {
      field.required = visible && !field.closest("[hidden]");
      if (!field.required) field.removeAttribute("aria-invalid");
    });
  };

  // Business-category-specific statutory licence fields.
  const businessNatureSelect = document.getElementById("inqBusinessNature");
  const drugLicenceSelect = document.getElementById("inqDrugLicence");
  const fssaiSelect = document.getElementById("inqFssai");
  const updateBusinessLicences = () => {
    const nature = businessNatureSelect?.value || "";
    const drug = /medical|pharmacy|drug|pharmaceutical/i.test(nature);
    const food = /food/i.test(nature);
    // Medical / Pharmacy categories require both Drug Licence and FSSAI prompts;
    // Food Business requires only FSSAI. Each number appears only when its answer is Yes.
    const showFssai = food || drug;
    toggleConditional(document.getElementById("inqDrugLicenceWrap"), drug);
    toggleConditional(document.getElementById("inqDrugLicenceNumberWrap"), drug && drugLicenceSelect?.value === "Yes");
    toggleConditional(document.getElementById("inqFssaiWrap"), showFssai);
    toggleConditional(document.getElementById("inqFssaiNumberWrap"), showFssai && fssaiSelect?.value === "Yes");
    if (!drug) { if (drugLicenceSelect) drugLicenceSelect.value = ""; const n=document.getElementById("inqDrugLicenceNumber"); if(n)n.value=""; }
    if (!showFssai) { if (fssaiSelect) fssaiSelect.value = ""; const n=document.getElementById("inqFssaiNumber"); if(n)n.value=""; }
  };
  businessNatureSelect?.addEventListener("change", updateBusinessLicences);
  drugLicenceSelect?.addEventListener("change", updateBusinessLicences);
  fssaiSelect?.addEventListener("change", updateBusinessLicences);
  updateBusinessLicences();
  // Add-on credit-history questions appear only when an existing loan is reported.
  ["inqBusinessExistingLoan", "inqSalaryExistingLoan"].forEach(id => {
    const sel = document.getElementById(id);
    const prefix = id === "inqBusinessExistingLoan" ? "inqBusinessExistingEmi" : "inqSalaryExistingEmi";
    const update = () => {
      const show = sel?.value === "Yes";
      toggleConditional(document.getElementById(prefix + "BouncedWrap"), show);
      const recentWrap = document.getElementById(prefix + "RecentApply")?.closest(".form-field");
      toggleConditional(recentWrap, show);
      if (!show) { const a=document.getElementById(prefix+"Bounced"); const b=document.getElementById(prefix+"RecentApply"); if(a)a.value=""; if(b)b.value=""; }
    };
    sel?.addEventListener("change", update); update();
  });
  const refreshIncomeSections = () => {
    const source = incomeSourceSelect?.value;
    setSectionVisibility(businessFields, source === "Business Owner / Self Employed");
    setSectionVisibility(salariedFields, source === "Salaried Person");
    setSectionVisibility(gstFields, source === "Business Owner / Self Employed");
  };
  incomeSourceSelect?.addEventListener("change", refreshIncomeSections);
  const loanTypeSelect = document.getElementById("inqLoanType");
  const loanTypeOtherWrap = document.getElementById("inqLoanTypeOtherWrap");
  loanTypeSelect?.addEventListener("change", event => {
    toggleConditional(loanTypeOtherWrap, event.target.value === "Other");
  });

  document.getElementById("inqGstRegistered")?.addEventListener("change", event => {
    const yes = event.target.value === "Yes";
    toggleConditional(document.getElementById("gstNumberWrap"), yes);
  });
  const udyamSelect = document.getElementById("inqUdyamRegistered");
  const updateUdyamNumber = () => {
    const yes = udyamSelect?.value === "Yes";
    toggleConditional(document.getElementById("udyamNumberWrap"), yes);
  };
  udyamSelect?.addEventListener("change", updateUdyamNumber);
  updateUdyamNumber();
  const tradeLicenceSelect = document.getElementById("inqTradeLicence");
  const updateTradeLicenceNumber = () => {
    const yes = tradeLicenceSelect?.value === "Yes";
    toggleConditional(document.getElementById("tradeLicenceNumberWrap"), yes);
  };
  tradeLicenceSelect?.addEventListener("change", updateTradeLicenceNumber);
  updateTradeLicenceNumber();
  document.getElementById("inqBusinessExistingLoan")?.addEventListener("change", event => {
    document.querySelectorAll(".existing-business-loan").forEach(wrap => toggleConditional(wrap, event.target.value === "Yes"));
  });
  document.getElementById("inqSalaryExistingLoan")?.addEventListener("change", event => {
    document.querySelectorAll(".existing-salary-loan").forEach(wrap => toggleConditional(wrap, event.target.value === "Yes"));
  });
  document.getElementById("inqSalaryCreditMode")?.addEventListener("change", event => {
    const bankNameNeeded = ["Bank Transfer", "UPI"].includes(event.target.value);
    toggleConditional(document.getElementById("salaryCreditedBankWrap"), bankNameNeeded);
  });
  refreshIncomeSections();
  const inquiryClose = document.getElementById("inquiryClose");
  const inquiryOverlay = document.querySelector("[data-close-inquiry]");
  const whatsappNumber = "917045408368";


  if(inquiryModal && inquiryForm){
  let previousFocus = null;
  const focusableSelector = "a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex='-1'])";
  const openInquiry = () => {
    previousFocus = document.activeElement;
    inquiryModal.classList.add("show");
    inquiryModal.setAttribute("aria-hidden", "false");
    document.body.classList.add("modal-open");
    // Keep the compact name prompt visible; do not force-focus or expand the form.
  };

  const closeInquiry = () => {
    inquiryModal.classList.remove("show");
    inquiryModal.setAttribute("aria-hidden", "true");
    document.body.classList.remove("modal-open");
    if (previousFocus instanceof HTMLElement) previousFocus.focus();
  };
  // The full application form is now on application.html; it never auto-opens on the homepage.
  const resetInquiryForNewApplication = () => {
    if (inquiryForm.classList.contains("is-submitted")) {
      inquiryForm.classList.remove("is-submitted");
      inquiryForm.reset();
      const status = document.getElementById("inquiryStatus");
      if (status) {
        status.classList.remove("inquiry-confirmation", "inquiry-submission-pending", "inquiry-submission-error");
        status.replaceChildren();
      }
      inquiryForm.removeAttribute("aria-busy");
      refreshIncomeSections();
      toggleConditional(loanTypeOtherWrap, false);
      toggleConditional(document.getElementById("gstNumberWrap"), false);
      toggleConditional(document.getElementById("udyamNumberWrap"), false);
      toggleConditional(document.getElementById("tradeLicenceNumberWrap"), false);
      document.querySelectorAll(".existing-business-loan, .existing-salary-loan").forEach(wrap => toggleConditional(wrap, false));
    }
  };
  document.querySelectorAll('[data-open-inquiry], a[href="#open-loan-form"]').forEach(trigger => {
    trigger.addEventListener("click", event => {
      event.preventDefault();
      resetInquiryForNewApplication();
      openInquiry();
    });
  });
  const inquiryBox = inquiryModal.querySelector(".inquiry-box");
  const nameInput = document.getElementById("inqName");
  const inquirySubmitButton = inquiryForm.querySelector('button[type="submit"]');
  let inquirySubmitting = false;


  inquiryClose?.addEventListener("click", closeInquiry);
  inquiryOverlay?.addEventListener("click", closeInquiry);
  document.addEventListener("keydown", (e) => {
    if (document.body.classList.contains("application-page") || !inquiryModal.classList.contains("show")) return;
    if (e.key === "Escape") {
      closeInquiry();
      return;
    }
    if (e.key !== "Tab") return;
    const focusable = Array.from(inquiryModal.querySelectorAll(focusableSelector))
      .filter(element => element.getClientRects().length);
    if (!focusable.length) {
      e.preventDefault();
      inquiryModal.querySelector(".inquiry-box")?.focus();
      return;
    }
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  });

  inquiryForm.addEventListener("submit", (e) => {
    e.preventDefault();
    if (inquirySubmitting) return;
    const status = document.getElementById("inquiryStatus");
    status.textContent = "";
    status.classList.remove("inquiry-confirmation", "inquiry-submission-pending", "inquiry-submission-error");
    const activeFields = Array.from(inquiryForm.querySelectorAll("input, select, textarea")).filter(field => !field.closest("[hidden]"));
    activeFields.forEach(field => field.setCustomValidity(""));
    let valid = true;
    activeFields.forEach(field => {
      field.removeAttribute("aria-invalid");
      if (!field.checkValidity()) {
        field.setAttribute("aria-invalid", "true");
        valid = false;
      }
    });
    const contact = document.getElementById("inqContact");
    const pin = document.getElementById("inqPin");
    const aadhaar = document.getElementById("inqAadhaar");
    const pan = document.getElementById("inqPan");
    const businessPin = document.getElementById("inqBusinessPin");
    const setError = (field, message) => {
      field.setCustomValidity(message);
      if (message) { field.setAttribute("aria-invalid", "true"); valid = false; }
    };
    [contact, pin, aadhaar, pan, businessPin].filter(Boolean).forEach(field => field.setCustomValidity(""));
    if (!/^\d{10}$/.test(contact.value.trim())) setError(contact, "Enter a valid 10-digit contact number.");
    ["inqRef1Contact", "inqRef2Contact"].forEach(id => {
      const referencePhone = document.getElementById(id);
      if (referencePhone && !/^\d{10}$/.test(referencePhone.value.trim())) setError(referencePhone, "Enter a valid 10-digit reference contact number.");
    });
    // Reference numbers must be valid and must not duplicate the applicant number or each other.
    const primaryNumber = contact?.value.trim();
    const ref1Number = document.getElementById("inqRef1Contact")?.value.trim();
    const ref2Number = document.getElementById("inqRef2Contact")?.value.trim();
    if (ref1Number && primaryNumber && ref1Number === primaryNumber) setError(document.getElementById("inqRef1Contact"), "Reference contact number must be different from the applicant contact number.");
    if (ref2Number && primaryNumber && ref2Number === primaryNumber) setError(document.getElementById("inqRef2Contact"), "Reference contact number must be different from the applicant contact number.");
    if (ref1Number && ref2Number && ref1Number === ref2Number) setError(document.getElementById("inqRef2Contact"), "Reference 1 and Reference 2 must have different contact numbers.");
    ["inqRef1Relation", "inqRef2Relation"].forEach(id => {
      const relation = document.getElementById(id);
      if (relation && /\b(family|family member|relative|mother|father|brother|sister|wife|husband|son|daughter|uncle|aunt|cousin|parent|sibling)\b/i.test(relation.value.trim())) setError(relation, "Please provide a non-family reference (for example, friend or colleague).");
    });
    if (!/^\d{6}$/.test(pin.value.trim())) setError(pin, "Enter a valid 6-digit PIN code.");
    if (!/^\d{12}$/.test(aadhaar.value.trim())) setError(aadhaar, "Enter a valid 12-digit Aadhaar number.");
    if (!/^[A-Za-z]{5}\d{4}[A-Za-z]$/.test(pan.value.trim())) setError(pan, "Enter a valid PAN, for example ABCDE1234F.");
    if (businessPin && !businessPin.closest("[hidden]") && businessPin.value.trim() && !/^\d{6}$/.test(businessPin.value.trim())) setError(businessPin, "Enter a valid 6-digit business PIN code.");
    const officePin = document.getElementById("inqOfficePin");
    if (officePin && officePin.value.trim() && !/^\d{6}$/.test(officePin.value.trim())) setError(officePin, "Enter a valid 6-digit office PIN code.");
    if (!valid) {
      const firstInvalid = inquiryForm.querySelector('[aria-invalid="true"]:not([hidden])');
      firstInvalid?.reportValidity();
      firstInvalid?.focus();
      return;
    }
    const value = id => document.getElementById(id)?.value?.trim() || "Not provided";
    const formatAmount = id => {
      const raw = document.getElementById(id)?.value;
      return raw !== undefined && raw !== "" ? "₹" + Number(raw).toLocaleString("en-IN") : "Not provided";
    };
    const stateEmployeeMap = {
      "Andhra Pradesh": "AMOL KINIKAR", "Gujarat": "AMOL KINIKAR", "Haryana": "AMOL KINIKAR",
      "Karnataka": "AMOL KINIKAR", "Kerala": "AMOL KINIKAR", "Maharashtra": "AMOL KINIKAR",
      "Tamil Nadu": "AMOL KINIKAR", "Telangana": "AMOL KINIKAR", "Uttar Pradesh": "AMOL KINIKAR",
      "West Bengal": "AMOL KINIKAR", "Chandigarh": "AMOL KINIKAR",
      "Delhi (National Capital Territory)": "AMOL KINIKAR", "Delhi": "AMOL KINIKAR",
      "NCT of Delhi": "AMOL KINIKAR", "National Capital Territory of Delhi": "AMOL KINIKAR",
      "Assam": "KAUSHAL MARATHE", "Bihar": "KAUSHAL MARATHE", "Chhattisgarh": "KAUSHAL MARATHE",
      "Goa": "KAUSHAL MARATHE", "Jharkhand": "KAUSHAL MARATHE", "Madhya Pradesh": "KAUSHAL MARATHE",
      "Odisha": "KAUSHAL MARATHE", "Punjab": "KAUSHAL MARATHE", "Rajasthan": "KAUSHAL MARATHE",
      "Uttarakhand": "KAUSHAL MARATHE",
      "Dadra and Nagar Haveli and Daman and Diu": "KAUSHAL MARATHE", "Puducherry": "KAUSHAL MARATHE",
      "Orissa": "KAUSHAL MARATHE", "Uttaranchal": "KAUSHAL MARATHE", "Pondicherry": "KAUSHAL MARATHE",
      "Dadra and Nagar Haveli": "KAUSHAL MARATHE", "Daman and Diu": "KAUSHAL MARATHE",
      "Arunachal Pradesh": "MUBARAK HUSSAIN", "Himachal Pradesh": "MUBARAK HUSSAIN",
      "Manipur": "MUBARAK HUSSAIN", "Meghalaya": "MUBARAK HUSSAIN", "Mizoram": "MUBARAK HUSSAIN",
      "Nagaland": "MUBARAK HUSSAIN", "Sikkim": "MUBARAK HUSSAIN", "Tripura": "MUBARAK HUSSAIN",
      "Andaman and Nicobar Islands": "MUBARAK HUSSAIN", "Jammu and Kashmir": "MUBARAK HUSSAIN",
      "Ladakh": "MUBARAK HUSSAIN", "Lakshadweep": "MUBARAK HUSSAIN"
    };
    const assignedEmployee = stateEmployeeMap[value("inqState")] || "Not assigned";
    const lines = [
      "*Infinity Loan Services - NEW INQUIRY*", "",
      `*NAME:* *${value("inqName")}*`,
      `Contact Number: ${value("inqContact")}`,
      `Email: ${value("inqEmail")}`,
      `City: ${value("inqCity")}`,
      `Date of Birth: ${value("inqDateOfBirth")}`,
      `Residence PIN Code: ${value("inqPin")}`,
      `State / UT: ${value("inqState")}`,
      `Language Preferred: ${value("inqPreferredLanguage")}`,
      `Reference 1 Name: ${value("inqRef1Name")}`,
      `Reference 1 Contact Number: ${value("inqRef1Contact")}`,
      `Reference 1 Relationship: ${value("inqRef1Relation")}`,
      `Reference 2 Name: ${value("inqRef2Name")}`,
      `Reference 2 Contact Number: ${value("inqRef2Contact")}`,
      `Reference 2 Relationship: ${value("inqRef2Relation")}`,
      `Assigned Loan Expert (State-wise): ${assignedEmployee}`,
      // The email summary does not repeat Aadhaar/PAN values; the API receives the submitted form fields separately.
      "Aadhaar Number: Provided securely with application",
      "PAN Number: Provided securely with application",
      `CIBIL Score: ${value("inqCibil")}`,
      `Required Loan Amount: ${formatAmount("inqAmount")}`,
      `Type of Loan: ${value("inqLoanType") === "Other" ? value("inqLoanTypeOther") : value("inqLoanType")}`,
      `Purpose of Loan: ${value("inqPurpose")}`,
      `Income Source: ${value("inqIncomeSource")}`,
      `Interested in Referral Program: ${value("inqReferralInterest")}`,
      `Consent & Data Privacy: ${document.getElementById("inqPrivacyConsent")?.checked ? "Agreed" : "Not agreed"}`
    ];
    if (value("inqIncomeSource") === "Business Owner / Self Employed") {
      lines.push("", "*BUSINESS / SELF-EMPLOYED DETAILS*",
        `Business / Company Name: ${value("inqBusinessName")}`,
        `Nature of Business: ${value("inqBusinessNature")}`,
        `Business Constitution: ${value("inqBusinessConstitution")}`,
        `Business Address: ${value("inqBusinessAddress")}`,
        `Business City: ${value("inqBusinessCity")}`,
        `Business PIN Code: ${value("inqBusinessPin")}`,
        `Business Vintage: ${value("inqBusinessVintage")}`,
        `GST Registration: ${value("inqGstRegistered")}`,
        `GST Number: ${value("inqGstRegistered") === "Yes" ? value("inqGstNumber") : "Not applicable"}`,
        `Udyam / MSME Registration: ${value("inqUdyamRegistered")}`,
        `Udyam Number: ${value("inqUdyamRegistered") === "Yes" ? value("inqUdyamNumber") : "Not applicable"}`,
        `Trade Licence: ${value("inqTradeLicence")}`,
        ...(value("inqTradeLicence") === "Yes" ? [`Trade Licence Number: ${value("inqTradeLicenceNumber")}`] : []),
        `Average Monthly Business Income / Profit: ${formatAmount("inqBusinessIncome")}`,
        `Existing Loan: ${value("inqBusinessExistingLoan")}`,
        `Bank A/c Type: ${Array.from(inquiryForm.querySelectorAll('input[name="businessBankAccountType"]:checked')).map(input => input.value).join(", ") || "Not selected"}`,
        `Digital Business Accounts: ${Array.from(inquiryForm.querySelectorAll('input[name="digitalBusinessAccounts"]:checked')).map(input => input.value).join(", ") || "None selected"}`);
      if (value("inqBusinessExistingLoan") === "Yes") lines.push(`Existing Loan Amount: ${formatAmount("inqBusinessExistingLoanAmount")}`, `Existing Monthly EMI: ${formatAmount("inqBusinessExistingEmi")}`, `Any EMI bounced in last 3 months: ${value("inqBusinessExistingEmiBounced")}`, `Recently applied for any loan: ${value("inqBusinessExistingEmiRecentApply")}`);
      if (/medical|pharmacy|drug|pharmaceutical/i.test(value("inqBusinessNature"))) { lines.push(`Drug / Pharmacy Licence Available: ${value("inqDrugLicence")}`); if(value("inqDrugLicence")==="Yes") lines.push(`Drug / Pharmacy Licence Number: ${value("inqDrugLicenceNumber")}`); }
      if (/food|medical|pharmacy|drug|pharmaceutical/i.test(value("inqBusinessNature"))) { lines.push(`FSSAI Licence Available: ${value("inqFssai")}`); if(value("inqFssai")==="Yes") lines.push(`FSSAI Licence Number: ${value("inqFssaiNumber")}`); }
    } else if (value("inqIncomeSource") === "Salaried Person") {
      lines.push("", "*SALARIED PERSON DETAILS*",
        `Employment Type: ${value("inqEmploymentType")}`,
        `Company / Employer Name: ${value("inqEmployerName")}`,
        `Job Designation: ${value("inqJobDesignation")}`,
        `Work Experience: ${value("inqWorkExperience")}`,
        `Office City: ${value("inqOfficeCity")}`,
        ...(value("inqOfficePin") !== "Not provided" ? [`Office PIN Code: ${value("inqOfficePin")}`] : []),
        ...(value("inqOfficialEmail") !== "Not provided" ? [`Official Email ID: ${value("inqOfficialEmail")}`] : []),
        `Monthly In-Hand Salary: ${formatAmount("inqMonthlySalary")}`,
        `Salary Credit Mode: ${value("inqSalaryCreditMode")}`,
        ...(["Bank Transfer", "UPI"].includes(value("inqSalaryCreditMode")) ? [`Salary Account Bank Name: ${value("inqSalaryCreditedBankName")}`] : []),
        `Salary Account Statement Available: ${value("inqSalaryStatement")}`,
        `Salary / Payment Slip Available: ${value("inqSalaryPaymentSlipAvailable")}`,
        `Existing Loan: ${value("inqSalaryExistingLoan")}`);
      if (value("inqSalaryExistingLoan") === "Yes") lines.push(`Existing Loan Amount: ${formatAmount("inqSalaryExistingLoanAmount")}`, `Existing Monthly EMI: ${formatAmount("inqSalaryExistingEmi")}`, `Any EMI bounced in last 3 months: ${value("inqSalaryExistingEmiBounced")}`, `Recently applied for any loan: ${value("inqSalaryExistingEmiRecentApply")}`);
    }
    // Keep the existing email content and submit the same filled fields to the server-side WhatsApp API.
    const emailPayload = {
      _subject: `New Infinity Loan Services Inquiry - ${value("inqName")}`,
      _template: "table"
    };
    activeFields.forEach(field => {
      if (!field.name || field.disabled || field.closest("[hidden]")) return;
      if ((field.type === "checkbox" || field.type === "radio") && !field.checked) return;
      const fieldValue = field.value.trim();
      if (!fieldValue) return;
      const fieldName = field.name === "dateOfBirth" ? "Date of Birth" : field.name;
      if (Object.prototype.hasOwnProperty.call(emailPayload, fieldName)) {
        emailPayload[fieldName] = `${emailPayload[fieldName]}, ${fieldValue}`;
      } else {
        emailPayload[fieldName] = fieldValue;
      }
    });
    emailPayload["Assigned Loan Expert (State-wise)"] = assignedEmployee;
    emailPayload["Language Preferred"] = value("inqPreferredLanguage");
    emailPayload["Application ID"] = window.__ilsActiveSubmissionId || makeApplicationId("LA", inquiryForm);
    emailPayload.inquiryMessage = message;
    const sendSubmission = async endpoint => {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify(prepareFormSubmitPayload(emailPayload))
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || (result.success !== true && result.success !== "true")) {
        throw new Error(result.message || "The submission service could not accept the inquiry.");
      }
      return result;
    };

    inquirySubmitting = true;
    inquiryForm.setAttribute("aria-busy", "true");
    if (inquirySubmitButton) {
      inquirySubmitButton.disabled = true;
      inquirySubmitButton.querySelector("span").textContent = "Submitting…";
    }
    status.classList.add("inquiry-submission-pending");
    status.setAttribute("aria-busy", "true");
    status.textContent = "Sending your inquiry to email and WhatsApp…";

    const emailDelivery = sendSubmission(FORM_SUBMIT_ENDPOINT);
    emailDelivery.then(async () => {
      status.classList.remove("inquiry-submission-pending");
      status.removeAttribute("aria-busy");
      status.classList.add("inquiry-confirmation");
      inquiryForm.classList.add("is-submitted");
      try {
        await sendWhatsAppNotification(emailPayload);
        status.textContent = "Your application was accepted by email and WhatsApp services. Our team will contact you after review.";
      } catch (whatsappError) {
        status.textContent = `Email was accepted, but automatic WhatsApp notification was not confirmed: ${whatsappError.message}`;
        console.error("Full application WhatsApp notification failed:", whatsappError);
      }
    }).catch(error => {
      status.classList.remove("inquiry-submission-pending");
      status.removeAttribute("aria-busy");
      status.classList.add("inquiry-submission-error");
      status.textContent = `Email could not be confirmed: ${error.message}. Please retry or contact our team.`;
      console.error("FormSubmit email submission failed:", error);
    }).finally(() => {
      inquirySubmitting = false;
      inquiryForm.removeAttribute("aria-busy");
      if (inquirySubmitButton) {
        inquirySubmitButton.disabled = false;
        inquirySubmitButton.querySelector("span").textContent = "Submit Inquiry";
      }
    });
  });
  }

  const contactForm = document.getElementById("contactForm");
  if (contactForm) {
    const mobile = document.getElementById("cfMobile");
    const status = document.getElementById("contactFormStatus");
    contactForm.addEventListener("submit", event => {
      event.preventDefault();
      const digits = mobile.value.replace(/\D/g, "");
      mobile.setCustomValidity(/^[6-9]\d{9}$/.test(digits) ? "" : "Enter a valid 10-digit Indian mobile number.");
      if (!contactForm.reportValidity()) return;
      const payload = { _subject: "New Infinity Loan Services — Contact Enquiry", Name: `${document.getElementById("cfFirst").value.trim()} ${document.getElementById("cfLast").value.trim()}`, Email: document.getElementById("cfEmail").value.trim(), Mobile: digits, "Loan Type": document.getElementById("cfLoanType")?.value || "Not specified", "Required Amount": document.getElementById("cfAmount")?.value || "Not specified", "CIBIL Score": document.getElementById("cfCibil")?.value || "Not provided", "Monthly Income Range": document.getElementById("cfIncomeRange")?.value || "Not provided", "Employment / Business Type": document.getElementById("cfSubject").value.trim() || "Not specified", Message: document.getElementById("cfMessage").value.trim() };
      const emailDelivery = fetch(FORM_SUBMIT_ENDPOINT, { method: "POST", headers: { "Content-Type": "application/json", "Accept": "application/json" }, body: JSON.stringify(prepareFormSubmitPayload(payload)) }).then(async response => { const result = await response.json().catch(() => ({})); if (!response.ok || (result.success !== true && result.success !== "true")) throw new Error(result.message || "Email submission failed"); return result; });
      emailDelivery.then(async () => {
        try { await sendWhatsAppNotification(payload); status.textContent = "Contact enquiry accepted by email and WhatsApp services."; }
        catch (error) { status.textContent = `Email accepted, but automatic WhatsApp notification was not confirmed: ${error.message}`; console.error("Contact enquiry WhatsApp failed:", error); }
      }).catch(error => { console.error("Contact enquiry email failed:", error); status.textContent = "Email could not be confirmed; please try again or contact us directly."; });
    });
    mobile.addEventListener("input", () => mobile.setCustomValidity(""));
  }

  const partnerForm = document.getElementById("partnerForm");
  if (partnerForm) {
    const mobile = document.getElementById("pfMobile");
    const pincode = document.getElementById("pfPin");
    const status = document.getElementById("partnerFormStatus");
    let partnerSubmitting = false;
    partnerForm.addEventListener("submit", event => {
      event.preventDefault();
      const digits = mobile.value.replace(/\D/g, "");
      mobile.setCustomValidity(/^[6-9]\d{9}$/.test(digits) ? "" : "Enter a valid 10-digit Indian mobile number.");
      pincode.setCustomValidity(/^\d{6}$/.test(pincode.value.trim()) ? "" : "Enter a valid 6-digit pincode.");
      if (!partnerForm.reportValidity() || partnerSubmitting) return;
      partnerSubmitting = true;
      const submitButton = partnerForm.querySelector('button[type="submit"]');
      if (submitButton) { submitButton.disabled = true; submitButton.textContent = "Submitting…"; }
      const fields = [...partnerForm.querySelectorAll("input, select, textarea")].filter(el => el.name && el.type !== "submit" && el.type !== "button");
      const entries = fields.map(el => {
        const label = partnerForm.querySelector(`label[for="${el.id}"]`);
        return { name: el.name, label: el.name === "privacyConsent" ? "Partner Registration Consent & Declaration" : (label?.innerText || el.name).replace(/\s*\*\s*$/, "").trim(), value: el.value.trim() };
      }).filter(item => item.value);
      const emailPayload = {
        _subject: "New Infinity Loan Services - Partner Registration",
        _template: "table",
        "Application ID": window.__ilsActiveSubmissionId || makeApplicationId("PR", partnerForm)
      };
      entries.forEach(item => { emailPayload[item.label] = item.value; });
      const emailDelivery = fetch(FORM_SUBMIT_ENDPOINT, {
        method: "POST", headers: { "Content-Type": "application/json", "Accept": "application/json" }, body: JSON.stringify(prepareFormSubmitPayload(emailPayload))
      }).then(async response => { const result = await response.json().catch(() => ({})); if (!response.ok || (result.success !== true && result.success !== "true")) throw new Error(result.message || "Email submission failed"); return result; });
      emailDelivery.then(async () => {
        try { await sendWhatsAppNotification(emailPayload); status.textContent = "Partner registration accepted by email and WhatsApp services."; }
        catch (error) { status.textContent = `Email accepted, but automatic WhatsApp notification was not confirmed: ${error.message}`; console.error("Partner registration WhatsApp failed:", error); }
      }).catch(error => { console.error("Partner registration email failed:", error); status.textContent = "Email could not be confirmed. Please try again or contact us directly."; }).finally(() => { partnerSubmitting = false; if (submitButton) { submitButton.disabled = false; submitButton.textContent = "Register as Loan Partner ↗"; } });
    });
    mobile.addEventListener("input", () => mobile.setCustomValidity(""));
    pincode.addEventListener("input", () => pincode.setCustomValidity(""));
  }

  // Referral form: validate, email the complete referral to FormSubmit, and open WhatsApp.
  const referForm = document.getElementById("referForm");
  if (referForm && referForm.dataset.formsubmitBound !== "true") {
    referForm.dataset.formsubmitBound = "true";
    const referStatus = document.getElementById("referStatus");
    const refMobile = document.getElementById("refMobile");
    const clientMobile = document.getElementById("clientMobile");
    const clientPin = document.getElementById("clientPin");
    let referralSubmitting = false;

    referForm.addEventListener("submit", event => {
      event.preventDefault();
      if (referralSubmitting) return;
      const validMobile = value => /^[6-9]\d{9}$/.test(String(value || "").replace(/\D/g, ""));
      refMobile?.setCustomValidity(validMobile(refMobile.value) ? "" : "Enter a valid 10-digit referrer mobile number.");
      clientMobile?.setCustomValidity(validMobile(clientMobile.value) ? "" : "Enter a valid 10-digit client mobile number.");
      clientPin?.setCustomValidity(/^\d{6}$/.test(String(clientPin.value || "").trim()) ? "" : "Enter a valid 6-digit client PIN code.");
      if (!referForm.reportValidity()) return;

      const value = id => document.getElementById(id)?.value?.trim() || "";
      const consent = document.getElementById("refPrivacyConsent")?.checked;
      const clientConsent = document.getElementById("clientConsent")?.checked;
      if (!consent || !clientConsent) {
        if (referStatus) referStatus.textContent = "Please accept both consent declarations before submitting.";
        return;
      }

      const payload = {
        _subject: `New Infinity Loan Services Referral - ${value("refName")}`,
        _template: "table",
        _captcha: "false",
        "Application ID": window.__ilsActiveSubmissionId || makeApplicationId("RE", referForm),
        "Referrer Name": value("refName"),
        "Referrer Mobile": value("refMobile").replace(/\D/g, ""),
        "Referred Client Name": value("clientName"),
        "Referred Client Mobile": value("clientMobile").replace(/\D/g, ""),
        "Client Email": value("clientEmail") || "Not provided",
        "Client City": value("clientCity"),
        "Client PIN Code": value("clientPin"),
        "Loan Type": value("loanType"),
        "Required Loan Amount": value("loanAmount"),
        "Loan Purpose": value("loanPurpose"),
        "Monthly Income Range": value("incomeRange") || "Not provided",
        "CIBIL Score": value("cibilScore") || "Not provided",
        "Income Source": value("incomeSource"),
        "Client Permission to Contact": "Agreed",
        "Consent & Data Privacy": "Agreed"
      };
      const whatsappText = Object.entries(payload)
        .filter(([key]) => !key.startsWith("_"))
        .map(([key, val]) => `${key}: ${val}`)
        .join("\n");
      const whatsappUrl = `https://wa.me/917045408368?text=${encodeURIComponent(whatsappText)}`;
      const waWindow = window.open(whatsappUrl, "_blank");
      if (waWindow) waWindow.opener = null;

      referralSubmitting = true;
      const submitButton = referForm.querySelector('button[type="submit"]');
      if (submitButton) { submitButton.disabled = true; submitButton.textContent = "Submitting…"; }
      if (referStatus) { referStatus.setAttribute("aria-busy", "true"); referStatus.textContent = "Sending referral details to email…"; }

      fetch(FORM_SUBMIT_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify(prepareFormSubmitPayload(payload))
      }).then(async response => {
        const result = await response.json().catch(() => ({}));
        if (!response.ok || (result.success !== true && result.success !== "true")) {
          throw new Error(result.message || "FormSubmit could not confirm the referral email.");
        }
        if (referStatus) {
          referStatus.removeAttribute("aria-busy");
          referStatus.textContent = waWindow
            ? "Referral details were accepted by FormSubmit. WhatsApp is open with the referral message; tap Send to complete the WhatsApp notification."
            : "Referral details were accepted by FormSubmit. Your browser blocked WhatsApp; use the WhatsApp button or contact our team.";
        }
        showSubmissionSuccess(referForm, payload["Application ID"]);
      }).catch(error => {
        console.error("Referral FormSubmit email failed:", error);
        if (referStatus) {
          referStatus.removeAttribute("aria-busy");
          referStatus.textContent = `Referral email could not be confirmed: ${error.message}. Please retry or contact our team.`;
        }
      }).finally(() => {
        referralSubmitting = false;
        if (submitButton) { submitButton.disabled = false; submitButton.textContent = "Send Referral on WhatsApp ↗"; }
      });
    });
  }

  const calculatorButton = document.getElementById("calcBtn");
  const calculatorResults = {
    emi: document.getElementById("emiValue"),
    principal: document.getElementById("principalValue"),
    interest: document.getElementById("interestValue"),
    repayment: document.getElementById("repaymentValue")
  };
  const calculatorError = document.getElementById("calculatorError");
  if (calculatorButton && Object.values(calculatorResults).every(Boolean) && calculatorError) {
    const amountInput = document.getElementById("loanAmount");
    const rateInput = document.getElementById("interestRate");
    const yearsInput = document.getElementById("loanYears");
    const amountRange = document.getElementById("loanAmountRange");
    const rateRange = document.getElementById("interestRateRange");
    const yearsRange = document.getElementById("loanYearsRange");
    const currency = value => "₹" + Math.round(value).toLocaleString("en-IN");
    const syncRange = (range, input) => {
      if (!range || !input) return;
      range.value = input.value;
      const min = Number(range.min), max = Number(range.max), value = Number(range.value);
      range.style.setProperty("--range-progress", `${max === min ? 0 : (value-min)/(max-min)*100}%`);
    };
    const calculateEmi = () => {
      calculatorError.textContent = "";
      const principal = Number(amountInput.value);
      const annualRate = Number(rateInput.value);
      const years = Number(yearsInput.value);
      if (!Number.isFinite(principal) || principal < 1000 || principal > 100000000 ||
          !Number.isFinite(annualRate) || annualRate < 0 || annualRate > 36 ||
          !Number.isFinite(years) || years < 1 || years > 40) {
        calculatorError.textContent = "Enter a loan amount between ₹1,000 and ₹10,00,00,000, a rate from 0% to 36%, and tenure from 1 to 40 years.";
        return;
      }
      syncRange(amountRange, amountInput); syncRange(rateRange, rateInput); syncRange(yearsRange, yearsInput);
      const monthlyRate = annualRate / 1200;
      const months = Math.round(years * 12);
      const factor = Math.pow(1 + monthlyRate, months);
      const emi = monthlyRate === 0 ? principal / months : principal * monthlyRate * factor / (factor - 1);
      if (!Number.isFinite(emi)) { calculatorError.textContent = "Unable to calculate. Please check the values."; return; }
      const repayment = emi * months;
      calculatorResults.emi.textContent = currency(emi);
      calculatorResults.principal.textContent = currency(principal);
      calculatorResults.interest.textContent = currency(Math.max(0, repayment - principal));
      calculatorResults.repayment.textContent = currency(repayment);
    };
    [[amountRange,amountInput],[rateRange,rateInput],[yearsRange,yearsInput]].forEach(([range,input]) => {
      if (range && input) range.addEventListener("input", () => { input.value = range.value; calculateEmi(); });
    });
    [amountInput,rateInput,yearsInput].forEach(input => input.addEventListener("input", calculateEmi));
    if (calculatorButton) calculatorButton.addEventListener("click", calculateEmi);
    calculateEmi();
  }

// Monthly income is selected from optional dropdowns on both enquiry forms.
[ ["inqIncomeMin","inqIncomeMax","incomeMinLabel","incomeMaxLabel"], ["cfIncomeMin","cfIncomeMax","cfIncomeMinLabel","cfIncomeMaxLabel"] ].forEach(([minId,maxId,minLabel,maxLabel])=>{const min=document.getElementById(minId),max=document.getElementById(maxId),ml=document.getElementById(minLabel),xl=document.getElementById(maxLabel);if(!min||!max||!ml||!xl)return;const fmt=n=>Number(n).toLocaleString("en-IN");const update=(changed)=>{if(Number(min.value)>Number(max.value)){if(changed===min)max.value=min.value;else min.value=max.value;}ml.textContent=fmt(min.value);xl.textContent=fmt(max.value);};min.addEventListener("input",()=>update(min));max.addEventListener("input",()=>update(max));update();});


  // Expert contact popup: the phone CTA opens the device dialer.
  if (!document.getElementById("infinityContactLauncher")) {
    const contactLauncher = document.createElement("div");
    contactLauncher.id = "infinityContactLauncher";
    contactLauncher.className = "infinity-contact-launcher";
    contactLauncher.innerHTML = `
      <div class="infinity-contact-options" aria-hidden="true">
        <a class="infinity-contact-option infinity-contact-whatsapp" href="https://wa.me/917045408368" target="_blank" rel="noopener noreferrer" aria-label="Chat on WhatsApp" title="WhatsApp">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.52 3.48A11.86 11.86 0 0 0 12.1 0C5.54 0 .19 5.35.19 11.92c0 2.1.55 4.15 1.59 5.96L.1 24l6.25-1.64a11.92 11.92 0 0 0 5.74 1.46h.01c6.56 0 11.91-5.35 11.91-11.92A11.84 11.84 0 0 0 20.52 3.48ZM12.1 21.78a9.9 9.9 0 0 1-5.05-1.38l-.36-.22-3.71.97.99-3.62-.24-.37a9.87 9.87 0 0 1-1.52-5.24C2.21 6.47 6.64 2.04 12.1 2.04a9.82 9.82 0 0 1 7 2.9 9.82 9.82 0 0 1 2.9 6.98c0 5.46-4.44 9.86-9.9 9.86Zm5.43-7.4c-.3-.15-1.77-.87-2.04-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.47-.89-.79-1.49-1.76-1.66-2.06-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.03-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.49s1.07 2.89 1.22 3.09c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.5 1.69.64.71.23 1.36.2 1.87.12.57-.08 1.76-.72 2.01-1.42.25-.7.25-1.3.17-1.42-.07-.13-.27-.2-.57-.35Z"/></svg>
        </a>
        <a class="infinity-contact-option infinity-contact-call" href="tel:+917045408368" aria-label="Call Infinity Loan Services" title="Call us">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.62 10.79a15.55 15.55 0 0 0 6.59 6.59l2.2-2.2a1 1 0 0 1 1.02-.24c1.12.37 2.33.57 3.57.57a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.24.2 2.45.57 3.57a1 1 0 0 1-.24 1.02l-2.21 2.2Z"/></svg>
        </a>
      </div>
      <button class="infinity-contact-toggle" type="button" aria-label="Open contact options" aria-expanded="false" title="Contact us">
        <svg class="infinity-contact-main-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6.62 10.79a15.55 15.55 0 0 0 6.59 6.59l2.2-2.2a1 1 0 0 1 1.02-.24c1.12.37 2.33.57 3.57.57a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.24.2 2.45.57 3.57a1 1 0 0 1-.24 1.02l-2.21 2.2Z"/></svg>
        <span class="infinity-contact-close" aria-hidden="true">×</span>
      </button>
    `;
    document.body.appendChild(contactLauncher);

    const toggle = contactLauncher.querySelector(".infinity-contact-toggle");
    const options = contactLauncher.querySelector(".infinity-contact-options");
    const setOpen = open => {
      contactLauncher.classList.toggle("is-open", open);
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", open ? "Close contact options" : "Open contact options");
      options.setAttribute("aria-hidden", String(!open));
    };
    toggle.addEventListener("click", () => setOpen(!contactLauncher.classList.contains("is-open")));
    document.addEventListener("click", event => {
      if (!contactLauncher.contains(event.target)) setOpen(false);
    });
    document.addEventListener("keydown", event => {
      if (event.key === "Escape") setOpen(false);
    });
  }

  const expertModal = document.getElementById("expertModal");
  if (expertModal) {
    const openExpert = () => { expertModal.classList.add("show"); expertModal.setAttribute("aria-hidden", "false"); document.body.classList.add("expert-modal-open"); };
    const closeExpert = () => { expertModal.classList.remove("show"); expertModal.setAttribute("aria-hidden", "true"); document.body.classList.remove("expert-modal-open"); };
    document.querySelectorAll("[data-open-expert]").forEach(button => button.addEventListener("click", openExpert));
    expertModal.querySelectorAll("[data-close-expert]").forEach(button => button.addEventListener("click", closeExpert));
    document.addEventListener("keydown", event => {
      if (event.key === "Escape" && expertModal.classList.contains("show")) closeExpert();
    });
  }
};
