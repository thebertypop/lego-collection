import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface FetchedOffer {
  merchant_name: string;
  price: number;
  shipping_price: number;
  condition: string;
  url: string | null;
}

interface MerchantTarget {
  name: string;
  urls: string[];
  shipping: number;
  canUseApify?: boolean;
}

const BROWSER_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  'Accept-Language': 'fr-FR,fr;q=0.9',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  Cookie: 'lc-main=fr_FR; i18n_redirected=fr; country=FR; lang=fr',
};

function parseRawNumber(raw: string | number | null | undefined): number | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'number') {
    return !Number.isNaN(raw) && Number.isFinite(raw) ? Number(raw.toFixed(2)) : null;
  }

  const cleaned = String(raw)
    .replace(/\u00a0/g, ' ')
    .replace(/[^\d,.\s]/g, '')
    .trim()
    .replace(/\s+/g, '');

  if (!cleaned) return null;

  let normalized = cleaned;
  if (cleaned.includes(',') && cleaned.includes('.')) {
    normalized = cleaned.replace(/\./g, '').replace(',', '.');
  } else if (cleaned.includes(',')) {
    normalized = cleaned.replace(',', '.');
  }

  const val = Number(normalized);
  if (Number.isNaN(val) || !Number.isFinite(val)) return null;
  return Number(val.toFixed(2));
}

function isPlausibleSetPrice(price: number | null, officialPrice: number | null): price is number {
  if (price === null || Number.isNaN(price) || price <= 15 || price > 5000) {
    return false;
  }
  if (officialPrice !== null && officialPrice > 30) {
    // Un set neuf chez un marchand est rarement à moins de 65 % du prix catalogue LEGO
    const minReasonable = Math.max(25, Number((officialPrice * 0.65).toFixed(2)));
    const maxReasonable = Number((officialPrice * 2.0).toFixed(2));
    if (price < minReasonable || price > maxReasonable) {
      return false;
    }
  }
  return true;
}

