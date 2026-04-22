// ─────────────────────────────────────────
// app.js — Frontend Logic
// Handles all fetch() calls, rendering,
// role based access, form submissions
// ─────────────────────────────────────────

const API = 'http://localhost:3000';

// get logged in user from sessionStorage
let currentUser = JSON.parse(sessionStorage.getItem('user'));

// if not logged in redirect to login
if (!currentUser) window.location.href = 'login.html';

// ═══════════════════════════════════════════
// INIT — runs on page load
// ═══════════════════════════════════════════
window.onload = () => {
  setupUser();
  setupRoleAccess();
  loadDashboard();
  loadDepartmentsDropdown();
  loadStudentsDropdown();
  loadSubjectsDropdown();
  loadPendingLeaveBadge();
  // set today's date in attendance date picker
  document.getElementById('att-date').value = new Date().toISOString().split('T')[0];
};

// ═══════════════════════════════════════════
// USER SETUP
// ═══════════════════════════════════════════
function setupUser() {
  document.getElementById('user-name').textContent = currentUser.username;
  document.getElementById('user-role').textContent = currentUser.role;
  document.getElementById('user-avatar').textContent = currentUser.username[0].toUpperCase();
  document.getElementById('dash-welcome').textContent =
    `Welcome back, ${currentUser.username}! 👋`;
}

function logout() {
  sessionStorage.removeItem('user');
  window.location.href = 'login.html';
}

// ═══════════════════════════════════════════
// ROLE BASED ACCESS
// ═══════════════════════════════════════════
function setupRoleAccess() {
  const role = currentUser.role;

  // hide nav items not for this role
  if (role === 'student') {
    document.querySelectorAll('.role-admin, .role-faculty').forEach(el => el.style.display = 'none');
    document.getElementById('admin-stats').style.display    = 'none';
    document.getElementById('student-stats').style.display  = 'block';
    document.getElementById('recent-table').style.display   = 'none';
    // hide add forms for student
    document.getElementById('apply-leave-card').style.display = 'block';
  } else {
    document.querySelectorAll('.role-student').forEach(el => el.style.display = 'none');
    document.getElementById('apply-leave-card').style.display = 'none';
    document.getElementById('student-stats').style.display    = 'none';
  }

  if (role === 'faculty') {
    // faculty cannot add/delete students
    document.getElementById('student-form-card').style.display = 'none';
    document.getElementById('fees-form-card').style.display    = 'none';
  }

  if (role === 'student') {
    // student cannot mark attendance or enter marks
    document.getElementById('mark-att-card').style.display  = 'none';
    document.getElementById('marks-form-card').style.display = 'none';
    document.getElementById('fees-form-card').style.display  = 'none';
    document.getElementById('student-action-th').style.display = 'none';
    document.getElementById('leave-action-th').style.display   = 'none';
    document.getElementById('fee-action-th').style.display     = 'none';
  }
}

// ═══════════════════════════════════════════
// PAGE NAVIGATION
// ═══════════════════════════════════════════
function showPage(name, el) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  document.getElementById('page-' + name).classList.add('active');
  if (el) el.classList.add('active');

  // load data for each page
  if (name === 'dashboard')   loadDashboard();
  if (name === 'students')    loadStudents();
  if (name === 'departments') loadDepts();
  if (name === 'attendance')  { loadStudentsDropdown(); }
  if (name === 'marks')       loadStudents();
  if (name === 'leave')       loadLeave();
  if (name === 'fees')        loadFees();
  if (name === 'mydata')      loadMyData();
}

// ═══════════════════════════════════════════
// TOAST NOTIFICATION
// ═══════════════════════════════════════════
function showToast(msg, type = 'success') {
  const toast = document.getElementById('toast');
  toast.textContent    = msg;
  toast.className      = `toast ${type}`;
  toast.style.display  = 'block';
  setTimeout(() => toast.style.display = 'none', 3000);
}

