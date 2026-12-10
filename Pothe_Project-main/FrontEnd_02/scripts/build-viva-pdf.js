const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const rootDir = path.resolve(__dirname, '..');
const mdPath = path.join(rootDir, 'docs', 'technical-viva-qa.md');
const htmlPath = path.join(rootDir, 'docs', 'technical-viva-qa.html');
const pdfPath = path.join(rootDir, 'docs', 'technical-viva-qa.pdf');

console.log('1. Reading markdown document...');
const markdown = fs.readFileSync(mdPath, 'utf8');

console.log('2. Converting markdown to base HTML with marked...');
const rawHtml = execSync(`npx --yes marked "${mdPath}"`, { encoding: 'utf8' });

console.log('3. Enhancing HTML with rich styling and diagrams...');

// Pathway 1 Infographic Replacement
const pathway1Html = `
<div class="pathway-card">
  <div class="pathway-title">Pathway 1: Checker Verification & Passenger Counting Pipeline</div>
  <div class="steps-grid">
    <div class="step-item">
      <div class="step-num">Step 1</div>
      <div class="step-heading">Station Check-In</div>
      <div class="step-desc">Checker arrives at physical station (e.g. Farmgate) and selects station in Checker App.</div>
    </div>
    <div class="step-arrow">➔</div>
    <div class="step-item">
      <div class="step-num">Step 2</div>
      <div class="step-heading">50m Geofence Check</div>
      <div class="step-desc">App queries device GPS. Haversine distance must be ≤ 50m. If outside, logging is locked.</div>
    </div>
    <div class="step-arrow">➔</div>
    <div class="step-item">
      <div class="step-num">Step 3</div>
      <div class="step-heading">3-Tap Counter</div>
      <div class="step-desc">Selects bus (e.g., BRTC-04). Taps boarding (+8) and alighting (-3) with 48px touch buttons.</div>
    </div>
    <div class="step-arrow">➔</div>
    <div class="step-item">
      <div class="step-num">Step 4</div>
      <div class="step-heading">60s Grace Window</div>
      <div class="step-desc">Local undo countdown timer displays. Checker can rectify errors immediately without supervisor override.</div>
    </div>
    <div class="step-arrow">➔</div>
    <div class="step-item">
      <div class="step-num">Step 5</div>
      <div class="step-heading">Network Dispatch</div>
      <div class="step-desc">After 60s timeout, verified record commits to service; updates commuter ETA & load factor.</div>
    </div>
  </div>
</div>
`;

// Pathway 2 Infographic Replacement
const pathway2Html = `
<div class="pathway-card">
  <div class="pathway-title">Pathway 2: ETA Calculation & Crowd Prediction (Without In-Bus GPS)</div>
  <div class="pipeline-flow">
    <div class="flow-box">
      <span class="badge badge-green">Checkpoint A</span>
      <strong>Departure Event</strong>
      <p>Bus leaves Station A at 09:10 AM. Occupancy logged: 42/50 passengers.</p>
    </div>
    <div class="flow-arrow">➔</div>
    <div class="flow-box">
      <span class="badge badge-blue">Prediction Engine</span>
      <strong>Kalman Filter & Transit Model</strong>
      <p>Combines historical segment velocity with real-time time-of-day traffic weights.</p>
    </div>
    <div class="flow-arrow">➔</div>
    <div class="flow-box">
      <span class="badge badge-amber">Commuter Output</span>
      <strong>Passenger App (P03/P04)</strong>
      <p>Live countdown: "7 mins away". Crowd indicator: "Standing Only" (Amber, 84% full).</p>
    </div>
  </div>
</div>
`;

