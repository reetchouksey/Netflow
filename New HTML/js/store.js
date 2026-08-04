/**
 * NetFlow Standalone Client-Side Store (Local Storage & Initial Mock Data)
 * Pre-loaded with exact metrics & items matching http://localhost:5173/
 */

const NetFlowStore = (function () {
  const STORAGE_KEY = 'netflow_app_state';

  const defaultState = {
    user: {
      id: 'usr_seed',
      name: 'Seed Bot',
      email: 'seed.bot@netflow.io',
      role: 'Workflow Admin',
      avatar: 'SB',
      department: 'Engineering & Automation',
      unreadNotifications: 18
    },
    theme: 'light', // 'light' or 'dark'
    
    // Top & Bottom KPI Cards matching screenshot
    kpi: {
      totalRequests: { value: 451, delta: -5.3, spark: [25, 45, 30, 50, 35, 55, 40, 60, 45] },
      completed: { value: 351, delta: -27.3, spark: [60, 40, 55, 35, 50, 30, 45, 35, 40] },
      inProgress: { value: 19, delta: 71.4, spark: [15, 25, 20, 40, 30, 55, 45, 60, 50] },
      pendingApproval: { value: 19, delta: null, spark: [25, 25, 25, 25, 25, 25, 25, 25, 25] },
      overdue: { value: 1, delta: -100, spark: [10, 10, 10, 85, 10, 10, 10, 10, 10] },
      avgCompletionTime: { value: '10h 5m', delta: null, spark: [30, 50, 35, 55, 40, 65, 45, 60, 55] },

      activeWorkflows: { value: 196 },
      automationsRun: { value: 451 },
      usersActive: { value: 31 },
      slaBreaches: { value: 1 },
      successRate: { value: '76%' },
      onTimeCompletion: { value: '98%' }
    },

    // Active Process Route List
    activeProcesses: [
      { id: 'PR-8901', name: 'MacBook Pro Hardware Dispatch', workflow: 'IT Equipment Provisioning', step: 'Manager Approval', assignedTo: 'Sarah Jenkins', time: '10m ago', status: 'In Progress', priority: 'High' },
      { id: 'PR-8902', name: 'Q3 Software Budget Request', workflow: 'Financial Approval', step: 'VP Finance Signoff', assignedTo: 'Michael Scott', time: '42m ago', status: 'Pending', priority: 'Urgent' },
      { id: 'PR-8903', name: 'New Employee Onboarding - Alex Chen', workflow: 'HR Onboarding', step: 'Account Provisioning', assignedTo: 'System Automated', time: '1h ago', status: 'In Progress', priority: 'Medium' },
      { id: 'PR-8904', name: 'Vendor Security Clearance', workflow: 'Compliance & Audit', step: 'Legal Review', assignedTo: 'David Miller', time: '2h ago', status: 'Pending', priority: 'Low' }
    ],

    // Requests List
    requests: [
      { id: 'REQ-1049', title: 'Developer Laptop Upgrade', workflow: 'IT Provisioning', applicant: 'Alex Rivers', dept: 'Engineering', date: '2026-08-03', status: 'Pending', priority: 'High', details: 'Requesting M3 Max MacBook Pro for AI fine-tuning tasks.' },
      { id: 'REQ-1048', title: 'AWS Cloud Credit Allocation', workflow: 'Infrastructure', applicant: 'Elena Rostova', dept: 'DevOps', date: '2026-08-03', status: 'Approved', priority: 'Urgent', details: 'Requires $5,000 credit cap increase for production launch.' },
      { id: 'REQ-1047', title: 'Annual Leave Request (5 days)', workflow: 'HR Vacation', applicant: 'Marcus Brody', dept: 'Marketing', date: '2026-08-02', status: 'Approved', priority: 'Low', details: 'Scheduled off days from Aug 10 - Aug 15.' },
      { id: 'REQ-1046', title: 'Figma Enterprise License', workflow: 'Software Request', applicant: 'Priya Sharma', dept: 'Design', date: '2026-08-01', status: 'Pending', priority: 'Medium', details: 'Design team expansion seating license.' },
      { id: 'REQ-1045', title: 'Client Travel Expense Claim', workflow: 'Finance Reimbursement', applicant: 'James Cameron', dept: 'Sales', date: '2026-07-31', status: 'Rejected', priority: 'Medium', details: 'Missing itemized hotel receipt for NYC travel.' }
    ],

    // Workflows List
    workflows: [
      { id: 'WF-01', name: 'IT Equipment Provisioning', category: 'IT Support', trigger: 'Form Submission', stepsCount: 5, activeRuns: 14, status: 'Active', lastModified: '2 hours ago' },
      { id: 'WF-02', name: 'Employee Offboarding', category: 'Human Resources', trigger: 'Webhook Event', stepsCount: 7, activeRuns: 3, status: 'Active', lastModified: '1 day ago' },
      { id: 'WF-03', name: 'Capex Expense Approval (> $10k)', category: 'Finance', trigger: 'Form Submission', stepsCount: 4, activeRuns: 8, status: 'Active', lastModified: '3 days ago' },
      { id: 'WF-04', name: 'Incident Escalation & Alerting', category: 'DevOps', trigger: 'API Integration', stepsCount: 6, activeRuns: 0, status: 'Paused', lastModified: '1 week ago' },
      { id: 'WF-05', name: 'Customer NDA Signing', category: 'Legal', trigger: 'DocuSign Event', stepsCount: 3, activeRuns: 19, status: 'Active', lastModified: 'Yesterday' }
    ],

    // Forms List
    forms: [
      { id: 'FM-101', title: 'IT Hardware & Accessory Request', fields: 8, submissions: 184, category: 'IT', status: 'Published', updated: 'Today' },
      { id: 'FM-102', title: 'Employee Reimbursement & Travel Expense', fields: 12, submissions: 320, category: 'Finance', status: 'Published', updated: '3 days ago' },
      { id: 'FM-103', title: 'New Hire Access Authorization', fields: 15, submissions: 92, category: 'Security', status: 'Published', updated: '5 days ago' },
      { id: 'FM-104', title: 'Customer Feedback & SLA Survey', fields: 6, submissions: 410, category: 'Support', status: 'Draft', updated: '1 week ago' }
    ],

    // Notifications List
    notifications: [
      { id: 'n1', title: 'Approval Required', message: 'Laptop Request REQ-1049 needs your sign-off.', time: '5m ago', read: false, type: 'approval' },
      { id: 'n2', title: 'Workflow Executed', message: 'IT Provisioning WF-01 completed automatically.', time: '18m ago', read: false, type: 'system' },
      { id: 'n3', title: 'SLA Warning', message: 'Request PR-8902 is approaching 24-hour limit.', time: '1h ago', read: false, type: 'warning' },
      { id: 'n4', title: 'Form Response', message: 'New response received on IT Hardware Request.', time: '2h ago', read: true, type: 'form' }
    ],

    // Audit Log List
    auditLogs: [
      { id: 'AUD-991', user: 'Seed Bot', action: 'CREATE_WORKFLOW', target: 'IT Equipment Provisioning', ip: '192.168.1.45', timestamp: '2026-08-03 13:40:12' },
      { id: 'AUD-990', user: 'Sarah Jenkins', action: 'APPROVE_TASK', target: 'REQ-1048 AWS Cloud Credit', ip: '192.168.1.18', timestamp: '2026-08-03 12:15:00' },
      { id: 'AUD-989', user: 'Alex Rivers', action: 'SUBMIT_FORM', target: 'IT Hardware Request', ip: '192.168.1.89', timestamp: '2026-08-03 11:05:32' },
      { id: 'AUD-988', user: 'System Admin', action: 'UPDATE_ROLE', target: 'Workflow Admin Permissions', ip: '127.0.0.1', timestamp: '2026-08-02 18:22:10' }
    ]
  };

  let state = loadState();

  function loadState() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        return JSON.parse(saved);
      }
    } catch (e) {
      console.warn('Failed to load state from localStorage', e);
    }
    return defaultState;
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.warn('Failed to save state to localStorage', e);
    }
  }

  return {
    getState: function () {
      return state;
    },
    save: function () {
      saveState();
    },
    reset: function () {
      state = JSON.parse(JSON.stringify(defaultState));
      saveState();
      return state;
    },
    setTheme: function (theme) {
      state.theme = theme;
      saveState();
    },
    addRequest: function (req) {
      req.id = 'REQ-' + Math.floor(1000 + Math.random() * 9000);
      req.date = new Date().toISOString().split('T')[0];
      req.status = 'Pending';
      state.requests.unshift(req);
      state.kpi.totalRequests.value += 1;
      state.kpi.pendingApproval.value += 1;
      saveState();
      return req;
    },
    addWorkflow: function (wf) {
      wf.id = 'WF-' + Math.floor(10 + Math.random() * 90);
      wf.status = 'Active';
      wf.activeRuns = 0;
      wf.lastModified = 'Just now';
      state.workflows.unshift(wf);
      state.kpi.activeWorkflows.value += 1;
      saveState();
      return wf;
    },
    addForm: function (fm) {
      fm.id = 'FM-' + Math.floor(100 + Math.random() * 900);
      fm.submissions = 0;
      fm.status = 'Published';
      fm.updated = 'Just now';
      state.forms.unshift(fm);
      saveState();
      return fm;
    },
    updateRequestStatus: function (id, status) {
      const req = state.requests.find(r => r.id === id);
      if (req) {
        req.status = status;
        if (status === 'Approved') {
          state.kpi.completed.value += 1;
          state.kpi.pendingApproval.value = Math.max(0, state.kpi.pendingApproval.value - 1);
        }
        saveState();
      }
      return req;
    }
  };
})();
