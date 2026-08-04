/**
 * NetFlow Standalone Charts & Sparkline SVG Generator
 */

const NetFlowCharts = (function () {

  // Generate smooth SVG Sparkline string
  function renderSparkline(data = [], color = '#6366f1', width = 104, height = 36) {
    if (!data || data.length === 0) data = [0, 0];
    const max = Math.max(...data, 1);
    const min = Math.min(...data, 0);
    const range = max - min || 1;
    const stepX = width / Math.max(data.length - 1, 1);

    const pts = data.map((v, i) => [
      i * stepX,
      height - 4 - ((v - min) / range) * (height - 8)
    ]);

    const linePath = pts.map((p, i) => `${i ? 'L' : 'M'} ${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');
    const areaPath = `${linePath} L ${width} ${height} L 0 ${height} Z`;

    const gradId = 'grad_' + Math.random().toString(36).substring(2, 9);

    return `
      <svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" class="overflow-visible">
        <defs>
          <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="${color}" stop-opacity="0.28" />
            <stop offset="100%" stop-color="${color}" stop-opacity="0.0" />
          </linearGradient>
        </defs>
        <path d="${areaPath}" fill="url(#${gradId})" />
        <path d="${linePath}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
      </svg>
    `;
  }

  // Smooth Bezier path calculation for line charts
  function smoothPath(points) {
    if (!points || !points.length) return '';
    if (points.length === 1) return `M ${points[0][0]} ${points[0][1]}`;
    let d = `M ${points[0][0]} ${points[0][1]}`;
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[i - 1] || points[i];
      const p1 = points[i];
      const p2 = points[i + 1];
      const p3 = points[i + 2] || p2;
      const cp1x = p1[0] + (p2[0] - p0[0]) / 6;
      const cp1y = p1[1] + (p2[1] - p0[1]) / 6;
      const cp2x = p2[0] - (p3[0] - p1[0]) / 6;
      const cp2y = p2[1] - (p3[1] - p1[1]) / 6;
      d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2[0]} ${p2[1]}`;
    }
    return d;
  }

  // Render Donut Chart SVG for Requests by Status
  function renderDonutChart(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;

    // SVG dimensions
    const size = 120;
    const strokeWidth = 14;
    const radius = (size - strokeWidth) / 2;
    const cx = size / 2;
    const cy = size / 2;
    const circumference = 2 * Math.PI * radius;

    // Data: 351 (90%), 19 (5%), 19 (5%), 1 (0%) -> Total 390
    const slices = [
      { color: '#10b981', percent: 0.90 }, // Completed (Green)
      { color: '#3b82f6', percent: 0.05 }, // In Progress (Blue)
      { color: '#f59e0b', percent: 0.05 }, // Pending (Orange)
      { color: '#ef4444', percent: 0.005 } // Overdue (Red)
    ];

    let currentOffset = 0;
    let pathsHtml = '';

    slices.forEach(s => {
      const dash = s.percent * circumference;
      const space = circumference - dash;
      const offset = circumference * 0.25 - currentOffset;

      pathsHtml += `
        <circle 
          cx="${cx}" cy="${cy}" r="${radius}" 
          fill="none" 
          stroke="${s.color}" 
          stroke-width="${strokeWidth}" 
          stroke-dasharray="${dash} ${space}" 
          stroke-dashoffset="${offset}"
          stroke-linecap="round"
        />
      `;
      currentOffset += dash;
    });

    const svg = `
      <div class="relative w-[120px] h-[120px] shrink-0 flex items-center justify-center">
        <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" class="transform -rotate-90">
          <circle cx="${cx}" cy="${cy}" r="${radius}" fill="none" stroke="#f1f5f9" stroke-width="${strokeWidth}" class="dark:stroke-slate-800" />
          ${pathsHtml}
        </svg>
        <div class="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span class="text-base font-extrabold text-slate-900 dark:text-white leading-none">390</span>
          <span class="text-[10px] text-slate-400 font-medium mt-0.5">Total</span>
        </div>
      </div>
    `;

    container.innerHTML = svg;
  }

  // Render Workflow Performance Combo Chart (Dual-Axis) matching Screenshot 2 exactly
  function renderPerformanceChart(containerId, period = 30) {
    const container = document.getElementById(containerId);
    if (!container) return;

    // Dates for Screenshot 2: 5 Jul, 10 Jul, 15 Jul, 20 Jul, 25 Jul, 30 Jul
    const series = [
      { label: '5 Jul', started: 4, completed: 3, failed: 0, avgHours: 35 },
      { label: '10 Jul', started: 8, completed: 6, failed: 1, avgHours: 65 },
      { label: '15 Jul', started: 9, completed: 7, failed: 1, avgHours: 78 },
      { label: '20 Jul', started: 7, completed: 5, failed: 0, avgHours: 82 },
      { label: '25 Jul', started: 8, completed: 6, failed: 2, avgHours: 102 },
      { label: '30 Jul', started: 6, completed: 5, failed: 0, avgHours: 64 }
    ];

    const W = 680, H = 220, padL = 36, padR = 48, padT = 16, padB = 32;
    const maxCount = 10;
    const maxTime = 106;

    const yCount = v => padT + (1 - v / maxCount) * (H - padT - padB);
    const yTime = v => padT + (1 - v / maxTime) * (H - padT - padB);
    const bandW = (W - padL - padR) / series.length;
    const barW = 8;
    const cx = i => padL + bandW * i + bandW / 2;

    // Line points for Avg Completion Time
    const timePts = series.map((r, i) => [cx(i), yTime(r.avgHours)]);
    const lineD = smoothPath(timePts);
    const areaD = `${lineD} L ${timePts[timePts.length - 1][0]} ${H - padB} L ${timePts[0][0]} ${H - padB} Z`;

    // Bars SVG
    let barsHtml = '';
    series.forEach((r, i) => {
      const x = cx(i);
      const yStart = yCount(r.started);
      const hStart = H - padB - yStart;
      const yComp = yCount(r.completed);
      const hComp = H - padB - yComp;

      barsHtml += `
        <!-- Started bar (Light Purple) -->
        <rect x="${x - barW - 1}" y="${yStart}" width="${barW}" height="${hStart}" rx="3" fill="#8b5cf6">
          <title>${r.label} - Started: ${r.started}</title>
        </rect>
        <!-- Completed bar (Dark Purple) -->
        <rect x="${x + 1}" y="${yComp}" width="${barW}" height="${hComp}" rx="3" fill="#4c1d95">
          <title>${r.label} - Completed: ${r.completed}</title>
        </rect>
        <!-- X Axis Label -->
        <text x="${x}" y="${H - 8}" text-anchor="middle" font-size="11" fill="#94a3b8" font-family="sans-serif">${r.label}</text>
      `;
    });

    // Grid lines & Y Axis Ticks (Requests: 0, 3, 7, 10)
    const countTicks = [0, 3, 7, 10];
    let gridHtml = '';
    countTicks.forEach(val => {
      const y = yCount(val);
      gridHtml += `
        <line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="rgba(148, 163, 184, 0.15)" stroke-dasharray="3,3" />
        <text x="${padL - 8}" y="${y + 4}" text-anchor="end" font-size="10" fill="#94a3b8">${val}</text>
      `;
    });

    // Right Y Axis (Time (h): 0h, 53h, 106h)
    const timeTicks = [0, 53, 106];
    timeTicks.forEach(val => {
      const y = yTime(val);
      gridHtml += `
        <text x="${W - padR + 8}" y="${y + 4}" text-anchor="start" font-size="10" fill="#06b6d4">${val}h</text>
      `;
    });

    // Line Circles
    let dotsHtml = '';
    timePts.forEach((pt, i) => {
      dotsHtml += `
        <circle cx="${pt[0]}" cy="${pt[1]}" r="4" fill="#06b6d4" stroke="#ffffff" stroke-width="2">
          <title>${series[i].label} Avg Time: ${series[i].avgHours}h</title>
        </circle>
      `;
    });

    const gradId = 'area_grad_' + Math.random().toString(36).substring(2, 7);

    const svg = `
      <svg width="100%" viewBox="0 0 ${W} ${H}" class="block overflow-visible">
        <defs>
          <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#06b6d4" stop-opacity="0.25" />
            <stop offset="100%" stop-color="#06b6d4" stop-opacity="0.0" />
          </linearGradient>
        </defs>
        <g class="grid">${gridHtml}</g>
        <g class="bars">${barsHtml}</g>
        <!-- Area Fill under Cyan Line -->
        <path d="${areaD}" fill="url(#${gradId})" />
        <!-- Smooth Cyan Trend Line -->
        <path d="${lineD}" fill="none" stroke="#06b6d4" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
        <g class="dots">${dotsHtml}</g>
      </svg>
    `;

    container.innerHTML = svg;
  }

  return {
    renderSparkline: renderSparkline,
    renderPerformanceChart: renderPerformanceChart,
    renderDonutChart: renderDonutChart
  };

})();