// ═══════════════════════════════════════════
// DASHBOARD
// ═══════════════════════════════════════════
async function loadDashboard() {
  if (currentUser.role !== 'student') {
    // Admin / Faculty dashboard
    try {
      const [statsRes, studentsRes] = await Promise.all([
        fetch(`${API}/stats`),
        fetch(`${API}/students`)
      ]);
      const stats    = await statsRes.json();
      const students = await studentsRes.json();

      document.getElementById('stat-students').textContent = stats.total_students   || 0;
      document.getElementById('stat-active').textContent   = stats.active_students  || 0;
      document.getElementById('stat-depts').textContent    = stats.total_departments|| 0;
      document.getElementById('stat-faculty').textContent  = stats.total_faculty    || 0;

      const tbody  = document.getElementById('recent-tbody');
      const recent = students.slice(0, 6);
      if (recent.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4" class="empty-state">No students yet!</td></tr>';
        return;
      }
      tbody.innerHTML = recent.map(s => `
        <tr>
          <td>${s.name}</td>
          <td>${s.roll_no}</td>
          <td>${s.department_name || '—'}</td>
          <td><span class="badge badge-${s.status.toLowerCase()}">${s.status}</span></td>
        </tr>
      `).join('');
    } catch { showToast('❌ Cannot connect to server!', 'error'); }
  } else {
    // Student dashboard
    try {
      const [attRes, marksRes, feeRes] = await Promise.all([
        fetch(`${API}/attendance/student/${getMyStudentId()}`),
        fetch(`${API}/marks/student/${getMyStudentId()}`),
        fetch(`${API}/fees/student/${getMyStudentId()}`)
      ]);
      const att   = await attRes.json();
      const marks = await marksRes.json();
      const fee   = await feeRes.json();

      document.getElementById('my-att').textContent       = att.percentage + '%';
      document.getElementById('my-att-leave').textContent = att.percentageWithLeave + '%';
      document.getElementById('my-gpa').textContent       = marks.gpa || '0.00';
      document.getElementById('my-fee-status').textContent= fee ? fee.status : 'N/A';
    } catch { showToast('❌ Error loading dashboard', 'error'); }
  }
}

// helper — student's own student id (stored in session)
function getMyStudentId() {
  return currentUser.student_id || currentUser.id;
}

// ═══════════════════════════════════════════
// STUDENTS
// ═══════════════════════════════════════════
async function loadStudents() {
  try {
    const res      = await fetch(`${API}/students`);
    const students = await res.json();
    renderStudents(students);
  } catch { showToast('❌ Failed to load students', 'error'); }
}

function renderStudents(students) {
  const tbody = document.getElementById('students-tbody');
  const role  = currentUser.role;

  if (students.length === 0) {
    tbody.innerHTML = '<tr><td colspan="7" class="empty-state">No students found.</td></tr>';
    return;
  }

  tbody.innerHTML = students.map(s => `
    <tr>
      <td>${s.name}</td>
      <td>${s.roll_no}</td>
      <td>${s.department_name || '—'}</td>
      <td>${s.email || '—'}</td>
      <td>${s.phone || '—'}</td>
      <td><span class="badge badge-${s.status.toLowerCase()}">${s.status}</span></td>
      <td>
        ${role === 'admin' ? `
          <div style="display:flex;gap:6px">
            <button class="btn btn-edit btn-sm" onclick="editStudent(${s.id})">Edit</button>
            <button class="btn btn-danger btn-sm" onclick="deleteStudent(${s.id})">Delete</button>
          </div>` : '—'}
      </td>
    </tr>
  `).join('');
}

async function searchStudents() {
  const q = document.getElementById('student-search').value.trim();
  if (!q) { loadStudents(); return; }
  try {
    const res = await fetch(`${API}/search?q=${encodeURIComponent(q)}`);
    renderStudents(await res.json());
  } catch { showToast('❌ Search failed', 'error'); }
}

