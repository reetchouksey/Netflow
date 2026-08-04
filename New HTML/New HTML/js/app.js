/**
 * NetFlow Standalone Main Application Script & Router
 */

document.addEventListener('DOMContentLoaded', () => {

  // Initialize State
  const state = NetFlowStore.getState();

  // Initial Theme Setup
  if (state.theme === 'dark') {
    document.documentElement.classList.add('dark');
  } else {
    document.documentElement.classList.remove('dark');
  }

  // --- View Router ---
  function navigateTo(viewId) {
    // Hide all views
    document.querySelectorAll('.page-view').forEach(el => el.classList.remove('active'));

    // Deactivate nav links
    document.querySelectorAll('.nav-link').forEach(el => el.classList.remove('active'));

    // Show target view
    const target = document.getElementById('view-' + viewId);
    if (target) {
      target.classList.add('active');
    } else {
      // Fallback to dashboard
      document.getElementById('view-dashboard').classList.add('active');
    }

    // Highlight active nav item
    const activeLink = document.querySelector(`.nav-link[data-target="${viewId}"]`);
    if (activeLink) activeLink.classList.add('active');

    // Trigger chart renders if navigating to dashboard or analytics
    if (viewId === 'dashboard') {
      renderDashboardContent();
    } else if (viewId === 'analytics') {
      renderAnalyticsCharts();
    } else if (viewId === 'tasks') {
      renderTasksList();
    } else if (viewId === 'forms') {
      renderFormsList();
    } else if (viewId === 'workflows') {
      renderWorkflowsList();
    } else if (viewId === 'audit') {
      renderAuditLogs();
    }

    // Scroll to top
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // Attach Router Click Events to Nav Links
  document.querySelectorAll('[data-target]').forEach(el => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      const target = el.getAttribute('data-target');
      navigateTo(target);
    });
  });

  // --- Sidebar Collapse & Expand ---
  const sidebar = document.getElementById('app-sidebar');
  const sidebarToggleBtn = document.getElementById('sidebar-toggle');
  let isSidebarCollapsed = false;

  if (sidebarToggleBtn) {
    sidebarToggleBtn.addEventListener('click', () => {
      isSidebarCollapsed = !isSidebarCollapsed;
      if (isSidebarCollapsed) {
        sidebar.classList.add('collapsed-rail');
        sidebar.style.width = '80px';
        document.querySelectorAll('.nav-text, .nav-group-header, .sidebar-brand-text').forEach(e => e.classList.add('hidden'));
      } else {
        sidebar.classList.remove('collapsed-rail');
        sidebar.style.width = '260px';
        document.querySelectorAll('.nav-text, .nav-group-header, .sidebar-brand-text').forEach(e => e.classList.remove('hidden'));
      }
    });
  }

  // --- Theme Toggle Button ---
  const themeToggleBtn = document.getElementById('theme-toggle');
  if (themeToggleBtn) {
    themeToggleBtn.addEventListener('click', () => {
      const isDark = document.documentElement.classList.toggle('dark');
      NetFlowStore.setTheme(isDark ? 'dark' : 'light');
    });
  }

  // --- Notifications Dropdown Popup ---
  const notifBtn = document.getElementById('notif-bell-btn');
  const notifPopup = document.getElementById('notif-popup');

  if (notifBtn && notifPopup) {
    notifBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      notifPopup.classList.toggle('hidden');
      renderNotificationsList();
    });

    document.addEventListener('click', (e) => {
      if (!notifPopup.contains(e.target) && !notifBtn.contains(e.target)) {
        notifPopup.classList.add('hidden');
      }
    });
  }

  function renderNotificationsList() {
    const list = document.getElementById('notif-items-list');
    if (!list) return;
    const items = state.notifications;
    let html = '';
    items.forEach(n => {
      html += `
        <div class="p-3 border-b border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors flex items-start justify-between gap-3">
          <div>
            <p class="text-xs font-semibold text-slate-800 dark:text-slate-200">${n.title}</p>
            <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">${n.message}</p>
            <span class="text-[10px] text-slate-400 mt-1 block">${n.time}</span>
          </div>
          ${!n.read ? '<span class="w-2 h-2 rounded-full bg-rose-500 shrink-0 mt-1"></span>' : ''}
        </div>
      `;
    });
    list.innerHTML = html;
  }

  // --- User Profile Dropdown Popup ---
  const userBtn = document.getElementById('user-menu-btn');
  const userPopup = document.getElementById('user-menu-popup');

  if (userBtn && userPopup) {
    userBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      userPopup.classList.toggle('hidden');
    });

    document.addEventListener('click', (e) => {
      if (!userPopup.contains(e.target) && !userBtn.contains(e.target)) {
        userPopup.classList.add('hidden');
      }
    });
  }

  // --- Global Search Modal (Ctrl + K) ---
  const searchInputTrigger = document.getElementById('global-search-trigger');
  const searchModal = document.getElementById('search-modal');
  const searchModalClose = document.getElementById('search-modal-close');
  const modalQueryInput = document.getElementById('search-modal-input');

  function openSearchModal() {
    if (searchModal) {
      searchModal.classList.remove('hidden');
      if (modalQueryInput) modalQueryInput.focus();
    }
  }

  function closeSearchModal() {
    if (searchModal) searchModal.classList.add('hidden');
  }

  if (searchInputTrigger) searchInputTrigger.addEventListener('click', openSearchModal);
  if (searchModalClose) searchModalClose.addEventListener('click', closeSearchModal);

  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
      e.preventDefault();
      openSearchModal();
    }
    if (e.key === 'Escape') {
      closeSearchModal();
      closeTicketModal();
    }
  });

  // --- Raise Ticket Modal ---
  const raiseTicketBtn = document.getElementById('raise-ticket-btn');
  const ticketModal = document.getElementById('ticket-modal');
  const ticketModalClose = document.getElementById('ticket-modal-close');
  const ticketForm = document.getElementById('ticket-form');

  function openTicketModal() {
    if (ticketModal) ticketModal.classList.remove('hidden');
  }

  function closeTicketModal() {
    if (ticketModal) ticketModal.classList.add('hidden');
  }

  if (raiseTicketBtn) raiseTicketBtn.addEventListener('click', openTicketModal);
  if (ticketModalClose) ticketModalClose.addEventListener('click', closeTicketModal);

  if (ticketForm) {
    ticketForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const title = document.getElementById('ticket-title').value;
      const dept = document.getElementById('ticket-dept').value;
      const details = document.getElementById('ticket-details').value;

      NetFlowStore.addRequest({
        title,
        dept,
        applicant: state.user.name,
        workflow: 'Helpdesk Support Ticket',
        priority: 'High',
        details
      });

      alert('Ticket created successfully!');
      closeTicketModal();
      renderDashboardContent();
    });
  }

  // --- Dashboard Renderer & Data Synchronizer ---
  function renderDashboardContent() {
    const kpi = state.kpi;

    // Render KPI numbers
    document.getElementById('kpi-total').innerText = kpi.totalRequests.value.toLocaleString();
    document.getElementById('kpi-completed').innerText = kpi.completed.value.toLocaleString();
    document.getElementById('kpi-progress').innerText = kpi.inProgress.value.toLocaleString();
    document.getElementById('kpi-pending').innerText = kpi.pendingApproval.value.toLocaleString();
    document.getElementById('kpi-overdue').innerText = kpi.overdue.value.toLocaleString();
    document.getElementById('kpi-avgtime').innerText = kpi.avgCompletionTime.value;

    document.getElementById('kpi-active-wf').innerText = kpi.activeWorkflows.value;
    document.getElementById('kpi-auto-runs').innerText = kpi.automationsRun.value;
    document.getElementById('kpi-users-act').innerText = kpi.usersActive.value;
    document.getElementById('kpi-sla-breach').innerText = kpi.slaBreaches.value;
    document.getElementById('kpi-success-rate').innerText = kpi.successRate.value;
    document.getElementById('kpi-ontime').innerText = kpi.onTimeCompletion.value;

    // Render Sparklines
    const sparkTotal = document.getElementById('spark-total');
    if (sparkTotal) sparkTotal.innerHTML = NetFlowCharts.renderSparkline(kpi.totalRequests.spark, '#2563eb');

    const sparkCompleted = document.getElementById('spark-completed');
    if (sparkCompleted) sparkCompleted.innerHTML = NetFlowCharts.renderSparkline(kpi.completed.spark, '#22c55e');

    const sparkProgress = document.getElementById('spark-progress');
    if (sparkProgress) sparkProgress.innerHTML = NetFlowCharts.renderSparkline(kpi.inProgress.spark, '#8b5cf6');

    const sparkPending = document.getElementById('spark-pending');
    if (sparkPending) sparkPending.innerHTML = NetFlowCharts.renderSparkline(kpi.pendingApproval.spark, '#f59e0b');

    const sparkOverdue = document.getElementById('spark-overdue');
    if (sparkOverdue) sparkOverdue.innerHTML = NetFlowCharts.renderSparkline(kpi.overdue.spark, '#ef4444');

    const sparkAvgTime = document.getElementById('spark-avgtime');
    if (sparkAvgTime) sparkAvgTime.innerHTML = NetFlowCharts.renderSparkline(kpi.avgCompletionTime.spark, '#06b6d4');

    // Render Workflow Performance Combo Chart
    NetFlowCharts.renderPerformanceChart('perf-chart-container', 30);

    // Render Requests by Status Donut Chart
    NetFlowCharts.renderDonutChart('status-donut-container');

    // Render Requests Table
    renderRequestsTable();
  }

  function renderActiveProcesses() {
    const container = document.getElementById('active-processes-grid');
    if (!container) return;

    let html = '';
    state.activeProcesses.forEach(proc => {
      html += `
        <div class="bg-white dark:bg-[#111a2e] border border-slate-100 dark:border-white/10 rounded-2xl p-4 shadow-sm hover:shadow-md transition-shadow">
          <div class="flex items-center justify-between mb-2">
            <span class="text-xs font-bold text-brand-500">${proc.id}</span>
            <span class="text-[10px] font-semibold px-2 py-0.5 rounded-full ${proc.priority === 'Urgent' ? 'bg-rose-100 text-rose-600 dark:bg-rose-950 dark:text-rose-300' : 'bg-indigo-100 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-300'}">${proc.priority}</span>
          </div>
          <h4 class="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">${proc.name}</h4>
          <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-1">
            <span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span> ${proc.step}
          </p>
          <div class="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800/60 flex items-center justify-between text-[11px] text-slate-400">
            <span>👤 ${proc.assignedTo}</span>
            <span>🕒 ${proc.time}</span>
          </div>
        </div>
      `;
    });
    container.innerHTML = html;
  }

  function renderRequestsTable() {
    const tbody = document.getElementById('requests-tbody');
    if (!tbody) return;

    let html = '';
    state.requests.forEach(req => {
      const statusBadge = req.status === 'Approved'
        ? '<span class="px-2.5 py-1 text-[11px] font-semibold bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 rounded-full">Approved</span>'
        : req.status === 'Rejected'
        ? '<span class="px-2.5 py-1 text-[11px] font-semibold bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300 rounded-full">Rejected</span>'
        : '<span class="px-2.5 py-1 text-[11px] font-semibold bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300 rounded-full">Pending</span>';

      html += `
        <tr class="border-b border-slate-100 dark:border-slate-800/60 hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
          <td class="px-4 py-3.5 text-xs font-bold text-brand-500">${req.id}</td>
          <td class="px-4 py-3.5">
            <p class="text-xs font-semibold text-slate-800 dark:text-slate-200">${req.title}</p>
            <p class="text-[11px] text-slate-400">${req.dept}</p>
          </td>
          <td class="px-4 py-3.5 text-xs text-slate-600 dark:text-slate-300">${req.workflow}</td>
          <td class="px-4 py-3.5 text-xs text-slate-600 dark:text-slate-300">${req.applicant}</td>
          <td class="px-4 py-3.5 text-xs text-slate-400">${req.date}</td>
          <td class="px-4 py-3.5">${statusBadge}</td>
          <td class="px-4 py-3.5 text-right">
            ${req.status === 'Pending' ? `
              <button onclick="approveReq('${req.id}')" class="text-[11px] bg-emerald-50 text-emerald-600 hover:bg-emerald-100 px-2.5 py-1 rounded-lg font-semibold mr-1">Approve</button>
              <button onclick="rejectReq('${req.id}')" class="text-[11px] bg-rose-50 text-rose-600 hover:bg-rose-100 px-2.5 py-1 rounded-lg font-semibold">Reject</button>
            ` : '<span class="text-[11px] text-slate-400">Completed</span>'}
          </td>
        </tr>
      `;
    });
    tbody.innerHTML = html;
  }

  window.approveReq = function (id) {
    NetFlowStore.updateRequestStatus(id, 'Approved');
    renderDashboardContent();
  };

  window.rejectReq = function (id) {
    NetFlowStore.updateRequestStatus(id, 'Rejected');
    renderDashboardContent();
  };

  // Export Data Action
  const exportBtn = document.getElementById('export-btn');
  if (exportBtn) {
    exportBtn.addEventListener('click', () => {
      const rows = [
        ['Request ID', 'Title', 'Department', 'Workflow', 'Applicant', 'Date', 'Status'],
        ...state.requests.map(r => [r.id, r.title, r.dept, r.workflow, r.applicant, r.date, r.status])
      ];
      let csvContent = 'data:text/csv;charset=utf-8,' + rows.map(e => e.join(',')).join('\n');
      const encodedUri = encodeURI(csvContent);
      const link = document.createElement('a');
      link.setAttribute('href', encodedUri);
      link.setAttribute('download', `NetFlow_Requests_${new Date().toISOString().split('T')[0]}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    });
  }

  // Tasks Renderer
  function renderTasksList() {
    const list = document.getElementById('tasks-items-list');
    if (!list) return;
    let html = '';
    state.requests.forEach(r => {
      html += `
        <div class="bg-white dark:bg-[#111a2e] p-4 rounded-2xl border border-slate-100 dark:border-white/10 flex items-center justify-between shadow-sm">
          <div>
            <div class="flex items-center gap-2">
              <span class="text-xs font-bold text-brand-500">${r.id}</span>
              <span class="text-[10px] font-bold px-2 py-0.5 rounded-full ${r.priority === 'High' ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-600'}">${r.priority}</span>
            </div>
            <h3 class="text-sm font-bold text-slate-800 dark:text-slate-100 mt-1">${r.title}</h3>
            <p class="text-xs text-slate-500 mt-0.5">Submitted by ${r.applicant} • ${r.dept}</p>
          </div>
          <div class="flex items-center gap-2">
            <button onclick="approveReq('${r.id}')" class="px-3 py-1.5 text-xs font-semibold bg-emerald-500 text-white rounded-xl shadow-sm hover:bg-emerald-600">Approve</button>
            <button onclick="rejectReq('${r.id}')" class="px-3 py-1.5 text-xs font-semibold bg-rose-500 text-white rounded-xl shadow-sm hover:bg-rose-600">Reject</button>
          </div>
        </div>
      `;
    });
    list.innerHTML = html;
  }

  // Workflows Renderer
  function renderWorkflowsList() {
    const list = document.getElementById('workflows-grid');
    if (!list) return;
    let html = '';
    state.workflows.forEach(w => {
      html += `
        <div class="bg-white dark:bg-[#111a2e] p-5 rounded-2xl border border-slate-100 dark:border-white/10 shadow-sm hover:shadow-md transition-shadow">
          <div class="flex items-center justify-between mb-3">
            <span class="text-xs font-extrabold text-brand-500 uppercase tracking-wider">${w.category}</span>
            <span class="px-2 py-0.5 text-[10px] font-bold rounded-full ${w.status === 'Active' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'}">${w.status}</span>
          </div>
          <h3 class="text-sm font-bold text-slate-800 dark:text-slate-100 mb-1">${w.name}</h3>
          <p class="text-xs text-slate-400 mb-4">Trigger: ${w.trigger}</p>
          <div class="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800/60 text-xs text-slate-500">
            <span>⚡ ${w.stepsCount} steps</span>
            <span>🚀 ${w.activeRuns} runs</span>
          </div>
        </div>
      `;
    });
    list.innerHTML = html;
  }

  // Forms Renderer
  function renderFormsList() {
    const list = document.getElementById('forms-grid');
    if (!list) return;
    let html = '';
    state.forms.forEach(f => {
      html += `
        <div class="bg-white dark:bg-[#111a2e] p-5 rounded-2xl border border-slate-100 dark:border-white/10 shadow-sm">
          <div class="flex items-center justify-between mb-3">
            <span class="text-xs font-bold text-brand-500">${f.category}</span>
            <span class="px-2 py-0.5 text-[10px] font-bold bg-indigo-100 text-indigo-700 rounded-full">${f.status}</span>
          </div>
          <h3 class="text-sm font-bold text-slate-800 dark:text-slate-100 mb-2">${f.title}</h3>
          <p class="text-xs text-slate-500 mb-4">${f.fields} fields • ${f.submissions} submissions</p>
          <button data-target="form-builder" class="w-full text-xs font-semibold py-2 bg-slate-100 dark:bg-slate-800 hover:bg-brand-500 hover:text-white rounded-xl transition-colors">Edit Form</button>
        </div>
      `;
    });
    list.innerHTML = html;
  }

  // Audit Logs Renderer
  function renderAuditLogs() {
    const tbody = document.getElementById('audit-tbody');
    if (!tbody) return;
    let html = '';
    state.auditLogs.forEach(a => {
      html += `
        <tr class="border-b border-slate-100 dark:border-slate-800/60">
          <td class="px-4 py-3 text-xs font-mono text-slate-400">${a.id}</td>
          <td class="px-4 py-3 text-xs font-semibold text-slate-800 dark:text-slate-200">${a.user}</td>
          <td class="px-4 py-3 text-xs font-bold text-indigo-600 dark:text-indigo-400">${a.action}</td>
          <td class="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">${a.target}</td>
          <td class="px-4 py-3 text-xs font-mono text-slate-400">${a.ip}</td>
          <td class="px-4 py-3 text-xs text-slate-400">${a.timestamp}</td>
        </tr>
      `;
    });
    tbody.innerHTML = html;
  }

  // Initial Load
  navigateTo('dashboard');
  NetFlowAssistant.init();
});
