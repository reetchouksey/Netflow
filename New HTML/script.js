/**
 * NetFlow - Single Unified Vanilla JavaScript File (script.js)
 * Clean UI demonstration script with zero framework dependencies.
 */

document.addEventListener('DOMContentLoaded', () => {
  console.log('NetFlow UI Prototype Loaded Successfully.');

  // Initialize Store & Render Core Dashboard
  if (typeof NetFlowStore !== 'undefined') {
    NetFlowStore.init();
  }

  initNavigation();
  initSidebarToggle();
  initModals();
  initThemeToggle();
  initDropdowns();
  renderCharts();
  renderRequestsTable();
});

/* =========================================================================== */
/* 1. SIDEBAR & NAVIGATION SYSTEM                                              */
/* =========================================================================== */
function initNavigation() {
  const navLinks = document.querySelectorAll('.nav-link, [data-target]');

  navLinks.forEach(link => {
    link.addEventListener('click', (e) => {
      const targetId = link.getAttribute('data-target');
      if (!targetId) return;

      e.preventDefault();

      // Update Active Navigation Highlight
      document.querySelectorAll('.nav-link').forEach(nav => nav.classList.remove('active'));
      const activeNav = document.querySelector(`.nav-link[data-target="${targetId}"]`);
      if (activeNav) activeNav.classList.add('active');

      // Switch Page View
      document.querySelectorAll('.page-view').forEach(view => view.classList.remove('active'));
      const targetView = document.getElementById(`view-${targetId}`);
      if (targetView) {
        targetView.classList.add('active');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }

      // Render Dynamic Lists on View Switch
      if (targetId === 'tasks') renderTasksList();
      if (targetId === 'forms') renderFormsGrid();
      if (targetId === 'workflows') renderWorkflowsGrid();
      if (targetId === 'audit') renderAuditList();
    });
  });

  // Accordion Section Headers
  const accordionHeaders = document.querySelectorAll('.nav-group-header');
  accordionHeaders.forEach(header => {
    header.addEventListener('click', () => {
      header.classList.toggle('collapsed');
      const nextGroup = header.nextElementSibling;
      if (nextGroup) {
        nextGroup.style.display = nextGroup.style.display === 'none' ? 'block' : 'none';
      }
    });
  });
}

function initSidebarToggle() {
  const toggleBtn = document.getElementById('sidebar-toggle');
  const sidebar = document.getElementById('app-sidebar');

  if (toggleBtn && sidebar) {
    toggleBtn.addEventListener('click', () => {
      sidebar.classList.toggle('collapsed');
    });
  }
}

/* =========================================================================== */
/* 2. THEME TOGGLER (DARK / LIGHT MODE)                                       */
/* =========================================================================== */
function initThemeToggle() {
  const themeBtn = document.getElementById('theme-toggle');
  
  if (themeBtn) {
    themeBtn.addEventListener('click', () => {
      document.documentElement.classList.toggle('dark');
      const isDark = document.documentElement.classList.contains('dark');
      showToast(isDark ? 'Dark mode enabled 🌙' : 'Light mode enabled ☀️');
    });
  }
}

/* =========================================================================== */
/* 3. MODALS & SEARCH                                                          */
/* =========================================================================== */
function initModals() {
  // Global Search Modal (Ctrl + K)
  const searchInput = document.getElementById('global-search-input');
  const searchModal = document.getElementById('search-modal');
  const searchModalClose = document.getElementById('search-modal-close');

  if (searchInput && searchModal) {
    searchInput.addEventListener('click', () => searchModal.classList.remove('hidden'));
  }
  if (searchModalClose) {
    searchModalClose.addEventListener('click', () => searchModal.classList.add('hidden'));
  }

  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (searchModal) searchModal.classList.toggle('hidden');
    }
  });

  // Raise Ticket Modal
  const ticketBtn = document.getElementById('raise-ticket-btn');
  const ticketModal = document.getElementById('ticket-modal');
  const ticketClose = document.getElementById('ticket-modal-close');
  const ticketForm = document.getElementById('ticket-form');

  if (ticketBtn && ticketModal) {
    ticketBtn.addEventListener('click', () => ticketModal.classList.remove('hidden'));
  }
  if (ticketClose) {
    ticketClose.addEventListener('click', () => ticketModal.classList.add('hidden'));
  }
  if (ticketForm) {
    ticketForm.addEventListener('submit', (e) => {
      e.preventDefault();
      ticketModal.classList.add('hidden');
      showToast('Helpdesk Ticket submitted successfully! Ticket #TK-9081');
      ticketForm.reset();
    });
  }
}