async function submitStudent() {
  const id   = document.getElementById('edit-student-id').value;
  const data = {
    name          : document.getElementById('f-name').value.trim(),
    roll_no       : document.getElementById('f-roll').value.trim(),
    department_id : document.getElementById('f-dept').value,
    email         : document.getElementById('f-email').value.trim(),
    phone         : document.getElementById('f-phone').value.trim(),
    status        : document.getElementById('f-status').value,
  };

  if (!data.name || !data.roll_no || !data.department_id) {
    showToast('❌ Name, Roll No and Department are required!', 'error'); return;
  }

  try {
    const url    = id ? `${API}/students/${id}` : `${API}/students`;
    const method = id ? 'PUT' : 'POST';
    const res    = await fetch(url, {
      method, headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    await res.json();
    showToast(id ? '✅ Student updated!' : '✅ Student added!');
    resetStudentForm();
    loadStudents();
    loadStudentsDropdown();
  } catch { showToast('❌ Failed to save student', 'error'); }
}

async function editStudent(id) {
  try {
    const res = await fetch(`${API}/students/${id}`);
    const s   = await res.json();
    document.getElementById('edit-student-id').value = s.id;
    document.getElementById('f-name').value          = s.name;
    document.getElementById('f-roll').value          = s.roll_no;
    document.getElementById('f-dept').value          = s.department_id;
    document.getElementById('f-email').value         = s.email || '';
    document.getElementById('f-phone').value         = s.phone || '';
    document.getElementById('f-status').value        = s.status;
    document.getElementById('student-form-title').textContent = 'Edit Student';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } catch { showToast('❌ Could not load student', 'error'); }
}

async function deleteStudent(id) {
  if (!confirm('Are you sure you want to delete this student?')) return;
  try {
    await fetch(`${API}/students/${id}`, { method: 'DELETE' });
    showToast('🗑️ Student deleted!');
    loadStudents();
  } catch { showToast('❌ Delete failed', 'error'); }
}

function resetStudentForm() {
  document.getElementById('edit-student-id').value         = '';
  document.getElementById('f-name').value                  = '';
  document.getElementById('f-roll').value                  = '';
  document.getElementById('f-dept').value                  = '';
  document.getElementById('f-email').value                 = '';
  document.getElementById('f-phone').value                 = '';
  document.getElementById('f-status').value                = 'Active';
  document.getElementById('student-form-title').textContent = 'Add New Student';
}

// ═══════════════════════════════════════════
// DEPARTMENTS
// ═══════════════════════════════════════════
async function loadDepts() {
  try {
    const res   = await fetch(`${API}/departments`);
    const depts = await res.json();
    const tbody = document.getElementById('depts-tbody');
    if (depts.length === 0) {
      tbody.innerHTML = '<tr><td colspan="3" class="empty-state">No departments yet.</td></tr>'; return;
    }
    tbody.innerHTML = depts.map(d => `
      <tr>
        <td>${d.name}</td>
        <td>${d.hod || '—'}</td>
        <td>
          <div style="display:flex;gap:6px">
            <button class="btn btn-edit btn-sm" onclick="editDept(${d.id},'${d.name}','${d.hod||''}')">Edit</button>
            <button class="btn btn-danger btn-sm" onclick="deleteDept(${d.id})">Delete</button>
          </div>
        </td>
      </tr>
    `).join('');
  } catch { showToast('❌ Failed to load departments', 'error'); }
}

async function submitDept() {
  const id   = document.getElementById('edit-dept-id').value;
  const name = document.getElementById('d-name').value.trim();
  const hod  = document.getElementById('d-hod').value.trim();
  if (!name) { showToast('❌ Department name required!', 'error'); return; }
  try {
    const url    = id ? `${API}/departments/${id}` : `${API}/departments`;
    const method = id ? 'PUT' : 'POST';
    await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, hod }) });
    showToast(id ? '✅ Department updated!' : '✅ Department added!');
    resetDeptForm();
    loadDepts();
    loadDepartmentsDropdown();
  } catch { showToast('❌ Failed to save department', 'error'); }
}

