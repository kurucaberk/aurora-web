// Keep pointer feedback independent of layout and keyboard focus.
(() => {
  // Swap the entire palette before allowing hover transitions again.
  const root = document.documentElement;
  let paletteFrame;
  new MutationObserver(() => {
    cancelAnimationFrame(paletteFrame);
    root.classList.add("palette-swap");
    paletteFrame = requestAnimationFrame(() => {
      paletteFrame = requestAnimationFrame(() => root.classList.remove("palette-swap"));
    });
  }).observe(root,{attributes:true,attributeFilter:["data-theme"]});

  // WebKit can advance CSS animations for a frame while entering the background.
  const frozenEffects = new Map();
  let wasTabHidden = document.hidden;
  let resumeRaf1 = 0, resumeRaf2 = 0;
  const syncTabVisibility = () => {
    const hidden = document.hidden;
    if (hidden && !wasTabHidden) {
      for (const effect of document.getAnimations()) {
        if (effect.currentTime != null && effect.effect?.target?.closest("#seasonalStarfield,#seasonalAuroraTopGlow,#seasonalGarland")) {
          frozenEffects.set(effect,effect.currentTime);
        }
      }
    }
    root.classList.toggle("aurora-tab-hidden", hidden);
    if (hidden) {
      wasTabHidden = true;
      cancelAnimationFrame(resumeRaf1);
      cancelAnimationFrame(resumeRaf2);
      root.classList.remove("aurora-snow-resuming");
    } else if (wasTabHidden) {
      for (const [effect,time] of frozenEffects) {
        if (effect.effect?.target?.isConnected && effect.playState !== "idle" && Math.abs(effect.currentTime-time)>16) effect.currentTime = time;
      }
      frozenEffects.clear();
      wasTabHidden = false;
      root.classList.add("aurora-snow-resuming");
      resumeRaf1 = requestAnimationFrame(() => {
        resumeRaf2 = requestAnimationFrame(() => root.classList.remove("aurora-snow-resuming"));
      });
    }
  };
  document.addEventListener("visibilitychange", syncTabVisibility, { passive: true });
  syncTabVisibility();

  // Only an actual Tab move opts into focus rings. A dialog's initial focus,
  // typing and keyboard shortcuts must not turn them on.
  const pointerMode = () => {
    if (!root.hasAttribute("data-pointer-focus")) root.setAttribute("data-pointer-focus", "");
  };
  pointerMode();
  document.addEventListener("pointerdown", pointerMode, {capture:true, passive:true});
  document.addEventListener("touchstart", pointerMode, {capture:true, passive:true});
  document.addEventListener("mousedown", pointerMode, {capture:true, passive:true});
  document.addEventListener("keydown", event => {
    if (event.isComposing) return;
    if (event.key === "Tab" && !event.ctrlKey && !event.metaKey && !event.altKey) {
      root.removeAttribute("data-pointer-focus");
    } else if (event.key === "Escape" || event.key === "Enter" || event.ctrlKey || event.metaKey) {
      pointerMode();
    }
  }, true);
  document.addEventListener("aurora:dialog-open", pointerMode);
  window.addEventListener("aurora:viewchange", pointerMode);

  const fine = matchMedia("(hover: hover) and (pointer: fine)");
  const controls = "button,a[href],[role=button],[role=tab],summary";
  const skip = ":disabled,[aria-disabled=true],.cal-tl-hour-hit,.history-scrim,.day-pin,.tour-image,.sidebar-brand,#sidebarBrandBtn,.brand,.cal-day-cell,.ai-hub-session-btn,.cal-tl-block,.tb-win-btn";
  // Other controls inherit their own radius. Do not measure an element on hover.
  const round = ".sidebar-footer [data-view=settings], .icon-action-btn, .icon-btn, #cmdPaletteBtn, #aiHubToggleSbBtn, #aiHubClosePrefsBtn, #aiHubAttachBtn, .ai-hub-session-del, .aurora-ambient-refresh";
  const pill = ".nav-item, .nav-links a, .btn, .btn-soft, .btn-primary, .btn-ghost, .chip, .cal-mode-btn, .filter-pill, .demo-bar-btn, .tour-picker button";
  let current;
  function clear() {
    current?.removeAttribute("data-glint");
    current = null;
  }
  // Web builds have no desktop bridge. Detect the input, not a shell class.
  const platform = navigator.userAgentData?.platform || navigator.platform || "";
  // iPadOS can report MacIntel. Keep touch scrolling independent of
  // desktop hover suppression even when sharing the same snow animation.
  const touch = navigator.maxTouchPoints > 0 || matchMedia("(any-pointer: coarse)").matches;
  if (touch) root.setAttribute("data-touch-motion", "");
  if (!touch && (/Mac/i.test(platform) || /Macintosh/.test(navigator.userAgent))) {
    root.setAttribute("data-mac-motion", "");
  }
  let moving = false;
  let hoverFrame = 0;
  let candidate = null;
  function illuminate(next) {
    if (moving) return;
    if (current === next) return;
    clear();
    if (!next || next.matches(skip)) return;
    current = next;
    next.dataset.glint = next.matches(round) ? "round" : next.matches(pill) ? "pill" : "soft";
  }
  function queueHover(next) {
    candidate = next;
    if (hoverFrame) return;
    hoverFrame = requestAnimationFrame(() => {
      hoverFrame = 0;
      if (!moving) illuminate(candidate?.isConnected ? candidate : null);
      candidate = null;
    });
  }

  // Content passing beneath a stationary pointer generates enter/leave events.
  // Keep native inertia, zoom, editing, drag and clicks untouched. Only defer
  // transient pointer highlights, never the scene or the navigation selection.
  let endTimer = 0, lastInput = 0;
  const quiet = 160;
  function end(restore) {
    clearTimeout(endTimer);
    endTimer = 0;
    if (!moving) return;
    moving = false;
    root.removeAttribute("data-aurora-gesture");
    if (restore && fine.matches && !document.hidden) {
      const hovered = document.querySelectorAll(":hover");
      queueHover(hovered[hovered.length-1]?.closest(controls));
    }
  }
  function settle() {
    const remaining = quiet - (performance.now()-lastInput);
    if (remaining > 0) endTimer = setTimeout(settle,Math.ceil(remaining));
    else end(true);
  }
  function gesture(event) {
    if (!fine.matches && !root.hasAttribute("data-mac-motion")) return;
    if (event.type==="scroll" && event.target.matches?.("input,textarea,select")) return;
    lastInput = performance.now();
    if (!moving) {
      moving = true;
      candidate = null;
      clear();
      root.setAttribute("data-aurora-gesture", "");
    }
    if (!endTimer) endTimer = setTimeout(settle,quiet);
  }
  for (const type of ["wheel","gesturestart","gesturechange","gestureend","scroll"]) {
    window.addEventListener(type,gesture,{capture:true,passive:true});
  }
  for (const type of ["blur","pagehide","aurora:viewchange","pointerdown"]) {
    window.addEventListener(type,()=>end(false),{capture:true,passive:true});
  }
  document.addEventListener("pointerover", event => {
    if (!moving && fine.matches && event.pointerType !== "touch") queueHover(event.target.closest?.(controls));
  }, {passive:true});
  document.addEventListener("pointerout", event => {
    if (moving || event.pointerType === "touch") return;
    queueHover(event.relatedTarget?.closest?.(controls));
  }, {passive:true});
  for (const name of ["blur","resize","aurora:viewchange"]) window.addEventListener(name,clear);
  document.addEventListener("pointercancel", clear, {passive:true});
  fine.addEventListener("change",clear);
})();