function closeSearchModal() {
  const searchModal = document.getElementById('search-modal');
  if (searchModal) searchModal.classList.add('hidden');
}

/* =========================================================================== */
/* 4. DROPDOWNS & PROFILE MENU                                                 */
/* =========================================================================== */
function initDropdowns() {
  const profileMenuBtn = document.getElementById('user-menu-btn');
  const profileDropdown = document.getElementById('user-dropdown');

  if (profileMenuBtn && profileDropdown) {
    profileMenuBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      profileDropdown.classList.toggle('hidden');
    });

    document.addEventListener('click', () => {
      profileDropdown.classList.add('hidden');
    });
  }
}

/* =========================================================================== */
/* 5. TOAST NOTIFICATIONS DEMO                                                 */
/* =========================================================================== */
function showToast(message) {
  let toast = document.getElementById('app-toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'app-toast';
    toast.className = 'fixed bottom-6 left-6 z-50 bg-slate-900 text-white text-xs font-bold px-4 py-3 rounded-2xl shadow-pop border border-slate-700 flex items-center gap-2 animate-slide-up';
    document.body.appendChild(toast);
  }

  toast.innerHTML = `<span>✨</span> <span>${message}</span>`;
  toast.style.display = 'flex';

  setTimeout(() => {
    toast.style.display = 'none';
  }, 3000);
}

/* =========================================================================== */
/* 6. CHARTS & DATA RENDERING                                                  */
/* =========================================================================== */
function renderCharts() {
  if (typeof NetFlowCharts !== 'undefined') {
    NetFlowCharts.renderSparkline('spark-total', [25, 45, 30, 50, 35, 55, 40, 60, 45], '#3b82f6');
    NetFlowCharts.renderSparkline('spark-completed', [60, 40, 55, 35, 50, 30, 45, 35, 40], '#10b981');
    NetFlowCharts.renderSparkline('spark-progress', [15, 25, 20, 40, 30, 55, 45, 60, 50], '#8b5cf6');
    NetFlowCharts.renderSparkline('spark-pending', [25, 25, 25, 25, 25, 25, 25, 25, 25], '#f59e0b');
    NetFlowCharts.renderSparkline('spark-overdue', [10, 10, 10, 85, 10, 10, 10, 10, 10], '#f43f5e');
    NetFlowCharts.renderSparkline('spark-avgtime', [30, 50, 35, 55, 40, 65, 45, 60, 55], '#06b6d4');

    NetFlowCharts.renderPerformanceChart('performance-chart-container');
    NetFlowCharts.renderDonutChart('status-donut-container');
  }
}

function renderRequestsTable() {
  const tbody = document.getElementById('requests-tbody');
  if (!tbody || typeof NetFlowStore === 'undefined') return;

  const requests = NetFlowStore.getRequests();
  tbody.innerHTML = requests.map(req => `
    <tr class="border-b border-slate-100 dark:border-slate-800/60 hover:bg-slate-50/80 dark:hover:bg-slate-800/40 text-xs transition-colors">
      <td class="px-4 py-3.5 font-bold text-indigo-600 dark:text-indigo-400">${req.id}</td>
      <td class="px-4 py-3.5 font-semibold text-slate-800 dark:text-slate-100">
        ${req.title}
        <span class="block text-[10px] text-slate-400 font-normal">${req.dept}</span>
      </td>
      <td class="px-4 py-3.5 text-slate-600 dark:text-slate-300 font-medium">${req.workflow}</td>
      <td class="px-4 py-3.5 text-slate-600 dark:text-slate-300 font-medium">${req.applicant}</td>
      <td class="px-4 py-3.5 text-slate-400">${req.date}</td>
      <td class="px-4 py-3.5">
        <span class="px-2.5 py-1 rounded-full text-[10px] font-bold ${
          req.status === 'Approved' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300' :
          req.status === 'Pending' ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300' :
          'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
        }">${req.status}</span>
      </td>
      <td class="px-4 py-3.5 text-right">
        ${req.status === 'Pending' ? `
          <button onclick="approveRequest('${req.id}')" class="px-3 py-1 bg-emerald-500 hover:bg-emerald-600 text-white rounded-lg text-[10px] font-bold mr-1 transition-colors">Approve</button>
          <button onclick="rejectRequest('${req.id}')" class="px-3 py-1 bg-rose-500 hover:bg-rose-600 text-white rounded-lg text-[10px] font-bold transition-colors">Reject</button>
        ` : `<span class="text-slate-400 text-[10px]">Completed</span>`}
      </td>
    </tr>
  `).join('');
}