// Pathway 3 Infographic Replacement
const pathway3Html = `
<div class="pathway-card">
  <div class="pathway-title">Pathway 3: Incident & Regulatory Governance Action Flow</div>
  <div class="pipeline-flow">
    <div class="flow-box">
      <span class="badge badge-red">Commuter</span>
      <strong>File Complaint (P11)</strong>
      <p>Overcrowding / Fare issue submitted with photo attachment and timestamp.</p>
    </div>
    <div class="flow-arrow">➔</div>
    <div class="flow-box">
      <span class="badge badge-blue">Service Dispatch</span>
      <strong>Unique Ticket UUID</strong>
      <p>Logged to centralized complaint ledger with bus registration and route ID.</p>
    </div>
    <div class="flow-arrow">➔</div>
    <div class="flow-box">
      <span class="badge badge-green">Regulatory Action</span>
      <strong>Dual-Role Admin Portal</strong>
      <p>Bus Owner receives warning for Bus #12. Government regulator logs penalty to operator dossier.</p>
    </div>
  </div>
</div>
`;

let enhancedHtml = rawHtml;

// Replace mermaid blocks
enhancedHtml = enhancedHtml.replace(/<pre><code class="language-mermaid">[\s\S]*?sequenceDiagram[\s\S]*?<\/code><\/pre>/gi, pathway1Html);
enhancedHtml = enhancedHtml.replace(/<pre><code class="language-mermaid">[\s\S]*?A\["Station Checkpoint A"[\s\S]*?<\/code><\/pre>/gi, pathway2Html);
enhancedHtml = enhancedHtml.replace(/<pre><code class="language-mermaid">[\s\S]*?P\["Passenger App \(P11\)"[\s\S]*?<\/code><\/pre>/gi, pathway3Html);

// Wrap questions and answers in styled cards
enhancedHtml = enhancedHtml.replace(/<h4>(Q\d+:[\s\S]*?)<\/h4>\s*<blockquote>\s*<p><strong>Answer:<\/strong>([\s\S]*?)<\/p>\s*<\/blockquote>/gi, (match, qTitle, aContent) => {
  const qNumMatch = qTitle.match(/^(Q\d+):/);
  const qNum = qNumMatch ? qNumMatch[1] : 'Q';
  const cleanTitle = qTitle.replace(/^Q\d+:\s*/, '');
  return `
  <div class="qa-card">
    <div class="qa-question">
      <span class="qa-badge">${qNum}</span>
      <span class="qa-question-text">${cleanTitle}</span>
    </div>
    <div class="qa-answer">
      <div class="qa-answer-label">Model Viva Answer:</div>
      <div class="qa-answer-body">${aContent.trim()}</div>
    </div>
  </div>
  `;
});

// Format math blocks
enhancedHtml = enhancedHtml.replace(/\$\$(.*?)\$\$/gs, '<div class="formula-box"><code>$1</code></div>');

const fullHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Pothe (পথে) - Technical Viva & Defense Guide</title>
  <style>
    @page {
      size: A4;
      margin: 16mm 14mm 16mm 14mm;
      @bottom-right {
        content: counter(page);
        font-size: 8pt;
        color: #64748b;
      }
    }
    
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }

    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      font-size: 10pt;
      line-height: 1.5;
      color: #1e293b;
      background: #ffffff;
      margin: 0;
      padding: 0;
    }

    /* Cover / Banner Header */
    .header-banner {
      background: linear-gradient(135deg, #044e32 0%, #065f46 100%);
      color: #ffffff;
      padding: 24px 28px;
      border-radius: 12px;
      margin-bottom: 24px;
      box-shadow: 0 4px 12px rgba(4, 78, 50, 0.15);
    }
    .header-banner h1 {
      margin: 0 0 8px 0;
      font-size: 20pt;
      font-weight: 800;
      letter-spacing: -0.5px;
      color: #ffffff;
    }
    .header-banner .subtitle {
      font-size: 11pt;
      color: #a7f3d0;
      font-weight: 500;
      margin-bottom: 14px;
    }
    .header-tags {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    .header-tag {
      background: rgba(255, 255, 255, 0.18);
      border: 1px solid rgba(255, 255, 255, 0.3);
      color: #ffffff;
      padding: 4px 10px;
      border-radius: 9999px;
      font-size: 8.5pt;
      font-weight: 600;
    }

    h2 {
      color: #044e32;
      font-size: 14pt;
      font-weight: 700;
      border-bottom: 2px solid #059669;
      padding-bottom: 5px;
      margin-top: 24px;
      margin-bottom: 12px;
      page-break-after: avoid;
    }

    h3 {
      color: #0f172a;
      font-size: 11.5pt;
      font-weight: 700;
      margin-top: 18px;
      margin-bottom: 8px;
      page-break-after: avoid;
    }

    p {
      margin-top: 0;
      margin-bottom: 10px;
    }

    ul, ol {
      margin-top: 0;
      margin-bottom: 12px;
      padding-left: 20px;
    }

    li {
      margin-bottom: 4px;
    }

    strong {
      color: #0f172a;
      font-weight: 600;
    }

    /* Tables */
    table {
      width: 100%;
      border-collapse: collapse;
      margin: 14px 0 18px 0;
      font-size: 8.5pt;
      page-break-inside: avoid;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      overflow: hidden;
    }

    th {
      background-color: #044e32;
      color: #ffffff;
      text-align: left;
      padding: 8px 10px;
      font-weight: 600;
      font-size: 8.5pt;
      letter-spacing: 0.3px;
    }

    td {
      padding: 7px 10px;
      border-bottom: 1px solid #e2e8f0;
      vertical-align: top;
      color: #334155;
    }

    tr:nth-child(even) {
      background-color: #f8fafc;
    }

    /* Q&A Cards */
    .qa-card {
      border: 1px solid #e2e8f0;
      border-left: 4px solid #059669;
      border-radius: 8px;
      background: #ffffff;
      padding: 12px 14px;
      margin-bottom: 14px;
      page-break-inside: avoid;
      box-shadow: 0 1px 3px rgba(0,0,0,0.05);
    }

    .qa-question {
      display: flex;
      align-items: flex-start;
      gap: 8px;
      margin-bottom: 8px;
    }

    .qa-badge {
      background: #044e32;
      color: #ffffff;
      font-size: 8pt;
      font-weight: 700;
      padding: 2px 7px;
      border-radius: 4px;
      white-space: nowrap;
      margin-top: 1px;
    }

    .qa-question-text {
      font-weight: 700;
      color: #0f172a;
      font-size: 10.5pt;
      line-height: 1.35;
    }

    .qa-answer {
      background: #f0fdf4;
      border-radius: 6px;
      padding: 9px 12px;
      border: 1px solid #dcfce7;
    }

    .qa-answer-label {
      font-size: 7.5pt;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      color: #047857;
      margin-bottom: 4px;
    }

    .qa-answer-body {
      font-size: 9.5pt;
      color: #1e293b;
      line-height: 1.45;
    }

    .qa-answer-body p {
      margin-bottom: 6px;
    }
    .qa-answer-body p:last-child {
      margin-bottom: 0;
    }

    /* Pathway Cards */
    .pathway-card {
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      background: #f8fafc;
      padding: 12px 14px;
      margin: 14px 0 18px 0;
      page-break-inside: avoid;
    }

    .pathway-title {
      font-size: 10pt;
      font-weight: 700;
      color: #044e32;
      margin-bottom: 10px;
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .steps-grid {
      display: grid;
      grid-template-columns: 1fr auto 1fr auto 1fr auto 1fr auto 1fr;
      align-items: center;
      gap: 6px;
    }

    .step-item {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 6px;
      padding: 8px;
      text-align: center;
      min-height: 100px;
      display: flex;
      flex-direction: column;
      justify-content: flex-start;
    }

    .step-num {
      font-size: 7pt;
      font-weight: 700;
      text-transform: uppercase;
      color: #059669;
      margin-bottom: 2px;
    }

    .step-heading {
      font-size: 8pt;
      font-weight: 700;
      color: #0f172a;
      margin-bottom: 4px;
      line-height: 1.2;
    }

    .step-desc {
      font-size: 7pt;
      color: #475569;
      line-height: 1.3;
    }

    .step-arrow {
      color: #059669;
      font-size: 12pt;
      font-weight: bold;
      text-align: center;
    }

    .pipeline-flow {
      display: grid;
      grid-template-columns: 1fr auto 1fr auto 1fr;
      align-items: center;
      gap: 8px;
    }

    .flow-box {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 6px;
      padding: 10px;
    }

    .flow-box strong {
      display: block;
      font-size: 8.5pt;
      margin-top: 4px;
      margin-bottom: 4px;
      color: #0f172a;
    }

    .flow-box p {
      font-size: 7.5pt;
      color: #475569;
      margin: 0;
      line-height: 1.3;
    }

    .flow-arrow {
      color: #044e32;
      font-size: 14pt;
      font-weight: bold;
      text-align: center;
    }

    /* Badges */
    .badge {
      display: inline-block;
      font-size: 6.5pt;
      font-weight: 700;
      text-transform: uppercase;
      padding: 1px 6px;
      border-radius: 4px;
      letter-spacing: 0.3px;
    }
    .badge-green { background: #dcfce7; color: #15803d; }
    .badge-blue  { background: #e0f2fe; color: #0369a1; }
    .badge-amber { background: #fef3c7; color: #b45309; }
    .badge-red   { background: #fee2e2; color: #b91c1c; }

    /* Formulas */
    .formula-box {
      background: #f1f5f9;
      border-left: 3px solid #044e32;
      padding: 8px 12px;
      margin: 8px 0;
      border-radius: 4px;
      font-family: "Courier New", Courier, monospace;
      font-size: 9pt;
      color: #0f172a;
      page-break-inside: avoid;
    }

    code {
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      background: #f1f5f9;
      padding: 1px 4px;
      border-radius: 3px;
      font-size: 8.5pt;
      color: #0f172a;
    }

    pre code {
      display: block;
      padding: 10px;
      overflow-x: auto;
      line-height: 1.4;
      font-size: 8pt;
    }

    /* Blockquotes */
    blockquote {
      margin: 10px 0;
      padding: 8px 12px;
      border-left: 3px solid #059669;
      background: #f0fdf4;
      border-radius: 4px;
      font-size: 9pt;
    }

    hr {
      border: none;
      border-top: 1px solid #e2e8f0;
      margin: 20px 0;
    }
  </style>
</head>
<body>

<div class="header-banner">
  <h1>Pothe (পথে) — Technical Viva &amp; Defense Guide</h1>
  <div class="subtitle">SE231 Software Engineering Capstone Project • Frontend Architecture &amp; Native Android Ecosystem</div>
  <div class="header-tags">
    <span class="header-tag">React 18 + TypeScript</span>
    <span class="header-tag">Vite 5 Fast ESM</span>
    <span class="header-tag">Capacitor 6 Native Bridge</span>
    <span class="header-tag">Tailwind CSS Design Tokens</span>
    <span class="header-tag">Geofencing &amp; Kalman Filter</span>
    <span class="header-tag">2 Built APKs (~3.7 MB)</span>
  </div>
</div>

<div class="content-body">
  ${enhancedHtml.replace(/<h1>[\s\S]*?<hr>/i, '')}
</div>

</body>
</html>
`;

console.log('4. Writing styled HTML to docs/technical-viva-qa.html...');
fs.writeFileSync(htmlPath, fullHtml, 'utf8');

console.log('5. Rendering PDF via Google Chrome Headless...');
const chromePath = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const chromeCmd = `"${chromePath}" --headless=new --disable-gpu --no-pdf-header-footer --print-to-pdf="${pdfPath}" "${htmlPath}"`;
execSync(chromeCmd, { stdio: 'inherit' });

console.log('6. Verifying generated PDF...');
if (fs.existsSync(pdfPath)) {
  const stats = fs.statSync(pdfPath);
  console.log(`SUCCESS! Generated PDF: ${pdfPath}`);
  console.log(`File size: ${(stats.size / 1024).toFixed(1)} KB`);
} else {
  console.error('ERROR: PDF generation failed.');
  process.exit(1);
}