// Apple Liquid Glass — morphing spring lens & optimized glide engine.
(() => {
  const TRACKS = [
    { sel: ".tour-picker", item: "button[aria-controls]", active: 'button[aria-pressed="true"]' },
    { sel: ".site-nav .nav-links", item: "a[href^='#']", active: "a.is-active" },
    { sel: ".sidebar .nav-list", item: ".nav-item", active: ".nav-item.is-active" },
    { sel: ".cal-mode-switcher, #calModeSwitcher", item: ".cal-mode-btn, button", active: '.cal-mode-btn.is-active, button[aria-pressed="true"]' },
    { sel: ".filter-group, .filter-pills", item: ".filter-pill:not(#notesHideCompletedBtn), button:not(#notesHideCompletedBtn)", active: ".filter-pill.is-active" },
    { sel: ".segmented-control", item: "button, [role=radio]", active: '.is-selected, .is-active, [aria-checked="true"], [aria-pressed="true"]' },
    { sel: ".drawer-tabs", item: ".drawer-tab-btn, [role=tab]", active: '.drawer-tab-btn.is-active, [aria-selected="true"]' },
    { sel: ".theme-picker, #themeSelector", item: ".theme-option, [role=radio]", active: '.theme-option.is-selected, .theme-option[aria-checked="true"]' },
    { sel: ".ai-tone-grid, #aiToneSelector", item: ".ai-tone-card, [role=radio]", active: '.ai-tone-card.is-selected, .ai-tone-card[aria-checked="true"]' },
    { sel: ".portrait-list", item: "button", active: 'button[aria-pressed="true"]', overlay: true },
    { sel: "#northWeek", item: "button", active: 'button[aria-pressed="true"]', overlay: true },
  ];

  const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const glassOff = () => document.documentElement.getAttribute("data-glass") === "off";
  const mounted = new WeakMap();
  const mountedSet = new Set();

  function setupTrack(track, cfg) {
    if (mounted.has(track)) return;
    track.setAttribute("data-lg-track", "");
    if (cfg.overlay) track.setAttribute("data-lg-overlay", "true");

    const lens = document.createElement("span");
    lens.className = "lg-lens";
    lens.setAttribute("aria-hidden", "true");
    const body = document.createElement("span");
    body.className = "lg-lens-body";
    lens.appendChild(body);
    track.prepend(lens);

    const navigation = track.matches(".site-nav .nav-links, .sidebar .nav-list, .tour-picker");
    let glide = null;
    let lastRect = null;
    let lastActive = null;
    let cachedActiveBox = null;
    let glideTimer = 0;
    let glidingUntil = 0;
    let rafId = 0;
    let moveRaf = 0;
    let pendingInstant = true;

    function place(instant) {
      if (!track.isConnected) {
        mountedSet.delete(track);
        return;
      }
      // The track's ResizeObserver schedules placement when a panel reappears.
      if (track.closest(".view:not(.is-active)")) return;
      if (lens.parentNode !== track) track.prepend(lens);
      if (glassOff()) {
        lens.style.opacity = "0";
        return;
      }
      const active = track.querySelector(cfg.active);
      if (!active || active.offsetWidth === 0 || active.offsetHeight === 0) {
        lens.style.opacity = "0";
        glide?.cancel();
        glide = null;
        lastRect = null;
        lastActive = null;
        cachedActiveBox = null;
        return;
      }

      const tr = track.getBoundingClientRect();
      const br = active.getBoundingClientRect();
      if (tr.width === 0 || br.width === 0) {
        lens.style.opacity = "0";
        return;
      }
      cachedActiveBox = br;

      const x = br.left - tr.left - (track.clientLeft || 0) + track.scrollLeft;
      const y = br.top - tr.top - (track.clientTop || 0) + track.scrollTop;
      const w = br.width;
      const h = br.height;

      const changed = active !== lastActive;
      if (!changed && lastRect && Math.abs(x-lastRect.x)<.25 && Math.abs(y-lastRect.y)<.25 &&
          Math.abs(w-lastRect.w)<.25 && Math.abs(h-lastRect.h)<.25 && lens.style.opacity==="1") return;
      // Navigation can reverse direction before the previous glide finishes.
      // Keep the lens at its target size and animate only the visual transform
      // from its current position. Do not restart a layout-based spring.
      if (navigation && typeof lens.animate === "function") {
        const from = changed && lastRect && !reducedMotion() ? lens.getBoundingClientRect() : null;
        const radius = getComputedStyle(active).borderRadius;
        const to = `translate3d(${x}px,${y}px,0)`;
        glide?.cancel();
        glide = null;
        lens.style.transition = "none";
        lens.style.transformOrigin = "0 0";
        lens.style.borderRadius = radius;
        lens.style.width = w+"px";
        lens.style.height = h+"px";
        lens.style.transform = to;
        lens.style.opacity = "1";
        lastRect = {x,y,w,h};
        lastActive = active;
        if (from?.width && from.height) {
          const start = `translate3d(${x+from.left-br.left}px,${y+from.top-br.top}px,0) scale(${from.width/w},${from.height/h})`;
          glide = lens.animate([{transform:start},{transform:to}], {
            duration:260, easing:"cubic-bezier(.22, .9, .32, 1)"
          });
          glidingUntil = performance.now()+260;
        }
        return;
      }
      const now = performance.now();
      const stillGliding = now < glidingUntil;
      const noAnim = (instant && !changed && !stillGliding) || !lastRect || reducedMotion();

      if (noAnim) {
        lens.classList.add("is-instant");
      } else {
        lens.classList.remove("is-instant");
        const dx = x - lastRect.x;
        const dy = y - lastRect.y;
        const dist = Math.hypot(dx, dy);
        if (changed && dist > 3) {
          const horiz = Math.abs(dx) >= Math.abs(dy);
          const stretch = Math.min(1.13, 1.04 + dist / 1200);
          const squash = Math.max(0.92, 1 - (stretch - 1) * 0.48);
          lens.style.setProperty("--lg-sx", horiz ? stretch.toFixed(3) : squash.toFixed(3));
          lens.style.setProperty("--lg-sy", horiz ? squash.toFixed(3) : stretch.toFixed(3));
          lens.classList.remove("is-gliding");
          lens.classList.add("is-gliding");
          glidingUntil = now + 460;
          clearTimeout(glideTimer);
          glideTimer = setTimeout(() => lens.classList.remove("is-gliding"), 460);
        }
      }

      const brRadius = getComputedStyle(active).borderRadius;
      if (brRadius && brRadius !== "0px") lens.style.borderRadius = brRadius;
      lens.style.width = w.toFixed(2) + "px";
      lens.style.height = h.toFixed(2) + "px";
      lens.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`;
      lens.style.opacity = "1";

      if (noAnim) {
        requestAnimationFrame(() => lens.classList.remove("is-instant"));
      }
      lastRect = { x, y, w, h };
      lastActive = active;
    }

    function schedule(instant) {
      pendingInstant = pendingInstant && instant;
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        const useInstant = pendingInstant;
        rafId = 0;
        pendingInstant = true;
        place(useInstant);
      });
    }

    track.addEventListener("pointerdown", e => {
      const btn = e.target.closest?.(cfg.item);
      if (!btn || !track.contains(btn)) return;
      if (btn.matches(cfg.active)) lens.classList.add("is-pressing");
    }, { passive: true });

    const endPress = () => lens.classList.remove("is-pressing");
    track.addEventListener("pointerup", endPress, { passive: true });
    track.addEventListener("pointercancel", endPress, { passive: true });
    const setReflection = (cx) => {
      const active = lastActive;
      if (!active || document.documentElement.hasAttribute("data-aurora-gesture")) return;
      const r = cachedActiveBox || active.getBoundingClientRect();
      if (r.width > 0) {
        const pct = Math.max(8, Math.min(92, ((cx - r.left) / r.width) * 100));
        lens.style.setProperty("--lg-mx", pct.toFixed(1) + "%");
      }
    };

    track.addEventListener("pointerleave", e => {
      endPress();
      if (e.pointerType !== "touch" && !reducedMotion()) setReflection(e.clientX);
    }, { passive: true });

    track.addEventListener("pointermove", e => {
      if (e.pointerType === "touch" || reducedMotion() || moveRaf || document.documentElement.hasAttribute("data-aurora-gesture")) return;
      const cx = e.clientX;
      const target = e.target;
      moveRaf = requestAnimationFrame(() => {
        moveRaf = 0;
        if (!lastActive || !lastActive.contains(target)) return;
        setReflection(cx);
      });
    }, { passive: true });

    const mo = new MutationObserver(records => {
      for (let i = 0; i < records.length; i++) {
        const r = records[i];
        if (r.type === "childList") {
          let onlyLens = true;
          for (let j = 0; j < r.addedNodes.length; j++) {
            if (r.addedNodes[j] !== lens) { onlyLens = false; break; }
          }
          if (onlyLens) {
            for (let j = 0; j < r.removedNodes.length; j++) {
              if (r.removedNodes[j] !== lens) { onlyLens = false; break; }
            }
          }
          if (!onlyLens) {
            schedule(false);
            return;
          }
          continue;
        }
        const t = r.target;
        if (t !== lens && !lens.contains(t)) {
          schedule(false);
          return;
        }
      }
    });
    mo.observe(track, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["class", "aria-pressed", "aria-selected", "aria-checked"],
    });

    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(() => {
        const active = track.querySelector(cfg.active);
        const keepGlide = (active && active !== lastActive) || performance.now() < glidingUntil;
        schedule(!keepGlide);
      });
      ro.observe(track);
    }

    const ctrl = { schedule, isGliding: () => performance.now() < glidingUntil };
    mounted.set(track, ctrl);
    mountedSet.add(track);
    schedule(true);
  }

  const trackSelector = TRACKS.map(cfg=>cfg.sel).join(",");
  function mountTrack(track) {
    if (mounted.has(track)) { mountedSet.add(track); return; }
    const cfg = TRACKS.find(entry=>track.matches(entry.sel));
    if (cfg) setupTrack(track,cfg);
  }
  function scanNewTracks(scope = document) {
    if (scope.matches?.(trackSelector)) mountTrack(scope);
    scope.querySelectorAll(trackSelector).forEach(mountTrack);
  }

  function refreshAll(instant) {
    mountedSet.forEach(track => {
      if (!track.isConnected) {
        mountedSet.delete(track);
        return;
      }
      const ctrl = mounted.get(track);
      if (!ctrl) return;
      if (instant && ctrl.isGliding()) return;
      ctrl.schedule(instant);
    });
  }

  function boot() {
    scanNewTracks();
    const bodyObs = new MutationObserver(records => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (node.nodeType !== 1 || !node.isConnected || node.classList.contains("lg-lens")) continue;
          if (node.childElementCount) scanNewTracks(node);
          else if (node.matches(trackSelector)) mountTrack(node);
        }
      }
      for (const track of mountedSet) if (!track.isConnected) mountedSet.delete(track);
    });
    bodyObs.observe(document.body, { childList: true, subtree: true });

    // Safari's toolbars and the keyboard change height during a gesture.
    // ResizeObserver already follows the actual track geometry.
    let trackWidth = innerWidth;
    window.addEventListener("resize", () => {
      if (document.documentElement.hasAttribute("data-touch-motion") && innerWidth === trackWidth && typeof ResizeObserver !== "undefined") return;
      trackWidth = innerWidth;
      refreshAll(true);
    }, { passive: true });
    window.addEventListener("aurora:viewchange", () => {
      // The nav observes selected attributes. Only the newly visible controls
      // need a geometry update. Avoid a second whole-page pass after the glide.
      const panel = document.querySelector(".view.is-active");
      if (!panel) return;
      for (const track of mountedSet) {
        if (panel.contains(track)) mounted.get(track)?.schedule(true);
      }
    });
    window.addEventListener("aurora:themechange", () => refreshAll(false));
    document.fonts?.ready?.then(() => refreshAll(true));
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
})();

// Uniform-size Note & Holiday cards: click card body to expand/collapse clamped text.
(() => {
  document.addEventListener("click", (e) => {
    if (e.target.closest("button, a, input, textarea, select, label")) return;
    const card = e.target.closest(".note-card, .holiday-card");
    if (!card) return;
    const toggle = card.querySelector(".holiday-toggle");
    if (toggle) toggle.click();
    else card.classList.toggle("is-expanded");
  });
})();

// Landing page (.site-nav .nav-links) scroll-spy + click highlight for Liquid Glass lens
(() => {
  const initLandingSpy = () => {
    const nav = document.querySelector(".site-nav .nav-links");
    if (!nav) return;
    const links = Array.from(nav.querySelectorAll('a[href^="#"]'));
    const pairs = links
      .map(a => {
        const id = a.getAttribute("href").slice(1);
        const sec = id ? document.getElementById(id) : null;
        return sec ? { link: a, sec } : null;
      })
      .filter(Boolean);
    if (!pairs.length) return;

    let activeLink = null;
    let lockTimer = 0;
    let dirty = true, limit = 0, probe = 0;
    function measure() {
      const offset = window.scrollY;
      for (const pair of pairs) pair.top = pair.sec.getBoundingClientRect().top + offset;
      limit = document.documentElement.scrollHeight - innerHeight;
      probe = Math.min(innerHeight*.36,280);
      dirty = false;
    }
    let scrollRaf = 0;

    function setActive(next) {
      if (activeLink === next) return;
      for (const { link } of pairs) {
        const on = link === next;
        link.classList.toggle("is-active", on);
        if (on) link.setAttribute("aria-current", "location");
        else link.removeAttribute("aria-current");
      }
      activeLink = next;
    }

    function updateFromScroll() {
      scrollRaf = 0;
      if (lockTimer) return;
      if (dirty) measure();
      const y = Math.max(0, window.scrollY);
      if (limit > 120 && y >= limit-64) {
        setActive(pairs[pairs.length-1].link);
        return;
      }
      let current = null;
      for (const {link,top} of pairs) {
        if (top <= y+probe) current = link;
      }
      setActive(current);
    }

    links.forEach(link => {
      link.addEventListener("click", () => {
        clearTimeout(lockTimer);
        lockTimer = setTimeout(unlock,700);
        setActive(link);
      }, { passive: true });
    });

    const onScroll = () => {
      if (!scrollRaf) scrollRaf = requestAnimationFrame(updateFromScroll);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    function unlock() {
      if (!lockTimer) return;
      clearTimeout(lockTimer);
      lockTimer = 0;
      onScroll();
    }
    function invalidate() { dirty = true; onScroll(); }
    let layoutWidth = innerWidth;
    window.addEventListener("resize", () => {
      if (document.documentElement.hasAttribute("data-touch-motion") && innerWidth === layoutWidth && typeof ResizeObserver !== "undefined") {
        limit = document.documentElement.scrollHeight - innerHeight;
        probe = Math.min(innerHeight*.36,280);
        onScroll();
        return;
      }
      layoutWidth = innerWidth;
      invalidate();
    }, {passive:true});
    for (const name of ["wheel","touchstart","keydown","pointerdown"]) {
      window.addEventListener(name,unlock,{passive:true,capture:true});
    }
    if (typeof ResizeObserver !== "undefined") {
      const layout = new ResizeObserver(invalidate);
      layout.observe(document.body);
      for (const {sec} of pairs) layout.observe(sec);
    }
    document.fonts?.ready?.then(invalidate);
    window.addEventListener("load",invalidate,{once:true});

    const hashTarget = location.hash ? nav.querySelector(`a[href="${CSS.escape(location.hash)}"]`) : null;
    if (hashTarget) setActive(hashTarget);
    else updateFromScroll();
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initLandingSpy, { once: true });
  } else {
    initLandingSpy();
  }
})();