function approveRequest(id) {
  if (typeof NetFlowStore !== 'undefined') {
    NetFlowStore.updateRequestStatus(id, 'Approved');
    renderRequestsTable();
    showToast(`Request ${id} approved successfully!`);
  }
}

function rejectRequest(id) {
  if (typeof NetFlowStore !== 'undefined') {
    NetFlowStore.updateRequestStatus(id, 'Rejected');
    renderRequestsTable();
    showToast(`Request ${id} rejected.`);
  }
}

function renderTasksList() {
  const container = document.getElementById('tasks-items-list');
  if (!container || typeof NetFlowStore === 'undefined') return;

  const requests = NetFlowStore.getRequests();
  container.innerHTML = requests.map(req => `
    <div class="bg-white dark:bg-[#111a2e] p-4 rounded-2xl border border-slate-100 dark:border-white/10 flex items-center justify-between shadow-soft">
      <div class="flex items-center gap-3">
        <div class="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold text-xs">
          ${req.applicant.slice(0, 2).toUpperCase()}
        </div>
        <div>
          <h4 class="text-xs font-bold text-slate-800 dark:text-white">${req.title}</h4>
          <p class="text-[11px] text-slate-400">Applicant: ${req.applicant} · ${req.dept} · Date: ${req.date}</p>
        </div>
      </div>
      <div class="flex items-center gap-2">
        <button onclick="approveRequest('${req.id}')" class="px-4 py-2 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl text-xs font-bold transition-all">Approve</button>
        <button onclick="rejectRequest('${req.id}')" class="px-4 py-2 bg-rose-500 hover:bg-rose-600 text-white rounded-xl text-xs font-bold transition-all">Reject</button>
      </div>
    </div>
  `).join('');
}

function renderFormsGrid() {
  const container = document.getElementById('forms-grid');
  if (!container || typeof NetFlowStore === 'undefined') return;

  const forms = NetFlowStore.getForms();
  container.innerHTML = forms.map(form => `
    <div class="bg-white dark:bg-[#111a2e] p-5 rounded-2xl border border-slate-100 dark:border-white/10 shadow-soft flex flex-col justify-between hover:-translate-y-1 transition-all">
      <div>
        <span class="text-2xl">${form.icon}</span>
        <h4 class="text-xs font-bold text-slate-800 dark:text-white mt-3">${form.title}</h4>
        <p class="text-[11px] text-slate-400 mt-1">${form.fieldsCount} Fields · ${form.submissions} Submissions</p>
      </div>
      <button data-target="form-builder" class="w-full mt-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-indigo-600 hover:text-white transition-colors">Edit Form</button>
    </div>
  `).join('');
}

function renderWorkflowsGrid() {
  const container = document.getElementById('workflows-grid');
  if (!container || typeof NetFlowStore === 'undefined') return;

  const workflows = NetFlowStore.getWorkflows();
  container.innerHTML = workflows.map(wf => `
    <div class="bg-white dark:bg-[#111a2e] p-5 rounded-2xl border border-slate-100 dark:border-white/10 shadow-soft space-y-3 hover:-translate-y-1 transition-all">
      <div class="flex items-center justify-between">
        <span class="text-xs font-extrabold text-indigo-600 uppercase tracking-wider">${wf.category}</span>
        <span class="px-2 py-0.5 rounded-full text-[10px] font-bold ${wf.status === 'Active' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'}">${wf.status}</span>
      </div>
      <h4 class="text-xs font-bold text-slate-800 dark:text-white">${wf.name}</h4>
      <p class="text-[11px] text-slate-400">${wf.steps} Steps · ${wf.runs} Total Executions</p>
      <button data-target="workflow-builder" class="w-full py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-indigo-600 hover:text-white transition-colors">Open Visual Builder</button>
    </div>
  `).join('');
}

function renderAuditList() {
  const container = document.getElementById('audit-tbody');
  if (!container || typeof NetFlowStore === 'undefined') return;

  const logs = NetFlowStore.getAuditLogs();
  container.innerHTML = logs.map(log => `
    <tr class="border-b border-slate-100 dark:border-slate-800/60 text-xs">
      <td class="px-4 py-3 font-bold text-slate-400">${log.id}</td>
      <td class="px-4 py-3 font-semibold text-slate-800 dark:text-slate-100">${log.user}</td>
      <td class="px-4 py-3 text-slate-600 dark:text-slate-300">${log.action}</td>
      <td class="px-4 py-3 text-indigo-600 font-medium">${log.target}</td>
      <td class="px-4 py-3 text-slate-400">${log.ip}</td>
      <td class="px-4 py-3 text-slate-400">${log.timestamp}</td>
    </tr>
  `).join('');
}
