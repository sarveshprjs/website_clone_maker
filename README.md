# Website Cloner — AI Agent

A beautiful full-stack app that clones any public website into a single HTML file using Claude AI + web search.

```
website-cloner/
├── backend/          Node.js + Express + Anthropic SDK
│   ├── server.js     Streaming SSE endpoint
│   ├── package.json
│   └── .env.example  → copy to .env and add your API key
└── frontend/         React + Vite
    ├── src/
    │   ├── App.jsx   Main UI component
    │   ├── App.css   All styles
    │   ├── index.css Global tokens
    │   └── main.jsx  React entry
    ├── index.html
    └── vite.config.js
```

## Setup

### 1. Backend
```bash
cd backend
npm install
cp .env.example .env
# Edit .env — add your ANTHROPIC_API_KEY
npm run dev
# Running on http://localhost:3001
```

### 2. Frontend
```bash
cd frontend
npm install
npm run dev
# Running on http://localhost:5173
```

Open http://localhost:5173 in your browser.

## How it works

1. You paste a URL and pick cloning options
2. React frontend POSTs to /clone on the Node backend
3. Backend calls Claude claude-sonnet-4-20250514 with web_search tool enabled
4. Claude visits the URL, analyses the design, streams back a full HTML clone
5. Frontend receives HTML via Server-Sent Events and renders live in an iframe
6. Preview, copy, or download the result

## Requirements
- Node.js 18+
- Anthropic API key — https://console.anthropic.com
