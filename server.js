const express = require('express');
const fetch = require('node-fetch');
const app = express();

app.use(express.json());
app.use(express.static(__dirname));

// ── CLAUDE AI ENDPOINT ──
app.post('/api/claude', async (req, res) => {
  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': 'PASTE_YOUR_KEY_HERE',
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify(req.body)
    });
    const data = await response.json();
    res.json(data);
  } catch (err) {
    console.error('Claude API error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// ── RSS NEWS FEED ENDPOINT ──
const KEYWORDS = ['iran','irgc','tehran','hormuz','pentagon','centcom','nuclear','sanction','missile','strait','middle east','us military','persian gulf','trump','israel','hezbollah','hamas','gulf','iraq','syria','drone','warship','navy','air force','geopolit','conflict','war','attack','weapon','defense','diplomacy','ceasefire','oil','crude'];

const FEEDS = [
  { url: 'https://feeds.reuters.com/reuters/topNews', source: 'Reuters' },
  { url: 'https://feeds.reuters.com/Reuters/worldNews', source: 'Reuters World' },
  { url: 'https://feeds.bbci.co.uk/news/world/middle_east/rss.xml', source: 'BBC Middle East' },
  { url: 'https://feeds.bbci.co.uk/news/world/rss.xml', source: 'BBC World' },
  { url: 'https://www.aljazeera.com/xml/rss/all.xml', source: 'Al Jazeera' },
  { url: 'https://rss.nytimes.com/services/xml/rss/nyt/World.xml', source: 'NY Times' },
  { url: 'https://feeds.washingtonpost.com/rss/world', source: 'Washington Post' },
  { url: 'https://www.theguardian.com/world/rss', source: 'The Guardian' }
];

function decodeHtml(str) {
  return str.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&#39;/g,"'").replace(/&quot;/g,'"').replace(/&#\d+;/g,'').trim();
}

function parseRSS(xml, source) {
  const items = [];
  const itemRegex = /<item[^>]*>([\s\S]*?)<\/item>/g;
  let match;
  while ((match = itemRegex.exec(xml)) !== null) {
    const block = match[1];
    // Title - handle CDATA and plain
    const titleMatch = block.match(/<title[^>]*><!\[CDATA\[([\s\S]*?)\]\]><\/title>/) || block.match(/<title[^>]*>([\s\S]*?)<\/title>/);
    const title = titleMatch ? decodeHtml(titleMatch[1]) : '';
    // Link - handle various formats
    const linkMatch = block.match(/<link[^>]*>(https?:\/\/[^\s<]+)<\/link>/) || block.match(/<link[^>]*href="([^"]+)"/) || block.match(/<guid[^>]*>(https?:\/\/[^\s<]+)<\/guid>/);
    const link = linkMatch ? linkMatch[1].trim() : '';
    // Date
    const dateMatch = block.match(/<pubDate[^>]*>([\s\S]*?)<\/pubDate>/) || block.match(/<dc:date[^>]*>([\s\S]*?)<\/dc:date>/) || block.match(/<updated[^>]*>([\s\S]*?)<\/updated>/);
    const pubDate = dateMatch ? dateMatch[1].trim() : new Date().toUTCString();
    // Extract image from media:content, enclosure, or description
    const imgMatch = block.match(/<media:content[^>]+url="([^"]+\.(?:jpg|jpeg|png|webp))"/) ||
                     block.match(/<enclosure[^>]+url="([^"]+\.(?:jpg|jpeg|png|webp))"/) ||
                     block.match(/<media:thumbnail[^>]+url="([^"]+)"/) ||
                     block.match(/<img[^>]+src="(https?:\/\/[^"]+\.(?:jpg|jpeg|png|webp))"/) ;
    const image = imgMatch ? imgMatch[1] : null;

    if (title.length > 5) {
      items.push({ title, link, pubDate, source, image });
    }
  }
  return items;
}

app.get('/api/rss', async (req, res) => {
  try {
    const results = await Promise.allSettled(
      FEEDS.map(feed =>
        (async () => {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 20000);
          try {
            const r = await fetch(feed.url, {
              headers: { 'User-Agent': 'Mozilla/5.0' },
              signal: controller.signal
            });
            const xml = await r.text();
            clearTimeout(timer);
            return parseRSS(xml, feed.source);
          } catch(err) {
            clearTimeout(timer);
            console.warn(feed.source + ' failed:', err.message);
            return [];
          }
        })()
      )
    );

    let allItems = results.flatMap(r => r.status === 'fulfilled' ? r.value : []);
    let items = allItems.filter(item => KEYWORDS.some(k => item.title.toLowerCase().includes(k)));

    // Fall back to all articles if no keyword matches
    if (items.length === 0) {
      console.log('No keyword matches — showing all articles');
      items = allItems;
    }

    // Sort by date, newest first
    items.sort((a, b) => new Date(b.pubDate) - new Date(a.pubDate));

    // Deduplicate by similar title
    const seen = new Set();
    items = items.filter(item => {
      const key = item.title.toLowerCase().slice(0, 40);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    console.log('RSS fetched:', items.length, 'articles');
    res.json({ items: items.slice(0, 20) });
  } catch (err) {
    console.error('RSS error:', err.message);
    res.status(500).json({ error: err.message, items: [] });
  }
});

// ── OIL PRICE ENDPOINT ──
app.get('/api/oil', async (req, res) => {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    const r = await fetch(
      'https://query1.finance.yahoo.com/v8/finance/chart/BZ=F?interval=1d&range=5d',
      { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: controller.signal }
    );
    clearTimeout(timer);
    const data = await r.json();
    const meta = data?.chart?.result?.[0]?.meta;
    if (!meta) throw new Error('No data');
    const price = meta.regularMarketPrice;
    const prev  = meta.chartPreviousClose;
    const change = price - prev;
    const changePct = (change / prev) * 100;

    // Get last 5 days of closing prices for sparkline
    const closes = data?.chart?.result?.[0]?.indicators?.quote?.[0]?.close || [];
    const timestamps = data?.chart?.result?.[0]?.timestamp || [];
    const history = timestamps.slice(-10).map((t, i) => ({
      time: new Date(t * 1000).toLocaleDateString('en',{month:'short',day:'numeric'}),
      price: closes[closes.length - 10 + i]
    })).filter(d => d.price != null);

    res.json({ price, change, changePct, history, currency: meta.currency });
  } catch(err) {
    console.warn('Oil price error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

app.listen(3000, () => console.log('STRATWATCH running at http://localhost:3000'));
