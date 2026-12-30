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
  var STORAGE_KEY = "watchTowerPilotV1";
  var OLD_STORAGE_KEYS = [];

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

  var lastSaved = {};
  function loadState(){
    if (pilot) {
      state.items = pilot.items;
      BRANDS = pilot.brands;
      state.workstreams = pilot.streams;
      OWNERS = pilot.owners.slice();

      state.comments = {};
      state.role = pilot.role;
      state.items.forEach(function(item){ lastSaved[item.id] = JSON.stringify(item); });
      rebuildTimelineRange();
      return;
    }
    OLD_STORAGE_KEYS.forEach(function(k){ try { localStorage.removeItem(k); } catch(e) {} });
    var raw = null;
    try { raw = localStorage.getItem(STORAGE_KEY); } catch(e) {}
    if (raw) {
      try {
        var parsed = JSON.parse(raw);
        state.items = parsed.items || SEED.map(cloneItem);
        // Saved data from before approvals: tentative, in the month the initiative ends (or this month).
        state.items.forEach(function(it){
          if (!it.approvalMonth) { it.approved = false; it.approvalMonth = it.end ? it.end.slice(0, 7) : monthKey(new Date()); }
        });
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

  var pendingItem = null;
  function saveState(){
    if (pilot) {
      updateDataCheckCount();
      state.items.forEach(function(item){
        var snapshot = JSON.stringify(item);
        if (lastSaved[item.id] === snapshot) return;
        if (pendingItem) return;
        pendingItem = { id:item.id, snapshot:snapshot };
        document.body.inert = true;
        document.body.style.visibility = "hidden";
        notice.textContent = "Saving to SharePoint…";
        notice.style.visibility = "visible";
        notice.style.display = "block";
        parent.postMessage({kind:"watch-save",item:item}, "*");
      });
      return;
    }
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
    if (pendingItem) return;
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
  function calendarDate(value){
    var parts = value.split("-").map(Number);
    return new Date(parts[0], parts[1]-1, parts[2]);
  }

  function todayQuarterIndex(){ return quarterIndex(new Date()); }
  function hasDates(it){ return !!(it.start && it.end); }
  // Backlog is for plans nobody has committed to or started: Deferred (approved or not), or
  // Discovery / Not Started that isn't approved yet. Backlog never shows on the Flight Plan.
  function isBacklog(it){
    return it.status === "Deferred" || (!it.approved && (it.status === "Discovery" || it.status === "Not Started"));
  }
  function onFlightPlan(it){ return hasDates(it) && !isBacklog(it); }

  // The board bucket, derived from status and end date only. Complete initiatives
  // stay in Now for their quarter, move to Last quarter for one quarter, then
  // leave the board (null).
  function computeBucket(item){
    if (isBacklog(item) || !item.end) return "Backlog";
    var endQ = quarterIndex(calendarDate(item.end));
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
    return item.end < localIsoDate(new Date());
  }

  function requiresDates(status){
    return DATES_REQUIRED_FROM.indexOf(status) !== -1;
  }
  // Both dates are needed once work has started or the initiative is approved; until then only a
  // tentative start date is. Deferred and Cancelled never need an end date.
  function needsDates(it){
    return it.status !== "Deferred" && it.status !== "Cancelled" && (requiresDates(it.status) || !!it.approved);
  }

  function dateIssues(item){
    var issues = [];
    var hasStart = !!item.start, hasEnd = !!item.end;
    if (needsDates(item) && (!hasStart || !hasEnd)) {
      issues.push((requiresDates(item.status) ? "Status is \"" + item.status + "\"" : "Approved") + " but " + (!hasStart && !hasEnd ? "has no start or end date" : !hasStart ? "has no start date" : "has no end date") + ".");
    } else if (!hasStart && item.status !== "Cancelled") {
      issues.push("No start date: every initiative needs a tentative start date.");
    }
    if (hasStart && hasEnd && item.end < item.start) {
      issues.push("End date is before the start date.");
    }
    if (item.status === "Not Started" && hasStart && item.start < localIsoDate(new Date())) {
      issues.push("Status is \"Not Started\" but the start date has already passed.");
    }
    if (item.status === "In Progress" && hasStart && item.start > localIsoDate(new Date())) {
      issues.push("Status is \"In Progress\" but the start date is still in the future.");
    }
    if (item.status === "Complete" && hasEnd && item.end > localIsoDate(new Date())) {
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
    if (!item.approved && requiresDates(item.status)) issues.push("Work has started (\"" + item.status + "\") but the initiative isn't approved yet. It still needs PMO approval.");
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
        renderApprovals();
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
      renderApprovals();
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
    renderApprovals();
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
    renderApprovals();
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
    var d = calendarDate(dateStr);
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

    // Only initiatives with both dates that aren't in Backlog are drawn.
    // Complete initiatives entirely outside the timeline range drop off the Flight Plan
    // altogether; other out-of-range ones keep their row with an edge arrow instead of a bar.
    var items = visibleItems().filter(onFlightPlan).filter(function(it){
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
    return calendarDate(dateStr).toLocaleDateString("en-US", { month: "short", year: "numeric" });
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
    // A Backlog initiative shows its tentative start; it isn't flagged for dates that have passed.
    if (isBacklog(it)) return it.status + (it.start ? ", tentative start " + dueDateText(it.start) : ', <b class="od">no start date</b>');
    if (!it.end) {
      // Without an end date it can't be placed; one that needs dates gets flagged.
      if (!needsDates(it)) return it.status;
      return it.status + ', <b class="od">' + (it.start ? "no end date" : "no dates") + '</b>';
    }
    if (it.status === "Complete") {
      return it.end <= localIsoDate(new Date()) ? "Completed " + dueDateText(it.end) : "Complete, due by " + dueDateText(it.end);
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
      {key:"Backlog", desc:"Not approved and not started (Discovery or Not Started), or Deferred. Never on the Flight Plan."}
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

  /* ---------------- Approvals ---------------- */
  // Every initiative has an approval month, tentative until a PMO approves it. Approving locks both
  // the status and the month; only an Admin can unlock (back to tentative, with a month chosen).
  var MONTH_NAMES = ["January","February","March","April","May","June","July","August","September","October","November","December"];
  function monthKey(d){ var m = d.getMonth() + 1; return d.getFullYear() + "-" + (m < 10 ? "0" : "") + m; }
  function addMonthKey(k, n){ var a = k.split("-"); return monthKey(new Date(parseInt(a[0], 10), parseInt(a[1], 10) - 1 + n, 1)); }
  function monthLabel(k){ var a = k.split("-"); return MONTH_NAMES[parseInt(a[1], 10) - 1] + " " + a[0]; }
  function monthShort(k){ var a = k.split("-"); return MONTH_NAMES[parseInt(a[1], 10) - 1].slice(0, 3) + " " + a[0]; }
  // A month dropdown: six months back to three years ahead, plus the current value if it falls outside.
  function monthSelectHtml(id, value){
    var cur = monthKey(new Date()), keys = [];
    for (var i = -6; i <= 36; i++) keys.push(addMonthKey(cur, i));
    if (value && keys.indexOf(value) === -1) { keys.push(value); keys.sort(); }
    return '<select id="' + id + '">' + (value ? '' : '<option value="" selected disabled>Choose a month…</option>') +
      keys.map(function(k){ return '<option value="' + k + '"' + (k === value ? " selected" : "") + '>' + monthLabel(k) + '</option>'; }).join("") + '</select>';
  }

  // Earlier, this month, next month, the month after, and Later; each month column holds one month.
  function approvalColumns(){
    var cur = monthKey(new Date()), cols = [
      { key: "earlier", title: "Earlier", single: false, desc: "Approval months before " + monthLabel(cur) + ".", has: function(k){ return k < cur; } }
    ];
    [0, 1, 2].forEach(function(n){
      var k = addMonthKey(cur, n);
      cols.push({ key: k, title: monthLabel(k), single: true, month: k, current: n === 0, desc: n === 0 ? "This month." : "", has: function(x){ return x === k; } });
    });
    var last = addMonthKey(cur, 2);
    cols.push({ key: "later", title: "Later", single: false, desc: "Approval months after " + monthLabel(last) + ".", has: function(k){ return k > last; } });
    return cols;
  }

  function approvalCardHtml(it, showMonth){
    var ws = wsById(it.ws);
    var drag = isPm() && !it.approved;
    return '<div class="card-item bcard st-' + it.status.toLowerCase().replace(/\s+/g, "-") + (it.status === "Cancelled" ? " cancelled" : "") + (it.approved ? " approved" : "") +
        '" data-id="' + escapeAttr(it.id) + '" data-search="' + escapeAttr((it.name + " " + monthLabel(it.approvalMonth) + " " + monthShort(it.approvalMonth) + " " + it.approvalMonth).toLowerCase()) + '"' + (drag ? ' draggable="true"' : '') + '>' +
      '<div class="title-row"><div class="title">' + (it.approved ? '<span class="lock" title="Approved and locked" aria-label="Approved and locked">🔒</span> ' : '') + escapeHtml(it.name) + '</div>' +
        '<div class="card-brands">' + brandBadgesHtml(it) + '</div></div>' +
      '<div class="b-status">' + escapeHtml(ws ? ws.name : "") + (showMonth ? ' · ' + monthShort(it.approvalMonth) : '') + '</div>' +
      '<div class="b-meta">' + priorityHtml(it.priority) + '<span class="owner">' + ownerIconHtml(it.owner) + escapeHtml(shortName(it.owner)) + '</span></div>' +
    '</div>';
  }

  // The Later column can hold a lot, so it has its own search by initiative name or month. It hides
  // cards in place rather than redrawing, so typing keeps focus; the count shows how many match.
  var laterQuery = "";
  function applyLaterSearch(col){
    var q = laterQuery.trim().toLowerCase(), shown = 0;
    Array.prototype.forEach.call(col.querySelectorAll(".card-item"), function(card){
      var show = !q || card.getAttribute("data-search").indexOf(q) !== -1;
      card.style.display = show ? "" : "none";
      if (show) shown++;
    });
    Array.prototype.forEach.call(col.querySelectorAll(".ws-grp"), function(g){
      var n = Array.prototype.filter.call(g.querySelectorAll(".card-item"), function(c){ return c.style.display !== "none"; }).length;
      g.style.display = n ? "" : "none";
      g.querySelector(".wn").textContent = n;
    });
    col.querySelector(".count").textContent = q ? shown + " of " + col.querySelectorAll(".card-item").length : col.querySelectorAll(".card-item").length;
    var empty = col.querySelector(".col-none");
    if (q && !shown && col.querySelectorAll(".card-item").length) {
      if (!empty) { empty = document.createElement("div"); empty.className = "col-empty col-none"; empty.textContent = "No match."; col.querySelector(".col-body").appendChild(empty); }
    } else if (empty) empty.remove();
  }

  function renderApprovals(){
    var wrap = document.getElementById("approvalsGrid");
    if (!wrap) return;
    wrap.innerHTML = "";
    var items = visibleItems();
    approvalColumns().forEach(function(c){
      var colItems = sortItems(items.filter(function(it){ return c.has(it.approvalMonth); }), state.sort);
      if (!c.single) colItems.sort(function(a, b){ return a.approvalMonth < b.approvalMonth ? -1 : a.approvalMonth > b.approvalMonth ? 1 : 0; });
      var tentative = colItems.filter(function(it){ return !it.approved; });
      var col = document.createElement("div");
      col.className = "col" + (c.current ? " col-now" : "");
      col.setAttribute("data-col", c.key);
      var head = document.createElement("div");
      head.className = "col-head";
      head.innerHTML = "<h3>" + escapeHtml(c.title) + "</h3>" +
        (c.desc ? '<span class="info" tabindex="0" role="img" title="' + escapeAttr(c.desc) + '" aria-label="' + escapeAttr(c.desc) + '">i</span>' : "") +
        "<span class='count'>" + colItems.length + "</span>";
      col.appendChild(head);
      if (c.key === "later") {
        var bar = document.createElement("div");
        bar.className = "col-action";
        bar.innerHTML = '<input type="search" class="col-search" placeholder="Search name or month…" aria-label="Search the Later column by initiative name or month" value="' + escapeAttr(laterQuery) + '">';
        bar.querySelector("input").oninput = function(e){ laterQuery = e.target.value; applyLaterSearch(col); };
        col.appendChild(bar);
      }
      var body = document.createElement("div");
      body.className = "col-body";
      if (!colItems.length) body.innerHTML = '<div class="col-empty">Nothing here right now.</div>';
      [{ label: "Approved", list: colItems.filter(function(it){ return it.approved; }) }, { label: "Tentative", list: tentative }].forEach(function(g){
        if (!g.list.length) return;
        var grp = document.createElement("div");
        grp.className = "ws-grp";
        grp.innerHTML = '<div class="ws-head"><span>' + g.label + '</span><span class="wn">' + g.list.length + '</span></div><div class="cards">' + g.list.map(function(it){ return approvalCardHtml(it, !c.single); }).join("") + '</div>';
        Array.prototype.forEach.call(grp.querySelectorAll(".card-item"), function(card, idx){
          card.onclick = function(){ openDetail(g.list[idx].id); };
          card.ondragstart = function(e){ e.dataTransfer.setData("text/plain", g.list[idx].id); e.dataTransfer.effectAllowed = "move"; card.classList.add("dragging"); };
          card.ondragend = function(){ card.classList.remove("dragging"); };
        });
        body.appendChild(grp);
      });
      col.appendChild(body);
      if (isPm()) {
        col.ondragover = function(e){ e.preventDefault(); col.classList.add("drop-on"); };
        col.ondragleave = function(e){ if (!col.contains(e.relatedTarget)) col.classList.remove("drop-on"); };
        col.ondrop = function(e){
          e.preventDefault();
          col.classList.remove("drop-on");
          var it = itemById(e.dataTransfer.getData("text/plain"));
          if (!it || it.approved) return;
          if (c.single) { if (it.approvalMonth !== c.month) setApprovalMonth(it, c.month); }
          else openMoveModal(it);
        };
      }
      wrap.appendChild(col);
      if (c.key === "later") applyLaterSearch(col);
    });
  }

  function refreshAfterApproval(){
    saveState();
    renderAll();
    if (panelState.id && document.getElementById("overlay").classList.contains("open")) renderDetailPanel();
  }
  function setApprovalMonth(it, month){
    it.approvalMonth = month;
    refreshAfterApproval();
    showToast("Moved to " + monthLabel(month));
  }

  // Dropping a card on Earlier or Later doesn't say which month, so ask.
  function openMoveModal(it){
    var body = document.getElementById("modalBody");
    body.innerHTML =
      '<h2>Move to which month?</h2>' +
      '<p class="sub">' + escapeHtml(it.name) + ' is tentative, so its approval month can still change.</p>' +
      '<div class="form-row"><label>Tentative approval month *</label>' + monthSelectHtml("mv_month", "") + '</div>' +
      '<div class="modal-actions"><button class="btn" id="mvCancel">Cancel</button><button class="btn btn-primary" id="mvSave">Move</button></div>';
    document.getElementById("mvCancel").onclick = closeModal;
    document.getElementById("mvSave").onclick = function(){
      var m = document.getElementById("mv_month").value;
      if (!m) { showToast("Choose a month first"); return; }
      closeModal();
      setApprovalMonth(it, m);
    };
    document.getElementById("modalOverlay").classList.add("open");
  }

  // The confirmation screen: the tentative month and dates are prefilled and the PMO can change
  // them. Confirming locks the status and the month. The end date is required, so an approved
  // initiative always lands on the Flight Plan.
  function openApproveModal(it){
    var body = document.getElementById("modalBody");
    var ws = wsById(it.ws);
    body.innerHTML =
      '<h2>Approve initiative</h2>' +
      '<p class="sub"><b>' + escapeHtml(it.name) + '</b>' + (ws ? ' · ' + escapeHtml(ws.name) : '') + '. Approving commits it. Once confirmed, the approved status and the approval month are locked; only an Admin can unlock.</p>' +
      '<div class="form-row"><label>Approval month *</label>' + monthSelectHtml("ap_month", it.approvalMonth) + '</div>' +
      '<div class="form-grid2">' +
        '<div class="form-row"><label>Start date *</label><input type="date" id="ap_start" value="' + escapeAttr(it.start || "") + '"></div>' +
        '<div class="form-row"><label>End date *</label><input type="date" id="ap_end" value="' + escapeAttr(it.end || "") + '"></div>' +
      '</div>' +
      '<div class="modal-actions"><button class="btn" id="apCancel">Cancel</button><button class="btn btn-primary" id="apSave">Approve and lock</button></div>';
    if (pilot) {
      document.getElementById("ap_start").readOnly = true;
      document.getElementById("ap_end").readOnly = true;
      body.querySelector("p").textContent = "Review the saved dates. To change them, use Edit and save before approving. Approval locks the decision and month. PMs can still change work status, dates and scope.";
    }
    if (pilot && (!it.start || !it.end)) {
      document.getElementById("apSave").disabled = true;
      body.querySelector("p").textContent = "Use Edit to save both dates before approving.";
    }
    document.getElementById("apCancel").onclick = closeModal;
    document.getElementById("apSave").onclick = function(){
      var m = document.getElementById("ap_month").value;
      var start = document.getElementById("ap_start").value, end = document.getElementById("ap_end").value;
      if (!m) { showToast("Choose the approval month"); return; }
      if (!start || !end) { showToast("Approval needs both a start and an end date"); return; }
      if (end < start) { showToast("End date can't be before start date"); return; }
      it.approved = true;
      it.approvalMonth = m;
      it.start = start;
      it.end = end;
      closeModal();
      refreshAfterApproval();
      showToast("Approved for " + monthLabel(m));
    };
    document.getElementById("modalOverlay").classList.add("open");
  }

  // Admin only. Back to tentative, with a month chosen at the same time.
  function openUnlockModal(it){
    var body = document.getElementById("modalBody");
    body.innerHTML =
      '<h2>Unlock approval</h2>' +
      '<p class="sub">' + escapeHtml(it.name) + ' goes back to tentative and can be edited again. Set its tentative approval month.</p>' +
      '<div class="form-row"><label>Tentative approval month *</label>' + monthSelectHtml("ul_month", it.approvalMonth) + '</div>' +
      '<div class="modal-actions"><button class="btn" id="ulCancel">Cancel</button><button class="btn btn-danger" id="ulSave">Unlock</button></div>';
    document.getElementById("ulCancel").onclick = closeModal;
    document.getElementById("ulSave").onclick = function(){
      var m = document.getElementById("ul_month").value;
      if (!m) { showToast("Choose a tentative approval month"); return; }
      it.approved = false;
      it.approvalMonth = m;
      closeModal();
      refreshAfterApproval();
      showToast("Unlocked: tentative for " + monthLabel(m));
    };
    document.getElementById("modalOverlay").classList.add("open");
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
            (!pilot && isAdmin() ? '<button class="btn btn-sm btn-danger" id="deleteBtn">Delete</button>' : '') +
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
          '<div class="full"><div class="field-label">Approval</div><div class="field-val">' +
            (it.approved ? '🔒 Approved for ' : 'Tentative for ') + escapeHtml(monthLabel(it.approvalMonth)) +
            (isPmo() && !it.approved ? ' <button class="btn btn-sm btn-primary" id="approveBtn">Approve…</button>' : '') +
            ((isAdmin() || (pilot && pilot.unlock)) && it.approved ? ' <button class="btn btn-sm" id="unlockBtn">Unlock…</button>' : '') +
          '</div></div>' +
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
      if (document.getElementById("approveBtn")) document.getElementById("approveBtn").onclick = function(){ openApproveModal(it); };
      if (document.getElementById("unlockBtn")) document.getElementById("unlockBtn").onclick = function(){ openUnlockModal(it); };
      if (!pilot && isAdmin()) document.getElementById("deleteBtn").onclick = function(){ deleteInitiative(it); };
      Array.prototype.forEach.call(panel.querySelectorAll("[data-goto]"), function(btn){
        btn.onclick = function(){ openDetail(btn.getAttribute("data-goto")); };
      });
    } else {
      var wsOpts = (pilot && it.ws === "unassigned" ? '<option value="" selected disabled>Choose a work stream…</option>' : '') + state.workstreams.filter(function(w){ return !pilot || w.id !== "unassigned"; }).map(function(w){ return '<option value="' + w.id + '"' + (w.id === it.ws ? " selected" : "") + '>' + escapeHtml(w.name) + '</option>'; }).join("");
      var statusOpts = STATUSES.map(function(s){ return '<option value="' + s + '"' + (s === it.status ? " selected" : "") + '>' + s + '</option>'; }).join("");
      var ownerOpts = (pilot && OWNERS.indexOf(it.owner) < 0 ? '<option selected disabled value="">Choose an owner…</option>' : "") + OWNERS.map(function(o){ return  '<option value="' + escapeAttr(o) + '"' + (o === it.owner ? " selected" : "") + '>' + escapeHtml(o) + '</option>'; }).join("");
      var vdOpts = VALUE_DRIVERS.map(function(v){ return '<option value="' + v + '"' + (v === it.valueDriver ? " selected" : "") + '>' + v + '</option>'; }).join("");
  

      panel.innerHTML =
        '<div class="panel-top"><h2>Edit initiative</h2><button class="close-x" id="closePanel">✕</button></div>' +
        '<div class="form-row"><label>Initiative name *</label><input type="text" id="e_name" value="' + escapeAttr(it.name) + '"></div>' +
        descriptionField("e_desc", it.description) +
        '<div class="form-row"><label>Work stream *</label><select id="e_ws">' + wsOpts + '</select>' +
          '<div class="ws-new-row"><input type="text" id="e_newws" placeholder="Or create a new work stream…"><button class="btn btn-sm" id="e_addws">Add</button></div>' +
        '</div>' +
        brandField(it.brands) +
        '<div class="form-grid2">' +
          '<div class="form-row"><label>Status *</label><select id="e_status">' + statusOpts + '</select></div>' +
          '<div class="form-row"><label>PM owner *</label><select id="e_owner">' + ownerOpts + '</select></div>' +
          priorityField("e_priority", it.priority) +
          '<div class="form-row"><label>Value driver *</label><select id="e_valuedriver">' + vdOpts + '</select></div>' +
          budgetField("e_budget", it.budget) +
          (it.approved
            ? '<div class="form-row"><label>Approval month</label><div class="locked-val">🔒 Approved for ' + escapeHtml(monthLabel(it.approvalMonth)) + ' (locked)</div></div>'
            : '<div class="form-row"><label>Tentative approval month *</label>' + monthSelectHtml("e_approval", it.approvalMonth) + '</div>') +
          '<div class="form-row"><label>Start date *' + (it.approved ? '' : ' (tentative until approved)') + '</label><input type="date" id="e_start" value="' + (it.start || "") + '"></div>' +
          '<div class="form-row"><label>End date</label><input type="date" id="e_end" value="' + (it.end || "") + '"></div>' +
          '<div class="form-row full" style="grid-column:1/-1"><label>Jira reference</label><input type="text" id="e_jira" value="' + escapeAttr(it.jira || "") + '" placeholder="e.g. DO-142"></div>' +
        '</div>' +
        dependencyPicker("e_deps", it.deps, it.id) +
        '<div class="modal-actions" style="justify-content:flex-start">' +
          '<button class="btn btn-primary" id="saveEdit">Save changes</button>' +
          '<button class="btn" id="cancelEdit">Cancel</button>' +
        '</div>' +
        commentsBlock;

      document.getElementById("closePanel").onclick = closeDetail;
      bindWordCounter("e_desc");
      bindBrandField(panel);
      document.getElementById("cancelEdit").onclick = function(){
        panelState.editing = false;
        renderDetailPanel();
      };
      bindEndDate("e", it.approved);
      bindDependencies("e_deps");
    document.getElementById("e_addws").onclick = function(){ addWorkstreamFromForm("e"); };
      document.getElementById("saveEdit").onclick = function(){
        var name = document.getElementById("e_name").value.trim();
        if (!name) { showToast("Give the initiative a name first"); return; }
        if (pilot && (!document.getElementById("e_owner").value || !document.getElementById("e_ws").value)) { showToast("Choose an owner and work stream"); return; }
        var newStatus = document.getElementById("e_status").value;
        var start = document.getElementById("e_start").value;
        var end = document.getElementById("e_end").value;
        if (!start) { showToast("Add a start date; a tentative one is fine until it's approved"); return; }
        if (needsDates({ status: newStatus, approved: it.approved }) && !end) {
          document.getElementById("e_end").reportValidity();
          return;
        }
        if (start && end && end < start) { showToast("End date can't be before start date"); return; }
        var description = document.getElementById("e_desc").value.trim();
        if (wordCount(description) > DESCRIPTION_MAX_WORDS) { showToast("Description is over " + DESCRIPTION_MAX_WORDS + " words — trim it first"); return; }
        var budget = parseBudget(document.getElementById("e_budget").value);
        if (budget === undefined) { showToast("Budget should be a whole-dollar amount, like 250000"); return; }
        var approvalMonth = it.approved ? it.approvalMonth : document.getElementById("e_approval").value;
        if (!approvalMonth) { showToast("Choose an approval month"); return; }
      var deps = selectedDependencies("e_deps");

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
        if (!it.approved) it.approvalMonth = approvalMonth;

        saveState();
        renderFiltersUI();
        renderAll();
        panelState.editing = false;
        renderDetailPanel();
        showToast("Initiative updated");
      };
    }

    if (pilot) {
      document.getElementById("commentList").previousElementSibling.style.display = "none";
      document.getElementById("commentList").style.display = "none";
      document.getElementById("newComment").parentElement.style.display = "none";
      panel.querySelector(".comment-note").textContent = "Comments are disabled in this pilot.";
      document.getElementById("postComment").hidden = true;
      document.getElementById("newComment").disabled = true;
      document.getElementById("newComment").placeholder = "Comments unavailable in this pilot";
    }
    if (pilot) panel.querySelectorAll(".ws-new-row").forEach(function(el){ el.style.display="none"; });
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
    if (pilot) return document.getElementById("roleHint").textContent;
    if (isAdmin()) return "You're viewing as an Admin: everything a PM can do, plus deleting initiatives and comments and unlocking approvals.";
    if (isPmo()) return "You're viewing as a PMO: everything a PM can do, plus approving initiatives.";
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
    return '<div class="form-row"><label>Priority (within work stream) *</label><select id="' + id + '">' +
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
  function dependencyPicker(id, selected, excluded){
    var choices = state.items.filter(function(item){ return item.id !== excluded; });
    return '<div class="form-row"><label>Dependencies (optional)</label><details class="dependency-picker" id="' + id + '">' +
      '<summary></summary><input type="search" aria-label="Search dependencies" placeholder="Search initiatives…"><div>' + choices.map(function(item){
        return '<label><input type="checkbox" value="' + escapeAttr(item.id) + '"' +
          (selected.indexOf(item.id) >= 0 ? ' checked' : '') + '> ' + escapeHtml(item.name) + '</label>';
      }).join("") + (choices.length ? '' : 'No other initiatives available') + '</div><small hidden>No matching initiatives</small></details></div>';
  }

  function bindEndDate(prefix, approved){
    var status = document.getElementById(prefix + "_status");
    var end = document.getElementById(prefix + "_end");
    var label = end.previousElementSibling;
    label.htmlFor = end.id;
    function update(){
      end.required = needsDates({status:status.value, approved:approved});
      label.textContent = end.required ? "End date *" : "End date";
    }
    status.addEventListener("change", update);
    update();
  }

  function bindDependencies(id){
    var picker = document.getElementById(id);
    function update(){
      var labels = Array.from(picker.querySelectorAll("input:checked"),function(input){ return input.parentElement.textContent.trim(); });
      picker.querySelector("summary").textContent = labels.length ? labels.join(", ") : "None selected";
    }
    var search = picker.querySelector("input[type=search]");
    var options = picker.querySelectorAll("label");
    search.disabled = !options.length;
    search.oninput = function(){
      var query = search.value.trim().toLowerCase();
      var matches = 0;
      options.forEach(function(option){
        option.hidden = !option.textContent.toLowerCase().includes(query);
        if (!option.hidden) matches++;
      });
      picker.querySelector("small").hidden = !options.length || matches > 0;
    };
    picker.onchange = update;
    update();
  }

  function selectedDependencies(id){
    return Array.from(document.querySelectorAll("#" + id + " input:checked"), function(input){ return input.value; });
  }

  function selectedBrands(root){
    return Array.prototype.slice.call(root.querySelectorAll(".brand-check-grid input:checked")).map(function(c){ return c.value; });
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
    var d = calendarDate(s);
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
    var wsOpts = (pilot ? '<option value="" selected disabled>Choose a work stream…</option>' : "") + state.workstreams.filter(function(w){ return !pilot || w.id !== "unassigned"; }).map(function(w){ return '<option value="' + w.id + '">' + escapeHtml(w.name) + '</option>'; }).join("");
    // Cancelled isn't offered for a brand-new initiative.
    var statusOpts = STATUSES.filter(function(s){ return s !== "Cancelled"; }).map(function(s){ return '<option value="' + s + '">' + s + '</option>'; }).join("");
    var ownerOpts = (pilot ? '<option value="" selected disabled>Choose an owner…</option>' : "") + OWNERS.map(function(o){ return '<option value="' + escapeAttr(o) + '">' + escapeHtml(o) + '</option>'; }).join("");
    // No default value driver: it's a claim about why the work exists, so it must be chosen.
    var vdOpts = '<option value="" selected disabled>Choose one…</option>' + VALUE_DRIVERS.map(function(v){ return '<option value="' + v + '">' + v + '</option>'; }).join("");


    body.innerHTML =
      '<h2>New initiative</h2><small>* Required</small>' +
      '<p class="sub">* Required fields. Select a work stream from the list.</p>' +
      '<div class="form-row"><label>Initiative name *</label><input type="text" id="f_name" placeholder="e.g. Loyalty tier upgrade flow"></div>' +
      descriptionField("f_desc", "") +
      '<div class="form-row"><label>Work stream *</label><select id="f_ws">' + wsOpts + '</select>' +
        '<div class="ws-new-row"><input type="text" id="f_newws" placeholder="Or create a new work stream…"><button class="btn btn-sm" id="f_addws">Add</button></div>' +
      '</div>' +
      brandField([]) +
      '<div class="form-grid2">' +
        '<div class="form-row"><label>Status *</label><select id="f_status">' + statusOpts + '</select></div>' +
        '<div class="form-row"><label>PM owner *</label><select id="f_owner">' + ownerOpts + '</select></div>' +
        priorityField("f_priority", "Medium") +
        '<div class="form-row"><label>Value driver *</label><select id="f_valuedriver">' + vdOpts + '</select></div>' +
        budgetField("f_budget", null) +
        '<div class="form-row"><label>Tentative approval month *</label>' + monthSelectHtml("f_approval", "") + '</div>' +
        '<div class="form-row"><label>Start date * (tentative until approved)</label><input type="date" id="f_start"></div>' +
        '<div class="form-row"><label>End date</label><input type="date" id="f_end"></div>' +
        '<div class="form-row"><label>Jira reference (optional)</label><input type="text" id="f_jira" placeholder="e.g. DO-142"></div>' +
      '</div>' +
        dependencyPicker("f_deps", [], null) +
      '<div class="modal-actions">' +
        '<button class="btn" id="cancelModal">Cancel</button>' +
        '<button class="btn btn-primary" id="saveModal">Add initiative</button>' +
      '</div>';

    if (pilot) document.getElementById("f_addws").parentElement.style.display="none";
    bindEndDate("f", false);
    bindDependencies("f_deps");
    document.getElementById("f_addws").onclick = function(){ addWorkstreamFromForm("f"); };
    bindWordCounter("f_desc");
    bindBrandField(body);
    document.getElementById("cancelModal").onclick = closeModal;
    document.getElementById("saveModal").onclick = function(){
      var name = document.getElementById("f_name").value.trim();
      if (!name){ showToast("Give the initiative a name first"); return; }
      var valueDriver = document.getElementById("f_valuedriver").value;
      if (!valueDriver){ showToast("Choose a value driver — there's no default"); return; }
      if (pilot && (!document.getElementById("f_owner").value || !document.getElementById("f_ws").value)) { showToast("Choose an owner and work stream"); return; }
      var fApproval = document.getElementById("f_approval").value;
      if (!fApproval){ showToast("Choose a tentative approval month"); return; }
      var deps = selectedDependencies("f_deps");
      var fStatus = document.getElementById("f_status").value;
      var fStart = document.getElementById("f_start").value;
      var fEnd = document.getElementById("f_end").value;
      if (!fStart) { showToast("Add a start date; a tentative one is fine until it's approved"); return; }
      if (needsDates({ status: fStatus, approved: false }) && !fEnd) {
          document.getElementById("f_end").reportValidity();
          return;
        }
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
        deps: deps,
        approved: false,
        approvalMonth: fApproval
      };
      state.items.push(item);
      saveState();
      closeModal();
      renderFiltersUI();
      renderAll();
      showToast("Initiative added");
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

    if (pilot || !isPm()) {
      var roRows = state.workstreams.map(function(w){
        return '<tr><td>' + escapeHtml(w.name) + '</td><td>' + missingCell(w.pmLead) + '</td><td>' + missingCell(w.engLead) + '</td><td>' + missingCell(w.pmo) + '</td><td>' + countFor(w) + '</td></tr>';
      }).join("");
      wrap.innerHTML =
        '<p class="view-note">Site owners manage work streams in WTDirectory.</p>' +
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
      '<p class="view-note">Leads are for reference and don\'t change who can edit. A missing lead shows up in Data check.' +
        (isAdmin() ? ' As an Admin you can also merge a duplicate work stream into another, or remove an empty one.' : '') + '</p>' +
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
        renderApprovals();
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
  /* ---------------- How it works (visible to everyone) ---------------- */
  // One page for the buckets, statuses, the approval flow and who can do what.
  // The diagrams are drawn here as inline SVG from the same rules the code uses, in theme colours.
  function dgDefs(id){
    return '<defs><marker id="' + id + '" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" class="dg-head"/></marker></defs>';
  }
  function dgBox(x, y, w, h, lines, cls){
    var t = lines.map(function(l, i){
      return '<text x="' + (x + w / 2) + '" y="' + (y + h / 2 + (i - (lines.length - 1) / 2) * 15 + 4) + '" text-anchor="middle">' + escapeHtml(l) + '</text>';
    }).join("");
    return '<g class="dg-box ' + (cls || "") + '"><rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="9"/>' + t + '</g>';
  }
  function dgArrow(id, x1, y1, x2, y2, label, lx, ly, anchor){
    return '<path class="dg-line" d="M' + x1 + ',' + y1 + ' L' + x2 + ',' + y2 + '" marker-end="url(#' + id + ')"/>' +
      (label ? '<text class="dg-label" x="' + lx + '" y="' + ly + '" text-anchor="' + (anchor || "middle") + '">' + escapeHtml(label) + '</text>' : "");
  }
  function howTable(head, rows){
    return '<div class="how-scroll"><table class="how-table"><thead><tr>' + head.map(function(h){ return '<th>' + h + '</th>'; }).join("") + '</tr></thead><tbody>' +
      rows.map(function(r){ return '<tr>' + r.map(function(c, i){ return '<' + (i === 0 ? 'th scope="row"' : 'td') + '>' + c + '</' + (i === 0 ? 'th' : 'td') + '>'; }).join("") + '</tr>'; }).join("") +
      '</tbody></table></div>';
  }

  function renderRules(){
    var wrap = document.getElementById("viewRules");
    var now = new Date();
    var q = function(n){ return quarterLabelFromDate(addMonths(currentQuarterStart(now), n * 3)); };

    // Approval lifecycle
    var approval =
      '<svg viewBox="0 0 760 210" role="img" aria-label="Approval flow: a new initiative starts unapproved; a PMO approves and locks it; an Admin can unlock it back to unapproved">' + dgDefs("a2") +
      dgBox(20, 8, 200, 36, ["New initiative"], "alt") +
      dgArrow("a2", 120, 44, 120, 82) +
      dgBox(20, 84, 200, 96, ["Unapproved", "Tentative approval month", "Editable by PMs"], "warn") +
      dgBox(540, 84, 200, 96, ["Approved", "Approval month locked", "PMs can edit work status"], "good") +
      dgArrow("a2", 220, 112, 538, 112, "PMO approves", 380, 100) +
      '<text class="dg-label" x="380" y="127" text-anchor="middle">confirms month, start and end date</text>' +
      dgArrow("a2", 538, 152, 222, 152, "Admin unlocks", 380, 170) +
      '<text class="dg-label" x="380" y="185" text-anchor="middle">and sets a tentative month</text>' +
      '</svg>';

    // Approvals board columns
    var cur = monthKey(now);
    var board =
      '<svg viewBox="0 0 760 112" role="img" aria-label="The five Approvals board columns, with the current month wider">' + dgDefs("a3") +
      dgBox(10, 10, 120, 70, ["Earlier", "before " + MONTH_NAMES[parseInt(cur.split("-")[1], 10) - 1]], "alt") +
      dgBox(140, 10, 190, 70, ["This month", monthLabel(cur)], "good") +
      dgBox(340, 10, 120, 70, ["Next month", monthLabel(addMonthKey(cur, 1)).split(" ")[0]], "alt") +
      dgBox(470, 10, 140, 70, ["The month after", monthLabel(addMonthKey(cur, 2)).split(" ")[0]], "alt") +
      dgBox(620, 10, 130, 70, ["Later", "everything after"], "alt") +
      '<text class="dg-label" x="380" y="104" text-anchor="middle">Within a column: Approved above Tentative. Drag a tentative card to change its month.</text>' +
      '</svg>';

    var tick = '<span class="yes">✓</span>', dash = '<span class="no">–</span>';

    wrap.innerHTML = '<div class="how">' +
      '<section class="how-sec"><h3>Buckets on the Now / Next / Later board</h3>' +
        '<p>Always computed from the end date, never set by hand, so the board can\'t disagree with the initiative.</p>' +
        howTable(["Bucket", "Which initiatives"], [
          ["Last quarter · " + q(-1), "Complete, with an end date in the previous quarter. They leave the board after that."],
          ["Now · " + q(0), "End date this quarter, or past and not Complete (shown as overdue). Complete ones stay here for the quarter."],
          ["Next · " + q(1), "End date next quarter."],
          ["Later · " + q(2) + " on", "End date two or more quarters out."],
          ["Backlog", "Deferred, or Discovery / Not Started and not yet approved. Cards show the tentative start date."]
        ]) +
      '</section>' +
      '<section class="how-sec"><h3>Statuses and the dates they need</h3>' +
        '<p>Every initiative has a start date, tentative until approved. The end date becomes required once work starts or the initiative is approved.</p>' +
        howTable(["Status", "Dates needed", "Where it shows"], [
          ["Discovery", "Start; end optional", "Backlog until approved, then the Flight Plan"],
          ["Not Started", "Start; end optional", "Backlog until approved, then the Flight Plan. A start date that has passed is flagged."],
          ["In Progress", "Start and end", "Flight Plan and a bucket, approved or not. Approval is still needed and is flagged in Data check."],
          ["Blocked", "Start and end", "Flight Plan and a bucket, outlined in red"],
          ["Complete", "Start and end", "Flight Plan; Now for its quarter, then Last quarter, then off the board"],
          ["Deferred", "Start; end optional", "Always Backlog. Past dates are fine and never flagged."],
          ["Cancelled", "Start required; end optional", "Hidden unless the Status filter includes it. Changing the status revives it."]
        ]) +
      '</section>' +
      '<section class="how-sec"><h3>Approval</h3>' +
        '<p>Every initiative has an approval month, tentative until a PMO approves it. Work can start before approval, but it still needs approving. Review the saved dates and choose the approval month. Save date changes in Edit first. Approval locks the decision and month. PMs can edit dates, scope and work status. Deferred work stays approved in Backlog and leaves Flight Plan until resumed.</p>' + approval +
      '</section>' +
      '<section class="how-sec"><h3>The Approvals board</h3>' +
        '<p>Initiatives by approval month, in a window that moves with the calendar.</p>' + board +
      '</section>' +
      '<section class="how-sec"><h3>Who can do what</h3>' +
        howTable(["", "Stakeholder", "PM", "PMO", "Admin"], [
          ["View the boards", tick, tick, tick, tick],
          ["Edit initiatives, including a tentative approval month", dash, tick, tick, tick],
          ["Approve and lock an initiative", dash, dash, tick, dash],
          ["Unlock an approved initiative", dash, dash, dash, tick],
          ["See Work streams and Data check", dash, tick, tick, tick],
          ["Comments, deletion and work stream administration in the web part", dash, dash, dash, dash]
        ]) +
      '</section>' +
      '<section class="how-sec"><h3>What Data check flags</h3>' +
        '<ul class="how-list">' +
          '<li>A start date missing, or an end date missing where one is required.</li>' +
          '<li>An end date before the start date, or a past end date that isn\'t Complete (overdue).</li>' +
          '<li>Not Started with a start date that has passed, In Progress that starts in the future, or Complete with a future end date.</li>' +
          '<li>Work that has started but isn\'t approved yet.</li>' +
          '<li>A dependency that was cancelled, deferred or clashes in timing, a blank brand, or a work stream missing a lead.</li>' +
        '</ul>' +
        '<p>An entry clears only when the data is fixed. Cancelled initiatives never appear.</p>' +
      '</section>' +
    '</div>';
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
      'An entry clears only when the data is fixed; it can\'t be dismissed. A date that moves because of a blocker is normal. This list just makes drift visible. Cancelled initiatives never appear.' +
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
          '<span class="owner">' + ownerIconHtml(it.owner) + escapeHtml(it.owner) + '</span>' +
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
    var header = ["Work Stream","Initiative","Description","Brand","Status","Start Date","End Date","PM Owner","Priority","Value Driver","Budget (USD)","Jira Reference","Dependencies","Approval Month","Approved"];
    var lines = [header.map(csvCell).join(",")];
    rows.forEach(function(it){
      var ws = wsById(it.ws);
      var depNames = it.deps.map(function(id){ var d = itemById(id); return d ? d.name : id; }).join("; ");
      lines.push([ws ? ws.name : "", it.name, it.description || "", brandNames(it), it.status, it.start, it.end, it.owner, it.priority, it.valueDriver || "", it.budget != null ? it.budget : "", it.jira || "", depNames, it.approvalMonth, it.approved ? "Yes" : "No"].map(csvCell).join(","));
    });
    var blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    downloadBlob(blob, "watch-tower-export-" + localIsoDate(new Date()) + ".csv");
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
    var inScope = exportItems(wsIds).filter(onFlightPlan).filter(function(it){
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
      downloadBlob(blob, "watch-tower-flight-plan-" + localIsoDate(now) + ".png");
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

  var SNAPSHOT_TARGET = { gantt: "viewGantt", board: "viewBoard", approvals: "viewApprovals", workstreams: "viewWorkstreams", datacheck: "viewDatacheck", rules: "viewRules" };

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

      pdf.save("watch-tower-" + VIEW_META[view].title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + "-" + localIsoDate(now) + ".pdf");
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
    approvals: { title: "Approvals", desc: "Initiatives by approval month. Tentative until a PMO approves them, then locked." },
    workstreams: { title: "Work streams", desc: "Every work stream with its three leads. Site owners maintain these in WTDirectory." },
    datacheck: { title: "Data check", desc: "Initiatives and work streams whose data doesn't add up." },
    rules: { title: "How it works", desc: "Buckets, statuses, approval and who can do what." }
  };

  function setView(view){
    state.view = view;
    Array.prototype.forEach.call(document.querySelectorAll(".nav-btn"), function(btn){
      btn.classList.toggle("active", btn.getAttribute("data-view") === view);
    });
    document.getElementById("viewGantt").style.display = view === "gantt" ? "" : "none";
    document.getElementById("viewBoard").style.display = view === "board" ? "" : "none";
    document.getElementById("viewApprovals").style.display = view === "approvals" ? "" : "none";
    document.getElementById("viewWorkstreams").style.display = view === "workstreams" ? "" : "none";
    document.getElementById("viewDatacheck").style.display = view === "datacheck" ? "" : "none";
    document.getElementById("viewRules").style.display = view === "rules" ? "" : "none";
    document.getElementById("filterBar").style.display = (view === "gantt" || view === "board" || view === "approvals") ? "" : "none";
    document.getElementById("rangeBar").style.display = (view === "gantt") ? "" : "none";
    document.getElementById("viewTitle").textContent = VIEW_META[view].title;
    document.getElementById("viewDesc").textContent = VIEW_META[view].desc;
    if (view === "approvals") renderApprovals();
    if (view === "workstreams") renderWorkstreams();
    if (view === "datacheck") renderDataCheck();
    if (view === "rules") renderRules();
    document.getElementById("rail").classList.remove("open");
  }

  Array.prototype.forEach.call(document.querySelectorAll(".nav-btn"), function(btn){
    btn.onclick = function(){ setView(btn.getAttribute("data-view")); };
  });

  /* ---------------- Profile (icon and "Only mine") ---------------- */
  // There is no sign-in in the demo, so the profile says who "I" am among the PM owners and lets
  // each person pick an icon. Both are remembered in this browser, separately from the roadmap data.
  var preferences = pilot ? {
    getItem:function(key){ return pilot.preferences[key]; },
    setItem:function(key,value){ parent.postMessage({kind:"watch-pref",key:key,value:value},"*"); }
  } : {
    getItem:function(key){ return window.localStorage.getItem(key); },
    setItem:function(key,value){ window.localStorage.setItem(key,value); }
  };
  var PROFILE_KEY = "watchTowerPilotProfile";
  if (pilot) { OWNERS = pilot.owners.slice(); BRANDS = pilot.brands; }
  var profile = { me: OWNERS[0], icons: {} };
  if (!pilot) profile.icons[OWNERS[0]] = ANIMALS[0].id;
  try {
    var savedProfile = JSON.parse(preferences.getItem(PROFILE_KEY));
    if (savedProfile && (pilot || OWNERS.indexOf(savedProfile.me) !== -1) && savedProfile.icons) profile = savedProfile;
  } catch(e) {}
  if (pilot) profile.me = pilot.me;
  function saveProfile(){ try { preferences.setItem(PROFILE_KEY, JSON.stringify(profile)); } catch(e) {} }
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
    renderApprovals();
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
    if (pilot) {
      document.getElementById("ppMe").parentElement.style.display = "none";
      profilePop.querySelector(".pp-note").textContent = "Your Microsoft 365 account controls Only mine. Icon and theme preferences are saved in this browser when storage is available.";
    }
    document.getElementById("ppMe").onchange = function(e){
      profile.me = e.target.value;
      saveProfile();
      renderProfile();
      if (onlyMine) { renderGantt(); renderBoard(); renderApprovals(); }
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
    renderApprovals();
  };
  renderProfile();

  /* ---------------- Theme ---------------- */
  // Only the look changes: colours, type, shape and the word on the today flag. The choice is
  // remembered in this browser, separately from the roadmap data.
  var THEME_KEY = "watchTowerPilotTheme";
  function themeById(id){ return THEMES.filter(function(t){ return t.id === id; })[0] || THEMES[0]; }
  function currentTheme(){ return themeById(document.documentElement.getAttribute("data-theme")); }
  function applyTheme(id){
    var t = themeById(id);
    document.documentElement.setAttribute("data-theme", t.id);
    document.getElementById("themeSelect").value = t.id;
    try { preferences.setItem(THEME_KEY, t.id); } catch(e) {}
  }
  (function initTheme(){
    var sel = document.getElementById("themeSelect");
    sel.innerHTML = THEMES.map(function(t){ return '<option value="' + t.id + '">' + t.label + '</option>'; }).join("");
    var saved = null;
    try { saved = preferences.getItem(THEME_KEY); } catch(e) {}
    applyTheme(saved);
    sel.onchange = function(){ applyTheme(sel.value); renderGantt(); };
  })();

  /* ---------------- View as (role) ---------------- */
  // Demo-only switch. In the real build the role comes from SharePoint list
  // permissions; here it just changes what the UI offers.
  var ROLE_LABELS = { pm: "PM", pmo: "PMO", stakeholder: "stakeholder", admin: "Admin" };
  function isPm(){ return state.role !== "stakeholder"; }
  function isPmo(){ return state.role === "pmo"; }
  function isAdmin(){ return !pilot && state.role === "admin"; }

  function applyRole(){
    if (pilot) document.querySelectorAll(".ws-new-row").forEach(function(el){ el.style.display="none"; });
    document.body.classList.toggle("role-stakeholder", !isPm());
    Array.prototype.forEach.call(document.querySelectorAll("#roleSeg button"), function(b){
      var on = b.getAttribute("data-role") === state.role;
      b.classList.toggle("active", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
    if (pilot) {
      document.getElementById("roleHint").textContent = (isPm() ? "Create and edit initiatives." : "Read only.") +
        (isPmo() ? " You can approve." : "") + (pilot.unlock ? " You can unlock." : "") +
        " Comments and deletion are disabled. Work streams are managed in WTDirectory.";
      return;
    }
    document.getElementById("roleHint").textContent = isAdmin()
      ? "Everything a PM can do, plus deleting initiatives and comments, removing work streams and unlocking approvals."
      : isPmo() ? "Everything a PM can do, plus approving initiatives."
      : isPm() ? "Full edit rights on every initiative." : "View and comment only — no editing.";
  }
  function setRole(role){
    if (pilot) return;
    state.role = role;
    saveState();
    applyRole();
    // "Only mine" isn't offered to stakeholders, so don't leave it silently applied.
    if (!isPm() && onlyMine) {
      onlyMine = false;
      document.getElementById("onlyMine").checked = false;
      renderGantt();
      renderBoard();
      renderApprovals();
      updateFiltersToggle();
    }
    if (!isPm() && document.getElementById("modalOverlay").classList.contains("open") && document.getElementById("f_name")) closeModal();
    if (panelState.id && document.getElementById("overlay").classList.contains("open")) {
      panelState.editing = false;
      renderDetailPanel();
    }
    // Work streams and Data check are for PMs and Admins; a stakeholder on one of them goes back to the Flight Plan.
    if (!isPm() && (state.view === "workstreams" || state.view === "datacheck")) setView("gantt");
    if (state.view === "workstreams") renderWorkstreams();
    renderApprovals();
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
    renderApprovals();
    if (state.view === "workstreams") renderWorkstreams();
    if (state.view === "datacheck") renderDataCheck();
    if (state.view === "rules") renderRules();
  }

  if (pilot) {
    document.getElementById("resetBtn").parentElement.style.display = "none";
    document.querySelectorAll("#roleSeg button").forEach(function(button){
      button.style.display = button.dataset.role === pilot.role ? "" : "none";
      button.disabled = true;
    });
    var notice = document.createElement("div");
    notice.setAttribute("role","status");
    notice.style.cssText="position:fixed;right:15px;bottom:12px;background:#173b40;color:white;padding:10px;z-index:99999;display:none";
    document.body.appendChild(notice);
    document.getElementById("roleSeg").style.pointerEvents = "none";
    window.addEventListener("message",function(event){
      if(event.source !== parent || event.data.kind !== "watch-status") return;
      notice.textContent = event.data.message;
      notice.style.display = "block";
      if (!pendingItem) return;
      var pending = pendingItem;
      pendingItem = null;
      document.body.inert = false;
      document.body.style.visibility = "";
      if (event.data.failed) {
        var previous = lastSaved[pending.id];
        state.items = state.items.filter(function(item){ return item.id !== pending.id; });
        if (previous) state.items.push(JSON.parse(previous));
        closeModal();
        closeDetail();
        renderFiltersUI();
        renderAll();
        notice.textContent += " Click to copy your draft.";
        var draft = document.createElement("textarea");
        draft.readOnly = true;
        draft.value = pending.snapshot;
        draft.style.cssText = "display:none;width:100%;min-height:100px";
        notice.appendChild(draft);
        notice.onclick = function(){ draft.style.display = "block"; draft.select(); };
      } else {
        lastSaved[pending.id] = pending.snapshot;
        notice.onclick = null;
        setTimeout(function(){ if (!pendingItem && !notice.onclick) notice.style.display = "none"; },2500);
      }
    });
  }
  loadState();
  applyRole();
  renderFiltersUI();
  renderAll();
})();

