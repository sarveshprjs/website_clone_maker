import express from 'express';
import cors from 'cors';
import Anthropic from '@anthropic-ai/sdk';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors({ origin: ['http://localhost:5173', 'http://localhost:3000'] }));
app.use(express.json());

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

// ─── Health check ──────────────────────────────────────────────────────────
app.get('/health', (_req, res) => res.json({ status: 'ok' }));

// ─── Clone endpoint (streaming SSE) ────────────────────────────────────────
app.post('/clone', async (req, res) => {
  const { url, options = [] } = req.body;

  if (!url || !url.startsWith('http')) {
    return res.status(400).json({ error: 'A valid URL is required.' });
  }

  // Build feature list from options
  const featureMap = {
    layout:      'recreate the structural layout faithfully',
    styles:      'match the color scheme, typography, fonts, and visual style precisely',
    content:     'preserve all visible text content and copy',
    responsive:  'make it fully responsive with mobile-first media queries',
    interactive: 'recreate navigation menus, dropdowns, and interactive UI elements',
  };
  const features = options.filter(o => featureMap[o]).map(o => featureMap[o]);
  if (features.length === 0) features.push(...Object.values(featureMap).slice(0, 3));

  const prompt = `You are an expert frontend engineer specialising in pixel-perfect website cloning.

Use web_search to visit and thoroughly analyse this URL: ${url}

Your task: ${features.join('; ')}.

STRICT INSTRUCTIONS:
1. Use web_search to fetch, read, and deeply understand the website at: ${url}
2. Study its: hero section, navigation, typography, color palette, spacing, imagery, sections, footer
3. Generate ONE complete, self-contained HTML file that faithfully clones the website
4. Embed ALL CSS in a <style> tag — no external stylesheets except Google Fonts CDN if needed
5. Replace all images with https://placehold.co/WIDTHxHEIGHT/BGCOLOR/TEXTCOLOR — match original dimensions and colors
6. Recreate SVG icons inline where needed
7. The output must look stunning and nearly identical to the original
8. Output ONLY raw HTML starting with <!DOCTYPE html> — absolutely no markdown, no code fences, no explanation text before or after

Start your output with <!DOCTYPE html> immediately:`;

  // Set up SSE
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');

  const send = (event, data) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);

  try {
    send('status', { message: 'Connecting to AI agent…' });

    const stream = await client.messages.stream({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 8000,
      tools: [{ type: 'web_search_20250305', name: 'web_search' }],
      messages: [{ role: 'user', content: prompt }],
    });

    let htmlBuffer = '';
    let isCapturing = false;
    let toolUseCount = 0;

    for await (const event of stream) {
      // Track tool use (web searches)
      if (event.type === 'content_block_start' && event.content_block?.type === 'tool_use') {
        toolUseCount++;
        send('status', { message: `Searching the web (${toolUseCount})…` });
      }

      // Stream text deltas
      if (event.type === 'content_block_delta' && event.delta?.type === 'text_delta') {
        const chunk = event.delta.text;

        if (!isCapturing) {
          htmlBuffer += chunk;
          // Detect start of HTML
          const doctypeIdx = htmlBuffer.indexOf('<!DOCTYPE html>');
          const htmlIdx = htmlBuffer.indexOf('<html');
          const startIdx = doctypeIdx !== -1 ? doctypeIdx : htmlIdx !== -1 ? htmlIdx : -1;

          if (startIdx !== -1) {
            isCapturing = true;
            htmlBuffer = htmlBuffer.slice(startIdx);
            send('status', { message: 'Generating clone…' });
            send('chunk', { text: htmlBuffer });
            htmlBuffer = '';
          }
        } else {
          send('chunk', { text: chunk });
        }
      }

      if (event.type === 'message_stop') {
        send('done', { message: 'Clone complete!' });
        break;
      }
    }
  } catch (err) {
    console.error('Clone error:', err);
    send('error', { message: err.message || 'Something went wrong. Please try again.' });
  } finally {
    res.end();
  }
});

app.listen(PORT, () => {
  console.log(`\n🚀  Website Cloner backend running on http://localhost:${PORT}\n`);
});
