function getAdminAttendanceTemplate() {
      const tab = state.attendanceTab || "logs";

      if (tab === "audit") {
        return getStaffAuditMatrixTemplate();
      }

      let tableHeaders = "";
      let tableRows = "";
      let title = "";

      if (tab === "logs") {
        title = "Attendance Logs";
        tableHeaders = `
                    <th class="py-2.5 px-4 w-[20%] font-bold text-slate-500 uppercase tracking-wider text-[10px] text-left">Employee</th>
                    <th class="py-2.5 px-4 w-[11%] font-bold text-slate-500 uppercase tracking-wider text-[10px] text-left">Date</th>
                    <th class="py-2.5 px-4 w-[11%] font-bold text-slate-500 uppercase tracking-wider text-[10px] text-left">Check In</th>
                    <th class="py-2.5 px-4 w-[11%] font-bold text-slate-500 uppercase tracking-wider text-[10px] text-left">Check Out</th>
                    <th class="py-2.5 px-4 w-[10%] font-bold text-slate-500 uppercase tracking-wider text-[10px] text-left">Total Hrs</th>
                    <th class="py-2.5 px-4 w-[12%] font-bold text-slate-500 uppercase tracking-wider text-[10px] text-left">Current Status</th>
                    <th class="py-2.5 px-4 w-[12%] font-bold text-slate-500 uppercase tracking-wider text-[10px] text-left">Attendance</th>
                    <th class="py-2.5 px-4 w-[13%] font-bold text-slate-500 uppercase tracking-wider text-[10px] text-left">IP Address</th>
                `;
        const sortedAttendance = [...state.allAttendance].sort(
          (a, b) => new Date(b.date) - new Date(a.date),
        );
        if (sortedAttendance.length === 0) {
          tableRows = `<tr><td colspan="8" class="px-4 py-8 text-center text-slate-500">No attendance records found</td></tr>`;
        } else {
          tableRows = sortedAttendance
            .map((record) => {
              const emp =
                state.allEmployees.find((e) => e.id === record.employee_id || e.id === record.user_id) ||
                {};
              const empName =
                emp.full_name || emp.username || record.employee_name || record.username || "Employee #" + (record.employee_id || record.user_id || "");
              const dateStr = new Date(record.date).toLocaleDateString();
              const checkInStr = record.check_in_time
                ? new Date(record.check_in_time).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })
                : "--";
              const checkOutStr = record.check_out_time
                ? new Date(record.check_out_time).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })
                : "--";

              let currentStatusBadge = "";
              const currentStatus = record.status || "Absent";
              if (currentStatus === "Checked In" || currentStatus === "Present") {
                currentStatusBadge = `
                  <span class="inline-flex items-center px-2 py-0.5 bg-emerald-50 text-emerald-700 rounded-full text-[10px] font-bold border border-emerald-200">
                    <span class="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse mr-1"></span>
                    Checked In
                  </span>
                `;
              } else if (currentStatus === "Checked Out") {
                currentStatusBadge = `
                  <span class="inline-flex items-center px-2 py-0.5 bg-slate-50 text-slate-600 rounded-full text-[10px] font-bold border border-slate-200">
                    <span class="h-1.5 w-1.5 rounded-full bg-slate-400 mr-1"></span>
                    Checked Out
                  </span>
                `;
              } else if (currentStatus === "On Leave") {
                currentStatusBadge = `
                  <span class="inline-flex items-center px-2 py-0.5 bg-indigo-50 text-indigo-750 rounded-full text-[10px] font-bold border border-indigo-200">
                    <span class="h-1.5 w-1.5 rounded-full bg-indigo-500 mr-1"></span>
                    On Leave
                  </span>
                `;
              } else if (currentStatus === "Half Day" || currentStatus === "Half-Day") {
                currentStatusBadge = `
                  <span class="inline-flex items-center px-2 py-0.5 bg-amber-50 text-amber-800 rounded-full text-[10px] font-bold border border-amber-300">
                    <span class="h-1.5 w-1.5 rounded-full bg-amber-500 mr-1"></span>
                    Half Day
                  </span>
                `;
              } else {
                currentStatusBadge = `
                  <span class="inline-flex items-center px-2 py-0.5 bg-rose-50 text-rose-700 rounded-full text-[10px] font-bold border border-rose-200">
                    <span class="h-1.5 w-1.5 rounded-full bg-rose-500 mr-1"></span>
                    Absent
                  </span>
                `;
              }

              let attStatusBadge = "";
              let attStatus = record.attendance_status || "Present";
              if (record.status === "Absent" || record.status === "On Leave") {
                attStatus = record.status;
              }
              if (attStatus === "Present") {
                attStatusBadge = `
                  <span class="inline-flex items-center px-2 py-0.5 bg-teal-50 text-teal-700 rounded-full text-[10px] font-bold border border-teal-200">
                    <span class="h-1.5 w-1.5 rounded-full bg-teal-500 mr-1"></span>
                    Present
                  </span>
                `;
              } else if (attStatus === "Late") {
                attStatusBadge = `
                  <span class="inline-flex items-center px-2 py-0.5 bg-amber-50 text-amber-700 rounded-full text-[10px] font-bold border border-amber-200">
                    <span class="h-1.5 w-1.5 rounded-full bg-amber-500 mr-1"></span>
                    Late
                  </span>
                `;
              } else if (attStatus === "Half-Day") {
                attStatusBadge = `
                  <span class="inline-flex items-center px-2 py-0.5 bg-yellow-550/10 text-yellow-750 rounded-full text-[10px] font-bold border border-yellow-250/20">
                    <span class="h-1.5 w-1.5 rounded-full bg-yellow-500 mr-1"></span>
                    Half-Day
                  </span>
                `;
              } else if (attStatus === "On Leave") {
                attStatusBadge = `
                  <span class="inline-flex items-center px-2 py-0.5 bg-blue-50 text-blue-700 rounded-full text-[10px] font-bold border border-blue-200">
                    <span class="h-1.5 w-1.5 rounded-full bg-blue-500 mr-1"></span>
                    On Leave
                  </span>
                `;
              } else if (attStatus === "Extended Shift") {
                attStatusBadge = `
                  <span class="inline-flex items-center px-2 py-0.5 bg-purple-50 text-purple-700 rounded-full text-[10px] font-bold border border-purple-200">
                    <span class="h-1.5 w-1.5 rounded-full bg-purple-500 mr-1"></span>
                    Extended Shift
                  </span>
                `;
              } else {
                attStatusBadge = `
                  <span class="inline-flex items-center px-2 py-0.5 bg-rose-50 text-rose-700 rounded-full text-[10px] font-bold border border-rose-200">
                    <span class="h-1.5 w-1.5 rounded-full bg-rose-500 mr-1"></span>
                    Absent
                  </span>
                `;
              }

              return `
                            <tr class="border-b border-slate-100 hover:bg-slate-50/50 transition-colors">
                                <td class="py-2.5 px-4 whitespace-nowrap overflow-hidden text-xs font-bold text-slate-800 truncate" title="${empName}">${empName}</td>
                                <td class="py-2.5 px-4 whitespace-nowrap overflow-hidden text-xs text-slate-655">${dateStr}</td>
                                <td class="py-2.5 px-4 whitespace-nowrap overflow-hidden text-xs text-slate-655">
                                    <div class="font-semibold text-slate-700">${checkInStr}</div>
                                    ${record.work_mode && record.work_mode !== 'Office' ? `
                                        <div class="mt-0.5">
                                            <span class="inline-flex items-center px-1.5 py-0.2 rounded text-[9px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                                                <i data-lucide="home" class="w-2.5 h-2.5 mr-0.5"></i> ${record.work_mode}
                                            </span>
                                        </div>
                                    ` : record.work_mode === 'Office' ? `
                                        <div class="mt-0.5">
                                            <span class="inline-flex items-center px-1.5 py-0.2 rounded text-[9px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                                                <i data-lucide="briefcase" class="w-2.5 h-2.5 mr-0.5"></i> Office
                                            </span>
                                        </div>
                                    ` : ''}
                                </td>
                                <td class="py-2.5 px-4 whitespace-nowrap overflow-hidden text-xs text-slate-655">${checkOutStr}</td>
                                <td class="py-2.5 px-4 whitespace-nowrap overflow-hidden text-xs font-bold text-slate-800">
                                    ${(h => {
                                        if (!h) return "--";
                                        const tm = Math.round(h * 60);
                                        const hrs = Math.floor(tm / 60);
                                        const mins = tm % 60;
                                        return `${hrs}h ${mins < 10 ? '0' : ''}${mins}m`;
                                    })(record.total_hours)}
                                </td>
                                <td class="py-2.5 px-4 whitespace-nowrap">${currentStatusBadge}</td>
                                <td class="py-2.5 px-4 whitespace-nowrap">${attStatusBadge}</td>
                                <td class="py-2.5 px-4 whitespace-nowrap text-xs text-slate-500 font-mono overflow-hidden truncate" title="${record.ip_address || "--"}">${record.ip_address || "--"}</td>
                            </tr>
                        `;
            })
            .join("");
        }
      } else if (tab === "login") {
        title = "Login History";
        tableHeaders = `
                    <th class="py-2.5 px-4 w-[25%] font-bold text-slate-500 uppercase tracking-wider text-[10px] text-left">User</th>
                    <th class="py-2.5 px-4 w-[25%] font-bold text-slate-500 uppercase tracking-wider text-[10px] text-left">Date & Time</th>
                    <th class="py-2.5 px-4 w-[15%] font-bold text-slate-500 uppercase tracking-wider text-[10px] text-left hidden md:table-cell">Role</th>
                    <th class="py-2.5 px-4 w-[15%] font-bold text-slate-500 uppercase tracking-wider text-[10px] text-left hidden lg:table-cell">IP Address</th>
                    <th class="py-2.5 px-4 w-[20%] font-bold text-slate-500 uppercase tracking-wider text-[10px] text-left">Device & Browser</th>
                `;
        const sortedHistory = [...(state.allLoginHistory || [])].sort(
          (a, b) => new Date(b.login_timestamp) - new Date(a.login_timestamp),
        );
        if (sortedHistory.length === 0) {
          tableRows = `<tr><td colspan="5" class="px-6 py-8 text-center text-slate-500">No login history found</td></tr>`;
        } else {
          tableRows = sortedHistory
            .map((record) => {
              const displayName = record.full_name && record.full_name !== "Unknown" ? record.full_name : (record.username && record.username !== "N/A" ? record.username : record.user_id);
              const handleStr = record.username && record.username !== "N/A" ? `@${record.username}` : `ID: ${record.user_id.substring(0, 8)}...`;
              const initials = displayName[0].toUpperCase();

              // Parse date with native browser local time
              const dt = new Date(record.login_timestamp);
              const dateStr = dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
              const timeStr = dt.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });

              // Determine icon based on device type
              const isMobile = (record.device || '').toLowerCase().includes('phone') ||
                (record.device || '').toLowerCase().includes('mobile') ||
                (record.device || '').toLowerCase().includes('android') ||
                (record.device || '').toLowerCase().includes('ios');
              const deviceIcon = isMobile ? 'smartphone' : 'monitor';

              return `
                            <tr class="border-b border-slate-100 hover:bg-slate-50/50 transition-colors">
                                <td class="py-2.5 px-4 whitespace-nowrap overflow-hidden">
                                    <div class="flex items-center truncate">
                                        <div class="h-6 w-6 rounded-full bg-indigo-50 text-brand-primary flex items-center justify-center font-bold mr-2 border border-indigo-100/50 text-[10px] shrink-0">
                                            ${initials}
                                        </div>
                                        <div class="truncate">
                                            <div class="font-bold text-slate-800 text-xs truncate" title="${displayName}">${displayName}</div>
                                            <div class="text-[10px] text-slate-450 font-semibold truncate mt-0.5">${handleStr}</div>
                                        </div>
                                    </div>
                                </td>
                                <td class="py-2.5 px-4 whitespace-nowrap overflow-hidden text-xs text-slate-655">
                                    <div class="font-bold text-slate-700">${dateStr}</div>
                                    <div class="text-[10px] text-slate-450 font-semibold mt-0.5">${timeStr}</div>
                                </td>
                                <td class="py-2.5 px-4 whitespace-nowrap text-xs hidden md:table-cell">
                                    <span class="px-2 py-0.5 rounded text-[8px] font-black uppercase tracking-wider ${record.user_role.toLowerCase() === 'admin' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'}">${record.user_role}</span>
                                </td>
                                <td class="py-2.5 px-4 whitespace-nowrap text-xs text-slate-500 font-mono hidden lg:table-cell overflow-hidden truncate" title="${record.ip_address || "--"}">${record.ip_address || "--"}</td>
                                <td class="py-2.5 px-4 whitespace-nowrap text-xs text-slate-655 overflow-hidden">
                                    <div class="flex items-center gap-2 truncate" title="${record.user_agent || ''}">
                                        <div class="p-1 bg-slate-100 rounded-md text-slate-500 shrink-0">
                                            <i data-lucide="${deviceIcon}" class="w-3 h-3"></i>
                                        </div>
                                        <div class="truncate">
                                            <div class="font-bold text-slate-700 truncate">${record.device || 'Unknown Device'}</div>
                                            <div class="text-[10px] text-slate-450 font-semibold truncate mt-0.5">${record.browser || 'Unknown Browser'}</div>
                                        </div>
                                    </div>
                                </td>
                            </tr>
                        `;
            })
            .join("");
        }
      } else if (tab === "leave") {
        title = "Leave Requests";
        tableHeaders = `
                    <th class="py-2.5 px-4 w-[14%] font-bold text-slate-500 uppercase tracking-wider text-[10px] text-left">Employee</th>
                    <th class="py-2.5 px-4 w-[11%] font-bold text-slate-500 uppercase tracking-wider text-[10px] text-left">Requested Date</th>
                    <th class="py-2.5 px-4 w-[12%] font-bold text-slate-500 uppercase tracking-wider text-[10px] text-left">Type & Days</th>
                    <th class="py-2.5 px-4 w-[10%] font-bold text-slate-500 uppercase tracking-wider text-[10px] text-left">Start Date</th>
                    <th class="py-2.5 px-4 w-[10%] font-bold text-slate-500 uppercase tracking-wider text-[10px] text-left">End Date</th>
                    <th class="py-2.5 px-4 w-[15%] font-bold text-slate-500 uppercase tracking-wider text-[10px] text-left">Reason</th>
                    <th class="py-2.5 px-4 w-[15%] font-bold text-slate-500 uppercase tracking-wider text-[10px] text-left">Handover</th>
                    <th class="py-2.5 px-4 w-[10%] font-bold text-slate-500 uppercase tracking-wider text-[10px] text-left">Status</th>
                    <th class="py-2.5 px-4 w-[10%] font-bold text-slate-500 uppercase tracking-wider text-[10px] text-right">Actions</th>
                `;
        const sortedLeaves = [...(state.allLeaveRequests || [])].sort(
          (a, b) => new Date(b.created_at) - new Date(a.created_at),
        );
        if (sortedLeaves.length === 0) {
          tableRows = `<tr><td colspan="8" class="px-6 py-8 text-center text-slate-500">No leave requests found</td></tr>`;
        } else {
          tableRows = sortedLeaves
            .map((record) => {
              const emp =
                state.allEmployees.find((e) => e.id === record.employee_id) ||
                {};
              const empName =
                emp.full_name || emp.username || "Unknown Employee";
              const startStr = new Date(
                record.start_date,
              ).toLocaleDateString();
              const endStr = new Date(record.end_date).toLocaleDateString();

              let statusColor = "bg-slate-100 text-slate-700";
              let dotColor = "bg-slate-400";
              if (record.status === "Approved") {
                statusColor = "bg-emerald-50 text-emerald-700 border border-emerald-200";
                dotColor = "bg-emerald-500";
              }
              if (record.status === "Rejected") {
                statusColor = "bg-rose-50 text-rose-700 border border-rose-200";
                dotColor = "bg-rose-500";
              }
              if (record.status === "Pending") {
                statusColor = "bg-amber-50 text-amber-700 border border-amber-200";
                dotColor = "bg-amber-500 animate-pulse";
              }
              if (record.status === "Cancelled") {
                statusColor = "bg-slate-100 text-slate-600 border border-slate-200";
                dotColor = "bg-slate-400";
              }
              if (record.status === "Cancellation Requested") {
                statusColor = "bg-orange-50 text-orange-850 border border-orange-200";
                dotColor = "bg-orange-500 animate-pulse";
              }

              let statusBadge = `<span class="inline-flex items-center px-2 py-0.5 ${statusColor} rounded-full text-[10px] font-bold"><span class="w-1 h-1 mr-1 ${dotColor} rounded-full"></span>${record.status}</span>`;

              let actionsHtml = "";
              if (record.status === "Pending") {
                actionsHtml = `
                                <div class="flex justify-end gap-1.5">
                                    <button onclick="updateLeaveStatus('${record.id}', 'Approved')" class="p-1 bg-emerald-50 text-emerald-600 hover:bg-emerald-500 hover:text-white rounded transition-colors border border-emerald-250" title="Approve">
                                        <i data-lucide="check" class="w-3.5 h-3.5"></i>
                                    </button>
                                    <button onclick="updateLeaveStatus('${record.id}', 'Rejected')" class="p-1 bg-rose-50 text-rose-600 hover:bg-rose-500 hover:text-white rounded transition-colors border border-rose-250" title="Reject">
                                        <i data-lucide="x" class="w-3.5 h-3.5"></i>
                                    </button>
                                </div>
                            `;
              } else if (record.status === "Cancellation Requested") {
                actionsHtml = `
                                <div class="flex justify-end gap-1.5">
                                    <button onclick="updateLeaveStatus('${record.id}', 'Cancelled')" class="p-1 bg-emerald-50 text-emerald-600 hover:bg-emerald-500 hover:text-white rounded transition-colors border border-emerald-250" title="Approve Cancellation">
                                        <i data-lucide="check-square" class="w-3.5 h-3.5"></i>
                                    </button>
                                    <button onclick="updateLeaveStatus('${record.id}', 'Approved')" class="p-1 bg-rose-50 text-rose-600 hover:bg-rose-500 hover:text-white rounded transition-colors border border-rose-250" title="Reject Cancellation">
                                        <i data-lucide="x-square" class="w-3.5 h-3.5"></i>
                                    </button>
                                </div>
                            `;
              } else {
                actionsHtml = `<div class="text-right text-[10px] text-slate-450 italic font-semibold">Resolved</div>`;
              }

              // Backup employee lookup
              let backupName = 'N/A';
              if (record.backup_employee_id && record.backup_employee_id !== 'N/A') {
                const backupEmp = (state.allEmployees || []).find(e => e.id === record.backup_employee_id);
                backupName = backupEmp ? backupEmp.full_name : record.backup_employee_id;
              }
              const handoverHtml = `
                <div class="text-[10px] text-slate-600">
                    <div class="truncate font-semibold text-slate-700" title="Backup: ${backupName}">Backup: ${backupName}</div>
                    <div class="text-[9px] text-slate-400 truncate" title="Work: ${record.pending_work_summary || 'N/A'}">Work: ${record.pending_work_summary || 'N/A'}</div>
                </div>
              `;

              const reqDateStr = record.created_at ? new Date(record.created_at).toLocaleDateString() : 'N/A';

              return `
                            <tr onclick="window.showLeaveDetailsModal('${record.id}')" class="border-b border-slate-100 hover:bg-slate-50/50 transition-colors cursor-pointer text-xs">
                                <td class="py-2.5 px-4 font-semibold text-slate-800 max-w-[120px] truncate" title="${empName}">${empName}</td>
                                <td class="py-2.5 px-4 font-medium text-slate-650">${reqDateStr}</td>
                                <td class="py-2.5 px-4 text-slate-655">
                                    <div class="font-bold text-slate-800">${record.leave_type || 'Paid Leave'}</div>
                                    <div class="text-[10px] text-slate-500">${record.total_days || 1.0} day(s) (${record.half_day_option || 'Full Day'})</div>
                                </td>
                                <td class="py-2.5 px-4 text-slate-655 font-medium">${startStr}</td>
                                <td class="py-2.5 px-4 text-slate-655 font-medium">${endStr}</td>
                                <td class="py-2.5 px-4 text-slate-655 truncate max-w-[120px]" title="${record.reason}">${record.reason}</td>
                                <td class="py-2.5 px-4 max-w-[140px] truncate">${handoverHtml}</td>
                                <td class="py-2.5 px-4">${statusBadge}</td>
                                <td class="py-2.5 px-4 font-medium" onclick="event.stopPropagation()">${actionsHtml}</td>
                            </tr>
                        `;
            })
            .join("");
        }
      }

      // Calculate and render security metrics cards
      let loginCardsHtml = "";
      if (tab === "login") {
        const sortedHistory = state.allLoginHistory || [];
        const totalLogins = sortedHistory.length;
        const uniqueDevices = new Set(sortedHistory.map(r => `${r.device || 'Unknown'}-${r.browser || 'Unknown'}`)).size;
        const adminLogins = sortedHistory.filter(r => (r.user_role || '').toLowerCase() === 'admin').length;

        loginCardsHtml = `
            <div class="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
                <!-- Total Events -->
                <div class="bg-gradient-to-br from-indigo-500/10 via-white to-white p-5 rounded-2xl border border-indigo-100/50 shadow-sm flex items-center gap-4 relative overflow-hidden group hover:shadow-md transition-all duration-300">
                    <div class="p-3 bg-indigo-500 text-white rounded-xl shadow-lg shadow-indigo-500/20 shrink-0 animate-pulse">
                        <i data-lucide="shield-check" class="w-5 h-5"></i>
                    </div>
                    <div>
                        <div class="text-[9px] font-black text-indigo-600 uppercase tracking-widest">Total Auth Events</div>
                        <div class="text-xl font-black text-slate-800 mt-0.5">${totalLogins}</div>
                        <div class="text-[9px] text-slate-400 font-medium">Logged system-wide access logs</div>
                    </div>
                </div>
                <!-- Unique Devices -->
                <div class="bg-gradient-to-br from-amber-500/10 via-white to-white p-5 rounded-2xl border border-amber-100/50 shadow-sm flex items-center gap-4 relative overflow-hidden group hover:shadow-md transition-all duration-300">
                    <div class="p-3 bg-amber-500 text-white rounded-xl shadow-lg shadow-amber-500/20 shrink-0">
                        <i data-lucide="smartphone" class="w-5 h-5"></i>
                    </div>
                    <div>
                        <div class="text-[9px] font-black text-amber-600 uppercase tracking-widest">Unique Devices</div>
                        <div class="text-xl font-black text-slate-800 mt-0.5">${uniqueDevices}</div>
                        <div class="text-[9px] text-slate-400 font-medium">Distinct browser-device setups</div>
                    </div>
                </div>
                <!-- Active Admin access -->
                <div class="bg-gradient-to-br from-rose-500/10 via-white to-white p-5 rounded-2xl border border-rose-100/50 shadow-sm flex items-center gap-4 relative overflow-hidden group hover:shadow-md transition-all duration-300">
                    <div class="p-3 bg-rose-50 text-rose-600 rounded-xl shadow-lg shadow-rose-500/15 shrink-0 border border-rose-100">
                        <i data-lucide="user-check" class="w-5 h-5"></i>
                    </div>
                    <div>
                        <div class="text-[9px] font-black text-rose-700 uppercase tracking-widest">Admin Control Logins</div>
                        <div class="text-xl font-black text-slate-800 mt-0.5">${adminLogins}</div>
                        <div class="text-[9px] text-slate-400 font-medium">High-privilege admin activities</div>
                    </div>
                </div>
            </div>
          `;
      }

      return `
                <div class="space-y-6 fade-in">
                    <div class="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200/60 shadow-sm">
                        <div>
                            <h3 class="text-xl font-bold text-slate-800 flex items-center gap-2">
                                <i data-lucide="calendar-clock" class="w-6 h-6 text-brand-primary"></i> Attendance Tracking
                            </h3>
                            <p class="text-slate-500 mt-1">Manage attendance, leave requests, and login histories.</p>
                        </div>
                        <div class="flex items-center gap-3">
                            <button onclick="loadAdminWorkspaceData().then(() => routeApp('attendance'))" class="btn-secondary px-4 py-2 rounded-xl flex items-center gap-2 text-sm font-medium transition-colors">
                                <i data-lucide="refresh-cw" class="w-4 h-4"></i> Refresh
                            </button>
                            <button onclick="exportActiveTableToCSV()" class="btn-primary px-4 py-2 rounded-xl flex items-center gap-2 text-sm font-medium transition-colors shadow-brand">
                                <i data-lucide="download" class="w-4 h-4"></i> Export Report
                            </button>
                        </div>
                    </div>

                    <!-- Toggle Section -->
                    <div class="flex items-center gap-2 p-1 bg-slate-100/80 backdrop-blur-sm rounded-xl inline-flex shadow-inner">
                        <button onclick="switchAttendanceTab('logs')" class="px-5 py-2.5 rounded-lg text-sm font-semibold transition-all ${tab === "logs" ? "bg-white text-slate-800 shadow-sm" : "text-slate-500 hover:text-slate-700 hover:bg-slate-200/50"}">
                            Attendance Logs
                        </button>
                        <button onclick="switchAttendanceTab('login')" class="px-5 py-2.5 rounded-lg text-sm font-semibold transition-all ${tab === "login" ? "bg-white text-slate-800 shadow-sm" : "text-slate-500 hover:text-slate-700 hover:bg-slate-200/50"}">
                            Login History
                        </button>
                        <button onclick="switchAttendanceTab('leave')" class="px-5 py-2.5 rounded-lg text-sm font-semibold transition-all ${tab === "leave" ? "bg-white text-slate-800 shadow-sm" : "text-slate-500 hover:text-slate-700 hover:bg-slate-200/50"}">
                            Leave Requests
                        </button>
                        <button onclick="switchAttendanceTab('audit')" class="px-5 py-2.5 rounded-lg text-sm font-semibold transition-all flex items-center gap-1.5 ${tab === "audit" ? "bg-white text-rose-700 shadow-sm font-black border border-rose-200" : "text-slate-500 hover:text-slate-700 hover:bg-slate-200/50"}">
                            <i data-lucide="shield-alert" class="w-4 h-4 text-rose-600"></i> Staff Work & Task Audit
                        </button>
                    </div>

                    ${loginCardsHtml}

                    <div class="bg-white rounded-2xl border border-slate-200/60 shadow-sm overflow-hidden" id="attendanceDataBlock">
                        <div class="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                            <h4 class="font-bold text-slate-800 text-sm">${title}</h4>
                            <div class="flex items-center gap-2">
                                ${tab === 'leave' ? `
                                    <button onclick="window.openManageHolidaysModal()" class="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-brand-primary border border-indigo-200/50 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors">
                                        <i data-lucide="calendar" class="w-3.5 h-3.5"></i> Manage Holidays
                                    </button>
                                ` : ''}
                                ${tab === 'logs' ? `
                                    <button onclick="window.openChangeWorkingHoursModal()" class="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-brand-primary border border-indigo-200/50 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors">
                                        <i data-lucide="clock" class="w-3.5 h-3.5"></i> Change Working Hours
                                    </button>
                                ` : ''}
                                <div class="flex items-center gap-2 ml-2 bg-white p-1 rounded-lg border border-slate-200 shadow-sm">
                                    <span class="text-[10px] text-slate-500 font-bold uppercase tracking-wider pl-1">Range:</span>
                                    <input type="date" id="attendanceStartDate" class="form-input text-xs px-2 py-1 h-7 rounded w-[110px] border-slate-200 bg-slate-50" title="Start Date">
                                    <span class="text-xs text-slate-400 font-medium">to</span>
                                    <input type="date" id="attendanceEndDate" class="form-input text-xs px-2 py-1 h-7 rounded w-[110px] border-slate-200 bg-slate-50" title="End Date">
                                    <button onclick="fetchCustomAttendanceData()" class="px-3 py-1 h-7 bg-brand-primary text-white text-xs font-semibold rounded shadow-sm hover:bg-brand-secondary transition-colors">Fetch</button>
                                </div>
                            </div>
                        </div>
                        <div class="overflow-x-auto">
                            <table class="w-full text-left whitespace-nowrap">
                                <thead>
                                    <tr class="bg-slate-50 border-b border-slate-200">
                                        ${tableHeaders}
                                    </tr>
                                </thead>
                                <tbody id="attendanceDataBody">
                                    ${tableRows}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            `;
    }

