let dashboardAutoRefreshTimer = null;

async function loadDashboardData() {
  if (isDashboardLoading) return;
  isDashboardLoading = true;
  try {
    state.projectSettlementPeriod = state.projectSettlementPeriod || "month";
    const settlementQuery = `?period=${state.projectSettlementPeriod}${state.projectSettlementTarget ? `&target_date=${state.projectSettlementTarget}` : ''}`;
    const attMonthQuery = state.dashAttendanceMonth ? `?month=${state.dashAttendanceMonth}` : '';

    const [summary, feed, analyticsSuite, projects, financials, workforce, managerSummary, metadataAnalytics, settlement, attendanceInsights, operationalMetrics] =
      await Promise.all([
        apiFetch("/dashboard/v2/summary").catch(() => null),
        apiFetch("/dashboard/live-feed").catch(() => null),
        apiFetch("/dashboard/analytics-suite").catch(() => null),
        apiFetch("/dashboard/projects").catch(() => null),
        apiFetch("/dashboard/financials").catch(() => null),
        apiFetch("/dashboard/workforce").catch(() => null),
        apiFetch("/dashboard/manager/summary").catch(() => null),
        apiFetch("/dashboard/metadata-analytics").catch(() => null),
        apiFetch("/dashboard/project-settlement" + settlementQuery).catch(() => null),
        apiFetch("/dashboard/attendance-insights" + attMonthQuery).catch((err) => ({ __error: true, message: err?.message || "Failed to load attendance insights" })),
        apiFetch("/dashboard/operational-metrics").catch((err) => ({ __error: true, message: err?.message || "Failed to load operational metrics" })),
      ]);

    state.dashboardData = {
      summary: summary || null,
      feed: feed || { live_stream: [], system_alerts: [] },
      analyticsSuite: analyticsSuite || null,
      projects: projects || null,
      financials: financials || null,
      workforce: workforce || null,
      managerSummary: managerSummary || null,
      metadataAnalytics: metadataAnalytics || { sprints: [], modules: [], features: [] },
      settlement: settlement || null,
      attendanceInsights: attendanceInsights || null,
      operationalMetrics: operationalMetrics || null,
    };

    // Pre-fetch daily report cache if currently viewing report or if not cached yet
    if (state.isDailyReportVisible || !state.dailyReportDataCache) {
      apiFetch("/dashboard/daily-report")
        .then((data) => {
          state.dailyReportDataCache = data;
          if (state.isDailyReportVisible) {
            const dynamicArea = document.getElementById("daily-report-dynamic-area");
            if (dynamicArea && typeof getDailyReportHtml === "function") {
              dynamicArea.innerHTML = getDailyReportHtml();
              if (window.lucide) lucide.createIcons();
            }
          }
        })
        .catch((e) => console.error("Silent daily report prefetch error:", e));
    }
  } catch (error) {
    showToast("Failed to load dashboard analytics.", "error");
  } finally {
    isDashboardLoading = false;
  }
}

function initChartsIfApplicable() {
  if (state.adminView === "dashboard") {
    setTimeout(initDashboardCharts, 50);
    setupDashboardAutoRefresh();
    if (state.isDailyReportVisible) {
      fetchAndRenderDailyReport();
    }
  } else {
    clearDashboardAutoRefresh();
    if (state.adminView === "projects") {
      if (typeof renderAdminProjectsTable === "function" && !state.activeProject) {
        setTimeout(renderAdminProjectsTable, 50);
      }
    }
  }
}

function setupDashboardAutoRefresh() {
  clearDashboardAutoRefresh();
  dashboardAutoRefreshTimer = setInterval(async () => {
    if (state.adminView === "dashboard" && !isDashboardLoading) {
      await loadDashboardData();
      if (typeof isUserBusy === "function" && isUserBusy()) return;
      if (typeof renderAdminApp === "function") renderAdminApp();
    }
  }, 15000);
}

function clearDashboardAutoRefresh() {
  if (dashboardAutoRefreshTimer) {
    clearInterval(dashboardAutoRefreshTimer);
    dashboardAutoRefreshTimer = null;
  }
}

function initDashboardCharts() {
  // Chart initialization placeholder if canvas charts are rendered
}

function changeDashboardFilter(key, val) {
  state[key] = val;
  if (typeof renderAdminApp === 'function') renderAdminApp();
}

function handleSidebarSearch(val) {
  state.sidebarSearch = val;
  const searchInput = document.getElementById("sidebarSearch");
  if (searchInput) {
    const cursor = searchInput.selectionStart;
    if (typeof renderAdminApp === 'function') renderAdminApp();
    const updatedInput = document.getElementById("sidebarSearch");
    if (updatedInput) {
      updatedInput.focus();
      updatedInput.setSelectionRange(cursor, cursor);
    }
  } else {
    if (typeof renderAdminApp === 'function') renderAdminApp();
  }
}

async function switchSettlementPeriod(period, targetDate = null) {
  state.projectSettlementPeriod = period;
  state.projectSettlementTarget = targetDate;
  try {
    const query = `?period=${period}${targetDate ? `&target_date=${targetDate}` : ''}`;
    const data = await apiFetch("/dashboard/project-settlement" + query);
    if (!state.dashboardData) state.dashboardData = {};
    state.dashboardData.settlement = data;
    if (typeof renderAdminApp === 'function') {
      renderAdminApp();
    }
  } catch (err) {
    console.error("Failed to switch settlement period:", err);
    if (typeof showToast === 'function') showToast("Failed to load period settlement data.", "error");
  }
}
window.switchSettlementPeriod = switchSettlementPeriod;

function handleSettlementSearch(val) {
  state.projectSettlementSearch = val;
  const searchInput = document.getElementById("settlementSearch");
  if (searchInput) {
    const cursor = searchInput.selectionStart;
    if (typeof renderAdminApp === 'function') renderAdminApp();
    const updatedInput = document.getElementById("settlementSearch");
    if (updatedInput) {
      updatedInput.focus();
      updatedInput.setSelectionRange(cursor, cursor);
    }
  } else {
    if (typeof renderAdminApp === 'function') renderAdminApp();
  }
}
window.handleSettlementSearch = handleSettlementSearch;

function handleSettlementTypeFilter(val) {
  state.projectSettlementTypeFilter = val;
  if (typeof renderAdminApp === 'function') renderAdminApp();
}
window.handleSettlementTypeFilter = handleSettlementTypeFilter;

async function switchDashboardAttendanceMonth(monthStr) {
  state.dashAttendanceMonth = monthStr || null;
  try {
    const q = monthStr ? `?month=${encodeURIComponent(monthStr)}` : '';
    const data = await apiFetch("/dashboard/attendance-insights" + q);
    if (!state.dashboardData) state.dashboardData = {};
    state.dashboardData.attendanceInsights = data;
    if (typeof renderAdminApp === 'function') renderAdminApp();
  } catch (err) {
    console.error("Failed to switch attendance insights month:", err);
    if (typeof showToast === 'function') showToast("Failed to load monthly attendance insights.", "error");
  }
}
window.switchDashboardAttendanceMonth = switchDashboardAttendanceMonth;

function switchDashboardInsightsTab(tabName) {
  state.dashInsightsTab = tabName;
  if (typeof renderAdminApp === 'function') renderAdminApp();
}
window.switchDashboardInsightsTab = switchDashboardInsightsTab;

function handleDashAttSearch(val) {
  state.dashAttSearch = val;
  const el = document.getElementById("dashAttSearchInput");
  if (el) {
    const cur = el.selectionStart;
    if (typeof renderAdminApp === 'function') renderAdminApp();
    const updated = document.getElementById("dashAttSearchInput");
    if (updated) {
      updated.focus();
      updated.setSelectionRange(cur, cur);
    }
  } else if (typeof renderAdminApp === 'function') {
    renderAdminApp();
  }
}
window.handleDashAttSearch = handleDashAttSearch;

async function fetchAndRenderDailyReport() {
  const dynamicArea = document.getElementById("daily-report-dynamic-area");
  if (!dynamicArea) return;

  if (!state.dailyReportDataCache) {
    dynamicArea.innerHTML = `
      <div class="h-64 flex flex-col items-center justify-center space-y-4 animate-pulse">
        <div class="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
        <p class="text-slate-500 font-bold tracking-widest uppercase text-xs">Generating Daily Work Report...</p>
      </div>
    `;
    if (window.lucide) lucide.createIcons();
  }

  try {
    const data = await apiFetch("/dashboard/daily-report");
    state.dailyReportDataCache = data;
    if (dynamicArea && typeof getDailyReportHtml === "function") {
      dynamicArea.innerHTML = getDailyReportHtml();
      if (window.lucide) lucide.createIcons();
    }
  } catch (error) {
    console.error("Daily report fetch failed:", error);
    if (dynamicArea) {
      dynamicArea.innerHTML = `
        <div class="flex flex-col items-center justify-center p-8 text-rose-500">
          <i data-lucide="alert-circle" class="w-8 h-8 mb-2"></i>
          <p class="font-bold text-sm">Failed to load Daily Work Report.</p>
        </div>
      `;
      if (window.lucide) lucide.createIcons();
    }
  }
}

async function toggleDailyReport() {
  state.isDailyReportVisible = !state.isDailyReportVisible;
  if (typeof renderAdminApp === 'function') renderAdminApp();

  if (state.isDailyReportVisible) {
    await fetchAndRenderDailyReport();
  }
}

