/* NexoPulse – Central Client Configuration (No secrets — public pricing & merchant VPA only) */
(function (TV) {
  const FX_CACHE_KEY = 'np_fx_usd_inr_v1';
  const FX_CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours

  // Change MONTHLY_PRICE_USD here (and in Supabase Edge Function env MONTHLY_PRICE_USD) once finalized.
  const pricing = {
    ANNUAL_PRICE_USD: 19,
    MONTHLY_PRICE_USD: 5, // Configurable placeholder until finalized
    MONTHLY_PRICE_FINALIZED: false,
    DEFAULT_USD_TO_INR: 85.0,
    MERCHANT_UPI_VPA: '7892570421-p53d@ybl',
    MERCHANT_NAME: 'NexoPulse',
    STRIPE_CHECKOUT_URL: '',   // Optional: hosted Stripe Payment Link / Edge Function endpoint
    RAZORPAY_CHECKOUT_URL: ''  // Optional: hosted Razorpay Payment Link / Edge Function endpoint
  };

  let liveUsdToInr = pricing.DEFAULT_USD_TO_INR;
  let fxSource = 'configured';

  try {
    const cached = JSON.parse(localStorage.getItem(FX_CACHE_KEY) || 'null');
    if (cached && cached.rate > 50 && cached.rate < 150) {
      liveUsdToInr = Number(cached.rate);
      fxSource = Date.now() - cached.ts < FX_CACHE_TTL_MS ? 'live (cached)' : 'cached';
    }
  } catch (_) {}

  async function refreshUsdToInr() {
    try {
      const res = await fetch('https://open.er-api.com/v6/latest/USD', { cache: 'no-store' });
      if (!res.ok) throw new Error('FX fetch failed');
      const data = await res.json();
      const inr = Number(data && data.rates && data.rates.INR);
      if (inr > 50 && inr < 150) {
        liveUsdToInr = Number(inr.toFixed(2));
        fxSource = 'live';
        try {
          localStorage.setItem(FX_CACHE_KEY, JSON.stringify({ rate: liveUsdToInr, ts: Date.now() }));
        } catch (_) {}
      }
    } catch (_) {
      // Keep cached or configured default silently
    }
    return { rate: liveUsdToInr, source: fxSource };
  }

  function getPlanAmount(planType) {
    const usd = planType === 'monthly' ? pricing.MONTHLY_PRICE_USD : pricing.ANNUAL_PRICE_USD;
    const inr = Number((usd * liveUsdToInr).toFixed(2));
    return { planType, usd, inr, fxRate: liveUsdToInr, fxSource };
  }

  function buildUpiUri(planType) {
    const { usd, inr } = getPlanAmount(planType);
    const note = `NexoPulse Pro ${planType === 'annual' ? 'Annual' : 'Monthly'} ($${usd})`;
    return `upi://pay?pa=${encodeURIComponent(pricing.MERCHANT_UPI_VPA)}&pn=${encodeURIComponent(pricing.MERCHANT_NAME)}&am=${inr.toFixed(2)}&cu=INR&tn=${encodeURIComponent(note)}`;
  }

  TV.config = {
    pricing,
    getUsdToInr: () => ({ rate: liveUsdToInr, source: fxSource }),
    refreshUsdToInr,
    getPlanAmount,
    buildUpiUri
  };
})(window.TV = window.TV || {});