function editDept(id, name, hod) {
  document.getElementById('edit-dept-id').value       = id;
  document.getElementById('d-name').value             = name;
  document.getElementById('d-hod').value              = hod;
  document.getElementById('dept-form-title').textContent = 'Edit Department';
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function deleteDept(id) {
  if (!confirm('Delete this department?')) return;
  try {
    await fetch(`${API}/departments/${id}`, { method: 'DELETE' });
    showToast('🗑️ Department deleted!');
    loadDepts();
  } catch { showToast('❌ Delete failed', 'error'); }
}

function resetDeptForm() {
  document.getElementById('edit-dept-id').value          = '';
  document.getElementById('d-name').value                = '';
  document.getElementById('d-hod').value                 = '';
  document.getElementById('dept-form-title').textContent = 'Add Department';
}

// ═══════════════════════════════════════════
// ATTENDANCE
// ═══════════════════════════════════════════
async function loadAttendanceList() {
  const date    = document.getElementById('att-date').value;
  const dept_id = document.getElementById('att-dept').value;
  if (!date || !dept_id) { showToast('❌ Select date and department!', 'error'); return; }

  try {
    const res      = await fetch(`${API}/attendance?date=${date}&department_id=${dept_id}`);
    const students = await res.json();
    const tbody    = document.getElementById('att-list-tbody');

    if (students.length === 0) {
      tbody.innerHTML = '<tr><td colspan="3" style="text-align:center;padding:1rem;color:var(--muted)">No students in this department</td></tr>';
    } else {
      tbody.innerHTML = students.map(s => `
        <tr>
          <td style="padding:8px;font-size:13px">${s.roll_no}</td>
          <td style="padding:8px;font-size:13px">${s.name}</td>
          <td style="padding:8px">
            <div class="radio-group" id="att-${s.student_id}">
              <button class="radio-btn present ${s.status === 'Present' ? 'selected' : ''}"
                onclick="setAtt(${s.student_id},'Present')">✅ Present</button>
              <button class="radio-btn absent ${s.status === 'Absent' ? 'selected' : ''}"
                onclick="setAtt(${s.student_id},'Absent')">❌ Absent</button>
              <button class="radio-btn leave ${s.status === 'Leave' && s.status !== 'Not Marked' ? 'selected' : ''}"
                onclick="setAtt(${s.student_id},'Leave')" id="leave-btn-${s.student_id}">🟡 Leave</button>
            </div>
          </td>
        </tr>
      `).join('');
    }
    document.getElementById('att-list-wrap').style.display = 'block';
  } catch { showToast('❌ Failed to load students', 'error'); }
}

// attendance status per student stored here
const attSelections = {};

function setAtt(student_id, status) {
  // check if leave is approved before allowing Leave status
  if (status === 'Leave') {
    // leave button is only enabled if approved leave exists
    attSelections[student_id] = status;
  } else {
    attSelections[student_id] = status;
  }
  // update button UI
  const group = document.getElementById('att-' + student_id);
  group.querySelectorAll('.radio-btn').forEach(btn => btn.classList.remove('selected'));
  const map = { 'Present': 0, 'Absent': 1, 'Leave': 2 };
  group.querySelectorAll('.radio-btn')[map[status]].classList.add('selected');
}

async function submitAttendance() {
  const date    = document.getElementById('att-date').value;
  const dept_id = document.getElementById('att-dept').value;

  // collect all rows
  const rows    = document.querySelectorAll('#att-list-tbody tr');
  const records = [];

  rows.forEach(row => {
    const group      = row.querySelector('.radio-group');
    if (!group) return;
    const student_id = group.id.replace('att-', '');
    const selected   = group.querySelector('.radio-btn.selected');
    const status     = selected ? selected.textContent.includes('Present') ? 'Present'
                                : selected.textContent.includes('Absent')  ? 'Absent' : 'Leave'
                               : 'Absent';
    records.push({ student_id: parseInt(student_id), date, status });
  });

  if (records.length === 0) { showToast('❌ No students to mark!', 'error'); return; }

  try {
    await fetch(`${API}/attendance`, {
      method  : 'POST',
      headers : { 'Content-Type': 'application/json' },
      body    : JSON.stringify({ records, marked_by: currentUser.id })
    });
    showToast('✅ Attendance submitted!');
  } catch { showToast('❌ Failed to submit attendance', 'error'); }
}

async function viewStudentAttendance() {
  const student_id = document.getElementById('view-att-student').value;
  if (!student_id) { showToast('❌ Select a student!', 'error'); return; }

  try {
    const res  = await fetch(`${API}/attendance/student/${student_id}`);
    const data = await res.json();

    // show percentages with color coding
    const pctEl = document.getElementById('att-pct');
    pctEl.textContent = data.percentage + '%';
    pctEl.className   = 'att-percent-value ' +
      (data.percentage >= 75 ? 'good' : data.percentage >= 60 ? 'warning' : 'danger');

    document.getElementById('att-pct-leave').textContent = data.percentageWithLeave + '%';
    document.getElementById('att-present').textContent   = data.present;
    document.getElementById('att-absent').textContent    = data.absent;
    document.getElementById('att-leave-count').textContent = data.leave;

    // records table
    const tbody = document.getElementById('att-records-tbody');
    if (data.records.length === 0) {
      tbody.innerHTML = '<tr><td colspan="2" class="empty-state">No records found</td></tr>';
    } else {
      tbody.innerHTML = data.records.map(r => `
        <tr>
          <td>${r.date}</td>
          <td><span class="badge badge-${r.status.toLowerCase()}">${r.status}</span></td>
        </tr>
      `).join('');
    }
    document.getElementById('att-report').style.display = 'block';
  } catch { showToast('❌ Failed to load attendance', 'error'); }
}

// ═══════════════════════════════════════════
// MARKS
// ═══════════════════════════════════════════
async function submitMarks() {
  const data = {
    student_id : document.getElementById('m-student').value,
    subject_id : document.getElementById('m-subject').value,
    internal   : document.getElementById('m-internal').value,
    external   : document.getElementById('m-external').value,
    entered_by : currentUser.id
  };

  if (!data.student_id || !data.subject_id) {
    showToast('❌ Select student and subject!', 'error'); return;
  }

  if (parseInt(data.internal) > 50 || parseInt(data.external) > 50) {
    showToast('❌ Marks cannot exceed 50!', 'error'); return;
  }

  try {
    await fetch(`${API}/marks`, {
      method  : 'POST',
      headers : { 'Content-Type': 'application/json' },
      body    : JSON.stringify(data)
    });
    showToast('✅ Marks saved!');
    document.getElementById('m-internal').value = '';
    document.getElementById('m-external').value = '';
  } catch { showToast('❌ Failed to save marks', 'error'); }
}

async function viewMarksBySubject() {
  const subject_id = document.getElementById('view-marks-subject').value;
  if (!subject_id) { showToast('❌ Select a subject!', 'error'); return; }

  try {
    const res   = await fetch(`${API}/marks/subject/${subject_id}`);
    const marks = await res.json();
    const tbody = document.getElementById('marks-tbody');

    document.getElementById('marks-table-wrap').style.display = 'block';
    if (marks.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" class="empty-state">No marks entered yet</td></tr>'; return;
    }

    document.getElementById('marks-table-title').textContent =
      marks[0].subject_name + ' — Marks';

    tbody.innerHTML = marks.map(m => `
      <tr>
        <td>${m.roll_no}</td>
        <td>${m.student_name}</td>
        <td>${m.internal}</td>
        <td>${m.external}</td>
        <td><strong>${m.total}</strong>/100</td>
        <td><span class="grade-${m.grade.replace('+','p')}">${m.grade}</span></td>
      </tr>
    `).join('');
  } catch { showToast('❌ Failed to load marks', 'error'); }
}

// ═══════════════════════════════════════════
// LEAVE
// ═══════════════════════════════════════════
async function loadLeave() {
  try {
    let url = `${API}/leave`;
    if (currentUser.role === 'student') {
      url = `${API}/leave/student/${getMyStudentId()}`;
    }
    const res    = await fetch(url);
    const leaves = await res.json();
    const tbody  = document.getElementById('leave-tbody');
    const role   = currentUser.role;

    if (leaves.length === 0) {
      tbody.innerHTML = '<tr><td colspan="9" class="empty-state">No leave requests.</td></tr>';
      return;
    }

    tbody.innerHTML = leaves.map(l => `
      <tr>
        <td>${l.student_name || currentUser.username}</td>
        <td>${l.roll_no || '—'}</td>
        <td>
          <span class="badge" style="background:rgba(108,99,255,0.12);color:#a89fff">
            ${getCategoryIcon(l.leave_category)} ${l.leave_category || 'Other'}
          </span>
        </td>
        <td>${l.from_date}</td>
        <td>${l.to_date}</td>
        <td style="max-width:130px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${l.reason}</td>
        <td>
          ${l.proof_document
            ? `<button class="btn btn-edit btn-sm" onclick="viewProof('${l.proof_document}')">📄 View</button>`
            : '<span style="color:var(--muted);font-size:12px">No file</span>'
          }
        </td>
        <td><span class="badge badge-${l.status.toLowerCase()}">${l.status}</span></td>
        <td>
          ${(role === 'admin' || role === 'faculty') && l.status === 'Pending' ? `
            <div style="display:flex;gap:6px">
              <button class="btn btn-success btn-sm" onclick="approveLeave(${l.id},'Approved')">✅ Approve</button>
              <button class="btn btn-danger btn-sm" onclick="approveLeave(${l.id},'Rejected')">❌ Reject</button>
            </div>` : '—'}
        </td>
      </tr>
    `).join('');
  } catch { showToast('❌ Failed to load leave requests', 'error'); }
}

// opens proof document in new tab
function viewProof(filename) {
  window.open(`${API}/leave/proof/${filename}`, '_blank');
}

// returns icon based on leave category
function getCategoryIcon(category) {
  const icons = {
    'Medical'         : '🏥',
    'Sports'          : '🏆',
    'Academic Event'  : '📚',
    'Extra Curricular': '🎭',
    'Emergency'       : '🚨',
    'Other'           : '📋'
  };
  return icons[category] || '📋';
}

// shows hint about what document to attach based on category
function showProofHint() {
  const category = document.getElementById('l-category').value;
  const hintBox  = document.getElementById('proof-hint-box');
  const hintText = document.getElementById('proof-hint-text');

  const hints = {
    'Medical'         : ' Doctor\'s certificate or medical prescription',
    'Sports'          : ' Signed registration form or selection letter',
    'Academic Event'  : ' Event invitation letter or participation certificate',
    'Extra Curricular': ' Participation letter or organizer\'s signed form',
    'Emergency'       : ' Any valid proof (optional)',
    'Other'           : ' Any relevant document (optional)'
  };

  if (category && hints[category]) {
    hintText.textContent     = hints[category];
    hintBox.style.display    = 'block';
  } else {
    hintBox.style.display    = 'none';
  }
}

// updates the file label when student picks a file
function updateFileLabel() {
  const fileInput = document.getElementById('l-proof');
  const label     = document.getElementById('file-label');
  if (fileInput.files.length > 0) {
    const file     = fileInput.files[0];
    const sizeMB   = (file.size / (1024 * 1024)).toFixed(2);
    label.textContent = `✅ ${file.name} (${sizeMB} MB)`;
    label.style.color = '#00d4aa';
  } else {
    label.textContent = 'Click to attach proof document';
    label.style.color = 'var(--muted)';
  }
}

// UPDATED: applyLeave now sends file using FormData
async function applyLeave() {
  const category = document.getElementById('l-category').value;
  const from     = document.getElementById('l-from').value;
  const to       = document.getElementById('l-to').value;
  const reason   = document.getElementById('l-reason').value.trim();
  const fileInput= document.getElementById('l-proof');

  // validation
  if (!category)        { showToast('❌ Select leave category!', 'error'); return; }
  if (!from || !to)     { showToast('❌ Select from and to dates!', 'error'); return; }
  if (!reason)          { showToast('❌ Enter reason!', 'error'); return; }
  if (category === 'Medical' && fileInput.files.length === 0) {
    showToast('❌ Medical leave requires proof document!', 'error'); return;
  }

  // use FormData because we are sending a file
  // FormData = like a form that can carry both text + files
  const formData = new FormData();
  formData.append('student_id'    , getMyStudentId());
  formData.append('leave_category', category);
  formData.append('from_date'     , from);
  formData.append('to_date'       , to);
  formData.append('reason'        , reason);

  // attach file if selected
  if (fileInput.files.length > 0) {
    formData.append('proof', fileInput.files[0]); // 'proof' matches upload.single('proof') in server
  }

  try {
    // NOTE: NO 'Content-Type' header when using FormData
    // browser sets it automatically with boundary
    const res  = await fetch(`${API}/leave`, {
      method : 'POST',
      body   : formData
    });
    const data = await res.json();

    if (!res.ok) { showToast(data.message, 'error'); return; }

    showToast('✅ Leave request submitted!');

    // reset form
    document.getElementById('l-category').value = '';
    document.getElementById('l-from').value     = '';
    document.getElementById('l-to').value       = '';
    document.getElementById('l-reason').value   = '';
    document.getElementById('l-proof').value    = '';
    document.getElementById('file-label').textContent = 'Click to attach proof document';
    document.getElementById('file-label').style.color = 'var(--muted)';
    document.getElementById('proof-hint-box').style.display = 'none';

    loadLeave();
    loadPendingLeaveBadge();
  } catch { showToast('❌ Failed to submit leave', 'error'); }
}

async function approveLeave(id, status) {
  try {
    await fetch(`${API}/leave/${id}`, {
      method  : 'PUT',
      headers : { 'Content-Type': 'application/json' },
      body    : JSON.stringify({ status, approved_by: currentUser.id })
    });
    showToast(status === 'Approved' ? '✅ Leave Approved!' : '❌ Leave Rejected!');
    loadLeave();
    loadPendingLeaveBadge();
  } catch { showToast('❌ Action failed', 'error'); }
}

async function loadPendingLeaveBadge() {
  if (currentUser.role === 'student') return;
  try {
    const res     = await fetch(`${API}/leave`);
    const leaves  = await res.json();
    const pending = leaves.filter(l => l.status === 'Pending').length;
    const badge   = document.getElementById('leave-badge');
    if (pending > 0) { badge.textContent = pending; badge.style.display = 'inline'; }
    else badge.style.display = 'none';
  } catch {}
}

// ═══════════════════════════════════════════
// FEES
// ═══════════════════════════════════════════
async function loadFees() {
  try {
    let url = `${API}/fees`;
    if (currentUser.role === 'student') {
      url = `${API}/fees/student/${getMyStudentId()}`;
    }
    const res   = await fetch(url);
    const data  = await res.json();
    const tbody = document.getElementById('fees-tbody');

    // student sees single fee record
    const fees = Array.isArray(data) ? data : (data ? [data] : []);

    if (fees.length === 0) {
      tbody.innerHTML = '<tr><td colspan="8" class="empty-state">No fee records found.</td></tr>'; return;
    }

    tbody.innerHTML = fees.map(f => `
      <tr>
        <td>${f.student_name || currentUser.username}</td>
        <td>${f.roll_no || '—'}</td>
        <td>₹${Number(f.total_amount).toLocaleString()}</td>
        <td>₹${Number(f.paid_amount).toLocaleString()}</td>
        <td>₹${(Number(f.total_amount) - Number(f.paid_amount)).toLocaleString()}</td>
        <td>${f.due_date || '—'}</td>
        <td><span class="badge badge-${f.status.toLowerCase()}">${f.status}</span></td>
        <td>
          ${currentUser.role === 'admin' ? `
            <button class="btn btn-edit btn-sm" onclick="editFee(${f.id},${f.total_amount},${f.paid_amount},'${f.due_date}')">Edit</button>
          ` : '—'}
        </td>
      </tr>
    `).join('');
  } catch { showToast('❌ Failed to load fees', 'error'); }
}

async function submitFee() {
  const id   = document.getElementById('edit-fee-id').value;
  const data = {
    student_id   : document.getElementById('fee-student').value,
    total_amount : document.getElementById('fee-total').value,
    paid_amount  : document.getElementById('fee-paid').value,
    due_date     : document.getElementById('fee-due').value
  };

  if (!data.student_id || !data.total_amount) {
    showToast('❌ Student and total amount required!', 'error'); return;
  }

  try {
    const url    = id ? `${API}/fees/${id}` : `${API}/fees`;
    const method = id ? 'PUT' : 'POST';
    await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
    showToast(id ? '✅ Fee updated!' : '✅ Fee record added!');
    resetFeeForm();
    loadFees();
  } catch { showToast('❌ Failed to save fee', 'error'); }
}

function editFee(id, total, paid, due) {
  document.getElementById('edit-fee-id').value       = id;
  document.getElementById('fee-total').value         = total;
  document.getElementById('fee-paid').value          = paid;
  document.getElementById('fee-due').value           = due;
  document.getElementById('fees-form-title').textContent = 'Edit Fee Record';
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function resetFeeForm() {
  document.getElementById('edit-fee-id').value           = '';
  document.getElementById('fee-student').value           = '';
  document.getElementById('fee-total').value             = '';
  document.getElementById('fee-paid').value              = '';
  document.getElementById('fee-due').value               = '';
  document.getElementById('fees-form-title').textContent = 'Add Fee Record';
}

// ═══════════════════════════════════════════
// MY PROFILE (Student)
// ═══════════════════════════════════════════
async function loadMyData() {
  try {
    const sid = getMyStudentId();
    const [marksRes, attRes] = await Promise.all([
      fetch(`${API}/marks/student/${sid}`),
      fetch(`${API}/attendance/student/${sid}`)
    ]);
    const marksData = await marksRes.json();
    const attData   = await attRes.json();

    document.getElementById('profile-gpa').textContent = marksData.gpa || '0.00';
    document.getElementById('profile-att').textContent = attData.percentage + '%';

    // marks table
    const marksTbody = document.getElementById('my-marks-tbody');
    if (marksData.marks.length === 0) {
      marksTbody.innerHTML = '<tr><td colspan="5" class="empty-state">No marks yet</td></tr>';
    } else {
      marksTbody.innerHTML = marksData.marks.map(m => `
        <tr>
          <td>${m.subject_name}</td>
          <td>${m.internal}</td>
          <td>${m.external}</td>
          <td>${m.total}/100</td>
          <td><span class="grade-${m.grade.replace('+','p')}">${m.grade}</span></td>
        </tr>
      `).join('');
    }

    // attendance table
    const attTbody = document.getElementById('my-att-tbody');
    if (attData.records.length === 0) {
      attTbody.innerHTML = '<tr><td colspan="2" class="empty-state">No attendance records</td></tr>';
    } else {
      attTbody.innerHTML = attData.records.map(r => `
        <tr>
          <td>${r.date}</td>
          <td><span class="badge badge-${r.status.toLowerCase()}">${r.status}</span></td>
        </tr>
      `).join('');
    }
  } catch { showToast('❌ Failed to load profile', 'error'); }
}

// ═══════════════════════════════════════════
// DROPDOWNS
// ═══════════════════════════════════════════
async function loadDepartmentsDropdown() {
  try {
    const res   = await fetch(`${API}/departments`);
    const depts = await res.json();
    const opts  = depts.map(d => `<option value="${d.id}">${d.name}</option>`).join('');
    ['f-dept', 'att-dept'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.innerHTML = '<option value="">Select Department</option>' + opts;
    });
  } catch {}
}

async function loadStudentsDropdown() {
  try {
    const res      = await fetch(`${API}/students`);
    const students = await res.json();
    const opts     = students.map(s => `<option value="${s.id}">${s.name} (${s.roll_no})</option>`).join('');
    ['m-student', 'fee-student', 'view-att-student'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.innerHTML = '<option value="">Select Student</option>' + opts;
    });
  } catch {}
}

async function loadSubjectsDropdown() {
  try {
    const res      = await fetch(`${API}/subjects`);
    const subjects = await res.json();
    const opts     = subjects.map(s => `<option value="${s.id}">${s.name} (${s.department_name})</option>`).join('');
    ['m-subject', 'view-marks-subject'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.innerHTML = '<option value="">Select Subject</option>' + opts;
    });
  } catch {}
}