// ==========================================
//  STAFF WORK & ATTENDANCE COMPLIANCE AUDIT
// ==========================================

async function loadAttendanceAuditData(targetMonth = null) {
  if (state.attendanceAuditLoading) return;
  state.attendanceAuditLoading = true;
  try {
    const q = targetMonth ? `?month=${targetMonth}` : '';
    const data = await apiFetch("/attendance/audit-matrix" + q);
    state.attendanceAuditData = data;
    state.attendanceAuditMonth = data.period;
    if (!state.attendanceAuditSelectedEmpId && data.employees && data.employees.length > 0) {
      state.attendanceAuditSelectedEmpId = data.employees[0].id;
    }
  } catch (err) {
    console.error("Failed to load staff audit data:", err);
    if (typeof showToast === 'function') showToast("Failed to load staff audit records.", "error");
  } finally {
    state.attendanceAuditLoading = false;
  }
}
window.loadAttendanceAuditData = loadAttendanceAuditData;

async function switchAuditMonth(month) {
  await loadAttendanceAuditData(month);
  if (typeof renderAdminApp === 'function') renderAdminApp();
}
window.switchAuditMonth = switchAuditMonth;

function handleAuditSearch(val) {
  state.attendanceAuditSearch = val;
  const searchInput = document.getElementById("auditSearchInput");
  if (searchInput) {
    const cursor = searchInput.selectionStart;
    if (typeof renderAdminApp === 'function') renderAdminApp();
    const updated = document.getElementById("auditSearchInput");
    if (updated) {
      updated.focus();
      updated.setSelectionRange(cursor, cursor);
    }
  } else {
    if (typeof renderAdminApp === 'function') renderAdminApp();
  }
}
window.handleAuditSearch = handleAuditSearch;