function extractPriceFromHtml(
  html: string,
  setNum: string,
  officialPrice: number | null
): number | null {
  // Vérifie que le numéro du set apparaît bien dans le HTML pour éviter les pages génériques
  if (!html.includes(setNum)) {
    return null;
  }

  // 1. JSON-LD schema.org Product / Offer
  const jsonLdMatches = html.matchAll(
    /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi
  );
  for (const match of jsonLdMatches) {
    try {
      const parsed = JSON.parse(match[1]);
      const queue = Array.isArray(parsed) ? [...parsed] : [parsed];
      while (queue.length > 0) {
        const node = queue.shift();
        if (!node || typeof node !== 'object') continue;

        if (node.offers) {
          const offersArr = Array.isArray(node.offers) ? node.offers : [node.offers];
          for (const off of offersArr) {
            const candidate =
              parseRawNumber(off?.price) ??
              parseRawNumber(off?.lowPrice) ??
              parseRawNumber(off?.highPrice);
            if (isPlausibleSetPrice(candidate, officialPrice)) {
              return candidate;
            }
          }
        }

        for (const v of Object.values(node)) {
          if (v && typeof v === 'object') queue.push(v);
        }
      }
    } catch {
      // JSON-LD invalide ignoré
    }
  }

  // 2. Meta tags prix produit
  const metaPatterns = [
    /<meta[^>]+property=["']product:price:amount["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+name=["']twitter:data1["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+itemprop=["']price["'][^>]+content=["']([^"']+)["']/i,
  ];
  for (const re of metaPatterns) {
    const m = html.match(re);
    if (m?.[1]) {
      const p = parseRawNumber(m[1]);
      if (isPlausibleSetPrice(p, officialPrice)) {
        return p;
      }
    }
  }

  // 3. Prix en euros plausibles dans la fenêtre autour du numéro de set
  const idx = html.indexOf(setNum);
  const windowText = html.slice(Math.max(0, idx - 1000), idx + 2500);
  const priceMatches = [
    ...windowText.matchAll(/(\d{1,3}(?:[\s\u00a0]?\d{3})*(?:[.,]\d{2}))\s*€/g),
  ];

  const candidates: number[] = [];
  for (const pm of priceMatches) {
    const p = parseRawNumber(pm[1]);
    if (isPlausibleSetPrice(p, officialPrice)) {
      candidates.push(p);
    }
  }

  if (candidates.length === 0) return null;

  if (officialPrice !== null && officialPrice > 0) {
    candidates.sort(
      (a, b) => Math.abs(a - officialPrice) - Math.abs(b - officialPrice)
    );
    return candidates[0];
  }

  return Math.max(...candidates);
}

async function fetchFromBrickset(setNumWithSuffix: string): Promise<{
  officialPrice: number | null;
  bricksetUrl: string | null;
}> {
  const apiKey = Deno.env.get('BRICKSET_API_KEY');
  if (!apiKey) return { officialPrice: null, bricksetUrl: null };

  const userHash = Deno.env.get('BRICKSET_USER_HASH') || '';
  const params = JSON.stringify({
    setNumber: setNumWithSuffix,
  });

  const url = `https://brickset.com/api/v3.asmx/getSets?apiKey=${encodeURIComponent(
    apiKey
  )}&userHash=${encodeURIComponent(userHash)}&params=${encodeURIComponent(params)}`;

  const res = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!res.ok) return { officialPrice: null, bricksetUrl: null };

  const data = await res.json();
  const firstSet = data?.sets?.[0];
  if (!firstSet) return { officialPrice: null, bricksetUrl: null };

  const rawRetail =
    firstSet?.LEGOCom?.FR?.retailPrice ??
    firstSet?.LEGOCom?.DE?.retailPrice ??
    firstSet?.LEGOCom?.US?.retailPrice ??
    null;

  const parsed = parseRawNumber(rawRetail);
  return {
    officialPrice: parsed && parsed > 5 && parsed <= 5000 ? parsed : null,
    bricksetUrl: firstSet?.bricksetURL || null,
  };
}

function isBlockedRedirect(finalUrl: string): boolean {
  return /joybuy\.co\.uk/i.test(finalUrl);
}

async function tryDirectScrape(
  merchantName: string,
  urls: string[],
  setNum: string,
  shippingPrice: number,
  officialPrice: number | null
): Promise<FetchedOffer | null> {
  for (const targetUrl of urls) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(targetUrl, {
        headers: BROWSER_HEADERS,
        redirect: 'follow',
        signal: controller.signal,
      });
      clearTimeout(timer);

      if (!res.ok) continue;

      const finalUrl = res.url || targetUrl;
      if (isBlockedRedirect(finalUrl)) continue;

      const html = await res.text();
      const price = extractPriceFromHtml(html, setNum, officialPrice);
      if (price !== null) {
        return {
          merchant_name: merchantName,
          price,
          shipping_price: shippingPrice,
          condition: 'Neuf',
          url: finalUrl,
        };
      }
    } catch {
      // Ignore les erreurs réseau/timeout
    }
  }
  return null;
}

async function tryApifyFallback(
  merchantName: string,
  targetUrl: string,
  setNum: string,
  shippingPrice: number,
  officialPrice: number | null
): Promise<FetchedOffer | null> {
  const token = Deno.env.get('APIFY_TOKEN');
  const actorId = Deno.env.get('APIFY_ACTOR_ID');
  if (!token || !actorId) return null;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);

    const runRes = await fetch(
      `https://api.apify.com/v2/acts/${encodeURIComponent(
        actorId
      )}/run-sync-get-dataset-items?token=${encodeURIComponent(token)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          startUrls: [{ url: targetUrl }],
          maxCrawledRequestsPerCrawl: 1,
        }),
        signal: controller.signal,
      }
    );
    clearTimeout(timer);

    if (!runRes.ok) return null;
    const items = await runRes.json();
    if (!Array.isArray(items) || items.length === 0) return null;

    for (const row of items) {
      const resolvedUrl = String(row?.url || targetUrl);
      if (isBlockedRedirect(resolvedUrl)) continue;

      const directCandidate =
        parseRawNumber(row?.price) ??
        parseRawNumber(row?.currentPrice) ??
        parseRawNumber(row?.offerPrice);

      if (isPlausibleSetPrice(directCandidate, officialPrice)) {
        return {
          merchant_name: merchantName,
          price: directCandidate,
          shipping_price: shippingPrice,
          condition: 'Neuf',
          url: resolvedUrl,
        };
      }

      const rawHtmlOrText =
        typeof row?.html === 'string'
          ? row.html
          : typeof row?.text === 'string'
          ? row.text
          : '';
      if (rawHtmlOrText) {
        const extracted = extractPriceFromHtml(rawHtmlOrText, setNum, officialPrice);
        if (extracted !== null) {
          return {
            merchant_name: merchantName,
            price: extracted,
            shipping_price: shippingPrice,
            condition: 'Neuf',
            url: resolvedUrl,
          };
        }
      }
    }
  } catch {
    // Fallback silencieux si Apify échoue ou dépasse le délai
  }

  return null;
}

function buildMerchantTargets(cleanSetNum: string): MerchantTarget[] {
  return [
    {
      name: 'Amazon.fr',
      urls: [`https://www.amazon.fr/dp/${cleanSetNum}`],
      shipping: 0,
      canUseApify: true,
    },
    {
      name: 'E.Leclerc',
      urls: [`https://www.e.leclerc/fp/lego-${cleanSetNum}`],
      shipping: 0,
    },
    {
      name: 'Galaxus.fr',
      urls: [`https://www.galaxus.fr/fr/product/${cleanSetNum}`],
      shipping: 0,
      canUseApify: true,
    },
    {
      name: 'BrickShop.eu',
      urls: [`https://www.brickshop.eu/lego/lego-${cleanSetNum}.html`],
      shipping: 4.95,
    },
    {
      name: 'Carrefour.fr',
      urls: [`https://www.carrefour.fr/p/lego-${cleanSetNum}`],
      shipping: 0,
    },
    {
      name: 'Darty.com',
      urls: [`https://www.darty.com/nav/achat/jouets/lego/lego-${cleanSetNum}.html`],
      shipping: 0,
    },
    {
      name: 'Fnac.com',
      urls: [`https://www.fnac.com/lego-${cleanSetNum}`],
      shipping: 0,
    },
    {
      name: 'Auchan.fr',
      urls: [`https://www.auchan.fr/lego-${cleanSetNum}/p`],
      shipping: 0,
    },
    {
      name: 'Cdiscount.com',
      urls: [`https://www.cdiscount.com/juniors/lego/lego-${cleanSetNum}.html`],
      shipping: 4.99,
    },
    {
      name: 'theplace2brick.fr',
      urls: [`https://www.theplace2brick.fr/lego-${cleanSetNum}`],
      shipping: 4.9,
    },
    {
      name: 'Brickmo (FR)',
      urls: [`https://www.brickmo.com/fr/lego-${cleanSetNum}`],
      shipping: 4.95,
    },
    {
      name: 'ltoys.lu',
      urls: [`https://www.ltoys.lu/lego-${cleanSetNum}`],
      shipping: 4.9,
    },
    {
      name: 'letzshop.lu (FR)',
      urls: [`https://www.letzshop.lu/fr/products/lego-${cleanSetNum}`],
      shipping: 4.9,
    },
    {
      name: 'Alternate.fr',
      urls: [`https://www.alternate.fr/LEGO/${cleanSetNum}/html/product/${cleanSetNum}`],
      shipping: 5.99,
    },
    {
      name: 'tradeinn.com/kidinn (FR)',
      urls: [`https://www.tradeinn.com/kidinn/fr/lego-${cleanSetNum}/p`],
      shipping: 5.99,
    },
    {
      name: 'rueducommerce.com',
      urls: [`https://www.rueducommerce.com/p-lego-${cleanSetNum}.html`],
      shipping: 4.99,
    },
    {
      name: 'Conrad.fr',
      urls: [`https://www.conrad.fr/fr/p/lego-${cleanSetNum}.html`],
      shipping: 5.95,
    },
    {
      name: 'pccomponentes (ES/FR)',
      urls: [`https://www.pccomponentes.com/lego-${cleanSetNum}`],
      shipping: 5.95,
    },
    {
      name: 'JouéClub.fr',
      urls: [`https://www.joueclub.fr/lego-${cleanSetNum}.html`],
      shipping: 4.99,
    },
    {
      name: 'La Grande Récré (FR)',
      urls: [`https://www.lagranderecre.fr/lego-${cleanSetNum}.html`],
      shipping: 4.99,
    },
    {
      name: 'Cultura.com',
      urls: [`https://www.cultura.com/p-lego-${cleanSetNum}.html`],
      shipping: 4.95,
    },
  ];
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Authentification requise.' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { setId, legoSetNumber, officialPrice, allowApify = false } = await req.json();

    if (!setId || !legoSetNumber) {
      return new Response(
        JSON.stringify({ error: 'setId et legoSetNumber sont requis.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const {
      data: { user },
      error: userErr,
    } = await supabase.auth.getUser();

    if (userErr || !user) {
      return new Response(
        JSON.stringify({ error: 'Utilisateur non authentifié.' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const rawSetNum = String(legoSetNumber).trim();
    const cleanSetNum = rawSetNum.split('-')[0];
    const setNumWithSuffix = rawSetNum.includes('-') ? rawSetNum : `${cleanSetNum}-1`;

    // 1. Données de référence Brickset + base sets
    const { data: existingSetRow } = await supabase
      .from('sets')
      .select('official_price')
      .eq('id', setId)
      .maybeSingle();

    const bricksetInfo = await fetchFromBrickset(setNumWithSuffix);
    const resolvedOfficialPrice =
      parseRawNumber(officialPrice) ??
      parseRawNumber(existingSetRow?.official_price) ??
      bricksetInfo.officialPrice ??
      null;

    if (resolvedOfficialPrice !== null && resolvedOfficialPrice > 5) {
      await supabase
        .from('sets')
        .update({ official_price: resolvedOfficialPrice })
        .eq('id', setId);
    }

    // 2. Garde-fous pour économiser les crédits Apify
    const allowedMerchants = new Set(
      (Deno.env.get('APIFY_ALLOWED_MERCHANTS') || 'Amazon.fr')
        .split(',')
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean)
    );

    const targetSets = new Set(
      (Deno.env.get('APIFY_TARGET_SETS') || '')
        .split(',')
        .map((s) => s.trim().split('-')[0])
        .filter(Boolean)
    );

    const cooldownHours = Math.max(1, Number(Deno.env.get('APIFY_COOLDOWN_HOURS') || '24'));
    const cooldownCutoff = Date.now() - cooldownHours * 60 * 60 * 1000;

    const { data: recentAutoOffers } = await supabase
      .from('set_price_offers')
      .select('merchant_name, created_at')
      .eq('set_id', setId)
      .eq('user_id', user.id)
      .eq('is_manual', false);

    const recentlyCheckedMerchants = new Set(
      (recentAutoOffers || [])
        .filter((r) => new Date(r.created_at).getTime() >= cooldownCutoff)
        .map((r) => String(r.merchant_name).trim().toLowerCase())
    );

    const isSetEligibleForApify =
      Boolean(allowApify) || (targetSets.size > 0 && targetSets.has(cleanSetNum));

    // 3. Scraping direct par lots + Apify strictement encadré
    const merchantTargets = buildMerchantTargets(cleanSetNum);
    const fetchedOffers: FetchedOffer[] = [];
    const unavailableMerchants: string[] = [];
    let apifyCallsUsed = 0;

    const batchSize = 6;
    for (let i = 0; i < merchantTargets.length; i += batchSize) {
      const batch = merchantTargets.slice(i, i + batchSize);
      const batchResults = await Promise.all(
        batch.map(async (target) => {
          let found = await tryDirectScrape(
            target.name,
            target.urls,
            cleanSetNum,
            target.shipping,
            resolvedOfficialPrice
          );

          const merchantKey = target.name.trim().toLowerCase();
          const canTriggerApify =
            !found &&
            Boolean(target.canUseApify) &&
            isSetEligibleForApify &&
            allowedMerchants.has(merchantKey) &&
            !recentlyCheckedMerchants.has(merchantKey);

          if (canTriggerApify) {
            apifyCallsUsed += 1;
            found = await tryApifyFallback(
              target.name,
              target.urls[0],
              cleanSetNum,
              target.shipping,
              resolvedOfficialPrice
            );
          }

          return { target, found };
        })
      );

      for (const { target, found } of batchResults) {
        if (found) {
          fetchedOffers.push(found);
        } else {
          unavailableMerchants.push(target.name);
        }
      }
    }

    // 4. Remplacer les anciennes offres automatiques non-manuelles de l'utilisateur
    await supabase
      .from('set_price_offers')
      .delete()
      .eq('set_id', setId)
      .eq('user_id', user.id)
      .eq('is_manual', false);

    if (fetchedOffers.length > 0) {
      const { error: insertErr } = await supabase.from('set_price_offers').insert(
        fetchedOffers.map((o) => ({
          user_id: user.id,
          set_id: setId,
          merchant_name: o.merchant_name,
          price: o.price,
          shipping_price: o.shipping_price,
          condition: o.condition,
          url: o.url,
          is_manual: false,
        }))
      );
      if (insertErr) throw insertErr;
    }

    // 5. Mettre à jour l'historique des prix uniquement avec des prix plausibles
    const { data: allOffers } = await supabase
      .from('set_price_offers')
      .select('*')
      .eq('set_id', setId)
      .eq('user_id', user.id);

    const priceCandidates: number[] = [];
    const shipCandidates: number[] = [];

    for (const row of allOffers || []) {
      const p = Number(row.price);
      const s = Number(row.shipping_price || 0);
      if (isPlausibleSetPrice(p, resolvedOfficialPrice)) {
        priceCandidates.push(p);
        shipCandidates.push(p + (Number.isNaN(s) ? 0 : Math.max(0, s)));
      }
    }

    if (resolvedOfficialPrice !== null && resolvedOfficialPrice > 0) {
      priceCandidates.push(resolvedOfficialPrice);
      shipCandidates.push(resolvedOfficialPrice);
    }

    if (priceCandidates.length > 0) {
      await supabase.from('set_price_history').insert({
        set_id: setId,
        lowest_price: Math.min(...priceCandidates),
        lowest_price_with_shipping: Math.min(...shipCandidates),
      });
    }

    return new Response(
      JSON.stringify({
        offers: allOffers || [],
        fetchedCount: fetchedOffers.length,
        unavailableMerchants,
        officialPrice: resolvedOfficialPrice,
        apifyCallsUsed,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err: any) {
    return new Response(
      JSON.stringify({ error: err.message || 'Erreur lors de la récupération des prix.' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});