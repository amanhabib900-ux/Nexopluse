/* NexoPulse – View 5: Interactive Risk Management Calculator */
(function (TV) {
  function render(container) {
    const userCurr = (TV.store.state.user && TV.store.state.user.currency) || '$';
    const pre = TV.store.state.calcPrefill;
    TV.store.state.calcPrefill = null;
    const asset = TV.data.getAsset(pre ? pre.symbol : TV.store.state.selectedSymbol);
    const defaultDir = pre ? pre.direction : 'Long';
    const defaultEntry = pre ? pre.entry : asset.price;
    const defaultSL = pre && pre.stopLoss ? pre.stopLoss : Number((asset.price * (defaultDir === 'Long' ? 0.98 : 1.02)).toFixed(asset.decimals));
    const defaultTP = pre && pre.takeProfit ? pre.takeProfit : Number((asset.price * (defaultDir === 'Long' ? 1.045 : 0.955)).toFixed(asset.decimals));
    const defaultRisk = (TV.store.state.user && TV.store.state.user.defaultRisk) || 1.0;

    container.innerHTML = `
      <div class="stack">
        <div class="grid-calc">
          <!-- Input Panel -->
          <section class="panel">
            <div class="panel-header">
              <div>
                <h2 class="panel-title">${TV.icon('calc', 16)} Position Sizing Parameters</h2>
                <div class="panel-subtitle">Adjust inputs to calculate position size, R:R, and risk exposure live.</div>
              </div>
              <div class="seg-group">
                <button type="button" class="seg-btn ${defaultDir === 'Long' ? 'active' : ''}" data-cdir="Long">Long</button>
                <button type="button" class="seg-btn ${defaultDir === 'Short' ? 'active' : ''}" data-cdir="Short">Short</button>
              </div>
            </div>
            <div class="panel-body stack">
              <div class="grid-2">
                <div class="field">
                  <label for="c-sym">Instrument Preset</label>
                  <select id="c-sym" class="select">
                    ${TV.data.market.assets.map((a) => `<option value="${a.symbol}" ${a.symbol === asset.symbol ? 'selected' : ''}>${a.symbol} (${TV.data.formatPrice(a.price, a.decimals)})</option>`).join('')}
                  </select>
                </div>
                <div class="field">
                  <label for="c-curr">Account Currency</label>
                  <select id="c-curr" class="select">
                    <option value="$" ${userCurr === '$' ? 'selected' : ''}>USD ($)</option>
                    <option value="€" ${userCurr === '€' ? 'selected' : ''}>EUR (€)</option>
                    <option value="£" ${userCurr === '£' ? 'selected' : ''}>GBP (£)</option>
                    <option value="₹" ${userCurr === '₹' ? 'selected' : ''}>INR (₹)</option>
                  </select>
                </div>
              </div>

              <div class="field">
                <label for="c-bal">Account Balance</label>
                <input id="c-bal" class="input mono" type="number" step="any" min="1" value="10000" />
              </div>

              <div class="field">
                <label for="c-risk">Risk Percentage per Trade <span class="mono" id="c-risk-lbl">${Number(defaultRisk).toFixed(2)}%</span></label>
                <input id="c-risk-range" type="range" min="0.25" max="5" step="0.25" value="${defaultRisk}" />
                <div class="row" style="gap:6px;margin-top:2px">
                  ${[0.5, 1, 1.5, 2, 3].map((p) => `<button type="button" class="chip" data-rpct="${p}">${p}%</button>`).join('')}
                  <input id="c-risk" class="input mono" type="number" step="0.05" min="0.05" max="100" value="${defaultRisk}" style="width:82px;margin-left:auto;padding:4px 8px" aria-label="Exact risk percentage" />
                </div>
              </div>

              <div class="grid-3">
                <div class="field">
                  <label for="c-entry">Entry Price</label>
                  <input id="c-entry" class="input mono" type="number" step="any" value="${defaultEntry}" />
                </div>
                <div class="field">
                  <label for="c-sl">Stop-Loss Price</label>
                  <input id="c-sl" class="input mono" type="number" step="any" value="${defaultSL}" />
                </div>
                <div class="field">
                  <label for="c-tp">Take-Profit Price</label>
                  <input id="c-tp" class="input mono" type="number" step="any" value="${defaultTP}" />
                </div>
              </div>

              <div class="grid-2">
                <div class="field">
                  <label for="c-lev">Leverage (optional)</label>
                  <input id="c-lev" class="input mono" type="number" min="1" max="100" step="1" value="1" />
                </div>
                <div class="field">
                  <label for="c-fee">Est. Round-Trip Fees (%)</label>
                  <input id="c-fee" class="input mono" type="number" min="0" max="5" step="0.02" value="0.08" />
                </div>
              </div>

              <div id="c-warnings" class="stack" style="gap:8px"></div>
            </div>
          </section>

          <!-- Results Panel -->
          <section class="stack">
            <div class="grid-2">
              <div class="stat-card" style="border-top:3px solid var(--accent)">
                <div class="stat-label">Recommended Position Size</div>
                <div class="stat-value" id="out-size">—</div>
                <div class="stat-meta" id="out-unit">units</div>
              </div>
              <div class="stat-card" style="border-top:3px solid var(--accent-cyan)">
                <div class="stat-label">Risk-to-Reward Ratio</div>
                <div class="stat-value" id="out-rr">—</div>
                <div class="stat-meta" id="out-be">Break-even win rate: —</div>
              </div>
              <div class="stat-card" style="border-top:3px solid var(--bear)">
                <div class="stat-label">Potential Loss (At Stop)</div>
                <div class="stat-value text-bear" id="out-loss">—</div>
                <div class="stat-meta" id="out-risk-pct">—</div>
              </div>
              <div class="stat-card" style="border-top:3px solid var(--bull)">
                <div class="stat-label">Potential Profit (At Target)</div>
                <div class="stat-value text-bull" id="out-profit">—</div>
                <div class="stat-meta" id="out-roi">—</div>
              </div>
            </div>

            <div class="panel">
              <div class="panel-header"><h3 class="panel-title">Risk vs Reward Visualization</h3></div>
              <div class="panel-body stack" style="gap:10px">
                <div class="rr-visual">
                  <div class="rr-risk" id="bar-risk" style="width:35%">Risk</div>
                  <div class="rr-reward" id="bar-reward" style="width:65%">Reward</div>
                </div>
                <div class="grid-3" style="font-size:12.5px">
                  <div class="level-box"><small>Position Value</small><strong id="out-notional">—</strong></div>
                  <div class="level-box"><small>Margin Required</small><strong id="out-margin">—</strong></div>
                  <div class="level-box"><small>Est. Fees</small><strong id="out-fees">—</strong></div>
                </div>
                <div style="margin-top:4px">
                  <div class="text-muted" style="font-size:11px;font-weight:700;text-transform:uppercase;margin-bottom:6px">R-Multiple Target Ladder</div>
                  <div class="grid-3" id="out-ladder"></div>
                </div>
              </div>
            </div>

            <div class="panel">
              <div class="panel-header"><h3 class="panel-title">Consecutive Loss Drawdown Simulation</h3></div>
              <div class="table-wrap">
                <table class="data-table">
                  <thead><tr><th>Losing Streak</th><th class="text-right">Remaining Equity</th><th class="text-right">Drawdown</th><th class="text-right">Gain Needed to Recover</th></tr></thead>
                  <tbody id="out-drawdown"></tbody>
                </table>
              </div>
            </div>
          </section>
        </div>
      </div>
    `;

    let direction = defaultDir;

    function compute() {
      const curr = container.querySelector('#c-curr').value;
      const sym = container.querySelector('#c-sym').value;
      const a = TV.data.getAsset(sym);
      const balance = Math.max(0, Number(container.querySelector('#c-bal').value) || 0);
      const riskPct = Math.max(0, Number(container.querySelector('#c-risk').value) || 0);
      const entry = Number(container.querySelector('#c-entry').value) || 0;
      const sl = Number(container.querySelector('#c-sl').value) || 0;
      const tp = Number(container.querySelector('#c-tp').value) || 0;
      const lev = Math.max(1, Number(container.querySelector('#c-lev').value) || 1);
      const feePct = Math.max(0, Number(container.querySelector('#c-fee').value) || 0);

      const warnings = [];
      const stopDist = Math.abs(entry - sl);
      const rewardDist = Math.abs(tp - entry);

      if (direction === 'Long' && sl >= entry && entry > 0) {
        warnings.push({ kind: 'bear', text: 'For a Long trade, Stop Loss must be below the Entry Price.' });
      }
      if (direction === 'Short' && sl <= entry && entry > 0) {
        warnings.push({ kind: 'bear', text: 'For a Short trade, Stop Loss must be above the Entry Price.' });
      }
      if (direction === 'Long' && tp <= entry && entry > 0) {
        warnings.push({ kind: 'warn', text: 'For a Long trade, Take Profit is normally above the Entry Price.' });
      }
      if (direction === 'Short' && tp >= entry && entry > 0) {
        warnings.push({ kind: 'warn', text: 'For a Short trade, Take Profit is normally below the Entry Price.' });
      }
      if (riskPct > 2) {
        warnings.push({ kind: 'warn', text: `Risking ${riskPct.toFixed(2)}% per trade exceeds the common 0.5%–2% capital preservation range.` });
      }

      const riskAmount = balance * (riskPct / 100);
      const units = stopDist > 0 ? riskAmount / stopDist : 0;
      const notional = units * entry;
      const margin = notional / lev;
      const estFees = notional * (feePct / 100);
      const netLoss = riskAmount + estFees;
      const grossProfit = units * rewardDist;
      const netProfit = Math.max(0, grossProfit - estFees);
      const rr = stopDist > 0 ? rewardDist / stopDist : 0;
      const beWinRate = rr > 0 ? (1 / (1 + rr)) * 100 : 100;

      if (margin > balance && balance > 0) {
        warnings.push({ kind: 'warn', text: `Required margin (${TV.data.formatCurrency(margin, curr)}) exceeds your account balance. Increase leverage or widen/reduce risk.` });
      }
      if (rr > 0 && rr < 1.5) {
        warnings.push({ kind: 'warn', text: `Risk-to-reward ratio (1:${rr.toFixed(2)}) is below 1:1.5 — requires a higher win rate (${beWinRate.toFixed(1)}%+) to break even.` });
      }

      container.querySelector('#c-warnings').innerHTML = warnings.map((w) =>
        `<div class="banner banner-${w.kind}" style="padding:8px 11px;font-size:12px">${TV.icon('alert', 14)}<span>${w.text}</span></div>`
      ).join('');

      container.querySelector('#out-size').textContent = units >= 100 ? units.toLocaleString('en-US', { maximumFractionDigits: 2 }) : units.toFixed(4);
      container.querySelector('#out-unit').textContent = `${a.unit} of ${a.symbol}`;
      container.querySelector('#out-rr').textContent = rr > 0 ? `1 : ${rr.toFixed(2)}` : '—';
      container.querySelector('#out-be').textContent = `Break-even win rate: ${beWinRate.toFixed(1)}%`;
      container.querySelector('#out-loss').textContent = TV.data.formatCurrency(-netLoss, curr);
      container.querySelector('#out-risk-pct').textContent = `${riskPct.toFixed(2)}% planned + fees`;
      container.querySelector('#out-profit').textContent = TV.data.formatCurrency(netProfit, curr);
      container.querySelector('#out-roi').textContent = balance > 0 ? `+${((netProfit / balance) * 100).toFixed(2)}% account return` : '—';
      container.querySelector('#out-notional').textContent = TV.data.formatCurrency(notional, curr);
      container.querySelector('#out-margin').textContent = TV.data.formatCurrency(margin, curr) + (lev > 1 ? ` (${lev}x)` : '');
      container.querySelector('#out-fees').textContent = TV.data.formatCurrency(estFees, curr);

      const tot = Math.max(0.0001, netLoss + netProfit);
      const rW = Math.min(82, Math.max(18, (netLoss / tot) * 100));
      container.querySelector('#bar-risk').style.width = rW + '%';
      container.querySelector('#bar-risk').textContent = `Risk ${TV.data.formatCurrency(netLoss, curr)}`;
      container.querySelector('#bar-reward').style.width = (100 - rW) + '%';
      container.querySelector('#bar-reward').textContent = `Reward ${TV.data.formatCurrency(netProfit, curr)}`;

      const ladderDir = direction === 'Long' ? 1 : -1;
      container.querySelector('#out-ladder').innerHTML = [1, 2, 3].map((r) => {
        const px = entry + ladderDir * stopDist * r;
        const pVal = riskAmount * r;
        return `<div class="level-box"><small>${r}R Target</small><strong class="text-bull">${TV.data.formatPrice(px, a.decimals)}</strong><div class="text-muted mono" style="font-size:10.5px">+${TV.data.formatCurrency(pVal, curr)}</div></div>`;
      }).join('');

      container.querySelector('#out-drawdown').innerHTML = [3, 5, 8, 10].map((n) => {
        const rem = balance * Math.pow(1 - riskPct / 100, n);
        const dd = (1 - rem / (balance || 1)) * 100;
        const rec = rem > 0 ? ((balance / rem) - 1) * 100 : 0;
        return `
          <tr>
            <td><strong>${n} losses</strong> in a row</td>
            <td class="text-right mono">${TV.data.formatCurrency(rem, curr)}</td>
            <td class="text-right mono text-bear">-${dd.toFixed(1)}%</td>
            <td class="text-right mono text-warn">+${rec.toFixed(1)}%</td>
          </tr>
        `;
      }).join('');
    }

    container.querySelectorAll('[data-cdir]').forEach((b) => {
      b.onclick = () => {
        direction = b.dataset.cdir;
        container.querySelectorAll('[data-cdir]').forEach((x) => x.classList.toggle('active', x === b));
        const a = TV.data.getAsset(container.querySelector('#c-sym').value);
        const entry = Number(container.querySelector('#c-entry').value) || a.price;
        container.querySelector('#c-sl').value = (entry * (direction === 'Long' ? 0.98 : 1.02)).toFixed(a.decimals);
        container.querySelector('#c-tp').value = (entry * (direction === 'Long' ? 1.045 : 0.955)).toFixed(a.decimals);
        compute();
      };
    });

    container.querySelector('#c-sym').onchange = () => {
      const a = TV.data.getAsset(container.querySelector('#c-sym').value);
      container.querySelector('#c-entry').value = a.price;
      container.querySelector('#c-sl').value = (a.price * (direction === 'Long' ? 0.98 : 1.02)).toFixed(a.decimals);
      container.querySelector('#c-tp').value = (a.price * (direction === 'Long' ? 1.045 : 0.955)).toFixed(a.decimals);
      compute();
    };

    const rRange = container.querySelector('#c-risk-range');
    const rInput = container.querySelector('#c-risk');
    const rLbl = container.querySelector('#c-risk-lbl');
    rRange.oninput = () => { rInput.value = rRange.value; rLbl.textContent = Number(rRange.value).toFixed(2) + '%'; compute(); };
    rInput.oninput = () => { rRange.value = Math.min(5, rInput.value); rLbl.textContent = Number(rInput.value || 0).toFixed(2) + '%'; compute(); };
    container.querySelectorAll('[data-rpct]').forEach((b) => {
      b.onclick = () => {
        rInput.value = b.dataset.rpct;
        rRange.value = b.dataset.rpct;
        rLbl.textContent = Number(b.dataset.rpct).toFixed(2) + '%';
        compute();
      };
    });

    ['#c-bal', '#c-entry', '#c-sl', '#c-tp', '#c-lev', '#c-fee', '#c-curr'].forEach((sel) => {
      container.querySelector(sel).oninput = compute;
      container.querySelector(sel).onchange = compute;
    });

    compute();
  }

  TV.views = TV.views || {};
  TV.views.calculator = { render };
})(window.TV = window.TV || {});