function handleAuditDeptFilter(dept) {
  state.attendanceAuditDept = dept;
  if (typeof renderAdminApp === 'function') renderAdminApp();
}
window.handleAuditDeptFilter = handleAuditDeptFilter;

function handleAuditViewMode(mode) {
  state.attendanceAuditViewMode = mode;
  if (typeof renderAdminApp === 'function') renderAdminApp();
}
window.handleAuditViewMode = handleAuditViewMode;

function openEmployeeScreenshotModal(empId) {
  state.attendanceAuditSelectedEmpId = empId;
  state.attendanceAuditModalOpen = true;
  if (typeof renderAdminApp === 'function') renderAdminApp();
}
window.openEmployeeScreenshotModal = openEmployeeScreenshotModal;

function closeEmployeeScreenshotModal() {
  state.attendanceAuditModalOpen = false;
  if (typeof renderAdminApp === 'function') renderAdminApp();
}
window.closeEmployeeScreenshotModal = closeEmployeeScreenshotModal;

function cycleAuditEmployee(direction) {
  const data = state.attendanceAuditData;
  if (!data || !data.employees || data.employees.length === 0) return;
  const currentIndex = data.employees.findIndex(e => e.id === state.attendanceAuditSelectedEmpId);
  let nextIndex = currentIndex + direction;
  if (nextIndex < 0) nextIndex = data.employees.length - 1;
  if (nextIndex >= data.employees.length) nextIndex = 0;
  state.attendanceAuditSelectedEmpId = data.employees[nextIndex].id;
  if (typeof renderAdminApp === 'function') renderAdminApp();
}
window.cycleAuditEmployee = cycleAuditEmployee;