function getAdminDashboardTemplate() {
  if (!state.dashboardData || !state.dashboardData.summary) {
    return `
      <div class="h-full flex flex-col items-center justify-center space-y-4 animate-pulse py-20">
        <div class="w-10 h-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
        <p class="text-slate-400 font-bold tracking-widest uppercase text-xs">Loading Executive Dashboard...</p>
      </div>
    `;
  }

  const summary = state.dashboardData.summary || {};
  const ov = summary.overview || {};
  const analyticsSuite = state.dashboardData.analyticsSuite || {};
  const projectsFeed = state.dashboardData.projects || {};
  const financials = state.dashboardData.financials || {};
  const workforce = state.dashboardData.workforce || {};
  const managerSummary = state.dashboardData.managerSummary || {};

  const activeControlCenter = projectsFeed.active_control_center || [];
  const projectHealthList = analyticsSuite.project_health || [];

  const formatNumber = (num) => new Intl.NumberFormat('en-IN').format(Math.round(num || 0));

  const revTrend = ov.revenue_trend || 0;
  const revTrendSign = revTrend >= 0 ? '+' : '';
  const revTrendColor = revTrend >= 0 ? 'text-emerald-400' : 'text-rose-400';
  const revTrendIcon = revTrend >= 0 ? 'trending-up' : 'trending-down';

  const burnTrend = ov.burn_trend || 0;
  const burnTrendSign = burnTrend >= 0 ? '+' : '';
  const burnTrendColor = burnTrend <= 0 ? 'text-emerald-400' : 'text-rose-400';
  const burnTrendIcon = burnTrend <= 0 ? 'trending-down' : 'trending-up';

  const idleLeakage = analyticsSuite.idle_cost_leakage || 0;
  const srsWarnings = projectsFeed.srs_compliance_warnings || [];
  const budgetWarnings = financials.budget_warnings || [];
  const budgetProjectNames = budgetWarnings.map(w => w.project || w).filter(Boolean);

  // 1. SYSTEM ALERTS BOARD
  let alertsHtmlList = [];

  if (state.adminNotifications && state.adminNotifications.some(n => !n.is_read && ((n.title || '').includes('Payment') || (n.title || '').includes('💰')))) {
    const paymentNotifs = state.adminNotifications.filter(n => !n.is_read && ((n.title || '').includes('Payment') || (n.title || '').includes('💰')));
    alertsHtmlList.push(`
      <button type="button" onclick="routeApp('timesheets')" aria-label="View pending project payment reminders" class="text-left cursor-pointer flex items-center gap-3 p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 shadow-xs hover:border-amber-500/40 transition-all focus-visible:outline-none">
        <div class="p-2 bg-amber-500/20 rounded-lg text-amber-600 shrink-0">
          <i data-lucide="wallet" class="w-4 h-4" aria-hidden="true"></i>
        </div>
        <div class="min-w-0 flex-1">
          <div class="flex items-center gap-2 mb-0.5">
            <span class="text-[9px] font-black uppercase text-amber-600 tracking-wider">Payment Reminder</span>
            <span class="px-1.5 py-0.2 rounded text-[8px] font-black bg-amber-200/80 text-amber-900">${paymentNotifs.length} Pending</span>
          </div>
          <p class="text-xs font-bold text-slate-800 truncate">${paymentNotifs[0].message}</p>
        </div>
      </button>
    `);
  }

  if (idleLeakage > 0) {
    alertsHtmlList.push(`
      <button type="button" onclick="openIdleLeakageModal()" aria-label="View capital leakage details" class="text-left cursor-pointer flex items-center gap-3 p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 shadow-xs hover:border-rose-500/40 transition-all focus-visible:outline-none">
        <div class="p-2 bg-rose-500/20 rounded-lg text-rose-600 shrink-0">
          <i data-lucide="alert-triangle" class="w-4 h-4" aria-hidden="true"></i>
        </div>
        <div class="min-w-0 flex-1">
          <div class="flex items-center gap-2 mb-0.5">
            <span class="text-[9px] font-black uppercase text-rose-600 tracking-wider">Capital Leakage</span>
            <span class="px-1.5 py-0.2 rounded text-[8px] font-black bg-rose-200/80 text-rose-900">Critical</span>
          </div>
          <p class="text-xs font-bold text-slate-800 truncate">₹<span class="blur-financial">${formatNumber(idleLeakage)}</span> idle capacity costs identified.</p>
        </div>
      </button>
    `);
  }

  if (srsWarnings.length > 0) {
    alertsHtmlList.push(`
      <button type="button" onclick="highlightNotificationCenter()" aria-label="View SRS compliance warnings" class="text-left cursor-pointer flex items-center gap-3 p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 shadow-xs hover:border-amber-500/40 transition-all focus-visible:outline-none">
        <div class="p-2 bg-amber-500/20 rounded-lg text-amber-600 shrink-0">
          <i data-lucide="file-warning" class="w-4 h-4" aria-hidden="true"></i>
        </div>
        <div class="min-w-0 flex-1">
          <div class="flex items-center gap-2 mb-0.5">
            <span class="text-[9px] font-black uppercase text-amber-600 tracking-wider">Compliance Deficit</span>
            <span class="px-1.5 py-0.2 rounded text-[8px] font-black bg-amber-200/80 text-amber-900">SRS Audit</span>
          </div>
          <p class="text-xs font-bold text-slate-800 truncate">Missing SRS: ${srsWarnings.slice(0, 3).join(', ')}${srsWarnings.length > 3 ? '...' : ''}</p>
        </div>
      </button>
    `);
  }

  if (budgetProjectNames.length > 0) {
    alertsHtmlList.push(`
      <button type="button" onclick="highlightNotificationCenter()" aria-label="View budget overrun warnings" class="text-left cursor-pointer flex items-center gap-3 p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 shadow-xs hover:border-rose-500/40 transition-all focus-visible:outline-none">
        <div class="p-2 bg-rose-500/20 rounded-lg text-rose-600 shrink-0">
          <i data-lucide="wallet" class="w-4 h-4" aria-hidden="true"></i>
        </div>
        <div class="min-w-0 flex-1">
          <div class="flex items-center gap-2 mb-0.5">
            <span class="text-[9px] font-black uppercase text-rose-600 tracking-wider">Budget Runaway</span>
            <span class="px-1.5 py-0.2 rounded text-[8px] font-black bg-rose-200/80 text-rose-900">Financial Risk</span>
          </div>
          <p class="text-xs font-bold text-slate-800 truncate">Overruns in: ${budgetProjectNames.slice(0, 3).join(', ')}</p>
        </div>
      </button>
    `);
  }

  const alertsBoardHtml = alertsHtmlList.length > 0 ? `
    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
      ${alertsHtmlList.join('')}
    </div>
  ` : '';

  // 2. 5-METRIC EXECUTIVE KPI STRIP
  const totalProjectsNum = managerSummary.projects?.total || projectsFeed.global_status?.active || ov.total_projects || 0;
  const totalStaffNum = workforce.radar?.total_staff || ov.total_employees || 0;

  const totalRevenueVal = ov.total_revenue || financials.cumulative?.billed || 0;
  const totalExpenditureVal = ov.total_expenditure || financials.cumulative?.cost || 0;
  const netProfitVal = totalRevenueVal - totalExpenditureVal;
  const marginPct = totalRevenueVal > 0 ? ((netProfitVal / totalRevenueVal) * 100).toFixed(1) : (financials.cumulative?.margin_percent || 0).toFixed(1);

  const activeStaff = workforce.radar?.active_today || 0;
  const absentStaff = workforce.radar?.absent_today || 0;
  const totalStaff = workforce.radar?.total_staff || 0;
  const attendanceRate = managerSummary.resources?.attendance_rate || (totalStaff > 0 ? Math.round((activeStaff / totalStaff) * 100) : 100);

  const kpiHtml = `
    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 mb-5">
      <!-- KPI 1: Realized Billed Revenue -->
      <div class="bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 rounded-2xl p-4 text-white border border-indigo-900/50 shadow-md flex flex-col justify-between relative overflow-hidden group">
        <div class="absolute -right-4 -bottom-4 opacity-10 group-hover:opacity-20 transition-opacity">
          <i data-lucide="indian-rupee" class="w-16 h-16 text-indigo-400"></i>
        </div>
        <div>
          <p class="text-[9px] font-black text-indigo-300 uppercase tracking-widest mb-1">Realized Billed Revenue</p>
          <h3 class="text-xl font-black text-white tabular-nums tracking-tight blur-financial">₹${formatNumber(totalRevenueVal)}</h3>
        </div>
        <div class="mt-3 flex items-center gap-1.5 text-[9px] font-bold text-indigo-200">
          <span class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-white/10 ${revTrendColor}">
            <i data-lucide="${revTrendIcon}" class="w-3 h-3"></i> ${revTrendSign}${revTrend.toFixed(1)}%
          </span>
          <span class="text-slate-400">vs Prev Month</span>
        </div>
      </div>

      <!-- KPI 2: Total Expenditure / Burn -->
      <div class="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex flex-col justify-between relative overflow-hidden">
        <div>
          <p class="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Total Expenditure & Cost</p>
          <h3 class="text-xl font-black text-slate-800 tabular-nums tracking-tight blur-financial">₹${formatNumber(totalExpenditureVal)}</h3>
        </div>
        <div class="mt-3 flex items-center gap-1.5 text-[9px] font-bold text-slate-500">
          <span class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-slate-100 ${burnTrendColor}">
            <i data-lucide="${burnTrendIcon}" class="w-3 h-3"></i> ${burnTrendSign}${burnTrend.toFixed(1)}%
          </span>
          <span class="text-slate-400">Payroll & Expenses</span>
        </div>
      </div>

      <!-- KPI 3: Net Profit & Margin -->
      <div class="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex flex-col justify-between relative overflow-hidden">
        <div>
          <p class="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Net Operating Profit</p>
          <h3 class="text-xl font-black ${netProfitVal >= 0 ? 'text-emerald-600' : 'text-rose-600'} tabular-nums tracking-tight blur-financial">
            ${netProfitVal >= 0 ? '₹' + formatNumber(netProfitVal) : '-₹' + formatNumber(Math.abs(netProfitVal))}
          </h3>
        </div>
        <div class="mt-3 flex items-center gap-1.5 text-[9px] font-bold">
          <span class="px-2 py-0.5 rounded-full ${netProfitVal >= 0 ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-rose-50 text-rose-700 border border-rose-200'} font-black blur-financial">
            ${marginPct}% Margin
          </span>
        </div>
      </div>

      <!-- KPI 4: Active Portfolio Projects -->
      <div class="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex flex-col justify-between relative overflow-hidden">
        <div>
          <p class="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Active Projects Portfolio</p>
          <h3 class="text-xl font-black text-slate-800 tabular-nums tracking-tight">${totalProjectsNum} Active Tracks</h3>
        </div>
        <div class="mt-3 flex items-center gap-1.5 text-[9px] font-bold text-slate-600">
          <i data-lucide="check-circle" class="w-3 h-3 text-indigo-600"></i>
          <span>Global Delivery</span>
        </div>
      </div>

      <!-- KPI 5: Active Workforce & Attendance -->
      <div class="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex flex-col justify-between relative overflow-hidden">
        <div>
          <p class="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Workforce & Attendance</p>
          <h3 class="text-xl font-black text-slate-800 tabular-nums tracking-tight">${totalStaffNum} Staff</h3>
        </div>
        <div class="mt-3 flex items-center gap-1.5 text-[9px] font-bold text-emerald-600">
          <i data-lucide="activity" class="w-3 h-3 text-emerald-500"></i>
          <span>${attendanceRate}% Present Today</span>
        </div>
      </div>
    </div>
  `;

  // 3. PORTFOLIO CONTROL MATRIX & RESOURCE OPERATIONS (2-COLUMN SPLIT)
  const getHealthDetails = (name) => {
    return projectHealthList.find(h => h.name && h.name.toLowerCase() === (name || '').toLowerCase()) || null;
  };

  const leaveRequests = managerSummary.leave_requests || [];
  const attendanceHistory = managerSummary.attendance_history || [];
  const resDistribution = workforce.resource_distribution || {};

  const activeOpsTab = state.opsTab || 'attendance';

  const sidebarSearchLower = (state.sidebarSearch || '').toLowerCase().trim();

  const filteredAbsentEmployees = (workforce.radar?.absent_employees || []).filter(emp => {
    if (!sidebarSearchLower) return true;
    return (emp.name && emp.name.toLowerCase().includes(sidebarSearchLower)) ||
           (emp.username && emp.username.toLowerCase().includes(sidebarSearchLower)) ||
           (emp.department && emp.department.toLowerCase().includes(sidebarSearchLower));
  });

  const filteredLeaveRequests = leaveRequests.filter(l => {
    if (!sidebarSearchLower) return true;
    return (l.employee_name && l.employee_name.toLowerCase().includes(sidebarSearchLower)) ||
           (l.reason && l.reason.toLowerCase().includes(sidebarSearchLower)) ||
           (l.status && l.status.toLowerCase().includes(sidebarSearchLower));
  });

  const filteredPresenceHistory = attendanceHistory.filter(a => {
    if (!sidebarSearchLower) return true;
    return (a.employee_name && a.employee_name.toLowerCase().includes(sidebarSearchLower)) ||
           (a.status && a.status.toLowerCase().includes(sidebarSearchLower)) ||
           (a.shift_start && a.shift_start.toLowerCase().includes(sidebarSearchLower)) ||
           (a.shift_end && a.shift_end.toLowerCase().includes(sidebarSearchLower));
  });

  let opsTabContentHtml = '';
  if (activeOpsTab === 'attendance') {
    opsTabContentHtml = `
      <div class="space-y-1.5">
        ${filteredPresenceHistory.map(a => {
          const timeStr = a.check_in ? new Date(a.check_in).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }) : '--';
          const outStr = a.check_out ? new Date(a.check_out).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }) : '--';
          return `
            <div class="bg-slate-50/70 hover:bg-slate-50 p-2.5 rounded-xl border border-slate-200/60 flex items-center justify-between gap-3 transition-colors">
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-1.5">
                  <p class="text-xs font-black text-slate-800 truncate">${a.employee_name}</p>
                  <span class="px-1.5 py-0.2 rounded text-[7px] font-black uppercase ${a.status === 'Present' || a.status === 'Checked In' ? 'bg-emerald-100 text-emerald-800 border border-emerald-200' : 'bg-slate-200 text-slate-700'}">${a.status}</span>
                  ${a.work_mode && a.work_mode !== 'Office' ? `
                    <span class="px-1.5 py-0.2 rounded text-[7px] font-black uppercase bg-indigo-100 text-indigo-800 border border-indigo-200">${a.work_mode}</span>
                  ` : ''}
                </div>
                <p class="text-[8px] text-slate-400 font-bold uppercase mt-0.5">Shift: ${a.shift_start || '09:00'} - ${a.shift_end || '18:00'}</p>
              </div>
              <div class="text-right text-[8px] font-bold text-slate-600 shrink-0">
                <div class="text-emerald-700">Check In: <span class="font-black">${timeStr}</span></div>
                <div class="text-slate-500">Check Out: <span class="font-black">${outStr}</span></div>
              </div>
            </div>
          `;
        }).join('')}
        ${filteredPresenceHistory.length === 0 ? '<p class="text-[9px] text-slate-400 font-bold uppercase tracking-wider text-center py-6">No matching attendance records found</p>' : ''}
      </div>
    `;
  } else if (activeOpsTab === 'leave') {
    opsTabContentHtml = `
      <div class="space-y-1.5">
        ${filteredLeaveRequests.map(l => `
          <div class="bg-indigo-50/40 p-2.5 rounded-xl border border-indigo-100 flex justify-between items-center gap-3">
            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-1.5">
                <p class="text-xs font-black text-indigo-950 truncate">${l.employee_name}</p>
                <span class="px-1.5 py-0.2 rounded text-[7px] font-black uppercase bg-indigo-100 text-indigo-800">${l.status}</span>
              </div>
              <p class="text-[9px] text-indigo-700 font-medium truncate mt-0.5">${l.reason}</p>
            </div>
            <div class="text-right text-[8px] font-bold text-indigo-900 shrink-0">
              Starts: ${l.start_date ? new Date(l.start_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : 'N/A'}
            </div>
          </div>
        `).join('')}
        ${filteredLeaveRequests.length === 0 ? '<p class="text-[9px] text-slate-400 font-bold uppercase tracking-wider text-center py-6">No active leave requests</p>' : ''}
      </div>
    `;
  } else if (activeOpsTab === 'absent') {
    opsTabContentHtml = `
      <div class="space-y-1.5">
        ${filteredAbsentEmployees.map(emp => `
          <div class="bg-rose-50/60 p-2.5 rounded-xl border border-rose-100 flex justify-between items-center gap-3 shadow-2xs">
            <div class="min-w-0 flex-1">
              <p class="text-xs font-black text-slate-800 truncate">${emp.name}</p>
              <p class="text-[9px] text-slate-500 font-medium truncate">@${emp.username} &bull; ${emp.department}</p>
            </div>
            <span class="px-2 py-0.5 rounded text-[8px] font-black uppercase bg-rose-100 text-rose-800 border border-rose-200 shrink-0">Absent Today</span>
          </div>
        `).join('')}
        ${filteredAbsentEmployees.length === 0 ? `
          <div class="bg-emerald-50/30 p-4 rounded-xl border border-emerald-100/50 text-center">
            <i data-lucide="shield-check" class="w-5 h-5 text-emerald-600 mx-auto mb-1"></i>
            <p class="text-xs font-black text-slate-800">Perfect Presence</p>
            <p class="text-[9px] text-slate-400 font-bold uppercase">All employees accounted for today</p>
          </div>
        ` : ''}
      </div>
    `;
  }

  // 3. PROJECT SETTLEMENT & CASH-FLOW CONSOLE
  const settlementData = state.dashboardData?.settlement || {
    period: state.projectSettlementPeriod || 'month',
    period_label: 'Current Month',
    target_date: '',
    prev_target: '',
    next_target: '',
    kpis: {
      total_hours_logged: 0,
      total_employee_burn: 0,
      total_payments_received: 0,
      total_scheduled_amount: 0,
      net_period_cashflow: 0,
      active_projects_count: 0
    },
    projects: []
  };

  const sKpis = settlementData.kpis || {};
  const currentPeriod = settlementData.period || state.projectSettlementPeriod || 'month';
  const settlementSearchQuery = (state.projectSettlementSearch || '').toLowerCase().trim();
  const settlementTypeFilter = state.projectSettlementTypeFilter || 'ALL';

  const filteredSettlementProjects = (settlementData.projects || []).filter(p => {
    // Only show projects that have tasks logged into them (at least 1 entry)
    if (!p.task_count || p.task_count <= 0) return false;

    const matchesSearch = !settlementSearchQuery || 
      (p.name || '').toLowerCase().includes(settlementSearchQuery) || 
      (p.client || '').toLowerCase().includes(settlementSearchQuery);
    const pTypeLower = (p.project_type || '').toLowerCase();
    const hasContentFlag = Boolean(
      p.has_content ||
      p.content_deliverables?.is_content ||
      pTypeLower === 'content' ||
      pTypeLower === 'social media' ||
      pTypeLower === 'both'
    );
    const hasEngFlag = Boolean(
      p.has_engineering ||
      pTypeLower === 'engineering' ||
      pTypeLower === 'both' ||
      !hasContentFlag
    );
    const matchesType = settlementTypeFilter === 'ALL' ||
      (settlementTypeFilter === 'Content' && hasContentFlag) ||
      (settlementTypeFilter === 'Engineering' && hasEngFlag);
    return matchesSearch && matchesType;
  });

  const settlementConsoleHtml = `
    <div class="lg:col-span-7 bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex flex-col">
      <!-- Header & Period Switcher -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3 pb-3 border-b border-slate-100">
        <div>
          <div class="flex items-center gap-2 mb-0.5">
            <span class="text-[9px] font-black text-slate-400 uppercase tracking-widest">Executive Settlement Matrix</span>
            <span class="px-1.5 py-0.2 rounded text-[8px] font-black bg-indigo-50 text-indigo-700 border border-indigo-200 uppercase">Cash-Flow Ledger</span>
            <button type="button" onclick="routeApp('attendance', 'audit')" class="px-2 py-0.5 text-[9px] font-black bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg flex items-center gap-1 cursor-pointer transition-colors shadow-2xs" title="Open Staff Work & Attendance Audit Matrix">
              <i data-lucide="shield-alert" class="w-3 h-3 text-rose-600"></i> Staff Work Audit
            </button>
            <button type="button" onclick="routeApp('project_payments').then(() => { setTimeout(() => { if (typeof openTransactionImportModal === 'function') openTransactionImportModal(); }, 100); });" class="px-2 py-0.5 text-[9px] font-black bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-lg flex items-center gap-1 cursor-pointer transition-colors shadow-2xs" title="Upload Excel/CSV Transactions">
              <i data-lucide="file-spreadsheet" class="w-3 h-3 text-emerald-600"></i> Import Excel
            </button>
          </div>
          <h4 class="text-base font-black text-slate-800 flex items-center gap-2">
            <i data-lucide="calculator" class="w-4 h-4 text-indigo-600"></i> Project Work & Financial Settlement
            <span class="text-[10px] font-bold text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full">${filteredSettlementProjects.length} Active</span>
          </h4>
        </div>

        <!-- Period Toggle Pill: Day / Week / Month -->
        <div class="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200/80 shrink-0">
          <button type="button" onclick="switchSettlementPeriod('day')" class="px-2.5 py-1 text-[10px] font-black uppercase rounded-lg transition-all ${currentPeriod === 'day' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-500 hover:text-slate-800'}">
            Day
          </button>
          <button type="button" onclick="switchSettlementPeriod('week')" class="px-2.5 py-1 text-[10px] font-black uppercase rounded-lg transition-all ${currentPeriod === 'week' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-500 hover:text-slate-800'}">
            Week
          </button>
          <button type="button" onclick="switchSettlementPeriod('month')" class="px-2.5 py-1 text-[10px] font-black uppercase rounded-lg transition-all ${currentPeriod === 'month' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-500 hover:text-slate-800'}">
            Month
          </button>
        </div>
      </div>

      <!-- Date Navigator & Period KPIs -->
      <div class="flex flex-wrap items-center justify-between gap-2 mb-3 bg-slate-50/80 p-2.5 rounded-xl border border-slate-100">
        <!-- Date Navigator -->
        <div class="flex items-center gap-1.5">
          <button type="button" onclick="switchSettlementPeriod('${currentPeriod}', '${settlementData.prev_target}')" class="p-1 text-slate-500 hover:text-slate-900 bg-white hover:bg-slate-100 rounded-lg border border-slate-200 shadow-2xs cursor-pointer transition-colors" title="Previous ${currentPeriod}">
            <i data-lucide="chevron-left" class="w-3.5 h-3.5"></i>
          </button>
          <span class="px-2.5 py-1 bg-white border border-slate-200 rounded-lg text-xs font-black text-slate-800 tracking-tight shadow-2xs">
            ${settlementData.period_label || 'Current Period'}
          </span>
          <button type="button" onclick="switchSettlementPeriod('${currentPeriod}', '${settlementData.next_target}')" class="p-1 text-slate-500 hover:text-slate-900 bg-white hover:bg-slate-100 rounded-lg border border-slate-200 shadow-2xs cursor-pointer transition-colors" title="Next ${currentPeriod}">
            <i data-lucide="chevron-right" class="w-3.5 h-3.5"></i>
          </button>
          <button type="button" onclick="switchSettlementPeriod('${currentPeriod}', null)" class="px-2 py-1 text-[9px] font-bold text-indigo-600 hover:text-indigo-800 hover:underline cursor-pointer">
            Current
          </button>
        </div>

        <!-- Period KPI Summary Badges -->
        <div class="flex items-center gap-2 text-[10px]">
          <div class="flex items-center gap-1 bg-white px-2 py-1 rounded-lg border border-slate-200">
            <span class="text-slate-400 font-bold uppercase text-[8px]">Burn:</span>
            <span class="font-black text-slate-800 font-mono blur-financial">₹${formatNumberPlain(sKpis.total_employee_burn)}</span>
          </div>
          <div class="flex items-center gap-1 bg-white px-2 py-1 rounded-lg border border-slate-200">
            <span class="text-slate-400 font-bold uppercase text-[8px]">Inflow:</span>
            <span class="font-black text-emerald-600 font-mono blur-financial">₹${formatNumberPlain(sKpis.total_payments_received)}</span>
          </div>
          <div class="flex items-center gap-1 bg-white px-2 py-1 rounded-lg border border-slate-200">
            <span class="text-slate-400 font-bold uppercase text-[8px]">Net:</span>
            <span class="font-black ${sKpis.net_period_cashflow >= 0 ? 'text-emerald-600' : 'text-rose-600'} font-mono blur-financial">
              ${sKpis.net_period_cashflow >= 0 ? '+' : '-'}₹${formatNumberPlain(Math.abs(sKpis.net_period_cashflow))}
            </span>
          </div>
        </div>
      </div>

      <!-- Filter & Search Bar -->
      <div class="flex items-center gap-2 mb-3">
        <div class="relative flex-1">
          <span class="absolute inset-y-0 left-0 pl-2.5 flex items-center pointer-events-none text-slate-400">
            <i data-lucide="search" class="w-3 h-3"></i>
          </span>
          <input type="text" id="settlementSearch" placeholder="Search project or client..." value="${state.projectSettlementSearch || ''}" oninput="handleSettlementSearch(this.value)" class="block w-full pl-7 pr-2.5 py-1.5 border border-slate-200 rounded-xl bg-slate-50 text-slate-800 text-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-indigo-500">
        </div>
        <div class="flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200 shrink-0 text-[9px] font-bold">
          <button type="button" onclick="handleSettlementTypeFilter('ALL')" class="px-2 py-1 rounded transition-all ${settlementTypeFilter === 'ALL' ? 'bg-white text-slate-900 font-black shadow-2xs' : 'text-slate-500 hover:text-slate-800'}">All</button>
          <button type="button" onclick="handleSettlementTypeFilter('Engineering')" class="px-2 py-1 rounded transition-all ${settlementTypeFilter === 'Engineering' ? 'bg-white text-slate-900 font-black shadow-2xs' : 'text-slate-500 hover:text-slate-800'}">Dev</button>
          <button type="button" onclick="handleSettlementTypeFilter('Content')" class="px-2 py-1 rounded transition-all ${settlementTypeFilter === 'Content' ? 'bg-white text-slate-900 font-black shadow-2xs' : 'text-slate-500 hover:text-slate-800'}">Content</button>
        </div>
      </div>

      <!-- Scrollable Project Cards List -->
      <div class="space-y-2.5 max-h-[520px] overflow-y-auto pr-1 custom-scrollbar flex-1">
        ${filteredSettlementProjects.map(p => {
          const cd = p.content_deliverables || {};
          const pTypeLower = (p.project_type || '').toLowerCase();
          const isBoth = pTypeLower === 'both' || (Boolean(p.has_content) && Boolean(p.has_engineering) && (p.dev_hours > 0 && p.content_hours > 0));
          const isContent = Boolean(
            cd.is_content ||
            p.has_content ||
            cd.reels > 0 ||
            cd.posters > 0 ||
            cd.long_videos > 0 ||
            (Array.isArray(cd.custom_breakdown) && cd.custom_breakdown.length > 0) ||
            pTypeLower === 'content' ||
            pTypeLower === 'social media' ||
            isBoth
          );
          const customBreakdown = Array.isArray(cd.custom_breakdown) ? cd.custom_breakdown : [];
          const escHtml = (str) => String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
          const deliverablesHtml = customBreakdown.length > 0
            ? customBreakdown.map(item => {
                const count = Number(item.count || 0);
                const mTarget = Number(item.monthly_target || 0);
                const label = mTarget > 0 ? `${count}/${mTarget}` : `${count}`;
                const badgeCls = count > 0
                  ? 'bg-purple-50 text-purple-700 border-purple-200'
                  : 'bg-slate-50 text-slate-400 border-slate-200';
                return `<span class="px-1.5 py-0.5 ${badgeCls} rounded border" title="${escHtml(item.name)}: ${count}${mTarget > 0 ? ` / Monthly Target ${mTarget}` : ''}">✨ ${label} ${escHtml(item.name)}</span>`;
              }).join('')
            : `
              <span class="px-1.5 py-0.5 bg-purple-50 text-purple-700 rounded border border-purple-100">🎬 ${cd.reels || 0} Reels</span>
              <span class="px-1.5 py-0.5 bg-blue-50 text-blue-700 rounded border border-blue-100">🖼️ ${cd.posters || 0} Posters</span>
              ${cd.long_videos > 0 ? `<span class="px-1.5 py-0.5 bg-amber-50 text-amber-700 rounded border border-amber-100">📹 ${cd.long_videos} Videos</span>` : ''}
            `;
          const sched = p.scheduled_receivable || {};
          const hasActivity = p.hours_logged > 0 || p.employee_cost > 0 || p.payments_received > 0;

          return `
            <div class="bg-slate-50/70 hover:bg-slate-50 p-3 rounded-xl border ${hasActivity ? 'border-slate-200' : 'border-slate-200/60 opacity-80'} transition-all">
              <!-- Project Header -->
              <div class="flex items-start justify-between gap-2 mb-2">
                <div class="min-w-0 flex-1">
                  <div class="flex items-center gap-2 flex-wrap mb-0.5">
                    <h5 class="font-black text-slate-900 text-xs truncate">${p.name}</h5>
                    ${isBoth ? `
                      <span class="px-1.5 py-0.2 rounded text-[8px] font-black uppercase bg-indigo-50 text-indigo-700 border border-indigo-200 flex items-center gap-1">
                        <i data-lucide="layers" class="w-2.5 h-2.5"></i> Both (Dev + Content)
                      </span>
                    ` : isContent ? `
                      <span class="px-1.5 py-0.2 rounded text-[8px] font-black uppercase bg-purple-50 text-purple-700 border border-purple-200 flex items-center gap-1">
                        <i data-lucide="clapperboard" class="w-2.5 h-2.5"></i> Content
                      </span>
                    ` : `
                      <span class="px-1.5 py-0.2 rounded text-[8px] font-black uppercase bg-blue-50 text-blue-700 border border-blue-200 flex items-center gap-1">
                        <i data-lucide="code" class="w-2.5 h-2.5"></i> Engineering
                      </span>
                    `}
                  </div>
                  <p class="text-[9px] text-slate-400 font-bold uppercase">Client: <span class="text-slate-600">${p.client || 'N/A'}</span> &bull; Model: ${p.cost_type || 'Fixed'}</p>
                </div>

                <!-- Margin Tag -->
                <div class="text-right shrink-0">
                  <span class="px-2 py-0.5 rounded text-[9px] font-black uppercase font-mono blur-financial ${p.net_margin >= 0 ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-rose-50 text-rose-700 border border-rose-200'}">
                    ${p.net_margin >= 0 ? '+' : '-'}₹${formatNumberPlain(Math.abs(p.net_margin))}
                  </span>
                </div>
              </div>

              <!-- Metrics Grid (3 Key Pillars: Work Done | Staff Burn | Inflow/Scheduled) -->
              <div class="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[9px] bg-white p-2.5 rounded-lg border border-slate-100">
                <!-- 1. Work Logged (Smart: Hours + Content Assets) -->
                <div class="flex flex-col justify-between">
                  <span class="text-[8px] font-black uppercase text-slate-400 tracking-wider">Work Logged</span>
                  <div class="mt-1">
                    <span class="font-black text-slate-800 text-xs">${p.hours_logged}h</span>
                    <span class="text-slate-400 font-bold">(${p.task_count} entries)</span>
                    ${isBoth && (p.dev_hours > 0 || p.content_hours > 0) ? `
                      <div class="text-[8px] text-slate-500 font-semibold mt-0.5">Dev: ${p.dev_hours || 0}h &bull; Content: ${p.content_hours || 0}h</div>
                    ` : ''}
                  </div>
                  ${isContent ? `
                    <div class="flex flex-wrap gap-1 mt-1.5 text-[8px] font-black">
                      ${deliverablesHtml}
                    </div>
                  ` : ''}
                </div>

                <!-- 2. Staff Cost Incurred (Burn) -->
                <div class="flex flex-col justify-between border-t sm:border-t-0 sm:border-l border-slate-100 pt-1.5 sm:pt-0 sm:pl-2.5">
                  <span class="text-[8px] font-black uppercase text-slate-400 tracking-wider">Employee Burn</span>
                  <div class="mt-1">
                    <span class="font-black text-rose-600 text-xs font-mono blur-financial">₹${formatNumberPlain(p.employee_cost)}</span>
                  </div>
                  <span class="text-[8px] text-slate-400 font-medium">Actual staff expense</span>
                </div>

                <!-- 3. Payments Received & Scheduled Date -->
                <div class="flex flex-col justify-between border-t sm:border-t-0 sm:border-l border-slate-100 pt-1.5 sm:pt-0 sm:pl-2.5">
                  <span class="text-[8px] font-black uppercase text-slate-400 tracking-wider">Payments & Receivables</span>
                  <div class="mt-1">
                    ${p.payments_received > 0 ? `
                      <span class="font-black text-emerald-600 text-xs font-mono blur-financial">₹${formatNumberPlain(p.payments_received)}</span>
                      <span class="text-[8px] text-emerald-700 font-bold ml-1">Received (${p.payments_count})</span>
                    ` : `
                      <span class="font-black text-slate-400 text-xs font-mono blur-financial">₹0 Received</span>
                    `}
                  </div>
                  <!-- Scheduled Payment Info with Day and Date -->
                  <div class="mt-1">
                    ${sched.has_scheduled ? `
                      <div class="flex items-center gap-1 text-[8px] font-bold text-amber-800 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200/60">
                        <i data-lucide="calendar" class="w-2.5 h-2.5 text-amber-600 shrink-0"></i>
                        <span class="truncate">Due: <strong>${sched.formatted_date}</strong> (<span class="blur-financial font-mono">₹${formatNumberPlain(sched.amount)}</span>)</span>
                      </div>
                    ` : `
                      <span class="text-[8px] text-slate-400 font-medium italic">No scheduled payment</span>
                    `}
                  </div>
                </div>
              </div>
            </div>
          `;
        }).join('')}
        ${filteredSettlementProjects.length === 0 ? `
          <div class="text-center py-8 bg-slate-50 rounded-xl border border-slate-100">
            <i data-lucide="inbox" class="w-6 h-6 text-slate-300 mx-auto mb-1"></i>
            <p class="text-xs text-slate-400 font-bold uppercase">No projects with logged tasks for this period</p>
          </div>
        ` : ''}
      </div>
    </div>
  `;

  const mainExecutionSectionHtml = `
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 mb-5">
      ${settlementConsoleHtml}

      <!-- Right: Operations & Capacity (5 cols) -->
      <div class="lg:col-span-5 bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex flex-col">
        <div class="mb-3 flex justify-between items-center">
          <div>
            <span class="text-[9px] font-black text-slate-400 uppercase tracking-widest">Operations & Capacity</span>
            <h4 class="text-base font-black text-slate-800">Resource Presence Command</h4>
          </div>
          <span class="text-[10px] font-black text-emerald-600 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200 flex items-center gap-1">
            <span class="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
            ${attendanceRate}% Attendance
          </span>
        </div>

        <!-- Static Department Distribution -->
        <div class="space-y-1.5 mb-3 bg-slate-50/80 p-3 rounded-xl border border-slate-100">
          <p class="text-[8px] font-black text-slate-400 uppercase tracking-wider mb-1">Department Distribution</p>
          ${Object.entries(resDistribution).map(([dept, count]) => {
            const countVal = parseInt(count) || 0;
            const pct = totalStaff > 0 ? Math.round((countVal / totalStaff) * 100) : 0;
            return `
              <div>
                <div class="flex justify-between items-center text-[8px] font-bold text-slate-600 mb-0.5">
                  <span>${dept}</span>
                  <span class="font-black text-slate-800">${countVal} Staff (${pct}%)</span>
                </div>
                <div class="h-1 bg-slate-200/70 rounded-full overflow-hidden">
                  <div class="h-full bg-indigo-600 transition-all duration-500" style="width: ${pct}%"></div>
                </div>
              </div>
            `;
          }).join('')}
        </div>

        <!-- 3 Section-Wise Segmented Commercial Tabs (Attendance | Leave | Absent) -->
        <div class="flex items-center bg-slate-100 p-0.5 rounded-xl border border-slate-200/80 mb-3 shrink-0">
          <button type="button" onclick="changeDashboardFilter('opsTab', 'attendance')" class="flex-1 py-1.5 text-[9px] font-black uppercase rounded-lg transition-all ${activeOpsTab === 'attendance' ? 'bg-white text-slate-900 shadow-2xs font-black' : 'text-slate-500 font-bold hover:text-slate-800'}">
            Attendance (${filteredPresenceHistory.length})
          </button>
          <button type="button" onclick="changeDashboardFilter('opsTab', 'leave')" class="flex-1 py-1.5 text-[9px] font-black uppercase rounded-lg transition-all ${activeOpsTab === 'leave' ? 'bg-white text-slate-900 shadow-2xs font-black' : 'text-slate-500 font-bold hover:text-slate-800'}">
            Leave (${filteredLeaveRequests.length})
          </button>
          <button type="button" onclick="changeDashboardFilter('opsTab', 'absent')" class="flex-1 py-1.5 text-[9px] font-black uppercase rounded-lg transition-all ${activeOpsTab === 'absent' ? 'bg-white text-slate-900 shadow-2xs font-black' : 'text-slate-500 font-bold hover:text-slate-800'}">
            Absent (${filteredAbsentEmployees.length})
          </button>
        </div>

        <!-- Multi-field Search Filter -->
        <div class="relative mb-3">
          <span class="absolute inset-y-0 left-0 pl-2.5 flex items-center pointer-events-none text-slate-400">
            <i data-lucide="search" class="w-3 h-3"></i>
          </span>
          <input type="text" id="sidebarSearch" placeholder="Search employee name, department or status..." value="${state.sidebarSearch || ''}" oninput="handleSidebarSearch(this.value)" class="block w-full pl-7 pr-2.5 py-1.5 border border-slate-200 rounded-xl bg-slate-50 text-slate-800 text-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-indigo-500">
        </div>

        <!-- Tabbed Content View -->
        <div class="flex-1 overflow-y-auto pr-1 custom-scrollbar max-h-[320px]">
          ${opsTabContentHtml}
        </div>
      </div>
    </div>
  `;

  // 4. FULL-WIDTH LIVE ACTIVITY EXECUTION STREAM
  const feedHtml = `
    <div class="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs mb-5">
      <div class="flex justify-between items-center mb-3">
        <h4 class="text-sm font-black text-slate-800 flex items-center gap-2">
          <i data-lucide="activity" class="text-indigo-600 w-4 h-4"></i> Live Activity Execution Stream
        </h4>
        <span class="text-[9px] font-black uppercase px-2 py-0.5 bg-indigo-50 text-indigo-700 rounded border border-indigo-100">
          Real-time Operations Log
        </span>
      </div>
      <div class="max-h-80 overflow-y-auto custom-scrollbar pr-1 space-y-2">
        ${(state.dashboardData.feed.live_stream || []).map(item => `
          <div class="flex items-start gap-3 p-3 rounded-xl bg-slate-50/60 hover:bg-slate-50 transition-colors border border-slate-100">
            <div class="w-8 h-8 rounded-full bg-indigo-50 flex items-center justify-center shrink-0 border border-indigo-100 text-indigo-600">
              <i data-lucide="${item.type === 'Engineering' ? 'terminal' : 'image'}" class="w-4 h-4"></i>
            </div>
            <div class="flex-1 min-w-0">
              <div class="flex justify-between items-center mb-0.5">
                <p class="text-xs font-black text-slate-800 truncate">${item.employee}</p>
                <span class="text-[8px] font-black uppercase px-1.5 py-0.2 rounded bg-slate-200/70 text-slate-700">${item.project || 'General'}</span>
              </div>
              <div class="text-[10px] text-slate-600 font-medium leading-relaxed">${item.details}</div>
            </div>
          </div>
        `).join('') || '<p class="text-center text-slate-400 text-xs py-8 font-bold uppercase tracking-wider">Waiting for activity...</p>'}
      </div>
    </div>
  `;

  const monthlyOpsVisibilityHtml = renderDashboardMonthAttendanceAndLoginHtml(
    state.dashboardData?.attendanceInsights,
    state.dashboardData?.operationalMetrics
  );

  return `
    <style>
      .custom-scrollbar::-webkit-scrollbar { width: 4px; }
      .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
      .custom-scrollbar::-webkit-scrollbar-thumb { background-color: #cbd5e1; border-radius: 10px; }
    </style>

    <!-- Compact Executive Header -->
    <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-5 animate-in">
      <div>
        <div class="flex items-center gap-2 mb-1">
          <div class="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></div>
          <p class="text-[9px] font-black text-slate-400 uppercase tracking-widest">Production Node v3.2 &bull; Business Overview</p>
        </div>
        <h3 class="text-2xl font-black text-slate-900 tracking-tight" id="dashboard-main-title">
          ${state.isDailyReportVisible ? 'Daily Work Report' : 'Executive Business Overview'}
        </h3>
      </div>
      <button type="button" onclick="toggleDailyReport()" class="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-black text-xs rounded-xl shadow-md transition-all active:scale-95 flex items-center gap-2">
        <i data-lucide="${state.isDailyReportVisible ? 'arrow-left' : 'bar-chart-3'}" class="w-4 h-4"></i> 
        <span id="toggle-report-btn-text">
          ${state.isDailyReportVisible ? 'Back to Overview' : 'View Daily Work Report'}
        </span>
      </button>
    </div>

    <div id="main-dashboard-content" class="transition-all duration-500 ${state.isDailyReportVisible ? 'opacity-0 h-0 overflow-hidden' : 'opacity-100'}">
      ${kpiHtml}
      ${mainExecutionSectionHtml}
      ${monthlyOpsVisibilityHtml}
    </div>

    <div id="daily-report-content" class="transition-all duration-500 ${state.isDailyReportVisible ? 'opacity-100' : 'opacity-0 h-0 overflow-hidden'}">
      <div id="daily-report-dynamic-area">
        ${typeof getDailyReportHtml === 'function' ? getDailyReportHtml() : ''}
      </div>
    </div>
  `;
}

// Expose handlers globally
window.fetchAndRenderDailyReport = fetchAndRenderDailyReport;
window.toggleDailyReport = toggleDailyReport;

function renderDashboardMonthAttendanceAndLoginHtml(attData, opMetrics) {
  const esc = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const activeSubTab = state.dashInsightsTab || 'staff_mtd';
  const searchQ = (state.dashAttSearch || '').toLowerCase().trim();

  const attReady = attData && !attData.__error;
  const k = (attReady && attData.kpis) || {};
  const logins = (attReady && attData.logins) || {};
  const empRows = ((attReady && attData.employee_breakdown) || []).filter(e => {
    if (!searchQ) return true;
    return (e.name || '').toLowerCase().includes(searchQ)
      || (e.department || '').toLowerCase().includes(searchQ)
      || (e.designation || '').toLowerCase().includes(searchQ);
  });

  const workModes = k.work_mode_breakdown || {};
  const officeCnt = workModes.Office || 0;
  const wfhCnt = (workModes['Work From Home'] || 0) + (workModes.WFH || 0);
  const oooCnt = workModes['Out of Office'] || 0;

  const recentLogins = logins.recent_logins || [];
  const zeroLoginList = logins.zero_login_employees || [];
  const roleEntries = Object.entries(logins.by_role || {});
  const deviceEntries = Object.entries(logins.by_device || {});

  const opReady = opMetrics && !opMetrics.__error;
  const httpOp = (opReady && opMetrics.http) || {};
  const agentOp = (opReady && opMetrics.agent) || {};
  const aiInfra = (opReady && opMetrics.ai_infrastructure) || {};
  const ttftOp = agentOp.ttft || {};
  const agentLatOp = agentOp.latency || {};
  const byModelEntries = Object.entries(agentOp.by_model || {});
  const byToolEntries = Object.entries(agentOp.by_tool || {});

  return `
    <div class="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs mb-5">
      <!-- Header & Month Controls -->
      <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 mb-4 border-b border-slate-100">
        <div>
          <div class="flex items-center gap-2 mb-0.5 flex-wrap">
            <span class="text-[9px] font-black text-slate-400 uppercase tracking-widest">Workforce Discipline &amp; Access Telemetry</span>
            <span class="px-1.5 py-0.2 rounded text-[8px] font-black bg-sky-50 text-sky-700 border border-sky-200 uppercase">MTD Elapsed Only (Sundays &amp; Holidays Excluded)</span>
          </div>
          <h4 class="text-base font-black text-slate-900 flex items-center gap-2">
            <i data-lucide="calendar-check-2" class="w-4 h-4 text-indigo-600"></i>
            Current Month Attendance, Check-Ins &amp; Platform Login Command
            <span class="text-[10px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
              ${attReady ? `${attData.working_days_elapsed} Working Days Elapsed` : (attData?.__error ? 'Endpoint Unavailable' : 'Loading...')}
            </span>
          </h4>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          ${attReady ? `
          <div class="flex items-center gap-1 bg-slate-50 p-1 rounded-xl border border-slate-200/80">
            <button type="button" onclick="switchDashboardAttendanceMonth('${esc(attData.prev_month)}')" class="p-1 text-slate-500 hover:text-slate-900 bg-white rounded-lg border border-slate-200 cursor-pointer" title="Previous Month">
              <i data-lucide="chevron-left" class="w-3.5 h-3.5"></i>
            </button>
            <span class="px-2.5 py-0.5 text-xs font-black text-slate-800">${esc(attData.month_label)}</span>
            <button type="button" onclick="switchDashboardAttendanceMonth('${esc(attData.next_month)}')" class="p-1 text-slate-500 hover:text-slate-900 bg-white rounded-lg border border-slate-200 cursor-pointer" title="Next Month">
              <i data-lucide="chevron-right" class="w-3.5 h-3.5"></i>
            </button>
            <button type="button" onclick="switchDashboardAttendanceMonth(null)" class="px-2 py-0.5 text-[10px] font-bold text-indigo-600 hover:underline cursor-pointer">Current</button>
          </div>
          ` : ''}
          <button type="button" onclick="routeApp('attendance', 'audit')" class="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer">
            <i data-lucide="shield-alert" class="w-3.5 h-3.5 text-rose-400"></i> Full Staff Work Audit
          </button>
        </div>
      </div>

      ${!attReady ? `
        <div class="p-6 rounded-xl bg-slate-50 border border-slate-200 text-center space-y-2">
          <div class="text-xs font-black text-slate-700 uppercase tracking-wider">
            ${attData?.__error ? `Unable to load Attendance Insights (${esc(attData.message)})` : 'Loading attendance insights...'}
          </div>
          ${attData?.__error ? `
            <p class="text-[11px] text-slate-500 max-w-xl mx-auto">
              Target API: <span class="font-mono text-slate-700">${esc(typeof CONFIG !== 'undefined' ? CONFIG.API_BASE_URL : '')}/dashboard/attendance-insights</span>.
              ${String(attData.message || '').toLowerCase().includes('not found') ? 'If running locally, restart your FastAPI server (<span class="font-mono">uvicorn main:app --reload</span>) so the new endpoint is registered.' : ''}
            </p>
          ` : ''}
          <div>
            <button type="button" onclick="switchDashboardAttendanceMonth(state.dashAttendanceMonth || null)" class="mt-1 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-lg cursor-pointer">
              Retry Load
            </button>
          </div>
        </div>
      ` : `
      <!-- 5-Card MTD Summary Strip -->
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 mb-4">
        <div class="p-3.5 rounded-xl bg-emerald-50/60 border border-emerald-200/80">
          <div class="flex items-center justify-between mb-1">
            <span class="text-[9px] font-black uppercase text-emerald-700 tracking-wider">MTD Attendance Rate</span>
            <i data-lucide="user-check" class="w-3.5 h-3.5 text-emerald-600"></i>
          </div>
          <div class="text-xl font-black text-slate-900 tabular-nums">${k.attendance_rate_pct || 0}%</div>
          <p class="text-[10px] text-slate-600 font-semibold mt-1">${k.total_present_days || 0} / ${k.expected_person_days || 0} person-shifts • ${k.total_biometric_hours || 0}h bio vs ${k.total_task_hours || 0}h tasks</p>
        </div>

        <div class="p-3.5 rounded-xl bg-indigo-50/60 border border-indigo-200/80">
          <div class="flex items-center justify-between mb-1">
            <span class="text-[9px] font-black uppercase text-indigo-700 tracking-wider">Check-In &amp; Work Mode</span>
            <i data-lucide="clock" class="w-3.5 h-3.5 text-indigo-600"></i>
          </div>
          <div class="text-xl font-black text-slate-900 tabular-nums">${k.late_check_ins || 0} <span class="text-xs font-bold text-amber-600">Late</span> &bull; ${k.half_days || 0} <span class="text-xs font-bold text-slate-500">Half</span></div>
          <p class="text-[10px] text-slate-600 font-semibold mt-1">Office: ${officeCnt} • WFH: ${wfhCnt}${oooCnt > 0 ? ` • Field: ${oooCnt}` : ''}</p>
        </div>

        <div class="p-3.5 rounded-xl bg-rose-50/50 border border-rose-200/80">
          <div class="flex items-center justify-between mb-1">
            <span class="text-[9px] font-black uppercase text-rose-700 tracking-wider">Elapsed Absences &amp; Leave</span>
            <i data-lucide="calendar-x" class="w-3.5 h-3.5 text-rose-600"></i>
          </div>
          <div class="text-xl font-black text-rose-700 tabular-nums">${k.true_absent_days || 0} <span class="text-xs font-bold text-slate-500">Absent</span> &bull; ${k.approved_leave_days || 0} <span class="text-xs font-bold text-purple-600">Leave</span></div>
          <p class="text-[10px] text-slate-600 font-semibold mt-1">${k.missing_checkout_days || 0} shifts missing checkout • ${attData.sundays_excluded || 0} Sun / ${attData.holidays_excluded || 0} Hol excluded</p>
        </div>

        <div class="p-3.5 rounded-xl bg-amber-50/60 border border-amber-200/80">
          <div class="flex items-center justify-between mb-1">
            <span class="text-[9px] font-black uppercase text-amber-800 tracking-wider">Zero-Task Check-Ins (Ghost)</span>
            <i data-lucide="alert-triangle" class="w-3.5 h-3.5 text-amber-600"></i>
          </div>
          <div class="text-xl font-black ${(k.ghost_days_count || 0) > 0 ? 'text-rose-700' : 'text-emerald-700'} tabular-nums">${k.ghost_days_count || 0} Flagged Shifts</div>
          <p class="text-[10px] text-slate-600 font-semibold mt-1">Checked in without task ledger entries (MTD)</p>
        </div>

        <div class="p-3.5 rounded-xl bg-slate-900 text-white border border-slate-800">
          <div class="flex items-center justify-between mb-1">
            <span class="text-[9px] font-black uppercase text-sky-300 tracking-wider">Platform Logins (MTD)</span>
            <i data-lucide="log-in" class="w-3.5 h-3.5 text-sky-400"></i>
          </div>
          <div class="text-xl font-black text-white tabular-nums">${logins.total_logins_mtd || 0} <span class="text-xs font-semibold text-emerald-400">(${logins.today_logins_count || 0} today)</span></div>
          <p class="text-[10px] text-slate-300 font-semibold mt-1">${logins.unique_users_logged_in || 0} active users • ${logins.employees_never_logged_in_mtd || 0} staff w/ 0 logins</p>
        </div>
      </div>

      <!-- Sub-Tab Switcher & Search -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
        <div class="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200/80 w-fit">
          <button type="button" onclick="switchDashboardInsightsTab('staff_mtd')" class="px-3 py-1.5 text-[11px] font-bold rounded-lg transition-all cursor-pointer ${activeSubTab === 'staff_mtd' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-800'}">
            Staff Attendance &amp; Discipline (${attData.total_staff || 0})
          </button>
          <button type="button" onclick="switchDashboardInsightsTab('logins')" class="px-3 py-1.5 text-[11px] font-bold rounded-lg transition-all cursor-pointer ${activeSubTab === 'logins' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-800'}">
            Platform Login Activity (${logins.total_logins_mtd || 0})
          </button>
          <button type="button" onclick="switchDashboardInsightsTab('ops_telemetry')" class="px-3 py-1.5 text-[11px] font-bold rounded-lg transition-all cursor-pointer flex items-center gap-1 ${activeSubTab === 'ops_telemetry' ? 'bg-white text-indigo-700 shadow-2xs' : 'text-slate-500 hover:text-slate-800'}">
            <i data-lucide="activity" class="w-3 h-3"></i> Latency P50/P95/P99 &amp; TTFT
          </button>
        </div>

        ${activeSubTab === 'staff_mtd' ? `
        <div class="relative w-full sm:w-64">
          <i data-lucide="search" class="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2"></i>
          <input type="text" id="dashAttSearchInput" placeholder="Filter staff by name or dept..." value="${esc(state.dashAttSearch || '')}" oninput="handleDashAttSearch(this.value)" class="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-indigo-500">
        </div>
        ` : ''}
      </div>

      <!-- Tab 1: Staff Attendance & Discipline -->
      ${activeSubTab === 'staff_mtd' ? `
        <div class="overflow-x-auto border border-slate-200 rounded-xl max-h-[380px] custom-scrollbar">
          <table class="w-full text-left text-xs whitespace-nowrap">
            <thead class="bg-slate-50 border-b border-slate-200 text-[10px] font-black uppercase text-slate-500 tracking-wider sticky top-0 z-10">
              <tr>
                <th class="py-2.5 px-3">Employee</th>
                <th class="py-2.5 px-3">Rate</th>
                <th class="py-2.5 px-3">Present / Late / Half</th>
                <th class="py-2.5 px-3">Absent / Leave</th>
                <th class="py-2.5 px-3">Ghost Days</th>
                <th class="py-2.5 px-3">Avg Check-In</th>
                <th class="py-2.5 px-3">Bio vs Tasks</th>
                <th class="py-2.5 px-3">Platform Logins (Last Seen)</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              ${empRows.map(e => `
                <tr class="hover:bg-slate-50/80 ${e.ghost_days > 0 ? 'bg-rose-50/25' : ''}">
                  <td class="py-2 px-3">
                    <div class="font-bold text-slate-900">${esc(e.name)}</div>
                    <div class="text-[10px] text-slate-400">${esc(e.designation)} &bull; ${esc(e.department)}</div>
                  </td>
                  <td class="py-2 px-3">
                    <span class="px-2 py-0.5 rounded-full text-[10px] font-black ${e.attendance_rate_pct >= 85 ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : e.attendance_rate_pct >= 65 ? 'bg-amber-50 text-amber-700 border border-amber-200' : 'bg-rose-50 text-rose-700 border border-rose-200'}">${e.attendance_rate_pct}%</span>
                  </td>
                  <td class="py-2 px-3 font-semibold text-slate-700">
                    <span class="text-emerald-700">${e.present_days}P</span>
                    ${e.late_days > 0 ? `<span class="text-amber-600 ml-1">${e.late_days}L</span>` : ''}
                    ${e.half_days > 0 ? `<span class="text-indigo-600 ml-1">${e.half_days}HD</span>` : ''}
                  </td>
                  <td class="py-2 px-3 font-semibold">
                    <span class="${e.absent_days > 0 ? 'text-rose-600 font-bold' : 'text-slate-400'}">${e.absent_days}A</span>
                    <span class="text-purple-600 ml-1">${e.leave_days}Lv</span>
                  </td>
                  <td class="py-2 px-3">
                    ${e.ghost_days > 0
                      ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-100 text-rose-700 border border-rose-200">🚨 ${e.ghost_days}</span>`
                      : `<span class="text-[10px] font-bold text-emerald-600">0</span>`}
                  </td>
                  <td class="py-2 px-3 font-mono text-slate-700">${esc(e.avg_check_in)}</td>
                  <td class="py-2 px-3 font-mono text-[11px] text-slate-700">${e.biometric_hours}h / <strong class="text-indigo-600">${e.task_hours}h</strong></td>
                  <td class="py-2 px-3">
                    <span class="font-bold text-slate-800">${e.platform_logins}x</span>
                    <span class="text-[10px] text-slate-400 ml-1">${esc(e.last_login_label)} (${esc(e.last_login_device)})</span>
                  </td>
                </tr>
              `).join('') || '<tr><td colspan="8" class="py-6 text-center text-slate-400">No matching staff records.</td></tr>'}
            </tbody>
          </table>
        </div>
      ` : activeSubTab === 'logins' ? `
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div class="lg:col-span-4 space-y-3">
            <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
              <p class="text-[10px] font-black uppercase text-slate-500 tracking-wider mb-2">Logins by Role (MTD)</p>
              <div class="flex flex-wrap gap-1.5">
                ${roleEntries.map(([r, c]) => `<span class="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs font-bold text-slate-700">${esc(r)}: <span class="text-indigo-600">${c}</span></span>`).join('') || '<span class="text-xs text-slate-400">No logins recorded yet.</span>'}
              </div>
            </div>
            <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
              <p class="text-[10px] font-black uppercase text-slate-500 tracking-wider mb-2">Devices &amp; Platforms</p>
              <div class="flex flex-wrap gap-1.5">
                ${deviceEntries.map(([d, c]) => `<span class="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs font-bold text-slate-700">${esc(d)}: <span class="text-emerald-600">${c}</span></span>`).join('') || '<span class="text-xs text-slate-400">No device telemetry.</span>'}
              </div>
            </div>
            ${zeroLoginList.length > 0 ? `
            <div class="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200">
              <p class="text-[10px] font-black uppercase text-amber-800 tracking-wider mb-1.5">Zero Platform Logins This Month (${zeroLoginList.length})</p>
              <div class="flex flex-wrap gap-1">
                ${zeroLoginList.slice(0, 12).map(z => `<span class="px-2 py-0.5 rounded bg-white border border-amber-200 text-[10px] font-bold text-amber-900">${esc(z.name)}</span>`).join('')}
              </div>
            </div>
            ` : ''}
          </div>
          <div class="lg:col-span-8 overflow-x-auto border border-slate-200 rounded-xl max-h-[340px] custom-scrollbar">
            <table class="w-full text-left text-xs whitespace-nowrap">
              <thead class="bg-slate-50 border-b border-slate-200 text-[10px] font-black uppercase text-slate-500 sticky top-0">
                <tr>
                  <th class="py-2 px-3">User</th>
                  <th class="py-2 px-3">Role</th>
                  <th class="py-2 px-3">Device / Browser</th>
                  <th class="py-2 px-3">IP Address</th>
                  <th class="py-2 px-3 text-right">Time</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                ${recentLogins.map(l => `
                  <tr class="hover:bg-slate-50/80">
                    <td class="py-2 px-3 font-bold text-slate-800">${esc(l.name)} <span class="text-[10px] text-slate-400 font-normal">@${esc(l.username)}</span></td>
                    <td class="py-2 px-3"><span class="px-2 py-0.5 rounded text-[10px] font-bold ${String(l.role).toLowerCase() === 'admin' ? 'bg-slate-900 text-white' : 'bg-indigo-50 text-indigo-700'}">${esc(l.role)}</span></td>
                    <td class="py-2 px-3 text-slate-600">${esc(l.device)} &bull; ${esc(l.browser)}</td>
                    <td class="py-2 px-3 font-mono text-[11px] text-slate-500">${esc(l.ip_address)}</td>
                    <td class="py-2 px-3 text-right font-mono text-[11px] text-slate-600">${esc(l.time_label)}</td>
                  </tr>
                `).join('') || '<tr><td colspan="5" class="py-6 text-center text-slate-400">No login events logged this month.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>
      ` : `
        <!-- Tab 3: Operational Metrics (P50 / P95 / P99 / TTFT) -->
        <div class="space-y-4">
          <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div class="p-4 rounded-xl bg-slate-50 border border-slate-200">
              <p class="text-[10px] font-black uppercase text-slate-500 tracking-wider mb-1">HTTP API Latency (24h &bull; ${httpOp.count || 0} reqs)</p>
              <div class="flex items-baseline gap-3 font-mono">
                <span class="text-sm font-black text-slate-800">P50: ${httpOp.p50_ms || 0}ms</span>
                <span class="text-sm font-black text-amber-600">P95: ${httpOp.p95_ms || 0}ms</span>
                <span class="text-sm font-black text-rose-600">P99: ${httpOp.p99_ms || 0}ms</span>
              </div>
              <p class="text-[10px] text-slate-500 mt-1">5xx Errors: ${httpOp.error_count_5xx || 0} (${httpOp.error_rate_pct || 0}%)</p>
            </div>
            <div class="p-4 rounded-xl bg-indigo-50/60 border border-indigo-200">
              <p class="text-[10px] font-black uppercase text-indigo-700 tracking-wider mb-1">AI Agent Streaming TTFT (${ttftOp.count || 0} runs)</p>
              <div class="flex items-baseline gap-3 font-mono">
                <span class="text-sm font-black text-slate-900">P50: ${ttftOp.p50_ms || 0}ms</span>
                <span class="text-sm font-black text-indigo-700">P95: ${ttftOp.p95_ms || 0}ms</span>
                <span class="text-sm font-black text-rose-600">P99: ${ttftOp.p99_ms || 0}ms</span>
              </div>
              <p class="text-[10px] text-slate-600 mt-1">E2E P50: ${agentLatOp.p50_ms || 0}ms • P95: ${agentLatOp.p95_ms || 0}ms • P99: ${agentLatOp.p99_ms || 0}ms</p>
            </div>
            <div class="p-4 rounded-xl bg-emerald-50/60 border border-emerald-200">
              <p class="text-[10px] font-black uppercase text-emerald-700 tracking-wider mb-1">RAG &amp; Reranker Pipeline Status</p>
              <div class="text-xs font-bold text-slate-800">Vector Store: <span class="font-mono text-emerald-700">${esc(aiInfra.vector_store || 'n/a')}</span></div>
              <div class="text-xs font-bold text-slate-800 mt-0.5">Embeddings: <span class="font-mono text-slate-700">${esc(aiInfra.embedding_provider || 'n/a')} (${esc(aiInfra.embedding_model || '')})</span></div>
              <div class="text-[11px] font-semibold text-slate-600 mt-0.5">Reranker: ${esc(aiInfra.reranker_provider || 'skipped')}</div>
            </div>
          </div>

          <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div class="overflow-x-auto border border-slate-200 rounded-xl max-h-[240px]">
              <table class="w-full text-left text-xs whitespace-nowrap">
                <thead class="bg-slate-50 border-b border-slate-200 text-[10px] font-black uppercase text-slate-500">
                  <tr>
                    <th class="py-2 px-3">Top Route</th>
                    <th class="py-2 px-3">Count</th>
                    <th class="py-2 px-3">P50</th>
                    <th class="py-2 px-3">P95</th>
                    <th class="py-2 px-3">P99</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100 font-mono text-[11px]">
                  ${(httpOp.top_routes || []).map(r => `
                    <tr>
                      <td class="py-1.5 px-3 font-bold text-slate-800 truncate max-w-[220px]" title="${esc(r.route)}">${esc(r.route)}</td>
                      <td class="py-1.5 px-3">${r.count}</td>
                      <td class="py-1.5 px-3">${r.p50_ms}ms</td>
                      <td class="py-1.5 px-3 text-amber-600">${r.p95_ms}ms</td>
                      <td class="py-1.5 px-3 text-rose-600">${r.p99_ms}ms</td>
                    </tr>
                  `).join('') || '<tr><td colspan="5" class="py-4 text-center text-slate-400">No HTTP route timings recorded yet.</td></tr>'}
                </tbody>
              </table>
            </div>
            <div class="overflow-x-auto border border-slate-200 rounded-xl max-h-[240px]">
              <table class="w-full text-left text-xs whitespace-nowrap">
                <thead class="bg-slate-50 border-b border-slate-200 text-[10px] font-black uppercase text-slate-500">
                  <tr>
                    <th class="py-2 px-3">AI Model / Tool</th>
                    <th class="py-2 px-3">Calls</th>
                    <th class="py-2 px-3">TTFT P50/P95</th>
                    <th class="py-2 px-3">Latency P95/P99</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100 font-mono text-[11px]">
                  ${byModelEntries.map(([mId, ms]) => `
                    <tr class="bg-indigo-50/20">
                      <td class="py-1.5 px-3 font-bold text-indigo-800">🤖 ${esc(mId)}</td>
                      <td class="py-1.5 px-3">${ms.count}</td>
                      <td class="py-1.5 px-3">${ms.ttft?.p50_ms || 0} / ${ms.ttft?.p95_ms || 0}ms</td>
                      <td class="py-1.5 px-3">${ms.latency?.p95_ms || 0} / ${ms.latency?.p99_ms || 0}ms</td>
                    </tr>
                  `).join('')}
                  ${byToolEntries.map(([tName, ts]) => `
                    <tr>
                      <td class="py-1.5 px-3 font-semibold text-slate-700">🔧 ${esc(tName)}</td>
                      <td class="py-1.5 px-3">${ts.total_calls || 0}</td>
                      <td class="py-1.5 px-3 text-slate-400">--</td>
                      <td class="py-1.5 px-3">${ts.p95_ms || 0} / ${ts.p99_ms || 0}ms</td>
                    </tr>
                  `).join('')}
                  ${(byModelEntries.length === 0 && byToolEntries.length === 0) ? '<tr><td colspan="4" class="py-4 text-center text-slate-400">No AI execution runs recorded yet.</td></tr>' : ''}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      `}
      `}
    </div>
  `;
}