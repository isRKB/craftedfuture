(() => {
  const topbar = document.querySelector(".topbar");
  const navToggle = document.querySelector("[data-nav-toggle]");
  const siteNav = document.querySelector(".site-nav");

  if (navToggle && topbar) {
    // Backdrop element shown behind the open menu.
    let backdrop = document.querySelector(".nav-backdrop");
    if (!backdrop) {
      backdrop = document.createElement("div");
      backdrop.className = "nav-backdrop";
      document.body.appendChild(backdrop);
    }

    const openMenu = () => {
      topbar.classList.add("is-open");
      backdrop.classList.add("is-active");
      navToggle.setAttribute("aria-expanded", "true");
      document.body.style.overflow = "hidden";
    };

    const closeMenu = () => {
      topbar.classList.remove("is-open");
      backdrop.classList.remove("is-active");
      navToggle.setAttribute("aria-expanded", "false");
      document.body.style.overflow = "";
    };

    const toggleMenu = () => {
      if (topbar.classList.contains("is-open")) {
        closeMenu();
      } else {
        openMenu();
      }
    };

    navToggle.addEventListener("click", toggleMenu);
    backdrop.addEventListener("click", closeMenu);

    // Close button inside the menu header.
    const navClose = document.querySelector("[data-nav-close]");
    if (navClose) {
      navClose.addEventListener("click", () => {
        closeMenu();
        navToggle.focus();
      });
    }

    // Close after choosing a destination.
    if (siteNav) {
      siteNav.querySelectorAll("a").forEach((link) => {
        link.addEventListener("click", closeMenu);
      });
    }

    // Close on Escape.
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && topbar.classList.contains("is-open")) {
        closeMenu();
        navToggle.focus();
      }
    });

    // Reset menu state if the viewport grows back to desktop.
    const desktopQuery = window.matchMedia("(min-width: 881px)");
    const handleViewportChange = (event) => {
      if (event.matches) closeMenu();
    };
    if (desktopQuery.addEventListener) {
      desktopQuery.addEventListener("change", handleViewportChange);
    } else if (desktopQuery.addListener) {
      desktopQuery.addListener(handleViewportChange);
    }
  }

  const currentPage = document.body.dataset.page;
  if (currentPage) {
    document.querySelectorAll(".site-nav a[data-page]").forEach((link) => {
      if (link.dataset.page === currentPage) {
        link.setAttribute("aria-current", "page");
      }
    });
  }

  document.querySelectorAll("[data-filter]").forEach((group) => {
    const buttons = group.querySelectorAll("[data-filter-btn]");
    const cards = document.querySelectorAll("[data-category]");

    buttons.forEach((button) => {
      button.addEventListener("click", () => {
        const target = button.dataset.filterBtn;

        buttons.forEach((item) => item.classList.toggle("is-active", item === button));

        cards.forEach((card) => {
          const match = target === "all" || card.dataset.category === target;
          card.hidden = !match;
        });
      });
    });
  });

  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  const setNotice = (notice, message, type) => {
    if (!notice) return;
    notice.textContent = message;
    notice.classList.remove("is-success", "is-error");
    if (type) notice.classList.add(`is-${type}`);
    notice.classList.add("is-visible");
  };

  const clearNotice = (notice) => {
    if (!notice) return;
    notice.textContent = "";
    notice.classList.remove("is-visible", "is-success", "is-error");
  };

  const validateField = (input) => {
    const field = input.closest(".field");
    const errorEl = field ? field.querySelector(".field-error") : null;
    const value = (input.value || "").trim();
    let error = "";

    if (input.hasAttribute("required") && !value) {
      const label = field && field.querySelector("label");
      error = `${label ? label.textContent.trim() : "This field"} is required.`;
    } else if (input.type === "email" && value && !emailPattern.test(value)) {
      error = "Please enter a valid email address.";
    }

    input.classList.toggle("is-invalid", Boolean(error));
    if (errorEl) {
      errorEl.textContent = error;
      errorEl.classList.toggle("is-shown", Boolean(error));
    }
    return !error;
  };

  document.querySelectorAll("form[data-ajax-form]").forEach((form) => {
    const notice = form.querySelector(".notice");
    const submitBtn = form.querySelector('button[type="submit"]');
    const fields = Array.from(form.querySelectorAll("input, textarea, select")).filter(
      (el) => el.type !== "hidden" && !el.classList.contains("hp-input")
    );
    const endpoint = form.getAttribute("action") && form.getAttribute("action").trim();
    const honeypot = form.querySelector(".hp-input");

    // Re-validate a field once the user has left it or is fixing an error.
    fields.forEach((input) => {
      input.addEventListener("blur", () => validateField(input));
      input.addEventListener("input", () => {
        if (input.classList.contains("is-invalid")) validateField(input);
      });
    });

    const buildMailto = (data) => {
      const to = form.dataset.mailto || "craftedfuturestudio@gmail.com";
      const subject = `New enquiry from ${data.name || "website visitor"}`;
      const body = [
        `Name: ${data.name || ""}`,
        `Email: ${data.email || ""}`,
        `Project type: ${data.project || ""}`,
        `Budget: ${data.budget || ""}`,
        "",
        "Message:",
        data.message || ""
      ].join("\n");
      return `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    };

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      clearNotice(notice);

      // Bot caught the honeypot: silently pretend success.
      if (honeypot && honeypot.value.trim() !== "") {
        setNotice(notice, "Thanks. Your message has been sent.", "success");
        form.reset();
        return;
      }

      const valid = fields.map(validateField).every(Boolean);
      if (!valid) {
        setNotice(notice, "Please fix the highlighted fields and try again.", "error");
        const firstInvalid = form.querySelector(".is-invalid");
        if (firstInvalid) firstInvalid.focus();
        return;
      }

      const formData = new FormData(form);
      const data = Object.fromEntries(formData.entries());

      if (submitBtn) submitBtn.setAttribute("data-loading", "true");

      // No form endpoint configured -> open the visitor's email client.
      if (!endpoint) {
        if (submitBtn) submitBtn.removeAttribute("data-loading");
        window.location.href = buildMailto(data);
        setNotice(notice, "Your email app is opening with your message ready to send.", "success");
        return;
      }

      try {
        const response = await fetch(endpoint, {
          method: "POST",
          headers: {
            Accept: "application/json",
            "Content-Type": "application/json"
          },
          body: JSON.stringify(data)
        });

        let result = {};
        try {
          result = await response.json();
        } catch (parseErr) {
          result = {};
        }

        if (response.ok && result.ok !== false) {
          setNotice(
            notice,
            "Thanks! Your message has been sent. Check your inbox for a confirmation — we reply within 24 hours.",
            "success"
          );
          form.reset();
          fields.forEach((input) => input.classList.remove("is-invalid"));
        } else {
          setNotice(
            notice,
            result.error || "Something went wrong sending your message. Please email us directly.",
            "error"
          );
        }
      } catch (err) {
        setNotice(notice, "Network error. Please check your connection or email us directly.", "error");
      } finally {
        if (submitBtn) submitBtn.removeAttribute("data-loading");
      }
    });
  });

  const year = document.querySelector("[data-year]");
  if (year) {
    year.textContent = String(new Date().getFullYear());
  }

  const reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const loadScript = (src) => new Promise((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"]`)) {
      resolve();
      return;
    }

    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`Failed to load ${src}`));
    document.head.appendChild(script);
  });

  const splitHeadingText = (heading) => {
    if (!heading || heading.dataset.splitReady === "true" || heading.children.length > 0) {
      return;
    }

    const text = heading.textContent.replace(/\s+/g, " ").trim();
    if (!text) {
      return;
    }

    const fragment = document.createDocumentFragment();
    const words = text.split(/(\s+)/);

    heading.setAttribute("aria-label", text);
    heading.textContent = "";

    words.forEach((part) => {
      if (/^\s+$/.test(part)) {
        fragment.appendChild(document.createTextNode(part));
        return;
      }

      const word = document.createElement("span");
      word.className = "split-word";

      const inner = document.createElement("span");
      inner.className = "split-word-inner";
      inner.textContent = part;

      word.appendChild(inner);
      fragment.appendChild(word);
    });

    heading.appendChild(fragment);
    heading.dataset.splitReady = "true";
  };

  const runFallbackReveal = () => {
    const selectors = [".hero-grid > div", ".hero-panel", ".strip-inner", ".section-header", ".service-grid .card", ".portfolio-grid .project", ".testimonial", ".split-banner", ".why-card", ".legal-hero", ".warning-banner", ".accordion-item"];
    const nodes = Array.from(document.querySelectorAll(selectors.join(",")));

    if (reduceMotion) {
      nodes.forEach((node) => node.classList.add("is-revealed"));
      return;
    }

    nodes.forEach((node, index) => {
      node.classList.add("reveal");
      node.style.transitionDelay = `${index * 70}ms`;
    });

    if ("IntersectionObserver" in window) {
      const observer = new IntersectionObserver((entries, obs) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-revealed");
            obs.unobserve(entry.target);
          }
        });
      }, { threshold: 0.1 });

      nodes.forEach((node) => observer.observe(node));
    } else {
      nodes.forEach((node) => node.classList.add("is-revealed"));
    }
  };

  const initMotion = () => {

    // Always set up topbar scroll state
    const topbarScrollState = () => {
      topbar.classList.toggle("is-scrolled", window.scrollY > 12);
    };
    topbarScrollState();
    window.addEventListener("scroll", topbarScrollState, { passive: true });

    if (reduceMotion) {
      runFallbackReveal();
      return;
    }

    if (!window.gsap) {
      runFallbackReveal();
      return;
    }

    const gsap = window.gsap;
    if (window.ScrollTrigger) {
      gsap.registerPlugin(window.ScrollTrigger);
    }



    document.querySelectorAll("main h1, main h2").forEach((heading) => splitHeadingText(heading));

    if (window.ScrollTrigger) {
      gsap.set(".split-word-inner", { opacity: 0, yPercent: 120 });
      gsap.to(".split-word-inner", {
        opacity: 1,
        yPercent: 0,
        duration: 0.85,
        ease: "power3.out",
        stagger: 0.03,
        delay: 0.12
      });
    }

    const hero = document.querySelector(".page-hero");
    if (hero) {
      gsap.from(hero.querySelectorAll(".hero-grid > div, .hero-panel"), {
        opacity: 0,
        y: 24,
        duration: 0.95,
        ease: "power3.out",
        stagger: 0.14,
        delay: 0.08
      });

      const heroVisual = hero.querySelector(".hero-visual-panel, .hero-image-frame");
      if (heroVisual && window.ScrollTrigger) {
        gsap.to(heroVisual, {
          y: 60,
          ease: "none",
          scrollTrigger: {
            trigger: hero,
            start: "top top",
            end: "bottom top",
            scrub: 0.6
          }
        });
      }
    }

    const scrollBlocks = [".section", ".legal-hero", ".warning-banner", ".strip-inner"];
    scrollBlocks.forEach((selector) => {
      document.querySelectorAll(selector).forEach((block) => {
        const targets = block.matches(".strip-inner")
          ? Array.from(block.children)
          : Array.from(block.querySelectorAll(".section-header, .card, .project, .testimonial, .split-banner, .why-card, .accordion-item"));
        const animationTargets = targets.length > 0 ? targets : [block];

        gsap.from(animationTargets, {
          scrollTrigger: {
            trigger: block,
            start: "top 82%"
          },
          opacity: 0,
          y: 28,
          duration: 0.85,
          ease: "power3.out",
          stagger: 0.08,
          clearProps: "transform,opacity"
        });
      });
    });

    gsap.utils.toArray("img, .thumb").forEach((media) => {
      gsap.fromTo(media, {
        scale: 1.06
      }, {
        scale: 1,
        duration: 1,
        ease: "power2.out",
        scrollTrigger: {
          trigger: media,
          start: "top 88%"
        }
      });
    });
  };

  const bootMotion = () => {
    if (window.gsap) {
      initMotion();
      return;
    }

    loadScript("https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/gsap.min.js")
      .then(() => loadScript("https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/ScrollTrigger.min.js"))
      .catch(() => null)
      .finally(initMotion);
  };

  if (reduceMotion) {
    runFallbackReveal();
    const topbarScrollState = () => {
      topbar.classList.toggle("is-scrolled", window.scrollY > 12);
    };
    topbarScrollState();
    window.addEventListener("scroll", topbarScrollState, { passive: true });
  } else {
    bootMotion();
  }

  // Back link handling: elements with [data-back]
  document.querySelectorAll("[data-back]").forEach((el) => {
    el.addEventListener("click", (e) => {
      e.preventDefault();
      if (history.length > 1) {
        history.back();
      } else {
        location.href = "index.html";
      }
    });
  });

  // Accessible accordion behavior (used on Terms, Privacy, FAQ, etc.)
  document.querySelectorAll('.accordion').forEach((acc) => {
    const togglePanel = (btn) => {
      const expanded = btn.getAttribute('aria-expanded') === 'true';
      // collapse others within same accordion (accordion behavior)
      acc.querySelectorAll('.accordion-button').forEach((b) => {
        b.setAttribute('aria-expanded', 'false');
        const panel = document.getElementById(b.getAttribute('aria-controls'));
        if (panel) panel.hidden = true;
      });

      // toggle this one
      btn.setAttribute('aria-expanded', String(!expanded));
      const panel = document.getElementById(btn.getAttribute('aria-controls'));
      if (panel) panel.hidden = expanded;
    };

    acc.querySelectorAll('.accordion-button').forEach((btn) => {
      btn.addEventListener('click', () => togglePanel(btn));
      // keyboard support: call the same toggle directly to avoid synthetic click duplication
      btn.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          togglePanel(btn);
        }
      });
    });
  });

  // Simple FAQ search & category filter (progressive enhancement)
  const faqSearch = document.querySelector('#faq-search');
  if (faqSearch) {
    faqSearch.addEventListener('input', () => {
      const q = faqSearch.value.trim().toLowerCase();
      document.querySelectorAll('#faq-accordion .accordion-item').forEach((item) => {
        const btn = item.querySelector('.accordion-button');
        const panel = item.querySelector('.accordion-panel');
        const text = (btn.textContent + ' ' + (panel ? panel.textContent : '')).toLowerCase();
        const matches = q === '' || text.includes(q);
        item.hidden = !matches;
      });
    });
  }

  document.querySelectorAll('[data-faq-category-btn]').forEach((catBtn) => {
    catBtn.addEventListener('click', () => {
      const target = catBtn.datasetFaqCategoryBtn || catBtn.getAttribute('data-faq-category-btn');
      document.querySelectorAll('[data-faq-category]').forEach((item) => {
        if (target === 'all') item.hidden = false;
        else item.hidden = item.getAttribute('data-faq-category') !== target;
      });
      document.querySelectorAll('[data-faq-category-btn]').forEach((b) => b.classList.toggle('is-active', b === catBtn));
    });
  });

  // If header doesn't already include a back button, inject one next to the nav toggle
  try {
    const topbarInner = document.querySelector('.topbar-inner');
    // Do not inject a back button on the homepage
    if (currentPage === 'home') {
      // skip injection intentionally on homepage
    } else if (topbarInner && !topbarInner.querySelector('.back-btn')) {
      const navToggleEl = topbarInner.querySelector('[data-nav-toggle]');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'back-btn';
      btn.setAttribute('data-back', '');
      btn.setAttribute('aria-label', 'Go back');
      btn.textContent = '← Back';
      if (navToggleEl && navToggleEl.parentNode) navToggleEl.insertAdjacentElement('afterend', btn);

      btn.addEventListener('click', (e) => {
        e.preventDefault();
        if (history.length > 1) {
          history.back();
        } else {
          location.href = 'index.html';
        }
      });
    }
  } catch (err) {
    // defensive: do nothing on failure
  }

  const supportsHover = window.matchMedia && window.matchMedia("(hover: hover)").matches;

  // Magnetic pull on primary buttons
  if (!reduceMotion && supportsHover) {
    document.querySelectorAll(".button-primary").forEach((btn) => {
      let frame = null;

      btn.addEventListener("mousemove", (event) => {
        const rect = btn.getBoundingClientRect();
        const x = event.clientX - rect.left - rect.width / 2;
        const y = event.clientY - rect.top - rect.height / 2;

        if (frame) cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => {
          btn.style.transform = `translate(${x * 0.18}px, ${y * 0.28}px)`;
        });
      });

      btn.addEventListener("mouseleave", () => {
        if (frame) cancelAnimationFrame(frame);
        btn.style.transform = "";
      });
    });
  }

  // Pointer-tilt + gold sheen on portfolio and pricing cards (skipped for touch/reduced-motion)
  if (!reduceMotion && supportsHover) {
    document.querySelectorAll(".project, .package").forEach((card) => {
      let frame = null;

      const onMove = (event) => {
        const rect = card.getBoundingClientRect();
        const px = (event.clientX - rect.left) / rect.width;
        const py = (event.clientY - rect.top) / rect.height;

        if (frame) cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => {
          const maxTilt = 5;
          card.style.setProperty("--tilt-x", `${(0.5 - py) * maxTilt * 2}deg`);
          card.style.setProperty("--tilt-y", `${(px - 0.5) * maxTilt * 2}deg`);
          card.style.setProperty("--glare-x", `${px * 100}%`);
          card.style.setProperty("--glare-y", `${py * 100}%`);
        });
      };

      const onLeave = () => {
        if (frame) cancelAnimationFrame(frame);
        card.style.setProperty("--tilt-x", "0deg");
        card.style.setProperty("--tilt-y", "0deg");
      };

      card.addEventListener("mousemove", onMove);
      card.addEventListener("mouseleave", onLeave);
    });
  }

  // Cursor-follow spotlight glow inside the hero section
  if (!reduceMotion && supportsHover) {
    const heroSpot = document.querySelector(".page-hero");
    if (heroSpot) {
      let spotFrame = null;
      heroSpot.addEventListener("mousemove", (event) => {
        const rect = heroSpot.getBoundingClientRect();
        const x = ((event.clientX - rect.left) / rect.width) * 100;
        const y = ((event.clientY - rect.top) / rect.height) * 100;
        if (spotFrame) cancelAnimationFrame(spotFrame);
        spotFrame = requestAnimationFrame(() => {
          heroSpot.style.setProperty("--spot-x", `${x}%`);
          heroSpot.style.setProperty("--spot-y", `${y}%`);
        });
      });
    }
  }

  // ── Theme toggle ──
  const themeToggle = document.querySelector("[data-theme-toggle]");
  const metaTheme = document.querySelector("[data-meta-theme]");
  const STORAGE_KEY = "cf-theme";

  const getPreferredTheme = () => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) return stored;
    if (window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches) {
      return "light";
    }
    return "dark";
  };

  const applyTheme = (theme) => {
    const isLight = theme === "light";
    document.documentElement.setAttribute("data-theme", isLight ? "light" : "");
    if (metaTheme) {
      metaTheme.setAttribute("content", isLight ? "#FFFFFF" : "#0a0f1e");
    }
    if (themeToggle) {
      themeToggle.setAttribute("aria-label", isLight ? "Switch to dark theme" : "Switch to light theme");
    }
    localStorage.setItem(STORAGE_KEY, theme);
  };

  const toggleTheme = () => {
    const current = document.documentElement.getAttribute("data-theme") === "light" ? "dark" : "light";
    // Add transition class for smooth animation
    document.documentElement.classList.add("theme-transitioning");
    applyTheme(current);
    setTimeout(() => {
      document.documentElement.classList.remove("theme-transitioning");
    }, 400);
  };

  // Initialize theme on load
  applyTheme(getPreferredTheme());

  if (themeToggle) {
    themeToggle.addEventListener("click", toggleTheme);
  }

  // Listen for system color scheme changes
  if (window.matchMedia) {
    const colorSchemeQuery = window.matchMedia("(prefers-color-scheme: light)");
    const handleColorSchemeChange = (e) => {
      if (!localStorage.getItem(STORAGE_KEY)) {
        applyTheme(e.matches ? "light" : "dark");
      }
    };
    if (colorSchemeQuery.addEventListener) {
      colorSchemeQuery.addEventListener("change", handleColorSchemeChange);
    } else if (colorSchemeQuery.addListener) {
      colorSchemeQuery.addListener(handleColorSchemeChange);
    }
  }

  // Animated count-up for hero stats (50+, 24h, 100%)
  const statNodes = document.querySelectorAll(".stat-number");
  if (statNodes.length) {
    const animateCount = (node) => {
      const raw = node.textContent.trim();
      const match = raw.match(/^(\d+)(.*)$/);
      if (!match) return;

      const target = parseInt(match[1], 10);
      const suffix = match[2];

      if (reduceMotion) {
        node.textContent = `${target}${suffix}`;
        return;
      }

      const duration = 1100;
      const start = performance.now();

      const tick = (now) => {
        const progress = Math.min((now - start) / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        const current = Math.round(target * eased);
        node.textContent = `${current}${suffix}`;
        if (progress < 1) requestAnimationFrame(tick);
      };

      requestAnimationFrame(tick);
    };

    if ("IntersectionObserver" in window) {
      const statObserver = new IntersectionObserver((entries, obs) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            animateCount(entry.target);
            obs.unobserve(entry.target);
          }
        });
      }, { threshold: 0.4 });

      statNodes.forEach((node) => statObserver.observe(node));
    } else {
      statNodes.forEach((node) => animateCount(node));
    }
  }
})();