function getStaffAuditMatrixTemplate() {
  // If data not loaded yet, initiate fetch and return loading spinner
  if (!state.attendanceAuditData) {
    if (!state.attendanceAuditLoading) {
      loadAttendanceAuditData(state.attendanceAuditMonth || '2026-09').then(() => {
        if (typeof renderAdminApp === 'function') renderAdminApp();
      });
    }
    return `
      <div class="space-y-6 fade-in">
        ${getAttendanceTopHeaderHtml('audit')}
        <div class="h-96 flex flex-col items-center justify-center space-y-4 bg-white rounded-2xl border border-slate-200/80 shadow-xs">
          <div class="w-10 h-10 border-4 border-rose-600 border-t-transparent rounded-full animate-spin"></div>
          <p class="text-slate-500 font-bold tracking-widest uppercase text-xs">Compiling Staff Work & Attendance Audit Matrix...</p>
        </div>
      </div>
    `;
  }

  const data = state.attendanceAuditData;
  const kpis = data.kpis || {};
  const employees = data.employees || [];
  const searchQ = (state.attendanceAuditSearch || '').toLowerCase().trim();
  const currentDept = state.attendanceAuditDept || 'ALL';
  const viewMode = state.attendanceAuditViewMode || 'team';

  const filteredEmployees = employees.filter(emp => {
    const matchesSearch = !searchQ ||
      (emp.name || '').toLowerCase().includes(searchQ) ||
      (emp.department || '').toLowerCase().includes(searchQ) ||
      (emp.designation || '').toLowerCase().includes(searchQ);
    const matchesDept = currentDept === 'ALL' ||
      (emp.department || '').toLowerCase().includes(currentDept.toLowerCase());
    return matchesSearch && matchesDept;
  });

  const selectedEmpId = state.attendanceAuditSelectedEmpId || (employees[0] ? employees[0].id : null);
  const selectedEmp = employees.find(e => e.id === selectedEmpId) || employees[0] || null;

  return `
    <div class="space-y-6 fade-in">
      ${getAttendanceTopHeaderHtml('audit')}

      <!-- Audit Console Control & Month Switcher Strip -->
      <div class="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
        <!-- Month Navigator -->
        <div class="flex items-center gap-2">
          <button type="button" onclick="switchAuditMonth('${data.prev_month}')" class="p-1.5 text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer border border-slate-200 shadow-2xs" title="Previous Month">
            <i data-lucide="chevron-left" class="w-4 h-4"></i>
          </button>
          <span class="px-3.5 py-1.5 bg-slate-900 text-white rounded-xl text-xs font-black tracking-wide shadow-xs">
            📅 ${data.month_label}
          </span>
          <button type="button" onclick="switchAuditMonth('${data.next_month}')" class="p-1.5 text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer border border-slate-200 shadow-2xs" title="Next Month">
            <i data-lucide="chevron-right" class="w-4 h-4"></i>
          </button>
          <button type="button" onclick="switchAuditMonth(null)" class="px-2 py-1 text-xs font-bold text-indigo-600 hover:underline cursor-pointer">
            Current
          </button>
        </div>

        <!-- Mode Toggle Pill: Team Overview vs Single WhatsApp Card -->
        <div class="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200/80 shrink-0">
          <button type="button" onclick="handleAuditViewMode('team')" class="px-3 py-1.5 text-xs font-black uppercase rounded-lg transition-all flex items-center gap-1.5 ${viewMode === 'team' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800'}">
            <i data-lucide="users" class="w-3.5 h-3.5"></i> Team Master Table
          </button>
          <button type="button" onclick="handleAuditViewMode('single')" class="px-3 py-1.5 text-xs font-black uppercase rounded-lg transition-all flex items-center gap-1.5 ${viewMode === 'single' ? 'bg-rose-600 text-white shadow-xs' : 'text-slate-500 hover:text-slate-800'}">
            <i data-lucide="camera" class="w-3.5 h-3.5"></i> Single WhatsApp Card
          </button>
        </div>
      </div>

      <!-- KPI Ribbon Summary -->
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <!-- 1. Total Staff -->
        <div class="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex items-center gap-3">
          <div class="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 shrink-0">
            <i data-lucide="users" class="w-5 h-5"></i>
          </div>
          <div>
            <span class="text-[9px] font-black uppercase text-slate-400 tracking-wider">Active Staff</span>
            <h4 class="text-xl font-black text-slate-800">${kpis.total_staff || 0} Employees</h4>
          </div>
        </div>

        <!-- 2. Logged Work Hours -->
        <div class="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex items-center gap-3">
          <div class="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600 shrink-0">
            <i data-lucide="clock" class="w-5 h-5"></i>
          </div>
          <div>
            <span class="text-[9px] font-black uppercase text-slate-400 tracking-wider">Verified Work Logged</span>
            <h4 class="text-xl font-black text-emerald-600 font-mono">${kpis.total_hours_logged || 0} hrs</h4>
          </div>
        </div>

        <!-- 3. Attendance Logged Hours -->
        <div class="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex items-center gap-3">
          <div class="w-10 h-10 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 shrink-0">
            <i data-lucide="calendar-check" class="w-5 h-5"></i>
          </div>
          <div>
            <span class="text-[9px] font-black uppercase text-slate-400 tracking-wider">Biometric Att. Hours</span>
            <h4 class="text-xl font-black text-slate-800 font-mono">${kpis.total_attendance_hours || 0} hrs</h4>
          </div>
        </div>

        <!-- 4. Ghost Attendance Alert -->
        <div class="bg-rose-50/80 p-4 rounded-2xl border border-rose-200/80 shadow-xs flex items-center gap-3">
          <div class="w-10 h-10 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0 shadow-sm animate-pulse">
            <i data-lucide="alert-triangle" class="w-5 h-5"></i>
          </div>
          <div>
            <span class="text-[9px] font-black uppercase text-rose-700 tracking-wider">Zero-Task Days (Ghost)</span>
            <h4 class="text-xl font-black text-rose-800 font-mono">${kpis.total_ghost_days || 0} Flagged Days</h4>
          </div>
        </div>
      </div>

      <!-- VIEW MODE 1: TEAM MASTER TABLE -->
      ${viewMode === 'team' ? `
        <div class="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div class="p-4 border-b border-slate-100 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 bg-slate-50/50">
            <div class="flex items-center gap-2">
              <h4 class="font-black text-slate-800 text-sm flex items-center gap-2">
                <i data-lucide="shield-alert" class="w-4 h-4 text-rose-600"></i> All Staff Work & Attendance Discrepancy Ledger
              </h4>
              <span class="text-[10px] font-black px-2 py-0.5 rounded-full bg-slate-200 text-slate-700">
                ${filteredEmployees.length} Staff
              </span>
            </div>
            <!-- Search & Filter Controls -->
            <div class="flex items-center gap-2 w-full sm:w-auto">
              <div class="relative flex-1 sm:w-60">
                <span class="absolute inset-y-0 left-0 pl-2.5 flex items-center pointer-events-none text-slate-400">
                  <i data-lucide="search" class="w-3.5 h-3.5"></i>
                </span>
                <input type="text" id="auditSearchInput" placeholder="Search employee..." value="${state.attendanceAuditSearch || ''}" oninput="handleAuditSearch(this.value)" class="w-full pl-8 pr-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-indigo-500">
              </div>
              <div class="flex items-center bg-slate-100 p-0.5 rounded-xl border border-slate-200 text-[10px] font-bold">
                <button type="button" onclick="handleAuditDeptFilter('ALL')" class="px-2.5 py-1 rounded-lg ${currentDept === 'ALL' ? 'bg-white text-slate-900 font-black shadow-2xs' : 'text-slate-500 hover:text-slate-800'}">All</button>
                <button type="button" onclick="handleAuditDeptFilter('Engineering')" class="px-2.5 py-1 rounded-lg ${currentDept === 'Engineering' ? 'bg-white text-slate-900 font-black shadow-2xs' : 'text-slate-500 hover:text-slate-800'}">Dev</button>
                <button type="button" onclick="handleAuditDeptFilter('Social Media')" class="px-2.5 py-1 rounded-lg ${currentDept === 'Social Media' ? 'bg-white text-slate-900 font-black shadow-2xs' : 'text-slate-500 hover:text-slate-800'}">Content</button>
              </div>
            </div>
          </div>

          <div class="overflow-x-auto">
            <table class="w-full text-left whitespace-nowrap">
              <thead>
                <tr class="bg-slate-50/80 border-b border-slate-200 text-[10px] font-black uppercase text-slate-500 tracking-wider">
                  <th class="py-3 px-4">Employee</th>
                  <th class="py-3 px-3">Department & Role</th>
                  <th class="py-3 px-3">Attendance Days</th>
                  <th class="py-3 px-3">Logged Work</th>
                  <th class="py-3 px-3">Creative Deliverables</th>
                  <th class="py-3 px-3">Zero-Task Days (Ghost)</th>
                  <th class="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100 text-xs font-medium text-slate-700">
                ${filteredEmployees.map(emp => {
                  const st = emp.stats;
                  const hasGhost = st.ghost_days_count > 0;
                  return `
                    <tr class="hover:bg-slate-50/80 transition-colors ${hasGhost ? 'bg-rose-50/30' : ''}">
                      <td class="py-3 px-4">
                        <div class="flex items-center gap-2.5">
                          <div class="w-8 h-8 rounded-full bg-slate-200 flex items-center justify-center font-bold text-slate-700 text-xs shrink-0 overflow-hidden">
                            ${emp.profile_picture ? `<img src="${emp.profile_picture}" class="w-full h-full object-cover">` : emp.name.charAt(0)}
                          </div>
                          <div>
                            <h5 class="font-black text-slate-900 text-xs">${emp.name}</h5>
                            <p class="text-[10px] text-slate-400 font-normal">${emp.email || ''}</p>
                          </div>
                        </div>
                      </td>
                      <td class="py-3 px-3">
                        <span class="font-bold text-slate-800 text-[11px]">${emp.designation}</span>
                        <p class="text-[10px] text-slate-400">${emp.department}</p>
                      </td>
                      <td class="py-3 px-3">
                        <span class="font-bold text-emerald-600">${st.days_present} Present</span>
                        ${st.days_absent > 0 ? `<span class="text-rose-500 font-bold ml-1">/ ${st.days_absent} Absent</span>` : ''}
                      </td>
                      <td class="py-3 px-3 font-mono font-bold text-indigo-600">
                        ${st.total_hours_logged}h
                      </td>
                      <td class="py-3 px-3">
                        ${emp.is_content_creator ? `
                          <div class="flex items-center gap-1.5 text-[10px] font-black">
                            <span class="px-1.5 py-0.5 rounded bg-purple-50 text-purple-700 border border-purple-200">🎬 ${st.total_reels}</span>
                            <span class="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">🖼️ ${st.total_posters}</span>
                            <span class="px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200">📹 ${st.total_videos}</span>
                          </div>
                        ` : '<span class="text-slate-300 text-[10px]">--</span>'}
                      </td>
                      <td class="py-3 px-3">
                        ${hasGhost ? `
                          <span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black bg-rose-100 text-rose-800 border border-rose-200">
                            <span class="w-1.5 h-1.5 rounded-full bg-rose-600 animate-pulse"></span>
                            🚨 ${st.ghost_days_count} Days with 0 Tasks
                          </span>
                        ` : `
                          <span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            ✓ 100% Logged
                          </span>
                        `}
                      </td>
                      <td class="py-3 px-4 text-right">
                        <button type="button" onclick="openEmployeeScreenshotModal('${emp.id}')" class="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-black text-xs rounded-xl shadow-xs transition-all flex items-center gap-1.5 ml-auto cursor-pointer">
                          <i data-lucide="camera" class="w-3.5 h-3.5"></i> WhatsApp Card
                        </button>
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>
      ` : ''}

      <!-- VIEW MODE 2: SINGLE EMPLOYEE FOCUS (ON-SCREEN) -->
      ${viewMode === 'single' && selectedEmp ? `
        <div class="space-y-4">
          <!-- Employee Selector Strip -->
          <div class="bg-white p-3 rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-3 shadow-xs">
            <div class="flex items-center gap-2">
              <button type="button" onclick="cycleAuditEmployee(-1)" class="p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition-colors cursor-pointer" title="Previous Employee">
                <i data-lucide="chevron-left" class="w-4 h-4"></i>
              </button>
              <select onchange="state.attendanceAuditSelectedEmpId = this.value; if (typeof renderAdminApp === 'function') renderAdminApp();" class="text-xs font-black border border-slate-200 rounded-xl px-3 py-2 bg-slate-50 text-slate-800 focus:outline-none">
                ${employees.map(e => `
                  <option value="${e.id}" ${e.id === selectedEmp.id ? 'selected' : ''}>
                    ${e.name} (${e.department}) - ${e.stats.ghost_days_count} Ghost Days
                  </option>
                `).join('')}
              </select>
              <button type="button" onclick="cycleAuditEmployee(1)" class="p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition-colors cursor-pointer" title="Next Employee">
                <i data-lucide="chevron-right" class="w-4 h-4"></i>
              </button>
            </div>
            <span class="text-xs font-black text-rose-600 bg-rose-50 px-3 py-1.5 rounded-xl border border-rose-200 flex items-center gap-1.5">
              <i data-lucide="camera" class="w-4 h-4"></i> Ready for Screenshot: Use Win + Shift + S to Capture Card Below
            </span>
          </div>

          <!-- THE DIRECT CARD -->
          ${renderSingleEmployeeAuditCardHtml(selectedEmp, data)}
        </div>
      ` : ''}

      <!-- POPUP MODAL (When clicked from Team Overview table) -->
      ${state.attendanceAuditModalOpen && selectedEmp ? `
        <div class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs overflow-y-auto animate-in" id="whatsapp-audit-modal-backdrop">
          <div class="bg-white rounded-3xl max-w-4xl w-full p-6 shadow-2xl border border-slate-200 my-8 flex flex-col">
            <!-- Modal Control Bar (Excluded from Screenshot) -->
            <div class="flex items-center justify-between gap-3 pb-4 mb-4 border-b border-slate-100">
              <div class="flex items-center gap-2">
                <button type="button" onclick="cycleAuditEmployee(-1)" class="p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition-colors cursor-pointer" title="Previous Employee">
                  <i data-lucide="chevron-left" class="w-4 h-4"></i>
                </button>
                <select onchange="state.attendanceAuditSelectedEmpId = this.value; if (typeof renderAdminApp === 'function') renderAdminApp();" class="text-xs font-black border border-slate-200 rounded-xl px-3 py-1.5 bg-slate-50 text-slate-800 focus:outline-none">
                  ${employees.map(e => `
                    <option value="${e.id}" ${e.id === selectedEmp.id ? 'selected' : ''}>
                      ${e.name} (${e.department}) - ${e.stats.ghost_days_count} Ghost Days
                    </option>
                  `).join('')}
                </select>
                <button type="button" onclick="cycleAuditEmployee(1)" class="p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition-colors cursor-pointer" title="Next Employee">
                  <i data-lucide="chevron-right" class="w-4 h-4"></i>
                </button>
              </div>
              <div class="flex items-center gap-2">
                <span class="text-[11px] font-black text-rose-600 bg-rose-50 px-3 py-1 rounded-full border border-rose-200 flex items-center gap-1.5">
                  <i data-lucide="camera" class="w-3.5 h-3.5"></i> Press Win + Shift + S to Screenshot for WhatsApp
                </span>
                <button type="button" onclick="closeEmployeeScreenshotModal()" class="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer">
                  <i data-lucide="x" class="w-5 h-5"></i>
                </button>
              </div>
            </div>

            <!-- THE EMBEDDED SCREENSHOT CARD -->
            ${renderSingleEmployeeAuditCardHtml(selectedEmp, data)}
          </div>
        </div>
      ` : ''}

    </div>
  `;
}

function getAttendanceTopHeaderHtml(currentTab) {
  return `
    <div class="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200/60 shadow-sm">
      <div>
        <h3 class="text-xl font-bold text-slate-800 flex items-center gap-2">
          <i data-lucide="calendar-clock" class="w-6 h-6 text-brand-primary"></i> Attendance Tracking
        </h3>
        <p class="text-slate-500 mt-1">Manage attendance, leave requests, login histories, and employee task audits.</p>
      </div>
      <div class="flex items-center gap-3">
        <button onclick="loadAdminWorkspaceData().then(() => routeApp('attendance'))" class="btn-secondary px-4 py-2 rounded-xl flex items-center gap-2 text-sm font-medium transition-colors cursor-pointer">
          <i data-lucide="refresh-cw" class="w-4 h-4"></i> Refresh
        </button>
        <button onclick="exportActiveTableToCSV()" class="btn-primary px-4 py-2 rounded-xl flex items-center gap-2 text-sm font-medium transition-colors shadow-brand cursor-pointer">
          <i data-lucide="download" class="w-4 h-4"></i> Export Report
        </button>
      </div>
    </div>

    <!-- Toggle Section -->
    <div class="flex items-center gap-2 p-1 bg-slate-100/80 backdrop-blur-sm rounded-xl inline-flex shadow-inner">
      <button onclick="switchAttendanceTab('logs')" class="px-5 py-2.5 rounded-lg text-sm font-semibold transition-all ${currentTab === "logs" ? "bg-white text-slate-800 shadow-sm" : "text-slate-500 hover:text-slate-700 hover:bg-slate-200/50"}">
        Attendance Logs
      </button>
      <button onclick="switchAttendanceTab('login')" class="px-5 py-2.5 rounded-lg text-sm font-semibold transition-all ${currentTab === "login" ? "bg-white text-slate-800 shadow-sm" : "text-slate-500 hover:text-slate-700 hover:bg-slate-200/50"}">
        Login History
      </button>
      <button onclick="switchAttendanceTab('leave')" class="px-5 py-2.5 rounded-lg text-sm font-semibold transition-all ${currentTab === "leave" ? "bg-white text-slate-800 shadow-sm" : "text-slate-500 hover:text-slate-700 hover:bg-slate-200/50"}">
        Leave Requests
      </button>
      <button onclick="switchAttendanceTab('audit')" class="px-5 py-2.5 rounded-lg text-sm font-semibold transition-all flex items-center gap-1.5 ${currentTab === "audit" ? "bg-white text-rose-700 shadow-sm font-black border border-rose-200" : "text-slate-500 hover:text-slate-700 hover:bg-slate-200/50"}">
        <i data-lucide="shield-alert" class="w-4 h-4 text-rose-600"></i> Staff Work & Task Audit
      </button>
    </div>
  `;
}

function renderSingleEmployeeAuditCardHtml(selectedEmp, data) {
  if (!selectedEmp) return '';
  const st = selectedEmp.stats;

  return `
    <div id="employee-screenshot-capture-area" class="bg-white border-2 border-slate-300 rounded-2xl p-5 shadow-xs font-sans text-slate-900">
      <!-- Card Header -->
      <div class="flex items-start justify-between border-b-2 border-slate-200 pb-3 mb-3">
        <div>
          <div class="flex items-center gap-2 mb-0.5">
            <span class="text-[10px] font-black uppercase tracking-widest text-indigo-700">Yana Technologies</span>
            <span class="text-[9px] font-black px-2 py-0.5 rounded bg-slate-100 text-slate-700 uppercase">Staff Work & Attendance Audit</span>
          </div>
          <h3 class="text-xl font-black text-slate-900">${selectedEmp.name}</h3>
          <p class="text-xs font-bold text-slate-500">${selectedEmp.department} &bull; ${selectedEmp.designation}</p>
        </div>
        <div class="text-right">
          <span class="text-[11px] font-black uppercase text-slate-800 bg-slate-100 px-3 py-1 rounded-lg border border-slate-200">
            Audit Period: ${data.month_label}
          </span>
          <p class="text-[9px] text-slate-400 font-semibold mt-1">Verified Timesheet & Biometric Record</p>
        </div>
      </div>

      <!-- Discrepancy Alert Banner if ghost days exist -->
      ${st.ghost_days_count > 0 ? `
        <div class="mb-3 p-3 bg-rose-50 border-2 border-rose-300 rounded-xl flex items-center justify-between">
          <div class="flex items-center gap-2 text-rose-800">
            <i data-lucide="alert-triangle" class="w-5 h-5 text-rose-600 shrink-0"></i>
            <div>
              <p class="text-xs font-black uppercase tracking-wide">Work Entry Discrepancy Found</p>
              <p class="text-[11px] font-semibold text-rose-700">Employee checked in on <strong>${st.ghost_days_count} days</strong> but logged <strong>ZERO tasks/work entries</strong>.</p>
            </div>
          </div>
          <span class="px-2.5 py-1 bg-rose-600 text-white font-black text-xs rounded-lg uppercase tracking-wider">
            ${st.ghost_days_count} Flagged Days
          </span>
        </div>
      ` : `
        <div class="mb-3 p-2 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center gap-2 text-emerald-800 text-xs font-bold">
          <i data-lucide="check-circle" class="w-4 h-4 text-emerald-600"></i>
          <span>100% Compliant: Every checked-in day has corresponding verified work entries.</span>
        </div>
      `}

      <!-- Monthly Metrics Strip -->
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-3 bg-slate-50 p-2.5 rounded-xl border border-slate-200 text-center">
        <div>
          <span class="text-[9px] font-bold text-slate-400 uppercase">Days Present</span>
          <p class="text-sm font-black text-slate-800">${st.days_present} Days</p>
        </div>
        <div>
          <span class="text-[9px] font-bold text-slate-400 uppercase">Days Absent</span>
          <p class="text-sm font-black ${st.days_absent > 0 ? 'text-rose-600' : 'text-slate-800'}">${st.days_absent} Days</p>
        </div>
        <div>
          <span class="text-[9px] font-bold text-slate-400 uppercase">Logged Work</span>
          <p class="text-sm font-black text-indigo-600 font-mono">${st.total_hours_logged} hrs</p>
        </div>
        <div>
          <span class="text-[9px] font-bold text-slate-400 uppercase">${selectedEmp.is_content_creator ? 'Creative Deliverables' : 'Attendance Hours'}</span>
          <p class="text-sm font-black text-slate-800 font-mono">
            ${selectedEmp.is_content_creator ? `${st.total_reels}R &bull; ${st.total_posters}P &bull; ${st.total_videos}V` : `${st.total_attendance_hours} hrs`}
          </p>
        </div>
      </div>

      <!-- Day-by-Day Audit Ledger (All 30/31 Days) -->
      <div class="overflow-x-auto border border-slate-200 rounded-xl">
        <table class="w-full text-left text-xs border-collapse">
          <thead>
            <tr class="bg-slate-100 text-slate-600 border-b border-slate-200 text-[9px] uppercase font-black tracking-wider">
              <th class="py-2 px-2.5">Date & Day</th>
              <th class="py-2 px-2">Check In</th>
              <th class="py-2 px-2">Check Out</th>
              <th class="py-2 px-2">Att. Hrs</th>
              <th class="py-2 px-2">Tasks Logged</th>
              ${selectedEmp.is_content_creator ? '<th class="py-2 px-2">Creative Output</th>' : ''}
              <th class="py-2 px-2.5 text-right">Audit Status</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 text-[11px]">
            ${selectedEmp.daily_records.map(d => {
              let rowBg = 'hover:bg-slate-50';
              let statusBadgeHtml = '';

              if (d.compliance_status === 'SUNDAY') {
                rowBg = 'bg-slate-50/70 text-slate-400 font-medium';
                statusBadgeHtml = '<span class="px-2 py-0.5 rounded text-[9px] font-bold bg-slate-200 text-slate-600">☕ Sunday Off</span>';
              } else if (d.compliance_status === 'HOLIDAY') {
                rowBg = 'bg-blue-50/40 text-blue-800 font-medium';
                statusBadgeHtml = `<span class="px-2 py-0.5 rounded text-[9px] font-bold bg-blue-100 text-blue-800">🎉 ${d.holiday_name || 'Holiday'}</span>`;
              } else if (d.compliance_status === 'LEAVE') {
                rowBg = 'bg-purple-50/40 text-purple-800 font-medium';
                statusBadgeHtml = '<span class="px-2 py-0.5 rounded text-[9px] font-bold bg-purple-100 text-purple-800">🏖️ Leave</span>';
              } else if (d.compliance_status === 'GHOST_NO_TASKS') {
                rowBg = 'bg-rose-100/70 text-rose-950 font-black border-l-4 border-rose-600';
                statusBadgeHtml = '<span class="px-2.5 py-0.5 rounded-full text-[9px] font-black bg-rose-600 text-white uppercase tracking-wider animate-pulse">🚨 CHECKED IN, 0 TASKS</span>';
              } else if (d.compliance_status === 'DEFICIT_HOURS') {
                rowBg = 'bg-amber-50/50 text-amber-900 font-bold';
                statusBadgeHtml = `<span class="px-2 py-0.5 rounded text-[9px] font-bold bg-amber-100 text-amber-800">⚠️ ${d.hours_logged}h Low</span>`;
              } else if (d.compliance_status === 'COMPLIANT') {
                rowBg = 'bg-white text-slate-800';
                statusBadgeHtml = `<span class="px-2 py-0.5 rounded text-[9px] font-black bg-emerald-100 text-emerald-800">✓ ${d.hours_logged}h Logged</span>`;
              } else {
                rowBg = 'bg-slate-50 text-slate-400';
                statusBadgeHtml = '<span class="px-2 py-0.5 rounded text-[9px] font-bold bg-slate-200 text-slate-500">❌ Absent</span>';
              }

              return `
                <tr class="${rowBg} transition-colors">
                  <td class="py-1.5 px-2.5 font-bold">
                    ${d.day} ${d.day_name} <span class="text-[9px] text-slate-400 font-normal">(${d.date.slice(5)})</span>
                  </td>
                  <td class="py-1.5 px-2 font-mono">${d.check_in}</td>
                  <td class="py-1.5 px-2 font-mono">${d.check_out}</td>
                  <td class="py-1.5 px-2 font-mono font-bold">${d.attendance_hours > 0 ? d.attendance_hours + 'h' : '--'}</td>
                  <td class="py-1.5 px-2">
                    ${d.task_count > 0 ? `<strong>${d.hours_logged}h</strong> <span class="text-slate-400 text-[10px]">(${d.task_count} entries)</span>` : '<span class="text-rose-600 font-bold">0 entries</span>'}
                  </td>
                  ${selectedEmp.is_content_creator ? `
                    <td class="py-1.5 px-2 font-bold">
                      ${(d.reels > 0 || d.posters > 0 || d.videos > 0) ? `
                        ${d.reels > 0 ? `<span class="text-purple-700">${d.reels}R </span>` : ''}
                        ${d.posters > 0 ? `<span class="text-blue-700">${d.posters}P </span>` : ''}
                        ${d.videos > 0 ? `<span class="text-amber-700">${d.videos}V</span>` : ''}
                      ` : '<span class="text-slate-300">--</span>'}
                    </td>
                  ` : ''}
                  <td class="py-1.5 px-2.5 text-right">${statusBadgeHtml}</td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>

      <div class="mt-3 pt-2 border-t border-slate-200 flex justify-between items-center text-[9px] text-slate-400 font-bold uppercase">
        <span>Yana OS Core Biometrics &times; Work Tracking Ledger</span>
        <span>Official Agency Records &bull; Confidential</span>
      </div>
    </div>
  `;
}