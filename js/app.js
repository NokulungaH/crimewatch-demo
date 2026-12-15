/* CrimeWatch explorer: filters, charts, comparisons and reports.
   Plain SVG + DOM, no libraries. Reads everything from window.CW_DATA. */
(function () {
  const D = window.CW_DATA;
  if (!D) return;
  const $ = (id) => document.getElementById(id);
  const AREAS = [{ id: 'ZA', name: 'South Africa' }, ...D.PROVINCES];
  const areaName = (id) => AREAS.find((a) => a.id === id).name;
  const typeById = (id) => D.TYPES.find((t) => t.id === id);
  const catById = (id) => D.CATEGORIES.find((c) => c.id === id);
  const last = D.PERIODS.length - 1;

  const state = {
    category: 'contact',
    type: 'murder',
    period: last,
    measure: 'rate',
    trendAreas: ['ZA', 'GP', 'KZN', 'WC'],
    pFrom: last - 1, pTo: last, pArea: 'ZA',
  };
  // Filter choices follow the visitor from page to page.
  const STORE = 'cw-filters';
  try {
    const saved = JSON.parse(localStorage.getItem(STORE) || '{}');
    if (saved.category === 'all' || catById(saved.category)) state.category = saved.category;
    if (typeById(saved.type)) state.type = saved.type;
    if (Number.isInteger(saved.period) && D.PERIODS[saved.period]) state.period = saved.period;
    if (saved.measure === 'rate' || saved.measure === 'count') state.measure = saved.measure;
  } catch (e) { /* storage unavailable: use defaults */ }
  const saveFilters = () => {
    try { localStorage.setItem(STORE, JSON.stringify({ category: state.category, type: state.type, period: state.period, measure: state.measure })); } catch (e) { /* ignore */ }
  };
  const on = (id, ev, fn) => { const el = $(id); if (el) el.addEventListener(ev, fn); };

  // Colour follows the area, never its rank: slot stays put until the area is removed.
  const SLOTS = ['--viz-s1', '--viz-s2', '--viz-s3', '--viz-s4'];
  const slotOf = { ZA: 0, GP: 1, KZN: 2, WC: 3 };

  const fmtInt = (n) => Math.round(n).toLocaleString('en-ZA');
  const fmtRate = (n) => n.toLocaleString('en-ZA', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const fmtPct = (n) => `${n > 0 ? '+' : ''}${n.toLocaleString('en-ZA', { maximumFractionDigits: 1, minimumFractionDigits: 1 })}%`;
  const value = (typeId, area, p) => (state.measure === 'rate' ? D.rate(typeId, area, p) : D.count(typeId, area, p));
  const fmtVal = (v) => (state.measure === 'rate' ? fmtRate(v) : fmtInt(v));
  const measureLabel = () => (state.measure === 'rate' ? 'cases per 100 000 people' : 'recorded cases');
  const cssVar = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const pct = (a, b) => (a === 0 ? 0 : ((b - a) / a) * 100);

  /* ---------- Tooltip ---------- */
  const tip = $('tooltip');
  function showTip(html, x, y) {
    tip.innerHTML = html;
    tip.hidden = false;
    const r = tip.getBoundingClientRect();
    let left = x + 14, top = y + 14;
    if (left + r.width > window.innerWidth - 8) left = x - r.width - 14;
    if (top + r.height > window.innerHeight - 8) top = y - r.height - 14;
    tip.style.left = `${Math.max(8, left)}px`;
    tip.style.top = `${Math.max(8, top)}px`;
  }
  const hideTip = () => { tip.hidden = true; };
  function tipAtElement(el, html) {
    const r = el.getBoundingClientRect();
    showTip(html, r.left + r.width / 2, r.top + r.height / 2);
  }

  /* ---------- Filters ---------- */
  function fillSelect(sel, options, selected) {
    if (!sel) return;
    sel.innerHTML = options.map(([v, l]) => `<option value="${v}"${String(v) === String(selected) ? ' selected' : ''}>${esc(l)}</option>`).join('');
  }
  const periodOpts = D.PERIODS.map((p, i) => [i, p]).reverse();
  const areaOpts = AREAS.map((a) => [a.id, a.name]);
  function typesInCategory() {
    return state.category === 'all' ? D.TYPES : D.TYPES.filter((t) => t.category === state.category);
  }
  function syncTypeSelect() {
    const types = typesInCategory();
    if (!types.some((t) => t.id === state.type)) state.type = types[0].id;
    fillSelect($('f-type'), types.map((t) => [t.id, t.name]), state.type);
  }
  fillSelect($('f-category'), [['all', 'All categories'], ...D.CATEGORIES.map((c) => [c.id, c.name])], state.category);
  fillSelect($('f-period'), periodOpts, state.period);
  syncTypeSelect();

  on('f-category', 'change', (e) => { state.category = e.target.value; syncTypeSelect(); renderAll(); });
  on('f-type', 'change', (e) => { state.type = e.target.value; renderAll(); });
  on('f-period', 'change', (e) => { state.period = +e.target.value; renderAll(); });
  document.querySelectorAll('input[name="f-measure"]').forEach((r) => {
    r.checked = r.value === state.measure;
    r.addEventListener('change', (e) => { state.measure = e.target.value; renderAll(); });
  });

  document.querySelectorAll('[data-table-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const t = $(btn.dataset.tableToggle);
      t.hidden = !t.hidden;
      btn.setAttribute('aria-expanded', String(!t.hidden));
      btn.textContent = t.hidden ? 'Show as table' : 'Hide table';
    });
  });

  /* ---------- Hero KPIs ---------- */
  function renderKpis() {
    const t = typeById(state.type), p = state.period;
    const cases = D.count(t.id, 'ZA', p), r = D.rate(t.id, 'ZA', p);
    const prev = p > 0 ? D.count(t.id, 'ZA', p - 1) : null;
    const ch = prev ? pct(prev, cases) : null;
    const top = D.PROVINCES.map((pr) => [pr, D.rate(t.id, pr.id, p)]).sort((a, b) => b[1] - a[1])[0];
    $('hero-kpis').innerHTML = `
      <div class="kpi kpi-wide"><p class="kpi-label">${esc(t.name)} · South Africa · ${D.PERIODS[p]} <span class="sample-tag">SAPS</span></p>
        <p class="kpi-value">${fmtInt(cases)}</p><p class="kpi-foot">recorded cases</p></div>
      <div class="kpi"><p class="kpi-label">Per 100 000 people</p><p class="kpi-value">${fmtRate(r)}</p></div>
      <div class="kpi"><p class="kpi-label">Change vs ${p > 0 ? D.PERIODS[p - 1] : 'previous year'}</p>
        <p class="kpi-value ${ch > 0 ? 'delta-up' : 'delta-down'}">${ch === null ? 'n/a' : fmtPct(ch)}</p></div>
      <div class="kpi kpi-wide"><p class="kpi-label">Highest rate</p><p class="kpi-value">${esc(top[0].name)}</p>
        <p class="kpi-foot">${fmtRate(top[1])} per 100 000 people</p></div>`;
  }

  /* ---------- Province bar chart ---------- */
  function barPath(x0, y, w, h, r) {
    // Rounded at the data end only; square on the baseline.
    r = Math.min(r, w, h / 2);
    return `M${x0},${y}H${x0 + w - r}Q${x0 + w},${y} ${x0 + w},${y + r}V${y + h - r}Q${x0 + w},${y + h} ${x0 + w - r},${y + h}H${x0}Z`;
  }
  function niceMax(v) {
    if (!(v > 0)) return 1;
    const p = Math.pow(10, Math.floor(Math.log10(v)));
    return [1, 2, 2.5, 5, 10].map((m) => m * p).find((m) => m >= v);
  }
  function renderProvinceChart() {
    const el = $('chart-provinces');
    const t = typeById(state.type), p = state.period;
    const rows = D.PROVINCES.map((pr) => ({ pr, v: value(t.id, pr.id, p) })).sort((a, b) => b.v - a.v);
    const W = Math.max(300, el.clientWidth), narrow = W < 520;
    const labelW = narrow ? 104 : 140, valW = narrow ? 56 : 70, top = 26, rowH = 34, barH = 20;
    const plotW = W - labelW - valW;
    const nat = state.measure === 'rate' ? D.rate(t.id, 'ZA', p) : null;
    const max = niceMax(Math.max(...rows.map((r) => r.v), nat || 0));
    const H = top + rows.length * rowH + 4;
    const x = (v) => labelW + (v / max) * plotW;
    const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * max);
    let s = `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true">`;
    ticks.forEach((tv) => {
      s += `<line class="grid" x1="${x(tv)}" x2="${x(tv)}" y1="${top - 6}" y2="${H}"/>`;
      if (!narrow || tv === 0 || tv === max) s += `<text x="${x(tv)}" y="${top - 12}" text-anchor="middle">${fmtVal(tv)}</text>`;
    });
    if (nat !== null) s += `<line class="natline" x1="${x(nat)}" x2="${x(nat)}" y1="${top - 4}" y2="${H}"/>`;
    rows.forEach((r, i) => {
      const y = top + i * rowH + (rowH - barH) / 2;
      s += `<g class="row" data-prov="${r.pr.id}">
        <text class="lbl" x="${labelW - 10}" y="${y + barH / 2 + 4}" text-anchor="end">${esc(r.pr.name)}</text>
        <path class="bar" d="${barPath(labelW, y, Math.max(1, x(r.v) - labelW), barH, 4)}"/>
        <text class="val" x="${x(r.v) + 6}" y="${y + barH / 2 + 4}">${fmtVal(r.v)}</text>
        <rect class="hit" x="0" y="${top + i * rowH}" width="${W}" height="${rowH}" tabindex="0" focusable="true"/></g>`;
    });
    s += `<line class="axis" x1="${labelW}" x2="${labelW}" y1="${top - 6}" y2="${H}"/>`;
    if (nat !== null) {
      s += `<text class="val" x="${x(nat)}" y="${H + 14}" text-anchor="middle">SA ${fmtRate(nat)}</text>`;
    }
    s += '</svg>';
    el.innerHTML = s.replace(`viewBox="0 0 ${W} ${H}"`, `viewBox="0 0 ${W} ${H + (nat !== null ? 18 : 0)}"`);
    el.setAttribute('aria-label', `Bar chart of ${t.name}, ${measureLabel()}, by province, ${D.PERIODS[p]}. Source: SAPS. Use “Show as table” for exact values.`);

    const tipHtml = (id) => {
      const c = D.count(t.id, id, p), rt = D.rate(t.id, id, p);
      const prev = p > 0 ? D.count(t.id, id, p - 1) : null;
      return `<b>${esc(areaName(id))}</b> · ${D.PERIODS[p]}<br>${fmtInt(c)} cases<br>${fmtRate(rt)} per 100 000` +
        (prev ? `<br>${fmtPct(pct(prev, c))} vs ${D.PERIODS[p - 1]}` : '') + (nat !== null ? `<br><span>SA: ${fmtRate(nat)} per 100 000</span>` : '');
    };
    el.querySelectorAll('.row').forEach((g) => {
      const id = g.dataset.prov, hit = g.querySelector('.hit');
      hit.addEventListener('mousemove', (e) => showTip(tipHtml(id), e.clientX, e.clientY));
      hit.addEventListener('mouseenter', () => linkHover(id, true));
      hit.addEventListener('mouseleave', () => { hideTip(); linkHover(id, false); });
      hit.addEventListener('focus', () => { tipAtElement(g.querySelector('.bar'), tipHtml(id)); linkHover(id, true); });
      hit.addEventListener('blur', () => { hideTip(); linkHover(id, false); });
    });

    $('explore-title').textContent = `${t.name} by province`;
    $('explore-sub').textContent = `${D.PERIODS[p]} · ${measureLabel()}${nat !== null ? ' · dashed line = national rate' : ''}`;
    $('explore-table').innerHTML = `<table class="data-table"><thead><tr><th>Province</th><th>Cases</th><th>Per 100 000</th><th>Change vs previous year</th></tr></thead><tbody>` +
      rows.map((r) => {
        const c = D.count(t.id, r.pr.id, p), prev = p > 0 ? D.count(t.id, r.pr.id, p - 1) : null;
        return `<tr><td>${esc(r.pr.name)}</td><td>${fmtInt(c)}</td><td>${fmtRate(D.rate(t.id, r.pr.id, p))}</td><td>${prev ? fmtPct(pct(prev, c)) : 'n/a'}</td></tr>`;
      }).join('') + '</tbody></table>';
  }

  /* ---------- Province map (choropleth, one sequential hue) ---------- */
  const SEQ = ['--seq-1', '--seq-2', '--seq-3', '--seq-4', '--seq-5'];
  function linkHover(id, on) {
    document.querySelectorAll(`[data-prov="${id}"]`).forEach((n) => n.classList.toggle('is-hover', on));
  }
  function renderMap() {
    const G = window.CW_GEO, el = $('chart-map');
    if (!G) return;
    const t = typeById(state.type), p = state.period;
    const vals = D.PROVINCES.map((pr) => value(t.id, pr.id, p));
    const max = niceMax(Math.max(...vals));
    const step = max / SEQ.length;
    const cls = (v) => Math.min(SEQ.length - 1, Math.floor(v / step));
    let s = `<svg viewBox="${G.viewBox}" aria-hidden="true">`;
    D.PROVINCES.forEach((pr, i) => {
      s += `<path class="prov" data-prov="${pr.id}" tabindex="0" fill="var(${SEQ[cls(vals[i])]})" d="${G.provinces[pr.id]}"/>`;
    });
    s += '<g class="map-labels"></g></svg>';
    el.innerHTML = s;
    el.setAttribute('role', 'img');
    el.setAttribute('aria-label', `Map of South Africa's provinces shaded by ${t.name}, ${measureLabel()}, ${D.PERIODS[p]}. Darker means higher. Source: SAPS.`);

    // Province codes at the centre of each shape, ink chosen for contrast with its fill.
    const labels = el.querySelector('.map-labels');
    const nudge = { GP: [0, 0], KZN: [6, 6], WC: [8, -4], EC: [0, 4], NC: [-10, 0] };
    D.PROVINCES.forEach((pr, i) => {
      const b = el.querySelector(`path[data-prov="${pr.id}"]`).getBBox();
      const [dx, dy] = nudge[pr.id] || [0, 0];
      const fill = hexToRgb(cssVar(SEQ[cls(vals[i])]));
      const ink = lum(fill) > 0.3 ? '#14202b' : '#ffffff';
      labels.insertAdjacentHTML('beforeend', `<text x="${b.x + b.width / 2 + dx}" y="${b.y + b.height / 2 + dy + 4}" text-anchor="middle" style="fill:${ink}">${pr.id}</text>`);
    });

    const tipHtml = (id) => {
      const c = D.count(t.id, id, p), rt = D.rate(t.id, id, p);
      return `<b>${esc(areaName(id))}</b> · ${D.PERIODS[p]}<br>${esc(t.name)}<br>${fmtInt(c)} cases<br>${fmtRate(rt)} per 100 000`;
    };
    el.querySelectorAll('.prov').forEach((path) => {
      const id = path.dataset.prov;
      path.addEventListener('mousemove', (e) => { showTip(tipHtml(id), e.clientX, e.clientY); });
      path.addEventListener('mouseenter', () => linkHover(id, true));
      path.addEventListener('mouseleave', () => { hideTip(); linkHover(id, false); });
      path.addEventListener('focus', () => { tipAtElement(path, tipHtml(id)); linkHover(id, true); });
      path.addEventListener('blur', () => { hideTip(); linkHover(id, false); });
    });

    $('map-legend').innerHTML = `<span class="muted small">${state.measure === 'rate' ? 'Per 100 000 people' : 'Recorded cases'}</span>` +
      SEQ.map((v, i) => `<span class="lg"><i style="background:var(${v})"></i>${fmtVal(i * step)}–${fmtVal((i + 1) * step)}</span>`).join('');
  }

  /* ---------- Heatmap: province index vs national rate ---------- */
  function hexToRgb(h) { h = h.replace('#', ''); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); }
  function mix(a, b, t) { return a.map((v, i) => Math.round(v + (b[i] - v) * t)); }
  function lum([r, g, b]) {
    const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  }
  function renderHeatmap() {
    const p = state.period;
    const types = typesInCategory();
    const neg = hexToRgb(cssVar('--viz-neg')), mid = hexToRgb(cssVar('--viz-mid')), pos = hexToRgb(cssVar('--viz-pos'));
    const color = (idx) => {
      const t = Math.max(-1, Math.min(1, Math.log2(idx))); // 0.5× … 2× maps to the full ramp
      return t < 0 ? mix(mid, neg, -t) : mix(mid, pos, t);
    };
    let h = `<table class="heat"><caption class="visually-hidden">Rate per 100 000 relative to the national rate, ${D.PERIODS[p]}. Source: SAPS.</caption><thead><tr><th scope="col">Crime type</th>` +
      D.PROVINCES.map((pr) => `<th scope="col" title="${esc(pr.name)}">${pr.id}</th>`).join('') + '</tr></thead><tbody>';
    types.forEach((t) => {
      const nat = D.rate(t.id, 'ZA', p);
      h += `<tr><th scope="row">${esc(t.name)}</th>`;
      D.PROVINCES.forEach((pr) => {
        const r = D.rate(t.id, pr.id, p);
        if (!(nat > 0)) { h += `<td tabindex="0" style="background:rgb(${mid})" data-tip="<b>${esc(pr.name)}</b> · ${esc(t.name)}<br>No cases recorded nationally" aria-label="${esc(pr.name)}, ${esc(t.name)}: no cases recorded">–</td>`; return; }
        const idx = r / nat, c = color(idx);
        const ink = lum(c) > 0.33 ? '#14202b' : '#ffffff';
        h += `<td tabindex="0" style="background:rgb(${c});color:${ink}" data-tip="<b>${esc(pr.name)}</b> · ${esc(t.name)}<br>${fmtRate(r)} per 100 000<br>National: ${fmtRate(nat)}<br>${idx.toFixed(2)}× the national rate" aria-label="${esc(pr.name)}, ${esc(t.name)}: ${idx.toFixed(1)} times the national rate">${idx.toFixed(1)}×</td>`;
      });
      h += '</tr>';
    });
    h += '</tbody></table>';
    const wrap = $('heatmap');
    wrap.innerHTML = h;
    wrap.querySelectorAll('td').forEach((td) => {
      td.addEventListener('mousemove', (e) => showTip(td.dataset.tip, e.clientX, e.clientY));
      td.addEventListener('mouseleave', hideTip);
      td.addEventListener('focus', () => tipAtElement(td, td.dataset.tip));
      td.addEventListener('blur', hideTip);
    });
    const cat = state.category === 'all' ? 'All categories' : catById(state.category).name;
    $('heat-sub').textContent = `${cat} · ${D.PERIODS[p]} · 1.0× means the same rate per 100 000 as South Africa overall.`;
  }

  /* ---------- Trend line chart ---------- */
  function renderChips() {
    const full = state.trendAreas.length >= 4;
    $('trend-chips').innerHTML = AREAS.map((a) => {
      const on = state.trendAreas.includes(a.id);
      const sw = on ? `style="background:var(${SLOTS[slotOf[a.id]]})"` : '';
      return `<button type="button" class="chip" data-area="${a.id}" aria-pressed="${on}"${!on && full ? ' disabled' : ''}><span class="sw" ${sw}></span>${esc(a.name)}</button>`;
    }).join('');
  }
  on('trend-chips', 'click', (e) => {
    const b = e.target.closest('.chip');
    if (!b || b.disabled) return;
    const id = b.dataset.area;
    if (state.trendAreas.includes(id)) {
      if (state.trendAreas.length === 1) return;
      state.trendAreas = state.trendAreas.filter((a) => a !== id);
      delete slotOf[id];
    } else {
      const used = Object.values(slotOf);
      slotOf[id] = [0, 1, 2, 3].find((s) => !used.includes(s));
      state.trendAreas.push(id);
    }
    renderChips();
    renderTrend();
    const again = $('trend-chips').querySelector(`[data-area="${id}"]`);
    if (again) again.focus();
  });

  function renderTrend() {
    const el = $('chart-trend');
    const t = typeById(state.type);
    const series = state.trendAreas.map((a) => ({ id: a, name: areaName(a), color: cssVar(SLOTS[slotOf[a]]), vals: D.PERIODS.map((_, i) => value(t.id, a, i)) }));
    const W = Math.max(300, el.clientWidth), narrow = W < 560;
    const m = { t: 16, r: narrow ? 16 : 120, b: 30, l: narrow ? 46 : 62 };
    const H = narrow ? 280 : 340;
    const pw = W - m.l - m.r, ph = H - m.t - m.b;
    const max = niceMax(Math.max(...series.flatMap((s) => s.vals)));
    const n = D.PERIODS.length;
    const x = (i) => m.l + (i / (n - 1)) * pw;
    const y = (v) => m.t + ph - (v / max) * ph;
    const short = (v) => (state.measure === 'count' && v >= 10000 ? `${Math.round(v / 1000).toLocaleString('en-ZA')}k` : fmtVal(v));
    let s = `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true">`;
    for (let k = 0; k <= 4; k++) {
      const v = (k / 4) * max;
      s += `<line class="grid" x1="${m.l}" x2="${m.l + pw}" y1="${y(v)}" y2="${y(v)}"/><text x="${m.l - 8}" y="${y(v) + 4}" text-anchor="end">${short(v)}</text>`;
    }
    D.PERIODS.forEach((per, i) => {
      if (narrow && n > 6 && i % 3 !== 0 && i !== n - 1) return;
      s += `<text x="${x(i)}" y="${H - 8}" text-anchor="middle">${per}</text>`;
    });
    series.forEach((se) => {
      s += `<path class="line" stroke="${se.color}" d="${se.vals.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('')}"/>`;
    });
    // Direct labels at line ends, nudged apart so they never collide.
    if (!narrow) {
      const ends = series.map((se) => ({ se, y: y(se.vals[n - 1]) })).sort((a, b) => a.y - b.y);
      for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 15) ends[i].y = ends[i - 1].y + 15;
      ends.forEach((e) => { s += `<text class="series-end" x="${x(n - 1) + 10}" y="${e.y + 4}">${esc(e.se.name)}</text>`; });
    }
    s += `<g class="hover" visibility="hidden"><line class="crosshair" y1="${m.t}" y2="${m.t + ph}"/>` +
      series.map((se) => `<circle class="dot" r="5" fill="${se.color}"/>`).join('') + '</g>';
    s += `<rect class="hit" x="${m.l}" y="${m.t}" width="${pw}" height="${ph}" tabindex="0"/></svg>`;
    el.innerHTML = s;
    el.setAttribute('role', 'img');
    el.setAttribute('aria-label', `Line chart of ${t.name}, ${measureLabel()}, ${D.PERIODS[0]} to ${D.PERIODS[n - 1]}, for ${series.map((x2) => x2.name).join(', ')}. Source: SAPS.`);

    const hover = el.querySelector('.hover'), hit = el.querySelector('.hit');
    let idx = n - 1;
    const place = (i, cx, cy) => {
      idx = i;
      hover.setAttribute('visibility', 'visible');
      hover.querySelector('line').setAttribute('x1', x(i));
      hover.querySelector('line').setAttribute('x2', x(i));
      hover.querySelectorAll('circle').forEach((c, k) => { c.setAttribute('cx', x(i)); c.setAttribute('cy', y(series[k].vals[i])); });
      const rows = series.map((se) => [se, se.vals[i]]).sort((a, b) => b[1] - a[1])
        .map(([se, v]) => `<span class="sw" style="background:${se.color}"></span>${esc(se.name)}: <b>${fmtVal(v)}</b>`).join('<br>');
      showTip(`<b>${D.PERIODS[i]}</b> · ${esc(t.name)}<br>${rows}`, cx, cy);
    };
    hit.addEventListener('mousemove', (e) => {
      const svg = el.querySelector('svg').getBoundingClientRect();
      const px = ((e.clientX - svg.left) / svg.width) * W;
      place(Math.max(0, Math.min(n - 1, Math.round(((px - m.l) / pw) * (n - 1)))), e.clientX, e.clientY);
    });
    const off = () => { hover.setAttribute('visibility', 'hidden'); hideTip(); };
    hit.addEventListener('mouseleave', off);
    hit.addEventListener('blur', off);
    const kb = () => { const r = hit.getBoundingClientRect(); place(idx, r.left + ((x(idx) - m.l) / pw) * r.width, r.top + 20); };
    hit.addEventListener('focus', kb);
    hit.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        idx = Math.max(0, Math.min(n - 1, idx + (e.key === 'ArrowRight' ? 1 : -1)));
        kb();
      }
    });

    $('trend-title').textContent = `${t.name}: five years of change`;
    $('trend-table').innerHTML = `<table class="data-table"><thead><tr><th>Period</th>${series.map((se) => `<th>${esc(se.name)}</th>`).join('')}</tr></thead><tbody>` +
      D.PERIODS.map((per, i) => `<tr><td>${per}</td>${series.map((se) => `<td>${fmtVal(se.vals[i])}</td>`).join('')}</tr>`).join('') + '</tbody></table>';
  }

  /* ---------- Period comparison ---------- */
  fillSelect($('p-area'), areaOpts, state.pArea);
  fillSelect($('p-from'), periodOpts, state.pFrom);
  fillSelect($('p-to'), periodOpts, state.pTo);
  on('p-area', 'change', (e) => { state.pArea = e.target.value; renderPeriods(); });
  on('p-from', 'change', (e) => { state.pFrom = +e.target.value; renderPeriods(); });
  on('p-to', 'change', (e) => { state.pTo = +e.target.value; renderPeriods(); });

  function changeCell(ch) {
    const w = Math.min(Math.abs(ch), 20) / 20 * 50; // ±20% or more fills one half of the bar
    const side = ch >= 0 ? `left:50%;width:${w}%;background:var(--viz-pos)` : `right:50%;width:${w}%;background:var(--viz-neg)`;
    return `<div class="change-cell"><span class="${ch > 0 ? 'delta-up' : 'delta-down'}">${fmtPct(ch)}</span><span class="change-bar" aria-hidden="true"><i style="${side}"></i></span></div>`;
  }
  function renderPeriods() {
    const a = state.pArea, f = state.pFrom, to = state.pTo;
    const cats = state.category === 'all' ? D.CATEGORIES : [catById(state.category)];
    let h = `<table class="data-table"><caption class="visually-hidden">Recorded cases in ${esc(areaName(a))}, ${D.PERIODS[f]} compared with ${D.PERIODS[to]}. Source: SAPS.</caption>
      <thead><tr><th>Crime type</th><th>${D.PERIODS[f]}</th><th>${D.PERIODS[to]}</th><th>Difference</th><th>Change</th></tr></thead><tbody>`;
    cats.forEach((c) => {
      h += `<tr class="cat-row"><td colspan="5">${esc(c.name)}</td></tr>`;
      c.types.forEach(([id, name]) => {
        const va = D.count(id, a, f), vb = D.count(id, a, to);
        h += `<tr><td>${esc(name)}</td><td>${fmtInt(va)}</td><td>${fmtInt(vb)}</td><td>${vb - va > 0 ? '+' : ''}${fmtInt(vb - va)}</td><td>${changeCell(pct(va, vb))}</td></tr>`;
      });
    });
    $('period-table').innerHTML = h + '</tbody></table>';
  }

  /* ---------- Reports ---------- */
  const rep = { area: 'ZA', period: last, cats: D.CATEGORIES.map((c) => c.id), compare: true };
  fillSelect($('r-area'), areaOpts, rep.area);
  fillSelect($('r-period'), periodOpts, rep.period);
  if ($('r-cats')) $('r-cats').insertAdjacentHTML('beforeend', D.CATEGORIES.map((c) =>
    `<label><input type="checkbox" value="${c.id}" checked> ${esc(c.name)}</label>`).join(''));
  on('r-area', 'change', (e) => { rep.area = e.target.value; renderReport(); });
  on('r-period', 'change', (e) => { rep.period = +e.target.value; renderReport(); });
  on('r-compare', 'change', (e) => { rep.compare = e.target.checked; renderReport(); });
  on('r-cats', 'change', () => {
    rep.cats = [...$('r-cats').querySelectorAll('input:checked')].map((i) => i.value);
    renderReport();
  });

  function reportRows() {
    const p = rep.period, prevOk = rep.compare && p > 0;
    const rows = [];
    D.CATEGORIES.filter((c) => rep.cats.includes(c.id)).forEach((c) => {
      c.types.forEach(([id, name]) => {
        const cases = D.count(id, rep.area, p);
        const row = { category: c.name, type: name, cases, rate: D.rate(id, rep.area, p) };
        if (prevOk) { row.prev = D.count(id, rep.area, p - 1); row.change = pct(row.prev, cases); }
        rows.push(row);
      });
    });
    return rows;
  }
  function renderReport() {
    const p = rep.period, prevOk = rep.compare && p > 0, rows = reportRows();
    let h = `<header><div><p class="eyebrow">CrimeWatch report</p><h3>${esc(areaName(rep.area))} · ${D.PERIODS[p]}</h3></div>
      <p class="meta">Generated ${new Date().toLocaleDateString('en-ZA', { day: 'numeric', month: 'long', year: 'numeric' })}<br><span class="sample-tag">Source: SAPS</span></p></header>`;
    if (!rows.length) {
      h += '<p class="muted">Pick at least one category to build a report.</p>';
    } else {
      h += `<div class="table-wrap"><table class="data-table"><thead><tr><th>Crime type</th><th>Cases</th><th>Per 100 000</th>${prevOk ? `<th>${D.PERIODS[p - 1]}</th><th>Change</th>` : ''}</tr></thead><tbody>`;
      let cat = '';
      rows.forEach((r) => {
        if (r.category !== cat) { cat = r.category; h += `<tr class="cat-row"><td colspan="${prevOk ? 5 : 3}">${esc(cat)}</td></tr>`; }
        h += `<tr><td>${esc(r.type)}</td><td>${fmtInt(r.cases)}</td><td>${fmtRate(r.rate)}</td>${prevOk ? `<td>${fmtInt(r.prev)}</td><td><span class="${r.change > 0 ? 'delta-up' : 'delta-down'}">${fmtPct(r.change)}</span></td>` : ''}</tr>`;
      });
      h += '</tbody></table></div>';
    }
    h += '<p class="report-note">Source: South African Police Service published crime statistics (saps.gov.za). Financial year April to March. Rates per 100 000 use Stats SA Census 2022 population. Earlier years as restated in the 2025/26 quarterly releases.</p>';
    $('report-preview').innerHTML = h;
  }
  function downloadCsv() {
    const rows = reportRows();
    if (!rows.length) return;
    const p = rep.period, prevOk = rep.compare && p > 0;
    const head = ['Area', 'Period', 'Category', 'Crime type', 'Cases', 'Rate per 100000'];
    if (prevOk) head.push(`Cases ${D.PERIODS[p - 1]}`, 'Change %');
    const q = (v) => `"${String(v).replace(/"/g, '""')}"`;
    const lines = [head.map(q).join(',')];
    rows.forEach((r) => {
      const l = [areaName(rep.area), D.PERIODS[p], r.category, r.type, r.cases, r.rate.toFixed(1)];
      if (prevOk) l.push(r.prev, r.change.toFixed(1));
      lines.push(l.map(q).join(','));
    });
    lines.push('', q('Source: South African Police Service crime statistics, 2025/26 quarterly releases (saps.gov.za). Financial years April-March.'));
    lines.push(q('Rates per 100000 use Stats SA Census 2022 population. Compiled by CrimeWatch (concept preview, not an official SAPS product).'));
    const blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `crimewatch-${rep.area.toLowerCase()}-${D.PERIODS[p].replace('/', '-')}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  on('r-csv', 'click', downloadCsv);
  on('r-print', 'click', () => window.print());

  /* ---------- Home: latest release at a glance ---------- */
  function renderGlance() {
    const ids = ['murder', 'sexual', 'robbery-agg', 'carjacking', 'burglary-res', 'all-17'];
    const p = last, q = last - 1;
    $('glance').innerHTML = `<table class="data-table"><caption class="visually-hidden">South Africa, ${D.PERIODS[q]} compared with ${D.PERIODS[p]}. Source: SAPS.</caption>
      <thead><tr><th>Crime type</th><th>${D.PERIODS[q]}</th><th>${D.PERIODS[p]}</th><th>Change</th></tr></thead><tbody>` +
      ids.map((id) => {
        const t = typeById(id), a = D.count(id, 'ZA', q), b = D.count(id, 'ZA', p);
        return `<tr><td><a href="explore.html" data-type="${id}">${esc(t.name)}</a></td><td>${fmtInt(a)}</td><td>${fmtInt(b)}</td><td>${changeCell(pct(a, b))}</td></tr>`;
      }).join('') + '</tbody></table>';
    // Clicking a crime opens the explorer already set to it.
    $('glance').addEventListener('click', (e) => {
      const a = e.target.closest('a[data-type]');
      if (!a) return;
      const t = typeById(a.dataset.type);
      state.type = t.id; state.category = t.category; state.period = last;
      saveFilters();
    });
  }

  /* ---------- Home masthead artwork: province outlines ---------- */
  function renderHeroArt() {
    const G = window.CW_GEO;
    if (!G) return;
    $('hero-art').innerHTML = `<svg viewBox="${G.viewBox}" preserveAspectRatio="xMidYMid meet">` +
      D.PROVINCES.map((pr) => `<path d="${G.provinces[pr.id]}"/>`).join('') + '</svg>';
  }

  /* ---------- Render (only what this page has) ---------- */
  function renderAll() {
    if ($('hero-kpis')) renderKpis();
    if ($('chart-provinces')) renderProvinceChart();
    if ($('chart-map')) renderMap();
    if ($('heatmap')) renderHeatmap();
    if ($('chart-trend')) renderTrend();
    if ($('period-table')) renderPeriods();
    saveFilters();
  }
  if ($('trend-chips')) renderChips();
  renderAll();
  if ($('report-preview')) renderReport();
  if ($('glance')) renderGlance();
  if ($('hero-art')) renderHeroArt();

  let rt;
  window.addEventListener('resize', () => {
    clearTimeout(rt);
    rt = setTimeout(() => { if ($('chart-provinces')) renderProvinceChart(); if ($('chart-trend')) renderTrend(); }, 120);
  });
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if ($('trend-chips')) renderChips(); renderAll(); });
  window.addEventListener('scroll', hideTip, { passive: true });
})();
