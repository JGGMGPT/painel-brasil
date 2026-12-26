// Gráfico de linhas: passar o dedo ou o mouse, setas do teclado, arrastar para ampliar.
(function (raiz) {
  const DIA = 864e5, T = s => typeof s === 'number' ? s : Date.parse(s + 'T12:00:00Z');
  const n = (v, d = 2) => v.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
  const dt = (t, o) => new Date(t).toLocaleDateString('pt-BR', { timeZone: 'UTC', ...o });
  const dia = t => dt(t, { day: '2-digit', month: '2-digit', year: 'numeric' });
  const mes = t => dt(t, { month: 'short', year: '2-digit' }).replace(/\.? de /g, ' ');
  const em = (s, t) => { let a = 0, b = s.length - 1, r = null; while (a <= b) { const m = a + b >> 1; if (s[m][0] <= t) { r = s[m]; a = m + 1; } else b = m - 1; } return r; };

  // o: {series:[{nome,cor,pontos,degrau}], fmt, curto, rotulo, eixoX, dicaX, zoom, tabela}
  function Grafico(el, o) {
    const S = o.series.map(s => ({ ...s, pontos: s.pontos.map(p => [T(p[0]), p[1]]) })), fora = new Set();
    const eixoX = o.eixoX || mes, dicaX = o.dicaX || dia, muitas = S.length > 1;
    let corte = null, foco = null;
    el.innerHTML = (muitas ? '<div class="leg" role="group" aria-label="Mostrar ou esconder linhas">' + S.map((s, i) => `<button type="button" aria-pressed="true" data-i="${i}"><i style="background:${s.cor}"></i>${s.nome}</button>`).join('') + '</div>' : '') +
      `<div class="plot" tabindex="0" role="img" aria-label="${o.rotulo}. Use as setas para ler os valores."></div>` +
      `<div class="dica sub"><span>${o.zoom === false ? '' : 'Arraste com o mouse para ampliar um período.'}</span><button type="button" hidden>Ver tudo</button></div>` +
      '<details><summary>Ver os números</summary><div class="rolar"></div></details>';
    const plot = el.querySelector('.plot'), volta = el.querySelector('.dica button'), leg = el.querySelector('.leg');
    if (leg) leg.onclick = e => { const b = e.target.closest('button'); if (!b) return; const i = +b.dataset.i; if (fora.has(i)) fora.delete(i); else if (fora.size < S.length - 1) fora.add(i); b.setAttribute('aria-pressed', !fora.has(i)); desenhar(); };
    volta.onclick = () => { corte = null; desenhar(); };

    function desenhar() {
      const W = plot.clientWidth; if (!W) return;
      const vis = S.filter((_, i) => !fora.has(i)).map(s => ({ ...s, p: corte ? s.pontos.filter(p => p[0] >= corte[0] && p[0] <= corte[1]) : s.pontos })).filter(s => s.p.length);
      if (!vis.length) { corte = null; return; }
      const datas = [...new Set(vis.flatMap(s => s.p.map(p => p[0])))].sort((a, b) => a - b);
      const x0 = datas[0], x1 = Math.max(datas[datas.length - 1], x0 + 1), vs = vis.flatMap(s => s.p.map(p => p[1]));
      let lo = Infinity, hi = -Infinity; for (const v of vs) { if (v < lo) lo = v; if (v > hi) hi = v; }
      if (o.zero) lo = Math.min(0, lo); if (hi === lo) { hi += 1; lo -= 1; }
      const bruto = (hi - lo) / 4, pot = 10 ** Math.floor(Math.log10(bruto)), passo = [1, 2, 2.5, 5, 10].map(k => k * pot).find(k => k >= bruto);
      const y0 = Math.floor(lo / passo) * passo, y1 = Math.ceil(hi / passo) * passo;
      const H = 300, L = 58, R = 72, A = 10, B = 26, X = t => L + (t - x0) / (x1 - x0) * (W - L - R), Y = v => A + (y1 - v) / (y1 - y0) * (H - A - B);
      let g = `<svg viewBox="0 0 ${W} ${H}" height="${H}" aria-hidden="true">`;
      for (let i = 0; y0 + i * passo <= y1 + passo / 9; i++) { const v = y0 + i * passo; g += `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--grid)"/><text x="${L - 8}" y="${Y(v) + 4}" text-anchor="end">${o.curto(v, passo)}</text>`; }
      const k = W < 500 ? 2 : 5; for (let i = 0; i <= k; i++) { const t = x0 + (x1 - x0) * i / k; g += `<text x="${X(t)}" y="${H - 4}" text-anchor="${i ? i === k ? 'end' : 'middle' : 'start'}">${eixoX(t)}</text>`; }
      const fins = [];
      vis.forEach(s => { let d = ''; s.p.forEach((p, j) => { const x = X(p[0]).toFixed(1), y = Y(p[1]).toFixed(1); d += j ? s.degrau ? `H${x}V${y}` : `L${x} ${y}` : `M${x} ${y}`; });
        const u = s.p[s.p.length - 1]; g += `<path d="${d}" fill="none" stroke="${s.cor}" stroke-width="2" stroke-linejoin="round"${s.traco ? ' stroke-dasharray="5 4"' : ''}/><circle cx="${X(u[0])}" cy="${Y(u[1])}" r="4" fill="${s.cor}" stroke="var(--surface)" stroke-width="2"/>`;
        fins.push({ x: W - R + 8, y: Y(u[1]) + 4, t: o.curto(u[1]) }); });
      fins.sort((a, b) => a.y - b.y).forEach((f, i) => { if (i) f.y = Math.max(f.y, fins[i - 1].y + 14); });
      const sobra = fins[fins.length - 1].y - (H - B); if (sobra > 0) fins.forEach(f => f.y -= sobra);
      fins.forEach(f => g += `<text x="${f.x}" y="${f.y}" style="fill:var(--ink)">${f.t}</text>`);
      plot.innerHTML = g + `<rect class="sel" y="${A}" height="${H - A - B}" fill="var(--faixa)" visibility="hidden"/><line class="mira" y1="${A}" y2="${H - B}" stroke="var(--axis)" visibility="hidden"/></svg><div class="tip"></div>`;
      const mira = plot.querySelector('.mira'), tip = plot.querySelector('.tip'), sel = plot.querySelector('.sel');
      volta.hidden = !corte;
      const perto = t => { const r = em(datas.map(d => [d]), t), i = r ? datas.indexOf(r[0]) : 0; return i + 1 < datas.length && datas[i + 1] - t < t - datas[i] ? i + 1 : i; };
      const aqui = e => { const x = e.clientX - plot.getBoundingClientRect().left; return Math.min(x1, Math.max(x0, x0 + (x - L) / (W - L - R) * (x1 - x0))); };
      function mostrar(i) { foco = i; const d = datas[i], x = X(d); mira.setAttribute('x1', x); mira.setAttribute('x2', x); mira.setAttribute('visibility', 'visible');
        tip.innerHTML = `<b>${dicaX(d)}</b>` + vis.map(s => { const p = em(s.p, d); return p ? `<br><i style="background:${s.cor}"></i>${s.nome}: ${o.fmt(p[1])}` : ''; }).join('');
        tip.style.display = 'block'; tip.style.left = Math.max(0, Math.min(W - tip.offsetWidth, x + (x > W / 2 ? -tip.offsetWidth - 10 : 10))) + 'px'; }
      const sumir = () => { tip.style.display = 'none'; mira.setAttribute('visibility', 'hidden'); foco = null; };
      let ini = null;
      plot.onpointerdown = e => { if (o.zoom !== false && e.pointerType === 'mouse' && e.button === 0) { ini = aqui(e); plot.setPointerCapture(e.pointerId); } else mostrar(perto(aqui(e))); };
      plot.onpointermove = e => { const t = aqui(e); mostrar(perto(t)); if (ini !== null) { sel.setAttribute('x', X(Math.min(ini, t))); sel.setAttribute('width', Math.abs(X(t) - X(ini))); sel.setAttribute('visibility', 'visible'); } };
      plot.onpointerup = e => { if (ini === null) return; const a = Math.min(ini, aqui(e)), b = Math.max(ini, aqui(e)); ini = null; sel.setAttribute('visibility', 'hidden'); if (X(b) - X(a) > 12 && datas.filter(d => d >= a && d <= b).length > 2) { corte = [a, b]; desenhar(); } };
      plot.onpointercancel = () => { ini = null; sel.setAttribute('visibility', 'hidden'); };
      plot.onpointerleave = sumir; plot.onblur = sumir; plot.ondblclick = () => { corte = null; desenhar(); };
      plot.onkeydown = e => { const m = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (e.key === 'Escape') { corte = null; desenhar(); } if (!m) return; e.preventDefault(); const q = Math.max(1, Math.round(datas.length / 60)); mostrar(foco === null ? datas.length - 1 : Math.max(0, Math.min(datas.length - 1, foco + m * q))); };
      const salto = Math.max(1, Math.ceil(datas.length / 60)), linhas = datas.filter((_, i) => (datas.length - 1 - i) % salto === 0).reverse();
      el.querySelector('.rolar').innerHTML = `<table><tr><th>${o.colunaX || 'Data'}</th>${vis.map(s => `<th>${s.nome}</th>`).join('')}</tr>` + linhas.map(d => `<tr><td>${dicaX(d)}</td>${vis.map(s => { const p = em(s.p, d); return `<td>${p ? o.fmt(p[1]) : '–'}</td>`; }).join('')}</tr>`).join('') + '</table>';
    }
    desenhar();
    if (el._obs) el._obs.disconnect(); let w = plot.clientWidth;
    el._obs = new ResizeObserver(() => { if (plot.clientWidth !== w) { w = plot.clientWidth; desenhar(); } }); el._obs.observe(plot);
  }
  raiz.Graf = { Grafico, n, dia, mes, dt, em, T, DIA };
})(this);
