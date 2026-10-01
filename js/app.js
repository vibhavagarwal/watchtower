(function(){
  "use strict";

  // Timeline range is user-configurable: how many quarters of trailing history to
  // show, plus how many quarters forward from the current one. QUARTERS/Q_START/
  // TOTAL_DAYS are recomputed by rebuildTimelineRange() whenever either changes.
  var QUARTERS = [];
  var Q_START = null;
  var TOTAL_DAYS = 0;

  // Bumped when the seed data changed to synthetic; the old key held real data,
  // so it's removed from the browser on load rather than left behind.
  var STORAGE_KEY = "roadmapDemoV6";
  var OLD_STORAGE_KEYS = ["roadmapDemoV5"];

  function currentQuarterStart(d){
    var q = Math.floor(d.getMonth() / 3);
    return new Date(d.getFullYear(), q * 3, 1);
  }
  function addMonths(d, n){
    return new Date(d.getFullYear(), d.getMonth() + n, 1);
  }
  function rebuildTimelineRange(){
    var historyQ = state.timelineHistoryQuarters != null ? state.timelineHistoryQuarters : DEFAULT_HISTORY_QUARTERS;
    var forwardQ = state.timelineForwardQuarters != null ? state.timelineForwardQuarters : DEFAULT_FORWARD_QUARTERS;
    var startAnchor = addMonths(currentQuarterStart(new Date()), -3 * historyQ);
    var totalQuarters = historyQ + forwardQ;
    var quarters = [];
    for (var i = 0; i < totalQuarters; i++){
      quarters.push(quarterLabelFromDate(addMonths(startAnchor, 3 * i)));
    }
    var endExclusive = addMonths(startAnchor, 3 * totalQuarters);
    QUARTERS = quarters;
    Q_START = startAnchor;
    TOTAL_DAYS = Math.round((endExclusive - startAnchor) / 86400000);
  }

  function sortItems(items, sortKey){
    var arr = items.slice();
    arr.sort(function(a,b){
      switch(sortKey){
        case "end": return (a.end||"").localeCompare(b.end||"");
        case "status": return (STATUS_SORT_RANK[a.status]||0) - (STATUS_SORT_RANK[b.status]||0);
        case "priority": return (PRIORITY_SORT_RANK[a.priority]||0) - (PRIORITY_SORT_RANK[b.priority]||0);
        case "name": return a.name.localeCompare(b.name);
        case "start":
        default: return (a.start||"").localeCompare(b.start||"");
      }
    });
    return arr;
  }

  var state = { items: [], workstreams: [], comments: {}, filters: { ws: {}, brand: {}, owner: {}, status: {}, valueDriver: {} }, view: "gantt", timelineHistoryQuarters: DEFAULT_HISTORY_QUARTERS, timelineForwardQuarters: DEFAULT_FORWARD_QUARTERS, sort: "start", role: "pm", collapsed: {} };

  function loadState(){
    OLD_STORAGE_KEYS.forEach(function(k){ try { localStorage.removeItem(k); } catch(e) {} });
    var raw = null;
    try { raw = localStorage.getItem(STORAGE_KEY); } catch(e) {}
    if (raw) {
      try {
        var parsed = JSON.parse(raw);
        state.items = parsed.items || SEED.map(cloneItem);
        state.workstreams = parsed.workstreams || cloneWS();
        state.comments = parsed.comments || cloneComments();
        state.timelineHistoryQuarters = parsed.timelineHistoryQuarters != null ? parsed.timelineHistoryQuarters : DEFAULT_HISTORY_QUARTERS;
        state.timelineForwardQuarters = parsed.timelineForwardQuarters != null ? parsed.timelineForwardQuarters : DEFAULT_FORWARD_QUARTERS;
        state.sort = parsed.sort || "start";
        state.role = parsed.role || "pm";
        state.collapsed = parsed.collapsed || {};
        rebuildTimelineRange();
        return;
      } catch(e) {}
    }
    resetDefaults();
  }
  function resetDefaults(){
    state.items = SEED.map(cloneItem);
    state.workstreams = cloneWS();
    state.comments = cloneComments();
    state.timelineHistoryQuarters = DEFAULT_HISTORY_QUARTERS;
    state.timelineForwardQuarters = DEFAULT_FORWARD_QUARTERS;
    state.sort = "start";
    state.role = "pm";
    state.collapsed = {};
    rebuildTimelineRange();
  }
  function cloneItem(i){ return JSON.parse(JSON.stringify(i)); }
  function cloneWS(){ return JSON.parse(JSON.stringify(SEED_WS)); }
  function cloneComments(){ return JSON.parse(JSON.stringify(SEED_COMMENTS)); }

  function saveState(){
    updateDataCheckCount();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        items: state.items, workstreams: state.workstreams, comments: state.comments,
        timelineHistoryQuarters: state.timelineHistoryQuarters, timelineForwardQuarters: state.timelineForwardQuarters,
        sort: state.sort, role: state.role, collapsed: state.collapsed
      }));
    } catch(e) {}
  }

  function resetState(){
    resetDefaults();
    saveState();
    applyRole();
    renderFiltersUI();
    renderAll();
    showToast("Demo data reset");
  }

  function showToast(msg){
    var t = document.getElementById("toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(showToast._t);
    showToast._t = setTimeout(function(){ t.classList.remove("show"); }, 2200);
  }

  function brandById(id){ return BRANDS.filter(function(b){ return b.id === id; })[0]; }
  function itemById(id){ return state.items.filter(function(it){ return it.id === id; })[0]; }
  function wsById(id){ return state.workstreams.filter(function(w){ return w.id === id; })[0]; }
  function isAllBrands(it){ return it.brands.indexOf(ALL_BRANDS) !== -1; }

  function anyActive(map){ return Object.keys(map).some(function(k){ return map[k]; }); }
  function passesFilter(map, val){ return !anyActive(map) || !!map[val]; }
  // An "All brands" initiative is portfolio-wide, so it matches any brand filter.
  function passesBrandFilter(it){
    if (!anyActive(state.filters.brand) || isAllBrands(it)) return true;
    return it.brands.some(function(v){ return !!state.filters.brand[v]; });
  }

  // Search matches across initiative name, PM owner, work stream name and the
  // work stream's three leads. Not persisted — it's a transient lookup, not a view setting.
  var searchQuery = "";
  // "Only mine" narrows to initiatives where the profile's person is the PM owner. Not saved, like search.
  var onlyMine = false;
  function matchesSearch(it){
    var q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    var ws = wsById(it.ws);
    return [it.name, it.owner, ws && ws.name, ws && ws.pmLead, ws && ws.engLead, ws && ws.pmo].some(function(v){
      return v && v.toLowerCase().indexOf(q) !== -1;
    });
  }

  // Cancelled initiatives are hidden unless "Cancelled" is ticked in the Status
  // filter — even when no status is ticked at all. Search still finds them, so
  // "whatever happened to X?" has an answer.
  function cancelledVisible(){
    return !!state.filters.status["Cancelled"] || !!searchQuery.trim();
  }

  function visibleItems(){ return filteredItems(false); }

  // Exports pick their own work streams (pre-seeded from the ws filter), so they
  // need every other filter applied but not the ws one.
  function filteredItems(ignoreWs){
    var showCancelled = cancelledVisible();
    return state.items.filter(function(it){
      if (it.status === "Cancelled" && !showCancelled) return false;
      return matchesSearch(it) &&
             (ignoreWs || passesFilter(state.filters.ws, it.ws)) &&
             passesBrandFilter(it) &&
             passesFilter(state.filters.owner, it.owner) &&
             passesFilter(state.filters.status, it.status) &&
             passesFilter(state.filters.valueDriver, it.valueDriver) &&
             (!onlyMine || it.owner === profile.me);
    });
  }

  function quarterIndex(d){
    return d.getFullYear() * 4 + Math.floor(d.getMonth() / 3);
  }
  function quarterLabelFromDate(d){
    var q = Math.floor(d.getMonth() / 3) + 1;
    return "Q" + q + " " + d.getFullYear();
  }
  function todayQuarterIndex(){ return quarterIndex(new Date()); }
  function hasDates(it){ return !!(it.start && it.end); }

  // The board bucket, derived from status and end date only. Complete initiatives
  // stay in Now for their quarter, move to Last quarter for one quarter, then
  // leave the board (null).
  function computeBucket(item){
    if (!item.end) return "Backlog";
    var endQ = quarterIndex(new Date(item.end));
    var nowQ = todayQuarterIndex();
    if (item.status === "Complete") {
      if (endQ === nowQ - 1) return "Last quarter";
      if (endQ < nowQ - 1) return null;
    }
    if (endQ <= nowQ) return "Now";
    if (endQ === nowQ + 1) return "Next";
    return "Later";
  }

  function isOverdue(item){
    if (!item.end || item.status === "Complete" || item.status === "Cancelled" || item.status === "Deferred") return false;
    return new Date(item.end) < new Date();
  }

  function requiresDates(status){
    return DATES_REQUIRED_FROM.indexOf(status) !== -1;
  }

  function dateIssues(item){
    var issues = [];
    var hasStart = !!item.start, hasEnd = !!item.end;
    if (requiresDates(item.status) && (!hasStart || !hasEnd)) {
      issues.push("Status is \"" + item.status + "\" but " + (!hasStart && !hasEnd ? "has no start or end date" : !hasStart ? "has no start date" : "has no end date") + ".");
    }
    if (hasStart && hasEnd && item.end < item.start) {
      issues.push("End date is before the start date.");
    }
    if (item.status === "Not Started" && hasStart && new Date(item.start) < new Date()) {
      issues.push("Status is \"Not Started\" but the start date has already passed.");
    }
    if (item.status === "In Progress" && hasStart && new Date(item.start) > new Date()) {
      issues.push("Status is \"In Progress\" but the start date is still in the future.");
    }
    if (item.status === "Complete" && hasEnd && new Date(item.end) > new Date()) {
      issues.push("Marked \"Complete\" but the end date is still in the future.");
    }
    if (isOverdue(item)) {
      issues.push("Past its end date and not marked \"Complete\" — overdue.");
    }
    return issues;
  }

  // Dependency risks worth a Data check entry. Waiting on an unfinished dependency
  // is normal on its own (that's the ⚠ icon); these are the cases where the plan
  // can't hold as written.
  function dependencyIssues(item){
    var issues = [];
    item.deps.forEach(function(depId){
      var d = itemById(depId);
      if (!d) return;
      var q = "“" + d.name + "”";
      if (d.status === "Cancelled") {
        issues.push("Depends on " + q + ", which was cancelled — re-plan this initiative or remove the dependency.");
      } else if (d.status === "Deferred") {
        if (item.start) issues.push("Has a start date but depends on " + q + ", which is deferred with no timing.");
      } else if (d.status !== "Complete") {
        if (item.status === "In Progress") {
          issues.push("In Progress while its dependency " + q + " isn't Complete.");
        } else if (item.start && d.end && item.start < d.end) {
          issues.push("Starts " + formatDate(item.start) + ", before its dependency " + q + " ends (" + formatDate(d.end) + ").");
        }
      }
    });
    return issues;
  }

  function initiativeIssues(item){
    if (item.status === "Cancelled") return [];
    var issues = dateIssues(item);
    if (!item.brands.length) issues.push("No brand yet — pick specific brands, or All brands if it's portfolio-wide.");
    return issues.concat(dependencyIssues(item));
  }

  function workstreamIssues(ws){
    var missing = [["pmLead","PM Lead"],["engLead","Eng Lead"],["pmo","PMO Lead"]].filter(function(f){ return !ws[f[0]]; }).map(function(f){ return f[1]; });
    return missing.length ? ["Missing " + missing.join(" and ") + "."] : [];
  }

  /* ---------------- Filters UI ---------------- */
  var FILTER_LABELS = { ws: "Work stream", brand: "Brand", owner: "PM owner", status: "Status", valueDriver: "Value driver" };

  function renderFilterGroup(containerId, ddId, options, mapKey, labelFn, colorFn){
    var wrap = document.getElementById(containerId);
    wrap.innerHTML = "";
    options.forEach(function(opt){
      var val = opt.id !== undefined ? opt.id : opt;
      var row = document.createElement("label");
      var sw = colorFn ? '<span class="sw" style="background:' + colorFn(opt) + '"></span>' : "";
      var checked = state.filters[mapKey][val] ? " checked" : "";
      row.innerHTML = '<input type="checkbox"' + checked + '>' + sw + '<span>' + labelFn(opt) + '</span>';
      row.querySelector("input").onchange = function(e){
        state.filters[mapKey][val] = e.target.checked;
        updateFilterButtonLabel(ddId, mapKey);
        renderGantt();
        renderBoard();
      };
      wrap.appendChild(row);
    });
    updateFilterButtonLabel(ddId, mapKey);
  }
  function updateFilterButtonLabel(ddId, mapKey){
    var dd = document.getElementById(ddId);
    if (!dd) return;
    var btn = dd.querySelector(".filter-dd-btn");
    var count = Object.keys(state.filters[mapKey]).filter(function(k){ return state.filters[mapKey][k]; }).length;
    var labelEl = btn.querySelector(".flabel");
    labelEl.textContent = FILTER_LABELS[mapKey];
    var existingBadge = btn.querySelector(".fcount");
    if (existingBadge) existingBadge.remove();
    if (count > 0){
      var badge = document.createElement("span");
      badge.className = "fcount";
      badge.textContent = count;
      btn.insertBefore(badge, btn.querySelector(".arrow"));
    }
  }
  // Human-readable list of active filters and search, e.g. for export notes and the PDF header.
  function activeFilterSummary(opts){
    var parts = [];
    var nameFor = {
      ws: function(id){ var w = wsById(id); return w ? w.name : id; },
      brand: function(id){ var b = brandById(id); return b ? b.name : id; }
    };
    Object.keys(FILTER_LABELS).forEach(function(key){
      if (key === "ws" && opts && opts.skipWs) return;
      var on = Object.keys(state.filters[key]).filter(function(k){ return state.filters[key][k]; });
      if (!on.length) return;
      parts.push(FILTER_LABELS[key] + ": " + on.map(nameFor[key] || function(v){ return v; }).join(", "));
    });
    if (onlyMine) parts.push("Only mine: " + profile.me);
    if (searchQuery.trim()) parts.push("Search: “" + searchQuery.trim() + "”");
    return parts;
  }

  function renderFiltersUI(){
    renderFilterGroup("fWorkstream", "ddWorkstream", state.workstreams, "ws", function(w){ return escapeHtml(w.name); }, null);
    renderFilterGroup("fBrand", "ddBrand", BRANDS, "brand", function(b){ return b.name; }, function(b){ return b.color; });
    renderFilterGroup("fOwner", "ddOwner", OWNERS, "owner", function(o){ return o; }, null);
    renderFilterGroup("fStatus", "ddStatus", STATUSES, "status", function(s){
      return s === "Cancelled" ? 'Cancelled <span class="filter-hint">(hidden unless selected)</span>' : s;
    }, function(s){ return STATUS_COLOR[s]; });
    renderFilterGroup("fValueDriver", "ddValueDriver", VALUE_DRIVERS, "valueDriver", function(v){ return v; }, null);
    renderSortControl();
    renderRangeControls();
  }

  function renderSortControl(){
    var sel = document.getElementById("sortSelect");
    sel.innerHTML = SORT_OPTIONS.map(function(o){
      return '<option value="' + o.id + '"' + (o.id === state.sort ? " selected" : "") + '>' + o.label + '</option>';
    }).join("");
    sel.onchange = function(){
      state.sort = sel.value;
      saveState();
      renderGantt();
      renderBoard();
    };
  }

  function renderRangeControls(){
    var hSel = document.getElementById("historySelect");
    var fSel = document.getElementById("forwardSelect");
    hSel.innerHTML = HISTORY_OPTIONS.map(function(n){
      return '<option value="' + n + '"' + (n === state.timelineHistoryQuarters ? " selected" : "") + '>' + (n === 0 ? "None (current quarter)" : n + " quarter" + (n > 1 ? "s" : "") + " back") + '</option>';
    }).join("");
    fSel.innerHTML = FORWARD_OPTIONS.map(function(n){
      return '<option value="' + n + '"' + (n === state.timelineForwardQuarters ? " selected" : "") + '>' + n + ' quarters</option>';
    }).join("");
    hSel.onchange = function(){
      state.timelineHistoryQuarters = parseInt(hSel.value, 10);
      saveState();
      rebuildTimelineRange();
      renderGantt();
    };
    fSel.onchange = function(){
      state.timelineForwardQuarters = parseInt(fSel.value, 10);
      saveState();
      rebuildTimelineRange();
      renderGantt();
    };
  }
  Array.prototype.forEach.call(document.querySelectorAll(".filter-dd"), function(dd){
    dd.querySelector(".filter-dd-btn").onclick = function(e){
      e.stopPropagation();
      var wasOpen = dd.classList.contains("open");
      Array.prototype.forEach.call(document.querySelectorAll(".filter-dd.open"), function(o){ o.classList.remove("open"); });
      if (!wasOpen) dd.classList.add("open");
    };
    dd.querySelector(".filter-dd-panel").onclick = function(e){ e.stopPropagation(); };
  });
  document.addEventListener("click", function(){
    Array.prototype.forEach.call(document.querySelectorAll(".filter-dd.open"), function(o){ o.classList.remove("open"); });
  });
  document.getElementById("searchInput").oninput = function(e){
    searchQuery = e.target.value;
    renderGantt();
    renderBoard();
  };
  document.getElementById("clearFilters").onclick = function(){
    state.filters = { ws: {}, brand: {}, owner: {}, status: {}, valueDriver: {} };
    searchQuery = "";
    onlyMine = false;
    document.getElementById("onlyMine").checked = false;
    document.getElementById("searchInput").value = "";
    renderFiltersUI();
    renderGantt();
    renderBoard();
  };

  /* ---------------- Shared bits of initiative markup ---------------- */
  // A brand shows as a circle with the first two letters of its name. The letters carry
  // the meaning, so the colour doesn't have to be told apart from the status colours.
  var BRAND_BADGE_MAX = 3;
  function brandCode(b){ return b.name.slice(0, 2); }
  function brandBadgeHtml(b){
    return '<i class="brand-badge" style="background:' + b.color + '" title="' + escapeAttr(b.name) + '">' + escapeHtml(brandCode(b)) + '</i>';
  }
  function brandBadgesHtml(it){
    if (isAllBrands(it)) return '<i class="brand-badge all" title="All brands"></i>';
    if (!it.brands.length) return '<i class="brand-badge none" title="No brand yet"></i>';
    var brands = it.brands.map(brandById).filter(Boolean);
    var html = brands.slice(0, BRAND_BADGE_MAX).map(brandBadgeHtml).join("");
    var rest = brands.slice(BRAND_BADGE_MAX);
    if (rest.length) html += '<span class="brand-more" title="' + escapeAttr(rest.map(function(b){ return b.name; }).join(", ")) + '">+' + rest.length + '</span>';
    return html;
  }
  function brandTagsHtml(it){
    if (isAllBrands(it)) return '<span class="tag all-brands-tag">All brands</span>';
    if (!it.brands.length) return '<span class="tag no-brand-tag">No brand yet</span>';
    return it.brands.map(function(bid){
      var b = brandById(bid);
      return b ? '<span class="tag brand-chip">' + brandBadgeHtml(b) + escapeHtml(b.name) + '</span>' : '';
    }).join("");
  }
  function brandNames(it){
    if (isAllBrands(it)) return "All brands";
    return it.brands.map(function(id){ var b = brandById(id); return b ? b.name : id; }).join("; ");
  }
  function statusPillHtml(status){
    return '<span class="tag status-pill status-' + status.toLowerCase().replace(/\s+/g, "-") + '">' + status + '</span>';
  }

  /* ---------------- Flight Plan ---------------- */
  function dateToOffset(dateStr){
    var d = new Date(dateStr);
    return Math.round((d - Q_START) / 86400000);
  }

  // Fixed-width columns to the left of the quarter tracks (--name-w and --brand-w in the CSS,
  // narrower on phones); the today line and the
  // collapsed summary bar are positioned past both.
  var LABEL_COLS = "(var(--name-w) + var(--brand-w))";

  function outsideRange(it){
    return dateToOffset(it.end) < 0 || dateToOffset(it.start) > TOTAL_DAYS;
  }

  function renderGantt(){
    var grid = document.getElementById("ganttGrid");
    grid.innerHTML = "";
    grid.style.gridTemplateColumns = "var(--name-w) var(--brand-w) repeat(" + QUARTERS.length + ", 1fr)";
    grid.style.minWidth = "calc(" + LABEL_COLS + " + " + (QUARTERS.length * 130) + "px)";

    var corner = document.createElement("div");
    corner.className = "g-head corner";
    corner.textContent = "Initiative";
    grid.appendChild(corner);
    var brandHead = document.createElement("div");
    brandHead.className = "g-head corner";
    brandHead.textContent = "Brand";
    grid.appendChild(brandHead);
    QUARTERS.forEach(function(q, qi){
      var h = document.createElement("div");
      h.className = "g-head";
      h.textContent = q;
      // Month ruler: the labels come from CSS (data-m), so the header text stays the quarter name.
      var qStart = addMonths(Q_START, 3 * qi);
      var qDays = (addMonths(Q_START, 3 * qi + 3) - qStart) / 86400000;
      for (var mi = 0; mi < 3; mi++){
        var mStart = addMonths(qStart, mi);
        var tick = document.createElement("span");
        tick.className = "g-month";
        tick.setAttribute("aria-hidden", "true");
        tick.setAttribute("data-m", mStart.toLocaleDateString("en-US", { month: "short" }));
        tick.style.left = (((mStart - qStart) / 86400000) / qDays * 100).toFixed(3) + "%";
        h.appendChild(tick);
      }
      grid.appendChild(h);
    });

    // Only initiatives with both dates can be drawn; Deferred ones never have dates.
    // Complete initiatives entirely outside the timeline range drop off the Flight Plan
    // altogether; other out-of-range ones keep their row with an edge arrow instead of a bar.
    var items = visibleItems().filter(hasDates).filter(function(it){
      return !(it.status === "Complete" && outsideRange(it));
    });
    var anyRows = false;

    state.workstreams.forEach(function(ws){
      var wsItems = sortItems(items.filter(function(it){ return it.ws === ws.id; }), state.sort);
      if (!wsItems.length) return;
      anyRows = true;

      var collapsed = !!state.collapsed[ws.id];
      var leads = [ws.pmLead, ws.engLead, ws.pmo].filter(Boolean).map(escapeHtml).join(" · ");
      var label = document.createElement("div");
      label.className = "g-ws-label" + (collapsed ? " collapsed" : "");
      label.setAttribute("role", "button");
      label.setAttribute("tabindex", "0");
      label.setAttribute("aria-expanded", collapsed ? "false" : "true");
      label.title = collapsed ? "Expand " + ws.name : "Collapse " + ws.name;
      label.innerHTML = '<span class="caret">' + (collapsed ? "▸" : "▾") + '</span>' + escapeHtml(ws.name) +
        (leads ? '<span class="leads">' + leads + '</span>' : '<span class="leads">Leads not yet assigned</span>') +
        (collapsed ? '<span class="ws-summary">' + wsSummaryText(wsItems).replace(/(\d+ (?:blocked|overdue))/g, "<b>$1</b>") + '</span>' : '');
      label.onclick = function(){ toggleWorkstream(ws.id); };
      label.onkeydown = function(e){
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggleWorkstream(ws.id); }
      };
      if (collapsed) label.appendChild(wsSummaryBar(wsItems));
      grid.appendChild(label);
      if (collapsed) return;

      wsItems.forEach(function(it){
        var waitingOnDep = it.deps.some(function(depId){
          var d = itemById(depId);
          return d && d.status !== "Complete";
        });
        var cancelled = it.status === "Cancelled";

        var name = document.createElement("div");
        name.className = "g-name" + (cancelled ? " cancelled" : "");
        name.title = it.name;
        name.innerHTML = '<span class="g-flags">' + (waitingOnDep ? '<span class="dep-flag" title="Waiting on a dependency that isn\'t Complete">⚠</span>' : '') +
          (isOverdue(it) ? '<span class="overdue-flag" title="Past its end date and not marked Complete">⏰</span>' : '') + '</span>' +
          '<span class="g-title">' + escapeHtml(it.name) + '</span>' +
          (cancelled ? '<span class="tag status-pill status-cancelled mini">Cancelled</span>' : '') +
          ownerIconHtml(it.owner, "g-mine");
        name.onclick = function(){ openDetail(it.id); };
        grid.appendChild(name);

        var brandCell = document.createElement("div");
        brandCell.className = "g-brand";
        brandCell.innerHTML = brandBadgesHtml(it);
        brandCell.onclick = function(){ openDetail(it.id); };
        grid.appendChild(brandCell);

        var track = document.createElement("div");
        track.className = "g-track";
        track.style.gridTemplateColumns = "repeat(" + QUARTERS.length + ", 1fr)";
        for (var i=0;i<QUARTERS.length;i++){ track.appendChild(document.createElement("div")); }

        if (outsideRange(it)){
          var before = dateToOffset(it.end) < 0;
          var marker = document.createElement("div");
          marker.className = "g-offrange " + (before ? "before" : "after");
          marker.textContent = before ? "◂ End date before this range" : "Starts after this range ▸";
          marker.title = formatDate(it.start) + " – " + formatDate(it.end) + " (outside the timeline range)";
          marker.onclick = function(){ openDetail(it.id); };
          track.appendChild(marker);
          grid.appendChild(track);
          return;
        }

        var startOff = Math.max(0, dateToOffset(it.start));
        var endOff = Math.min(TOTAL_DAYS, dateToOffset(it.end));
        var leftPct = (startOff / TOTAL_DAYS) * 100;
        var widthPct = Math.max(2, ((endOff - startOff) / TOTAL_DAYS) * 100);

        // Only the Blocked status outlines the bar; waiting on a dependency is the ⚠ icon.
        var bar = document.createElement("div");
        bar.className = "g-bar" + (it.status === "Blocked" ? " blocked" : "") + (cancelled ? " cancelled" : "");
        bar.setAttribute("data-status", it.status);
        bar.style.left = leftPct + "%";
        bar.style.width = widthPct + "%";
        bar.style.background = cancelled ? "" : STATUS_COLOR[it.status];
        bar.onclick = function(){ openDetail(it.id); };
        track.appendChild(bar);

        grid.appendChild(track);
      });
    });

    if (!anyRows){
      var empty = document.createElement("div");
      empty.className = "g-ws-label";
      empty.textContent = searchQuery.trim() ? "No initiatives match \"" + searchQuery.trim() + "\" with the current filters." : "No initiatives match the current filters.";
      grid.appendChild(empty);
    }

    renderTodayLine(grid);
    updateCollapseToggle();
  }

  // Collapse all and Expand all share one slot: show the one that does something useful.
  function updateCollapseToggle(){
    var collapsedN = state.workstreams.filter(function(w){ return state.collapsed[w.id]; }).length;
    var mostlyCollapsed = collapsedN > 0 && collapsedN * 2 >= state.workstreams.length;
    document.getElementById("collapseAll").hidden = mostlyCollapsed;
    document.getElementById("expandAll").hidden = !mostlyCollapsed;
  }

  function toggleWorkstream(wsId){
    if (state.collapsed[wsId]) delete state.collapsed[wsId];
    else state.collapsed[wsId] = true;
    saveState();
    renderGantt();
  }
  function setAllCollapsed(collapse){
    state.collapsed = {};
    if (collapse) state.workstreams.forEach(function(w){ state.collapsed[w.id] = true; });
    saveState();
    renderGantt();
  }

  function shortMonth(dateStr){
    return new Date(dateStr).toLocaleDateString("en-US", { month: "short", year: "numeric" });
  }
  function wsSpan(items){
    var starts = items.map(function(it){ return it.start; }).filter(Boolean).sort();
    var ends = items.map(function(it){ return it.end; }).filter(Boolean).sort();
    return { start: starts[0], end: ends[ends.length - 1] };
  }
  // One-line rollup shown on a collapsed work stream: initiative count, date span, and
  // anything that needs attention (blocked / overdue) so collapsing doesn't hide it.
  function wsSummaryText(items){
    var span = wsSpan(items);
    var parts = [items.length + " initiative" + (items.length === 1 ? "" : "s")];
    if (span.start && span.end) parts.push(shortMonth(span.start) + " – " + shortMonth(span.end));
    var blocked = items.filter(function(it){ return it.status === "Blocked"; }).length;
    var overdue = items.filter(isOverdue).length;
    if (blocked) parts.push(blocked + " blocked");
    if (overdue) parts.push(overdue + " overdue");
    return parts.join(" · ");
  }
  // Thin bar spanning the work stream's earliest start to latest end, aligned to the
  // quarter tracks the same way the today line is (offset past the name and brand columns).
  function wsSummaryBar(items){
    var span = wsSpan(items);
    var bar = document.createElement("span");
    bar.className = "ws-summary-bar";
    if (!span.start || !span.end) return bar;
    var s = Math.max(0, dateToOffset(span.start)) / TOTAL_DAYS;
    var e = Math.min(TOTAL_DAYS, dateToOffset(span.end)) / TOTAL_DAYS;
    if (e <= 0 || s >= 1) return bar;
    bar.style.left = "calc(" + LABEL_COLS + " + (100% - " + LABEL_COLS + ") * " + s.toFixed(5) + ")";
    bar.style.width = "calc((100% - " + LABEL_COLS + ") * " + Math.max(0.005, e - s).toFixed(5) + ")";
    bar.style.display = "block";
    return bar;
  }

  // Vertical marker at today's date across the whole timeline. Positioned over the
  // grid (not per row) so it reads as one continuous line; offset past the
  // name and brand columns to line up with the quarter tracks.
  function renderTodayLine(grid){
    var now = new Date();
    var pct = ((now - Q_START) / 86400000) / TOTAL_DAYS;
    if (pct < 0 || pct > 1) return;
    var line = document.createElement("div");
    line.className = "g-today";
    line.style.left = "calc(" + LABEL_COLS + " + (100% - " + LABEL_COLS + ") * " + pct.toFixed(5) + ")";
    line.title = "Today — " + now.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
    var label = document.createElement("span");
    label.className = "g-today-label";
    var todayDate = now.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    label.setAttribute("data-date", todayDate);
    label.textContent = currentTheme().todayWord + " " + todayDate;
    line.appendChild(label);
    grid.appendChild(line);
  }

  /* ---------------- Board ---------------- */
  // "Alex Rivera" -> "Alex R."
  function shortName(n){
    var p = (n || "").trim().split(/\s+/);
    return p.length > 1 ? p[0] + " " + p[p.length - 1].charAt(0) + "." : (n || "");
  }
  // "Dec 18", or "Mar 1, 2027" when the year isn't the current one.
  function dueDateText(s){
    var a = s.split("-");
    var d = new Date(parseInt(a[0], 10), parseInt(a[1], 10) - 1, parseInt(a[2], 10));
    var opts = { month: "short", day: "numeric" };
    if (d.getFullYear() !== new Date().getFullYear()) opts.year = "numeric";
    return d.toLocaleDateString("en-US", opts);
  }
  // The card's status line says the status in words, so the colour edge isn't the only signal.
  function cardStatusLine(it){
    if (!it.end) {
      // A Backlog initiative has no dates by definition; one that needs dates gets flagged.
      if (!requiresDates(it.status)) return it.status;
      return it.status + ', <b class="od">' + (it.start ? "no end date" : "no dates") + '</b>';
    }
    if (it.status === "Complete") {
      return new Date(it.end) <= new Date() ? "Completed " + dueDateText(it.end) : "Complete, due by " + dueDateText(it.end);
    }
    if (it.status === "Cancelled") return "Cancelled";
    if (isOverdue(it)) return it.status + ', <b class="od">overdue</b>';
    return it.status + ", due by " + dueDateText(it.end);
  }
  function priorityHtml(p){
    return '<span class="prio" title="Priority within the work stream">' + escapeHtml(p || "") + '</span>';
  }
  function boardCardHtml(it){
    var ws = wsById(it.ws);
    return '<div class="card-item bcard st-' + it.status.toLowerCase().replace(/\s+/g, "-") + (it.status === "Cancelled" ? " cancelled" : "") +
        '" data-ws="' + escapeAttr(it.ws) + '" data-ws-name="' + escapeAttr(ws ? ws.name : "") + '" data-status="' + escapeAttr(it.status) + '">' +
      '<div class="title-row"><div class="title">' + escapeHtml(it.name) + '</div>' +
        '<div class="card-brands">' + brandBadgesHtml(it) + '</div></div>' +
      '<div class="b-status">' + cardStatusLine(it) + '</div>' +
      '<div class="b-meta">' + priorityHtml(it.priority) + '<span class="owner">' + ownerIconHtml(it.owner) + escapeHtml(shortName(it.owner)) + '</span></div>' +
    '</div>';
  }

  function renderBoard(){
    var wrap = document.getElementById("boardGrid");
    wrap.innerHTML = "";
    var now = new Date();
    var buckets = [
      {key:"Last quarter", desc:"Completed in " + quarterLabelFromDate(addMonths(currentQuarterStart(now), -3)) + " — what was just delivered. Complete initiatives only."},
      {key:"Now", desc:"End date falls in " + quarterLabelFromDate(now) + ", or it's overdue. Includes initiatives completed this quarter."},
      {key:"Next", desc:"End date falls in " + quarterLabelFromDate(addMonths(currentQuarterStart(now), 3)) + "."},
      {key:"Later", desc:"End date falls in " + quarterLabelFromDate(addMonths(currentQuarterStart(now), 6)) + " or later — prioritized or already in motion."},
      {key:"Backlog", desc:"No dates. Only valid for Discovery, Not Started or Deferred."}
    ];
    var items = visibleItems();

    // With exactly one work stream picked in the filter, its name and leads sit in a slim line
    // above the board and the work stream headings inside the columns are dropped.
    var pickedWs = Object.keys(state.filters.ws).filter(function(k){ return state.filters.ws[k]; });
    var single = pickedWs.length === 1 ? wsById(pickedWs[0]) : null;
    var line = document.getElementById("boardWsLine");
    if (single) {
      var leads = [single.pmLead, single.engLead, single.pmo].filter(Boolean).map(escapeHtml).join(" · ");
      var n = items.filter(function(it){ return computeBucket(it) !== null; }).length;
      line.innerHTML = '<b>' + escapeHtml(single.name) + '</b>' + (leads ? '<span class="leads">' + leads + '</span>' : '') +
        '<span class="subtle">' + n + ' initiative' + (n === 1 ? '' : 's') + '</span>';
      line.style.display = "";
    } else {
      line.innerHTML = "";
      line.style.display = "none";
    }

    buckets.forEach(function(b){
      var col = document.createElement("div");
      col.className = "col" + (b.key === "Now" ? " col-now" : "");
      var bucketItems = sortItems(items.filter(function(it){ return computeBucket(it) === b.key; }), state.sort);
      var overdueN = bucketItems.filter(isOverdue).length;

      var head = document.createElement("div");
      head.className = "col-head";
      head.innerHTML = "<h3>" + b.key + "</h3>" +
        '<span class="info" tabindex="0" role="img" title="' + escapeAttr(b.desc) + '" aria-label="' + escapeAttr(b.desc) + '">i</span>' +
        (overdueN ? '<span class="od-n">' + overdueN + ' overdue</span>' : '') +
        "<span class='count'>" + bucketItems.length + "</span>";
      col.appendChild(head);

      var body = document.createElement("div");
      body.className = "col-body";
      if (!bucketItems.length){
        var e = document.createElement("div");
        e.className = "col-empty";
        e.textContent = "Nothing here right now.";
        body.appendChild(e);
      }
      function addCards(parent, list){
        var cards = document.createElement("div");
        cards.className = "cards";
        cards.innerHTML = list.map(boardCardHtml).join("");
        Array.prototype.forEach.call(cards.querySelectorAll(".card-item"), function(card, idx){
          card.onclick = function(){ openDetail(list[idx].id); };
        });
        parent.appendChild(cards);
      }
      if (single) {
        if (bucketItems.length) addCards(body, bucketItems);
      } else {
        state.workstreams.forEach(function(w){
          var list = bucketItems.filter(function(it){ return it.ws === w.id; });
          if (!list.length) return;
          var grp = document.createElement("div");
          grp.className = "ws-grp";
          grp.innerHTML = '<div class="ws-head"><span>' + escapeHtml(w.name) + '</span><span class="wn">' + list.length + '</span></div>';
          addCards(grp, list);
          body.appendChild(grp);
        });
      }
      col.appendChild(body);
      wrap.appendChild(col);
    });
  }

  /* ---------------- Detail panel ---------------- */
  var panelState = { id: null, editing: false };

  function openDetail(id){
    panelState = { id: id, editing: false };
    renderDetailPanel();
    document.getElementById("overlay").classList.add("open");
  }

  function renderDetailPanel(){
    var id = panelState.id;
    var it = itemById(id);
    if (!it) return;
    var panel = document.getElementById("panel");

    // Comments can't be edited; only an Admin can delete one (for inappropriate content).
    var commentsHtml = (state.comments[id] || []).map(function(c, idx){
      return '<div class="comment"><span class="who">' + escapeHtml(c.who) + '</span><span class="when">' + escapeHtml(c.when) + '</span>' +
        (isAdmin() ? '<button class="comment-del" data-del-comment="' + idx + '" title="Delete this comment (Admin)">Delete</button>' : '') +
        '<div class="body">' + escapeHtml(c.body) + '</div></div>';
    }).join("") || '<div style="font-size:12.5px;color:var(--muted);padding-top:8px">No comments yet — be the first to ask a question.</div>';

    var commentsBlock =
      '<div class="section-h">Comments — visible to everyone</div>' +
      '<div id="commentList">' + commentsHtml + '</div>' +
      '<div class="comment-form">' +
        '<textarea id="newComment" placeholder="Ask a question or leave a note…"></textarea>' +
        '<button class="btn btn-primary" id="postComment">Post</button>' +
      '</div>' +
      '<p class="comment-note">Comments can\'t be edited once posted.</p>';

    if (!panelState.editing) {
      var ws = wsById(it.ws);
      var depsHtml = it.deps.length ? it.deps.map(function(depId){
        var d = itemById(depId);
        if (!d) return "";
        var cls = d.status === "Complete" ? " done" : (d.status === "Cancelled" || d.status === "Deferred") ? " gone" : "";
        return '<button class="dep-chip' + cls + '" data-goto="' + d.id + '">' + escapeHtml(d.name) + ' · ' + d.status + '</button>';
      }).join("") : '<span style="font-size:12.5px;color:var(--muted)">No dependencies.</span>';
      var jiraHtml = it.jira
        ? '<a href="' + JIRA_BASE_URL + encodeURIComponent(it.jira) + '" target="_blank" rel="noopener" style="color:var(--accent);font-weight:600">' + escapeHtml(it.jira) + ' ↗</a>'
        : '<span style="font-size:12.5px;color:var(--muted)">Not set.</span>';

      panel.innerHTML =
        '<div class="panel-top"><h2>' + escapeHtml(it.name) + '</h2>' +
          '<div style="display:flex;gap:6px;flex:0 0 auto">' +
            (isPm() ? '<button class="btn btn-sm" id="editBtn">Edit</button>' : '') +
            (isAdmin() ? '<button class="btn btn-sm btn-danger" id="deleteBtn">Delete</button>' : '') +
            '<button class="close-x" id="closePanel">✕</button></div>' +
        '</div>' +
        (isPm() ? '' : '<p style="font-size:11.5px;color:var(--muted);margin:2px 0 10px">' + roleNote() + '</p>') +
        '<div class="panel-meta">' +
          '<span class="tag ws-pill">' + (ws ? escapeHtml(ws.name) : "—") + '</span>' +
          brandTagsHtml(it) +
          statusPillHtml(it.status) +
        '</div>' +
        (it.description
          ? '<p class="item-desc">' + escapeHtml(it.description) + '</p>'
          : '<p class="item-desc empty">No description yet.</p>') +
        '<div class="field-grid">' +
          field("PM owner", it.owner, ownerIconHtml(it.owner)) +
          field("Priority (within work stream)", it.priority) +
          field("Start", formatDate(it.start)) +
          field("End", formatDate(it.end)) +
          field("Value driver", it.valueDriver || "—") +
          field("Budget / investment", formatBudget(it.budget)) +
          '<div class="full"><div class="field-label">Jira reference</div>' + jiraHtml + '</div>' +
        '</div>' +
        '<div class="section-h">Dependencies</div>' +
        '<div class="dep-list">' + depsHtml + '</div>' +
        commentsBlock;

      document.getElementById("closePanel").onclick = closeDetail;
      if (isPm()) document.getElementById("editBtn").onclick = function(){
        panelState.editing = true;
        renderDetailPanel();
      };
      if (isAdmin()) document.getElementById("deleteBtn").onclick = function(){ deleteInitiative(it); };
      Array.prototype.forEach.call(panel.querySelectorAll("[data-goto]"), function(btn){
        btn.onclick = function(){ openDetail(btn.getAttribute("data-goto")); };
      });
    } else {
      var wsOpts = state.workstreams.map(function(w){ return '<option value="' + w.id + '"' + (w.id === it.ws ? " selected" : "") + '>' + escapeHtml(w.name) + '</option>'; }).join("");
      var statusOpts = STATUSES.map(function(s){ return '<option value="' + s + '"' + (s === it.status ? " selected" : "") + '>' + s + '</option>'; }).join("");
      var ownerOpts = OWNERS.map(function(o){ return '<option value="' + o + '"' + (o === it.owner ? " selected" : "") + '>' + o + '</option>'; }).join("");
      var vdOpts = VALUE_DRIVERS.map(function(v){ return '<option value="' + v + '"' + (v === it.valueDriver ? " selected" : "") + '>' + v + '</option>'; }).join("");
      var depOpts = state.items.filter(function(o){ return o.id !== it.id; }).map(function(o){
        var sel = it.deps.indexOf(o.id) !== -1 ? " selected" : "";
        return '<option value="' + o.id + '"' + sel + '>' + escapeHtml(o.name) + '</option>';
      }).join("");

      panel.innerHTML =
        '<div class="panel-top"><h2>Edit initiative</h2><button class="close-x" id="closePanel">✕</button></div>' +
        '<div class="form-row"><label>Initiative name</label><input type="text" id="e_name" value="' + escapeAttr(it.name) + '"></div>' +
        descriptionField("e_desc", it.description) +
        '<div class="form-row"><label>Work stream</label><select id="e_ws">' + wsOpts + '</select>' +
          '<div class="ws-new-row"><input type="text" id="e_newws" placeholder="Or create a new work stream…"><button class="btn btn-sm" id="e_addws">Add</button></div>' +
        '</div>' +
        brandField(it.brands) +
        '<div class="form-grid2">' +
          '<div class="form-row"><label>Status</label><select id="e_status">' + statusOpts + '</select></div>' +
          '<div class="form-row"><label>PM owner</label><select id="e_owner">' + ownerOpts + '</select></div>' +
          priorityField("e_priority", it.priority) +
          '<div class="form-row"><label>Value driver</label><select id="e_valuedriver">' + vdOpts + '</select></div>' +
          budgetField("e_budget", it.budget) +
          '<div class="form-row"><label>Start date</label><input type="date" id="e_start" value="' + (it.start || "") + '"></div>' +
          '<div class="form-row"><label>End date</label><input type="date" id="e_end" value="' + (it.end || "") + '"></div>' +
          '<div class="form-row full" style="grid-column:1/-1"><label>Jira reference</label><input type="text" id="e_jira" value="' + escapeAttr(it.jira || "") + '" placeholder="e.g. DO-142"></div>' +
        '</div>' +
        '<div class="form-row"><label>Dependencies</label><select id="e_deps" multiple size="5">' + depOpts + '</select></div>' +
        '<div class="modal-actions" style="justify-content:flex-start">' +
          '<button class="btn btn-primary" id="saveEdit">Save changes</button>' +
          '<button class="btn" id="cancelEdit">Cancel</button>' +
        '</div>' +
        commentsBlock;

      document.getElementById("closePanel").onclick = closeDetail;
      bindWordCounter("e_desc");
      bindBrandField(panel);
      bindDeferredDates("e");
      document.getElementById("cancelEdit").onclick = function(){
        panelState.editing = false;
        renderDetailPanel();
      };
      document.getElementById("e_addws").onclick = function(){ addWorkstreamFromForm("e"); };
      document.getElementById("saveEdit").onclick = function(){
        var name = document.getElementById("e_name").value.trim();
        if (!name) { showToast("Give the initiative a name first"); return; }
        var newStatus = document.getElementById("e_status").value;
        var start = newStatus === "Deferred" ? "" : document.getElementById("e_start").value;
        var end = newStatus === "Deferred" ? "" : document.getElementById("e_end").value;
        if (start && end && end < start) { showToast("End date can't be before start date"); return; }
        var description = document.getElementById("e_desc").value.trim();
        if (wordCount(description) > DESCRIPTION_MAX_WORDS) { showToast("Description is over " + DESCRIPTION_MAX_WORDS + " words — trim it first"); return; }
        var budget = parseBudget(document.getElementById("e_budget").value);
        if (budget === undefined) { showToast("Budget should be a whole-dollar amount, like 250000"); return; }
        var deps = Array.prototype.slice.call(document.getElementById("e_deps").selectedOptions).map(function(o){ return o.value; });

        it.name = name;
        it.description = description;
        it.budget = budget;
        it.ws = document.getElementById("e_ws").value;
        it.brands = selectedBrands(panel);
        it.status = newStatus;
        it.owner = document.getElementById("e_owner").value;
        it.priority = document.getElementById("e_priority").value;
        it.valueDriver = document.getElementById("e_valuedriver").value;
        it.start = start;
        it.end = end;
        it.jira = document.getElementById("e_jira").value.trim();
        it.deps = deps;

        saveState();
        renderFiltersUI();
        renderAll();
        panelState.editing = false;
        renderDetailPanel();
        if (requiresDates(newStatus) && (!start || !end)) {
          showToast("Saved — but \"" + newStatus + "\" initiatives need dates. See Data check.");
        } else {
          showToast("Initiative updated");
        }
      };
    }

    document.getElementById("postComment").onclick = function(){
      var ta = document.getElementById("newComment");
      var val = ta.value.trim();
      if (!val) return;
      if (!state.comments[id]) state.comments[id] = [];
      state.comments[id].push({ who: "You", when: "Just now", body: val });
      saveState();
      renderDetailPanel();
    };
    Array.prototype.forEach.call(panel.querySelectorAll("[data-del-comment]"), function(btn){
      btn.onclick = function(){
        if (!confirm("Delete this comment for everyone? This can't be undone.")) return;
        state.comments[id].splice(parseInt(btn.getAttribute("data-del-comment"), 10), 1);
        saveState();
        renderDetailPanel();
        showToast("Comment deleted");
      };
    });
  }

  // Admin-only hard delete, for duplicates and mistakes. Stopping an initiative
  // normally means setting it to Cancelled, which keeps the record.
  function deleteInitiative(it){
    if (!confirm("Permanently delete “" + it.name + "” and its comments?\n\nThis is for duplicates and mistakes. To stop an initiative, set its status to Cancelled instead, which keeps the record.")) return;
    state.items = state.items.filter(function(o){ return o.id !== it.id; });
    state.items.forEach(function(o){ o.deps = o.deps.filter(function(d){ return d !== it.id; }); });
    delete state.comments[it.id];
    saveState();
    closeDetail();
    renderAll();
    showToast("Initiative deleted");
  }

  function roleNote(){
    if (isAdmin()) return "You're viewing as an Admin: everything a PM can do, plus deleting initiatives and comments.";
    if (isPm()) return "You're viewing as a PM. Stakeholders see this panel read-only, with comments.";
    return "You're viewing as a stakeholder: read-only, but you can comment. Only PMs can edit.";
  }

  function field(label, val, extraHtml){
    return '<div><div class="field-label">' + label + '</div><div class="field-val">' + (extraHtml || "") + escapeHtml(val) + '</div></div>';
  }

  /* ---------------- Form fields shared by New initiative and Edit ---------------- */
  function wordCount(s){
    s = (s || "").trim();
    return s ? s.split(/\s+/).length : 0;
  }
  function descriptionField(id, value){
    return '<div class="form-row"><label>Description (optional, up to ' + DESCRIPTION_MAX_WORDS + ' words)</label>' +
      '<textarea id="' + id + '" rows="3" placeholder="What is this and why does it matter? A sentence or two.">' + escapeHtml(value || "") + '</textarea>' +
      '<div class="word-count" id="' + id + '_count"></div></div>';
  }
  function bindWordCounter(id){
    var ta = document.getElementById(id), out = document.getElementById(id + "_count");
    function update(){
      var n = wordCount(ta.value);
      out.textContent = n + " / " + DESCRIPTION_MAX_WORDS + " words" + (n > DESCRIPTION_MAX_WORDS ? " — trim " + (n - DESCRIPTION_MAX_WORDS) + " to save" : "");
      out.classList.toggle("over", n > DESCRIPTION_MAX_WORDS);
    }
    ta.addEventListener("input", update);
    update();
  }
  function budgetField(id, value){
    return '<div class="form-row"><label>Budget / investment (USD)</label>' +
      '<input type="text" inputmode="numeric" id="' + id + '" value="' + (value != null ? value : "") + '" placeholder="e.g. 250000"></div>';
  }
  function priorityField(id, value){
    return '<div class="form-row"><label>Priority (within work stream)</label><select id="' + id + '">' +
      ["High","Medium","Low"].map(function(p){ return '<option' + (p === value ? " selected" : "") + '>' + p + '</option>'; }).join("") +
      '</select></div>';
  }
  // "All brands" is an explicit choice (portfolio-wide), distinct from leaving
  // brand blank (not yet tagged, which Data check flags). Ticking it clears the rest.
  function brandField(selected){
    var all = selected.indexOf(ALL_BRANDS) !== -1;
    return '<div class="form-row"><label>Brand</label><div class="brand-check-grid">' +
      '<label class="all-brands-opt"><input type="checkbox" value="' + ALL_BRANDS + '"' + (all ? " checked" : "") + '> All brands (portfolio-wide)</label>' +
      BRANDS.map(function(b){
        var on = !all && selected.indexOf(b.id) !== -1;
        return '<label><input type="checkbox" value="' + b.id + '"' + (on ? " checked" : "") + (all ? " disabled" : "") + '> ' + b.name + '</label>';
      }).join("") +
      '</div></div>';
  }
  function bindBrandField(root){
    var allBox = root.querySelector('.brand-check-grid input[value="' + ALL_BRANDS + '"]');
    allBox.onchange = function(){
      Array.prototype.forEach.call(root.querySelectorAll(".brand-check-grid input"), function(c){
        if (c === allBox) return;
        if (allBox.checked) c.checked = false;
        c.disabled = allBox.checked;
      });
    };
  }
  function selectedBrands(root){
    return Array.prototype.slice.call(root.querySelectorAll(".brand-check-grid input:checked")).map(function(c){ return c.value; });
  }
  // Choosing Deferred clears the dates, after a confirmation if any are set.
  function bindDeferredDates(prefix){
    var sel = document.getElementById(prefix + "_status");
    var startEl = document.getElementById(prefix + "_start");
    var endEl = document.getElementById(prefix + "_end");
    var previous = sel.value;
    function sync(){
      var deferred = sel.value === "Deferred";
      startEl.disabled = deferred;
      endEl.disabled = deferred;
    }
    sel.onchange = function(){
      if (sel.value === "Deferred" && (startEl.value || endEl.value)) {
        if (!confirm("Deferring clears this initiative's start and end dates. Continue?")) {
          sel.value = previous;
          return;
        }
        startEl.value = "";
        endEl.value = "";
      }
      previous = sel.value;
      sync();
    };
    sync();
  }
  function addWorkstreamFromForm(prefix){
    var input = document.getElementById(prefix + "_newws");
    var name = input.value.trim();
    if (!name) return;
    var newWs = { id: "ws" + Date.now(), name: name, pmLead: "", engLead: "", pmo: "" };
    state.workstreams.push(newWs);
    saveState();
    renderFiltersUI();
    var sel = document.getElementById(prefix + "_ws");
    var o = document.createElement("option");
    o.value = newWs.id; o.textContent = newWs.name;
    sel.appendChild(o);
    sel.value = newWs.id;
    input.value = "";
    showToast("Work stream added — its leads can be filled in later");
  }
  // "" → null (not set); "$250,000" → 250000; anything else → undefined (invalid).
  function parseBudget(raw){
    var s = (raw || "").replace(/[$,\s]/g, "");
    if (!s) return null;
    if (!/^\d+$/.test(s)) return undefined;
    return parseInt(s, 10);
  }
  function formatBudget(v){
    return v == null || v === "" ? "—" : "$" + Number(v).toLocaleString("en-US");
  }

  function closeDetail(){ document.getElementById("overlay").classList.remove("open"); }
  document.getElementById("overlay").addEventListener("click", function(e){
    if (e.target.id === "overlay") closeDetail();
  });

  function formatDate(s){
    if (!s) return "—";
    var d = new Date(s);
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  }
  function escapeHtml(s){
    var div = document.createElement("div");
    div.textContent = s == null ? "" : s;
    return div.innerHTML;
  }
  function escapeAttr(s){ return (s || "").replace(/&/g, "&amp;").replace(/"/g, "&quot;"); }

  /* ---------------- New initiative modal ---------------- */
  function openNewItemModal(){
    var body = document.getElementById("modalBody");
    var wsOpts = state.workstreams.map(function(w){ return '<option value="' + w.id + '">' + escapeHtml(w.name) + '</option>'; }).join("");
    // Cancelled isn't offered for a brand-new initiative.
    var statusOpts = STATUSES.filter(function(s){ return s !== "Cancelled"; }).map(function(s){ return '<option value="' + s + '">' + s + '</option>'; }).join("");
    var ownerOpts = OWNERS.map(function(o){ return '<option value="' + o + '">' + o + '</option>'; }).join("");
    // No default value driver: it's a claim about why the work exists, so it must be chosen.
    var vdOpts = '<option value="" selected disabled>Choose one…</option>' + VALUE_DRIVERS.map(function(v){ return '<option value="' + v + '">' + v + '</option>'; }).join("");
    var depOpts = state.items.map(function(it){ return '<option value="' + it.id + '">' + escapeHtml(it.name) + '</option>'; }).join("");

    body.innerHTML =
      '<h2>New initiative</h2>' +
      '<p class="sub">Any PM can add or edit initiatives, and create a new work stream on the fly — no approval step.</p>' +
      '<div class="form-row"><label>Initiative name</label><input type="text" id="f_name" placeholder="e.g. Loyalty tier upgrade flow"></div>' +
      descriptionField("f_desc", "") +
      '<div class="form-row"><label>Work stream</label><select id="f_ws">' + wsOpts + '</select>' +
        '<div class="ws-new-row"><input type="text" id="f_newws" placeholder="Or create a new work stream…"><button class="btn btn-sm" id="f_addws">Add</button></div>' +
      '</div>' +
      brandField([]) +
      '<div class="form-grid2">' +
        '<div class="form-row"><label>Status</label><select id="f_status">' + statusOpts + '</select></div>' +
        '<div class="form-row"><label>PM owner</label><select id="f_owner">' + ownerOpts + '</select></div>' +
        priorityField("f_priority", "Medium") +
        '<div class="form-row"><label>Value driver</label><select id="f_valuedriver">' + vdOpts + '</select></div>' +
        budgetField("f_budget", null) +
        '<div class="form-row"><label>Start date</label><input type="date" id="f_start"></div>' +
        '<div class="form-row"><label>End date</label><input type="date" id="f_end"></div>' +
        '<div class="form-row"><label>Jira reference (optional)</label><input type="text" id="f_jira" placeholder="e.g. DO-142"></div>' +
      '</div>' +
      '<div class="form-row"><label>Dependencies (optional)</label><select id="f_deps" multiple size="4">' + depOpts + '</select></div>' +
      '<div class="modal-actions">' +
        '<button class="btn" id="cancelModal">Cancel</button>' +
        '<button class="btn btn-primary" id="saveModal">Add initiative</button>' +
      '</div>';

    document.getElementById("f_addws").onclick = function(){ addWorkstreamFromForm("f"); };
    bindWordCounter("f_desc");
    bindBrandField(body);
    bindDeferredDates("f");
    document.getElementById("cancelModal").onclick = closeModal;
    document.getElementById("saveModal").onclick = function(){
      var name = document.getElementById("f_name").value.trim();
      if (!name){ showToast("Give the initiative a name first"); return; }
      var valueDriver = document.getElementById("f_valuedriver").value;
      if (!valueDriver){ showToast("Choose a value driver — there's no default"); return; }
      var deps = Array.prototype.slice.call(document.getElementById("f_deps").selectedOptions).map(function(o){ return o.value; });
      var fStatus = document.getElementById("f_status").value;
      var fStart = fStatus === "Deferred" ? "" : document.getElementById("f_start").value;
      var fEnd = fStatus === "Deferred" ? "" : document.getElementById("f_end").value;
      if (fStart && fEnd && fEnd < fStart) { showToast("End date can't be before start date"); return; }
      var fDesc = document.getElementById("f_desc").value.trim();
      if (wordCount(fDesc) > DESCRIPTION_MAX_WORDS) { showToast("Description is over " + DESCRIPTION_MAX_WORDS + " words — trim it first"); return; }
      var fBudget = parseBudget(document.getElementById("f_budget").value);
      if (fBudget === undefined) { showToast("Budget should be a whole-dollar amount, like 250000"); return; }
      var item = {
        id: "n" + Date.now(),
        name: name,
        description: fDesc,
        budget: fBudget,
        ws: document.getElementById("f_ws").value,
        brands: selectedBrands(body),
        status: fStatus,
        owner: document.getElementById("f_owner").value,
        priority: document.getElementById("f_priority").value,
        valueDriver: valueDriver,
        jira: document.getElementById("f_jira").value.trim(),
        start: fStart,
        end: fEnd,
        deps: deps
      };
      state.items.push(item);
      saveState();
      closeModal();
      renderFiltersUI();
      renderAll();
      if (requiresDates(fStatus) && (!fStart || !fEnd)) {
        showToast("Added — but \"" + fStatus + "\" initiatives need dates. See Data check.");
      } else {
        showToast("Initiative added");
      }
    };
    document.getElementById("modalOverlay").classList.add("open");
  }
  function closeModal(){ document.getElementById("modalOverlay").classList.remove("open"); }
  document.getElementById("modalOverlay").addEventListener("click", function(e){
    if (e.target.id === "modalOverlay") closeModal();
  });

  /* ---------------- Work streams view ---------------- */
  // PMs can rename a work stream and fill in its leads; removing one is Admin-only
  // (and only once nothing is left in it). Merging a duplicate into another work
  // stream is Admin-only: its initiatives move across and the target's leads are kept.
  function renderWorkstreams(){
    var wrap = document.getElementById("viewWorkstreams");
    var head = '<thead><tr><th>Work stream</th><th>PM Lead</th><th>Eng Lead</th><th>PMO Lead</th><th>Initiatives</th>' + (isAdmin() ? '<th></th>' : '') + '</tr></thead>';
    function countFor(w){ return state.items.filter(function(it){ return it.ws === w.id; }).length; }
    function missingCell(v){ return v ? escapeHtml(v) : '<span class="missing-lead">Missing</span>'; }

    if (!isPm()) {
      var roRows = state.workstreams.map(function(w){
        return '<tr><td>' + escapeHtml(w.name) + '</td><td>' + missingCell(w.pmLead) + '</td><td>' + missingCell(w.engLead) + '</td><td>' + missingCell(w.pmo) + '</td><td>' + countFor(w) + '</td></tr>';
      }).join("");
      wrap.innerHTML =
        '<p class="view-note">Read-only for stakeholders. PMs can rename work streams and fill in their leads.</p>' +
        '<div class="gantt-wrap" style="overflow-x:auto"><table class="ws-table">' + head + '<tbody>' + roRows + '</tbody></table></div>';
      return;
    }
    var rows = state.workstreams.map(function(w){
      var n = countFor(w);
      var mergeOpts = state.workstreams.filter(function(o){ return o.id !== w.id; }).map(function(o){
        return '<option value="' + o.id + '">' + escapeHtml(o.name) + '</option>';
      }).join("");
      var mergeCtl = mergeOpts
        ? '<select data-merge-target="' + w.id + '" aria-label="Merge ' + escapeAttr(w.name) + ' into"><option value="">Merge into…</option>' + mergeOpts + '</select> ' +
          '<button class="btn btn-sm" data-merge-ws="' + w.id + '">Merge</button> '
        : '';
      return '<tr data-id="' + w.id + '">' +
        '<td><input type="text" data-field="name" value="' + escapeAttr(w.name) + '" aria-label="Work stream name"></td>' +
        '<td><input type="text" data-field="pmLead" value="' + escapeAttr(w.pmLead) + '" placeholder="Missing"></td>' +
        '<td><input type="text" data-field="engLead" value="' + escapeAttr(w.engLead) + '" placeholder="Missing"></td>' +
        '<td><input type="text" data-field="pmo" value="' + escapeAttr(w.pmo) + '" placeholder="Missing"></td>' +
        '<td>' + n + '</td>' +
        (isAdmin() ? '<td>' + mergeCtl + (n ? '<span class="ws-remove-hint" title="Move or delete its initiatives first, or merge it into another work stream">In use</span>' : '<button class="btn btn-sm btn-danger" data-remove-ws="' + w.id + '">Remove</button>') + '</td>' : '') +
      '</tr>';
    }).join("");

    wrap.innerHTML =
      '<p class="view-note">PM Lead, Eng Lead and PMO Lead are reference fields: they don\'t drive permissions or approvals, and can be filled in after a work stream is created. A missing lead shows up in Data check. Any PM can rename a work stream here' +
        (isAdmin() ? '; as an Admin you can also remove an empty one, or merge a duplicate into another work stream (its initiatives move across and the target\'s leads are kept).' : '.') + '</p>' +
      '<div class="gantt-wrap" style="overflow-x:auto"><table class="ws-table">' + head + '<tbody>' + rows + '</tbody></table></div>';

    Array.prototype.forEach.call(wrap.querySelectorAll("input[data-field]"), function(inp){
      inp.onchange = function(){
        var ws = wsById(inp.closest("tr").getAttribute("data-id"));
        if (!ws) return;
        var key = inp.getAttribute("data-field");
        var val = inp.value.trim();
        if (key === "name" && !val) { inp.value = ws.name; showToast("A work stream needs a name"); return; }
        ws[key] = val;
        saveState();
        if (key === "name") renderFiltersUI();
        renderGantt();
        renderBoard();
        showToast(key === "name" ? "Work stream renamed" : "Work stream updated");
      };
    });
    Array.prototype.forEach.call(wrap.querySelectorAll("[data-merge-ws]"), function(btn){
      btn.onclick = function(){
        var src = wsById(btn.getAttribute("data-merge-ws"));
        var sel = wrap.querySelector('[data-merge-target="' + btn.getAttribute("data-merge-ws") + '"]');
        var target = sel && wsById(sel.value);
        if (!src) return;
        if (!target) { showToast("Choose the work stream to merge into"); return; }
        var moving = state.items.filter(function(it){ return it.ws === src.id; });
        if (!confirm("Merge “" + src.name + "” into “" + target.name + "”? " + moving.length + " initiative" + (moving.length === 1 ? "" : "s") +
          " will move across, “" + src.name + "” will be removed, and “" + target.name + "” keeps its leads.")) return;
        moving.forEach(function(it){ it.ws = target.id; });
        state.workstreams = state.workstreams.filter(function(w){ return w.id !== src.id; });
        delete state.filters.ws[src.id];
        delete state.collapsed[src.id];
        saveState();
        renderFiltersUI();
        renderAll();
        showToast("Merged into " + target.name);
      };
    });
    Array.prototype.forEach.call(wrap.querySelectorAll("[data-remove-ws]"), function(btn){
      btn.onclick = function(){
        var ws = wsById(btn.getAttribute("data-remove-ws"));
        if (!ws || !confirm("Remove the work stream “" + ws.name + "”?")) return;
        state.workstreams = state.workstreams.filter(function(w){ return w.id !== ws.id; });
        delete state.filters.ws[ws.id];
        delete state.collapsed[ws.id];
        saveState();
        renderFiltersUI();
        renderAll();
        showToast("Work stream removed");
      };
    });
  }

  /* ---------------- How buckets work (informational) ---------------- */
  function renderAdmin(){
    var wrap = document.getElementById("viewAdmin");
    var now = new Date();
    var lastLbl = quarterLabelFromDate(addMonths(currentQuarterStart(now), -3));
    function box(title, text){
      return '<div class="rule-box" style="max-width:560px"><h4>' + title + '</h4><p style="font-size:12.5px;color:var(--muted);margin:0">' + text + '</p></div>';
    }
    wrap.innerHTML =
      box("Last quarter — " + lastLbl, "Complete initiatives whose end date fell in the previous calendar quarter: what was just delivered. Only Complete initiatives appear here, and they leave the board after that quarter.") +
      box("Now — " + quarterLabelFromDate(now), "The end date falls in the current calendar quarter, or has already passed without the initiative being Complete. Overdue initiatives stay in Now with an overdue flag, so they don't get lost. A Complete initiative stays in Now while its end date is in this quarter, then moves to Last quarter.") +
      box("Next — " + quarterLabelFromDate(addMonths(currentQuarterStart(now), 3)), "End date falls in the calendar quarter right after this one.") +
      box("Later — " + quarterLabelFromDate(addMonths(currentQuarterStart(now), 6)) + " onward", "End date falls two or more calendar quarters out. These initiatives are still prioritized, and may already be in progress — they're just not landing soon.") +
      box("Backlog", "No dates. Only valid while status is Discovery, Not Started or Deferred. Deferred initiatives carry a Deferred tag so they read apart from new ideas; once work moves to In Progress, it needs dates.") +
      box("Cancelled", "Not on the board or the Flight Plan unless you tick Cancelled in the Status filter. Search still finds cancelled initiatives, and changing the status back revives one.") +
      '<p style="font-size:12.5px;color:var(--muted);max-width:560px">This isn\'t a setting — the bucket is always computed straight from each initiative\'s status and end date, so the board can never say something different from the initiative itself. See <strong>Data check</strong> for initiatives whose data doesn\'t line up.</p>';
  }

  /* ---------------- Data check (visible to everyone) ---------------- */
  function renderDataCheck(){
    var wrap = document.getElementById("viewDatacheck");
    var flagged = sortItems(state.items, "name").map(function(it){
      return { item: it, issues: initiativeIssues(it) };
    }).filter(function(row){ return row.issues.length > 0; });
    var wsFlagged = state.workstreams.map(function(w){
      return { ws: w, issues: workstreamIssues(w) };
    }).filter(function(row){ return row.issues.length > 0; });

    var intro = '<p class="view-note">' +
      'Everyone can see this; it\'s read-only for stakeholders. Entries are derived straight from the data and can\'t be dismissed: the only way to clear one is to fix the initiative or work stream. This isn\'t about policing — a date moving because of a blocker is normal — it\'s here so drift is visible rather than silent. Cancelled initiatives never appear.' +
      '</p>';

    if (!flagged.length && !wsFlagged.length){
      wrap.innerHTML = intro + '<div class="col-empty" style="padding:14px 0">No discrepancies right now. Nice.</div>';
      return;
    }
    function issuesHtml(list){
      return list.map(function(msg){ return '<div class="issue-line">⚠ ' + escapeHtml(msg) + '</div>'; }).join("");
    }

    var rows = flagged.map(function(row){
      var it = row.item;
      var ws = wsById(it.ws);
      return '<div class="card-item dc-card" data-goto="' + it.id + '">' +
        '<div class="title">' + escapeHtml(it.name) + '</div>' +
        '<div class="meta">' +
          '<span class="tag ws-pill">' + (ws ? escapeHtml(ws.name) : "—") + '</span>' +
          statusPillHtml(it.status) +
          '<span class="owner">' + ownerIconHtml(it.owner) + it.owner + '</span>' +
        '</div>' +
        issuesHtml(row.issues) +
      '</div>';
    }).join("");
    var wsRows = wsFlagged.map(function(row){
      return '<div class="card-item dc-card" data-goto-ws="1">' +
        '<div class="title">' + escapeHtml(row.ws.name) + '</div>' +
        issuesHtml(row.issues) +
      '</div>';
    }).join("");

    wrap.innerHTML = intro +
      '<div class="dc-wrap">' +
        (flagged.length ? '<div class="section-h">Initiatives (' + flagged.length + ')</div>' + rows : '') +
        (wsFlagged.length ? '<div class="section-h">Work streams (' + wsFlagged.length + ')</div>' + wsRows : '') +
      '</div>';
    Array.prototype.forEach.call(wrap.querySelectorAll("[data-goto]"), function(el){
      el.onclick = function(){ openDetail(el.getAttribute("data-goto")); };
    });
    Array.prototype.forEach.call(wrap.querySelectorAll("[data-goto-ws]"), function(el){
      el.onclick = function(){ setView("workstreams"); };
    });
  }

  // Number of initiatives plus work streams listed in Data check, shown beside the nav entry
  // so drift is visible without opening it.
  function updateDataCheckCount(){
    var el = document.getElementById("dataCheckCount");
    if (!el) return;
    var n = state.items.filter(function(it){ return initiativeIssues(it).length > 0; }).length +
            state.workstreams.filter(function(w){ return workstreamIssues(w).length > 0; }).length;
    el.textContent = n > 0 ? String(n) : "";
  }

  /* ---------------- Export ---------------- */
  // Exports follow the current filter selection: work stream checkboxes start from
  // the work stream filter (all, if none is set), and every other filter plus the
  // search box narrows which initiatives go out.
  function openExportModal(){
    var body = document.getElementById("modalBody");
    var wsFilterOn = anyActive(state.filters.ws);
    var checks = state.workstreams.map(function(w){
      var on = !wsFilterOn || state.filters.ws[w.id];
      return '<label><input type="checkbox" class="exp-ws" value="' + w.id + '"' + (on ? " checked" : "") + '> ' + escapeHtml(w.name) + '</label>';
    }).join("");
    var otherFilters = activeFilterSummary({ skipWs: true });
    var filtersNote = otherFilters.length
      ? 'Also applying your current filters: <strong>' + otherFilters.map(escapeHtml).join("; ") + '</strong>.'
      : 'No other filters are active, so every initiative in the chosen work streams is included (except Cancelled ones).';
    var viewTitle = VIEW_META[state.view].title;

    body.innerHTML =
      '<h2>Export</h2>' +
      '<p class="sub">Work streams below start from your current filter. ' + filtersNote + '</p>' +
      '<div class="export-ws-list">' + checks + '</div>' +
      '<div class="export-count" id="expCount"></div>' +
      '<div class="modal-actions" style="justify-content:flex-start;flex-wrap:wrap">' +
        '<button class="btn" id="expCsv">Download CSV</button>' +
        '<button class="btn" id="expPpt">Download Flight Plan image (16:9)</button>' +
      '</div>' +
      '<div class="export-note">The CSV is a real export of initiative data. The Flight Plan image is sized for a 16:9 slide, with a title, the date and your filters on it, ready to paste into a deck. A generated PowerPoint file is planned for v2.</div>' +
      '<div class="section-h" style="margin-top:20px">Snapshot of this view</div>' +
      '<p class="sub" style="margin-bottom:10px">Downloads <strong>' + viewTitle + '</strong> exactly as it looks right now — filters, sort and collapsed work streams included — as a PDF with today\'s date in the filename.</p>' +
      '<div class="modal-actions" style="justify-content:flex-start;margin-top:0">' +
        '<button class="btn" id="expPdf">Download PDF snapshot</button>' +
      '</div>' +
      '<div class="modal-actions"><button class="btn" id="cancelExport">Close</button></div>';

    function updateCount(){
      var n = exportItems(selectedExportWs()).length;
      document.getElementById("expCount").textContent = n + " initiative" + (n === 1 ? "" : "s") + " will be exported.";
      document.getElementById("expCsv").disabled = !n;
      document.getElementById("expPpt").disabled = !n;
    }
    Array.prototype.forEach.call(body.querySelectorAll(".exp-ws"), function(c){ c.onchange = updateCount; });
    updateCount();

    document.getElementById("cancelExport").onclick = closeModal;
    document.getElementById("expCsv").onclick = function(){ exportCsv(selectedExportWs()); };
    document.getElementById("expPpt").onclick = function(){ exportGanttImage(selectedExportWs()); };
    document.getElementById("expPdf").onclick = function(){
      closeModal();
      exportSnapshotPdf();
    };
    document.getElementById("modalOverlay").classList.add("open");
  }
  function selectedExportWs(){
    return Array.prototype.slice.call(document.querySelectorAll(".exp-ws:checked")).map(function(c){ return c.value; });
  }
  function exportItems(wsIds){
    return sortItems(filteredItems(true).filter(function(it){ return wsIds.indexOf(it.ws) !== -1; }), state.sort);
  }
  function csvCell(v){
    v = String(v == null ? "" : v);
    if (/[",\n]/.test(v)) v = '"' + v.replace(/"/g, '""') + '"';
    return v;
  }
  function exportCsv(wsIds){
    var rows = exportItems(wsIds);
    var header = ["Work Stream","Initiative","Description","Brand","Status","Start Date","End Date","PM Owner","Priority","Value Driver","Budget (USD)","Jira Reference","Dependencies"];
    var lines = [header.map(csvCell).join(",")];
    rows.forEach(function(it){
      var ws = wsById(it.ws);
      var depNames = it.deps.map(function(id){ var d = itemById(id); return d ? d.name : id; }).join("; ");
      lines.push([ws ? ws.name : "", it.name, it.description || "", brandNames(it), it.status, it.start, it.end, it.owner, it.priority, it.valueDriver || "", it.budget != null ? it.budget : "", it.jira || "", depNames].map(csvCell).join(","));
    });
    var blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    downloadBlob(blob, "roadmap-export-" + localIsoDate(new Date()) + ".csv");
    showToast("CSV downloaded");
  }

  // Trims text with an ellipsis until it fits the given pixel width in the current font.
  function fitText(ctx, text, maxW){
    if (ctx.measureText(text).width <= maxW) return text;
    while (text.length > 1 && ctx.measureText(text + "…").width > maxW) text = text.slice(0, -1);
    return text + "…";
  }
  // Canvas version of brandBadgesHtml: same circles, letters and "+N" overflow.
  function drawBrandBadges(ctx, it, x, cy, d){
    var r = d / 2, gap = 4, cx = x + r;
    function circle(fill){ ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill(); }
    if (isAllBrands(it)){
      BRANDS.forEach(function(b, i){
        var a0 = -Math.PI / 2 + i * 2 * Math.PI / BRANDS.length;
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, r, a0, a0 + 2 * Math.PI / BRANDS.length);
        ctx.closePath(); ctx.fillStyle = b.hex; ctx.fill();
      });
      return;
    }
    if (!it.brands.length){
      ctx.beginPath(); ctx.arc(cx, cy, r - 1, 0, Math.PI * 2);
      ctx.strokeStyle = "#6B6559"; ctx.lineWidth = 1.5; ctx.setLineDash([3, 3]); ctx.stroke();
      ctx.setLineDash([]); ctx.lineWidth = 1;
      return;
    }
    var brands = it.brands.map(brandById).filter(Boolean);
    brands.slice(0, BRAND_BADGE_MAX).forEach(function(b){
      circle(b.hex);
      ctx.fillStyle = "#FFFFFF"; ctx.font = "bold " + Math.round(d * 0.42) + "px sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(brandCode(b), cx, cy + 1);
      ctx.textAlign = "start"; ctx.textBaseline = "alphabetic";
      cx += d + gap;
    });
    if (brands.length > BRAND_BADGE_MAX){
      ctx.fillStyle = "#6B6559"; ctx.font = "bold " + Math.round(d * 0.5) + "px sans-serif";
      ctx.textBaseline = "middle";
      ctx.fillText("+" + (brands.length - BRAND_BADGE_MAX), cx - r, cy + 1);
      ctx.textBaseline = "alphabetic";
    }
  }

  // A 1920×1080 image (16:9) so it drops straight onto a slide. Rows shrink to fit
  // the height rather than running off the bottom.
  function exportGanttImage(wsIds){
    var rows = state.workstreams.filter(function(w){ return wsIds.indexOf(w.id) !== -1; });
    // Same rule as the on-screen Flight Plan: Complete initiatives entirely outside the
    // timeline range are left out; other out-of-range ones get an edge arrow, not a bar.
    var inScope = exportItems(wsIds).filter(hasDates).filter(function(it){
      return !(it.status === "Complete" && outsideRange(it));
    });
    var itemsByWs = {};
    var rowCount = 0;
    rows.forEach(function(w){
      var its = inScope.filter(function(it){ return it.ws === w.id; });
      itemsByWs[w.id] = its;
      rowCount += Math.max(1, its.length) + 1;
    });

    var W = 1920, H = 1080, pad = 48, headH = 150, leftColW = 550, brandX = 428;
    var chartTop = headH, chartBottom = H - pad;
    var rowH = Math.min(40, Math.max(14, (chartBottom - chartTop - 10) / Math.max(1, rowCount)));
    var font = Math.max(10, Math.min(20, rowH * 0.5));
    var canvas = document.createElement("canvas");
    canvas.width = W; canvas.height = H;
    var ctx = canvas.getContext("2d");
    ctx.fillStyle = "#FFFFFF"; ctx.fillRect(0,0,W,H);

    var now = new Date();
    ctx.fillStyle = "#14181F";
    ctx.font = "bold 40px sans-serif";
    ctx.fillText("Watch Tower — Flight Plan", pad, pad + 30);
    ctx.font = "20px sans-serif";
    ctx.fillStyle = "#6B6559";
    var filterParts = activeFilterSummary({ skipWs: true });
    var subtitle = now.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) + "   ·   " +
      rows.map(function(w){ return w.name; }).join(", ") +
      (filterParts.length ? "   ·   " + filterParts.join("; ") : "");
    ctx.fillText(subtitle.length > 150 ? subtitle.slice(0, 149) + "…" : subtitle, pad, pad + 66);

    var chartLeft = leftColW, chartWidth = W - chartLeft - pad;
    ctx.fillStyle = "#6B6559"; ctx.font = "bold 18px sans-serif";
    ctx.fillText("Brand", brandX, chartTop-14);
    for (var q=0; q<QUARTERS.length; q++){
      var qx = chartLeft + (chartWidth/QUARTERS.length)*q;
      ctx.strokeStyle = "#DEDACD"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(qx, chartTop-8); ctx.lineTo(qx, chartBottom); ctx.stroke();
      ctx.fillStyle = "#6B6559"; ctx.font = "bold 18px sans-serif";
      ctx.fillText(QUARTERS[q], qx+6, chartTop-14);
    }
    var todayPct = ((now - Q_START) / 86400000) / TOTAL_DAYS;
    if (todayPct >= 0 && todayPct <= 1){
      var tx = chartLeft + todayPct * chartWidth;
      ctx.strokeStyle = "#B5502E"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(tx, chartTop-8); ctx.lineTo(tx, chartBottom); ctx.stroke();
      ctx.lineWidth = 1;
    }

    var y = chartTop;
    rows.forEach(function(w){
      ctx.fillStyle = "#14181F"; ctx.font = "bold " + (font + 2) + "px sans-serif";
      ctx.fillText(w.name, pad, y + rowH * 0.7);
      y += rowH;
      var its = itemsByWs[w.id];
      if (!its.length){
        ctx.fillStyle = "#9A9384"; ctx.font = font + "px sans-serif";
        ctx.fillText("No initiatives in view", pad + 16, y + rowH * 0.7);
        y += rowH;
      }
      its.forEach(function(it){
        ctx.fillStyle = "#14181F"; ctx.font = font + "px sans-serif";
        ctx.fillText(fitText(ctx, it.name, brandX - (pad + 16) - 12), pad + 16, y + rowH * 0.7);
        drawBrandBadges(ctx, it, brandX, y + rowH / 2, Math.min(26, rowH * 0.7));

        if (outsideRange(it)){
          var before = dateToOffset(it.end) < 0;
          ctx.fillStyle = "#6B6559"; ctx.font = Math.round(font * 0.9) + "px sans-serif";
          ctx.textAlign = before ? "start" : "end";
          ctx.fillText(before ? "◂ End date before this range" : "Starts after this range ▸",
            before ? chartLeft + 8 : chartLeft + chartWidth - 8, y + rowH * 0.7);
          ctx.textAlign = "start";
          y += rowH;
          return;
        }

        var s = Math.max(0, dateToOffset(it.start));
        var en = Math.min(TOTAL_DAYS, dateToOffset(it.end));
        var bx = chartLeft + (s/TOTAL_DAYS)*chartWidth;
        var bw = Math.max(8, ((en-s)/TOTAL_DAYS)*chartWidth);
        ctx.fillStyle = STATUS_COLOR_HEX[it.status] || "#9A9384";
        roundRect(ctx, bx, y + rowH * 0.15, bw, rowH * 0.7, 4);
        ctx.fill();
        y += rowH;
      });
    });

    canvas.toBlob(function(blob){
      if (!blob) { showToast("Couldn't generate the image"); return; }
      downloadBlob(blob, "roadmap-flight-plan-" + localIsoDate(now) + ".png");
      showToast("Flight Plan image downloaded");
    });
  }
  function roundRect(ctx, x, y, w, h, r){
    ctx.beginPath();
    ctx.moveTo(x+r, y);
    ctx.arcTo(x+w, y, x+w, y+h, r);
    ctx.arcTo(x+w, y+h, x, y+h, r);
    ctx.arcTo(x, y+h, x, y, r);
    ctx.arcTo(x, y, x+w, y, r);
    ctx.closePath();
  }
  function downloadBlob(blob, filename){
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url; a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function(){ URL.revokeObjectURL(url); }, 1000);
  }

  /* ---------------- Snapshot export (PDF) ---------------- */
  // html2canvas + jsPDF are only needed here, so they're loaded on first use
  // rather than on every page load.
  var PDF_LIBS = [
    "https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js",
    "https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js"
  ];
  var pdfLibsPromise = null;
  function loadScript(src){
    return new Promise(function(resolve, reject){
      var s = document.createElement("script");
      s.src = src;
      s.onload = resolve;
      s.onerror = function(){ reject(new Error("Couldn't load " + src)); };
      document.head.appendChild(s);
    });
  }
  function loadPdfLibs(){
    if (!pdfLibsPromise) {
      pdfLibsPromise = PDF_LIBS.reduce(function(p, src){ return p.then(function(){ return loadScript(src); }); }, Promise.resolve())
        .catch(function(err){ pdfLibsPromise = null; throw err; });
    }
    return pdfLibsPromise;
  }

  var SNAPSHOT_TARGET = { gantt: "viewGantt", board: "viewBoard", workstreams: "viewWorkstreams", datacheck: "viewDatacheck", admin: "viewAdmin" };

  function localIsoDate(d){
    var m = d.getMonth() + 1, day = d.getDate();
    return d.getFullYear() + "-" + (m < 10 ? "0" : "") + m + "-" + (day < 10 ? "0" : "") + day;
  }

  function exportSnapshotPdf(){
    var view = state.view;
    var target = document.getElementById(SNAPSHOT_TARGET[view]);
    showToast("Preparing PDF…");
    loadPdfLibs().then(function(){
      // The Flight Plan scrolls sideways; widen the capture to the full grid so
      // later quarters aren't cut off.
      var fullWidth = target.scrollWidth;
      var grid = view === "gantt" ? document.getElementById("ganttGrid") : null;
      if (grid) fullWidth = Math.max(fullWidth, grid.scrollWidth);
      return window.html2canvas(target, {
        scale: 2,
        backgroundColor: "#F1EFE8",
        width: fullWidth,
        windowWidth: Math.max(document.documentElement.clientWidth, fullWidth + 300),
        onclone: function(doc){
          // Exports always use the Original look, whatever theme is on screen.
          doc.documentElement.setAttribute("data-theme", THEMES[0].id);
          Array.prototype.forEach.call(doc.querySelectorAll(".g-today-label"), function(el){
            el.textContent = THEMES[0].todayWord + " " + el.getAttribute("data-date");
          });
          var t = doc.getElementById(SNAPSHOT_TARGET[view]);
          t.style.width = fullWidth + "px";
          Array.prototype.forEach.call(t.querySelectorAll(".gantt-scroll, .gantt-wrap"), function(el){ el.style.overflow = "visible"; });
        }
      });
    }).then(function(canvas){
      var jsPDF = window.jspdf.jsPDF;
      var pdf = new jsPDF({ orientation: "landscape", unit: "pt", format: "letter" });
      var pageW = pdf.internal.pageSize.getWidth(), pageH = pdf.internal.pageSize.getHeight();
      var margin = 30;
      var now = new Date();

      var filterParts = (view === "gantt" || view === "board") ? activeFilterSummary() : [];
      var meta = "Snapshot " + now.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) +
        "  ·  Viewing as " + ROLE_LABELS[state.role] +
        ((view === "gantt" || view === "board") ? "  ·  " + (filterParts.length ? "Filters: " + filterParts.join("; ") : "No filters applied") : "");

      function header(){
        pdf.setFont("helvetica", "bold"); pdf.setFontSize(15); pdf.setTextColor(20, 24, 31);
        pdf.text("Watch Tower — " + VIEW_META[view].title, margin, margin + 8);
        pdf.setFont("helvetica", "normal"); pdf.setFontSize(9); pdf.setTextColor(107, 101, 89);
        var lines = pdf.splitTextToSize(meta, pageW - margin * 2);
        pdf.text(lines, margin, margin + 24);
        return margin + 24 + lines.length * 11 + 6;
      }

      // Scale the capture to page width; if it's taller than a page, slice it
      // into page-sized strips so nothing is shrunk into illegibility.
      var imgW = pageW - margin * 2;
      var pxPerPt = canvas.width / imgW;
      var offsetPx = 0, first = true;
      while (offsetPx < canvas.height){
        if (!first) pdf.addPage();
        var top = header();
        var availPt = pageH - top - margin;
        var slicePx = Math.min(canvas.height - offsetPx, Math.floor(availPt * pxPerPt));
        var slice = document.createElement("canvas");
        slice.width = canvas.width; slice.height = slicePx;
        slice.getContext("2d").drawImage(canvas, 0, offsetPx, canvas.width, slicePx, 0, 0, canvas.width, slicePx);
        pdf.addImage(slice.toDataURL("image/png"), "PNG", margin, top, imgW, slicePx / pxPerPt);
        offsetPx += slicePx;
        first = false;
      }

      pdf.save("roadmap-" + VIEW_META[view].title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + "-" + localIsoDate(now) + ".pdf");
      showToast("PDF snapshot downloaded");
    }).catch(function(err){
      console.error(err);
      showToast("Couldn't create the PDF — check your connection and try again");
    });
  }

  /* ---------------- Nav ---------------- */
  var VIEW_META = {
    gantt: { title: "Flight Plan", desc: "Initiatives by start and end date, grouped by work stream." },
    board: { title: "Now / Next / Later", desc: "Initiatives grouped by when they end." },
    workstreams: { title: "Work streams", desc: "Leads for each work stream, for reference. No approval needed to add one." },
    datacheck: { title: "Data check", desc: "Initiatives and work streams whose data doesn't add up." },
    admin: { title: "How buckets work", desc: "The board's buckets are always computed, never a separate setting." }
  };

  function setView(view){
    state.view = view;
    Array.prototype.forEach.call(document.querySelectorAll(".nav-btn"), function(btn){
      btn.classList.toggle("active", btn.getAttribute("data-view") === (view === "admin" ? "board" : view));
    });
    document.getElementById("bucketsLink").style.display = view === "board" ? "" : "none";
    document.getElementById("bucketsBack").style.display = view === "admin" ? "" : "none";
    document.getElementById("viewGantt").style.display = view === "gantt" ? "" : "none";
    document.getElementById("viewBoard").style.display = view === "board" ? "" : "none";
    document.getElementById("viewWorkstreams").style.display = view === "workstreams" ? "" : "none";
    document.getElementById("viewDatacheck").style.display = view === "datacheck" ? "" : "none";
    document.getElementById("viewAdmin").style.display = view === "admin" ? "" : "none";
    document.getElementById("filterBar").style.display = (view === "gantt" || view === "board") ? "" : "none";
    document.getElementById("rangeBar").style.display = (view === "gantt") ? "" : "none";
    document.getElementById("viewTitle").textContent = VIEW_META[view].title;
    document.getElementById("viewDesc").textContent = VIEW_META[view].desc;
    if (view === "workstreams") renderWorkstreams();
    if (view === "datacheck") renderDataCheck();
    if (view === "admin") renderAdmin();
    document.getElementById("rail").classList.remove("open");
  }

  Array.prototype.forEach.call(document.querySelectorAll(".nav-btn"), function(btn){
    btn.onclick = function(){ setView(btn.getAttribute("data-view")); };
  });

  /* ---------------- Profile (icon and "Only mine") ---------------- */
  // There is no sign-in in the demo, so the profile says who "I" am among the PM owners and lets
  // each person pick an icon. Both are remembered in this browser, separately from the roadmap data.
  var PROFILE_KEY = "roadmapProfile";
  var profile = { me: OWNERS[0], icons: {} };
  profile.icons[OWNERS[0]] = ANIMALS[0].id;
  try {
    var savedProfile = JSON.parse(localStorage.getItem(PROFILE_KEY));
    if (savedProfile && OWNERS.indexOf(savedProfile.me) !== -1 && savedProfile.icons) profile = savedProfile;
  } catch(e) {}
  function saveProfile(){ try { localStorage.setItem(PROFILE_KEY, JSON.stringify(profile)); } catch(e) {} }
  function animalById(id){ return ANIMALS.filter(function(a){ return a.id === id; })[0]; }
  // Empty when the person hasn't picked an icon. The wrapper carries the name as a tooltip, so the
  // text of the surrounding element is unchanged.
  function ownerIconHtml(owner, cls){
    var a = animalById(profile.icons[owner]);
    return a ? '<span class="owner-icon ' + (cls || "") + '" title="' + escapeAttr(a.label) + '">' + a.svg + '</span>' : "";
  }
  function refreshOwnerViews(){
    renderGantt();
    renderBoard();
    if (state.view === "datacheck") renderDataCheck();
    if (panelState.id && document.getElementById("overlay").classList.contains("open") && !panelState.editing) renderDetailPanel();
  }
  var profileBtn = document.getElementById("profileBtn"), profileBtnFilter = document.getElementById("profileBtnFilter"), profilePop = document.getElementById("profilePop");
  function renderProfile(){
    var a = animalById(profile.icons[profile.me]);
    profileBtn.innerHTML = (a ? a.svg : '<span class="avatar-initials">' + escapeHtml(profile.me.split(" ").map(function(p){ return p.charAt(0); }).join("")) + '</span>') +
      '<span class="pc-name">' + escapeHtml(shortName(profile.me)) + '</span>';
    profileBtn.title = "Your profile: " + profile.me;
    profileBtnFilter.innerHTML = a ? a.svg : '<span class="avatar-initials">' + escapeHtml(profile.me.split(" ").map(function(p){ return p.charAt(0); }).join("")) + '</span>';
    profileBtnFilter.title = "Your profile: " + profile.me;
    profilePop.innerHTML =
      '<div class="pp-row"><label for="ppMe">I am</label><select id="ppMe">' +
        OWNERS.map(function(o){ return '<option value="' + escapeAttr(o) + '"' + (o === profile.me ? " selected" : "") + '>' + escapeHtml(o) + '</option>'; }).join("") +
      '</select></div>' +
      '<div class="pp-label">Icon for ' + escapeHtml(profile.me) + '</div>' +
      '<div class="pp-grid">' +
        [{ id: "", label: "None", svg: "" }].concat(ANIMALS).map(function(an){
          var on = (profile.icons[profile.me] || "") === an.id;
          return '<button type="button" class="pp-icon' + (on ? " on" : "") + '" data-animal="' + an.id + '" aria-pressed="' + on + '">' + (an.svg || '<span class="pp-none">–</span>') + '<span>' + an.label + '</span></button>';
        }).join("") +
      '</div>' +
      '<p class="pp-note">Your icon shows beside your name wherever you are the PM owner. Saved in this browser.</p>';
    document.getElementById("ppMe").onchange = function(e){
      profile.me = e.target.value;
      saveProfile();
      renderProfile();
      if (onlyMine) { renderGantt(); renderBoard(); }
    };
    Array.prototype.forEach.call(profilePop.querySelectorAll(".pp-icon"), function(btn){
      btn.onclick = function(){
        var id = btn.getAttribute("data-animal");
        if (id) profile.icons[profile.me] = id; else delete profile.icons[profile.me];
        saveProfile();
        renderProfile();
        refreshOwnerViews();
      };
    });
  }
  // One popover serves both buttons (the top bar chip and the one beside Only mine); it opens
  // under whichever was clicked.
  function openProfilePop(btn){
    var open = profilePop.hasAttribute("hidden") || profilePop.getAttribute("data-for") !== btn.id;
    closeProfilePop();
    if (!open) return;
    profilePop.removeAttribute("hidden");
    profilePop.setAttribute("data-for", btn.id);
    placeProfilePop();
    btn.setAttribute("aria-expanded", "true");
  }
  // Keep the popover under its button when the page scrolls or resizes.
  function placeProfilePop(){
    var btn = document.getElementById(profilePop.getAttribute("data-for"));
    if (!btn || profilePop.hasAttribute("hidden")) return;
    var r = btn.getBoundingClientRect(), w = profilePop.offsetWidth;
    profilePop.style.top = (r.bottom + 6) + "px";
    profilePop.style.left = Math.max(8, Math.min(r.left, window.innerWidth - w - 8)) + "px";
  }
  profileBtn.onclick = function(e){ e.stopPropagation(); openProfilePop(profileBtn); };
  profileBtnFilter.onclick = function(e){ e.stopPropagation(); openProfilePop(profileBtnFilter); };
  profilePop.onclick = function(e){ e.stopPropagation(); };
  function closeProfilePop(){
    profilePop.setAttribute("hidden", "");
    profileBtn.setAttribute("aria-expanded", "false");
    profileBtnFilter.setAttribute("aria-expanded", "false");
  }
  window.addEventListener("resize", placeProfilePop);
  window.addEventListener("scroll", placeProfilePop, true);
  document.addEventListener("click", closeProfilePop);
  document.addEventListener("keydown", function(e){ if (e.key === "Escape") closeProfilePop(); });
  document.getElementById("onlyMine").onchange = function(e){
    onlyMine = e.target.checked;
    renderGantt();
    renderBoard();
  };
  renderProfile();

  /* ---------------- Theme ---------------- */
  // Only the look changes: colours, type, shape and the word on the today flag. The choice is
  // remembered in this browser, separately from the roadmap data.
  var THEME_KEY = "roadmapTheme";
  function themeById(id){ return THEMES.filter(function(t){ return t.id === id; })[0] || THEMES[0]; }
  function currentTheme(){ return themeById(document.documentElement.getAttribute("data-theme")); }
  function applyTheme(id){
    var t = themeById(id);
    document.documentElement.setAttribute("data-theme", t.id);
    document.getElementById("themeSelect").value = t.id;
    try { localStorage.setItem(THEME_KEY, t.id); } catch(e) {}
  }
  (function initTheme(){
    var sel = document.getElementById("themeSelect");
    sel.innerHTML = THEMES.map(function(t){ return '<option value="' + t.id + '">' + t.label + '</option>'; }).join("");
    var saved = null;
    try { saved = localStorage.getItem(THEME_KEY); } catch(e) {}
    applyTheme(saved);
    sel.onchange = function(){ applyTheme(sel.value); renderGantt(); };
  })();

  /* ---------------- View as (role) ---------------- */
  // Demo-only switch. In the real build the role comes from SharePoint list
  // permissions; here it just changes what the UI offers.
  var ROLE_LABELS = { pm: "PM", stakeholder: "stakeholder", admin: "Admin" };
  function isPm(){ return state.role !== "stakeholder"; }
  function isAdmin(){ return state.role === "admin"; }

  function applyRole(){
    document.body.classList.toggle("role-stakeholder", !isPm());
    Array.prototype.forEach.call(document.querySelectorAll("#roleSeg button"), function(b){
      var on = b.getAttribute("data-role") === state.role;
      b.classList.toggle("active", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
    document.getElementById("roleHint").textContent = isAdmin()
      ? "Everything a PM can do, plus deleting initiatives and comments and removing work streams."
      : isPm() ? "Full edit rights on every initiative." : "View and comment only — no editing.";
  }
  function setRole(role){
    state.role = role;
    saveState();
    applyRole();
    if (!isPm() && document.getElementById("modalOverlay").classList.contains("open") && document.getElementById("f_name")) closeModal();
    if (panelState.id && document.getElementById("overlay").classList.contains("open")) {
      panelState.editing = false;
      renderDetailPanel();
    }
    if (state.view === "workstreams") renderWorkstreams();
    showToast("Viewing as " + ROLE_LABELS[role]);
  }
  Array.prototype.forEach.call(document.querySelectorAll("#roleSeg button"), function(b){
    b.onclick = function(){ if (b.getAttribute("data-role") !== state.role) setRole(b.getAttribute("data-role")); };
  });

  // Phone layout: the filter dropdowns sit behind a Filters button that shows how many are active.
  var filterBarEl = document.getElementById("filterBar");
  var filtersToggle = document.getElementById("filtersToggle");
  function updateFiltersToggle(){
    var active = Object.keys(state.filters).filter(function(k){ return anyActive(state.filters[k]); }).length + (onlyMine ? 1 : 0);
    filtersToggle.textContent = active ? "Filters (" + active + ")" : "Filters";
  }
  filtersToggle.onclick = function(){
    var open = filterBarEl.classList.toggle("filters-open");
    filtersToggle.setAttribute("aria-expanded", open ? "true" : "false");
  };
  filterBarEl.addEventListener("change", updateFiltersToggle);
  document.getElementById("clearFilters").addEventListener("click", updateFiltersToggle);

  document.getElementById("bucketsLink").onclick = function(){ setView("admin"); };
  document.getElementById("bucketsBack").onclick = function(){ setView("board"); };
  document.getElementById("collapseAll").onclick = function(){ setAllCollapsed(true); };
  document.getElementById("expandAll").onclick = function(){ setAllCollapsed(false); };

  document.getElementById("newItemBtn").onclick = openNewItemModal;
  document.getElementById("exportBtn").onclick = openExportModal;
  document.getElementById("resetBtn").onclick = function(){
    if (confirm("Reset the demo back to the original sample data? Your local edits will be lost.")) resetState();
  };
  document.getElementById("railToggle").onclick = function(){
    document.getElementById("rail").classList.toggle("open");
  };

  function renderAll(){
    updateDataCheckCount();
    renderGantt();
    renderBoard();
    if (state.view === "workstreams") renderWorkstreams();
    if (state.view === "datacheck") renderDataCheck();
    if (state.view === "admin") renderAdmin();
  }

  loadState();
  applyRole();
  renderFiltersUI();
  renderAll();
})();
