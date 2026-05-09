// ─────────────────────────────────────────
// app.js — FULLY FIXED VERSION
// All role access, leave, attendance,
// marks, fees working correctly
// ─────────────────────────────────────────

const API = 'http://localhost:3000';
let currentUser = JSON.parse(sessionStorage.getItem('user'));
if (!currentUser) window.location.href = 'login.html';

// ═══════════════════════════════════════════
// INIT
// ═══════════════════════════════════════════
window.onload = () => {
  setupUser();
  setupRoleAccess();
  loadDashboard();
  loadDepartmentsDropdown();
  loadStudentsDropdown();
  loadSubjectsDropdown();
  loadPendingLeaveBadge();
  const today = new Date().toISOString().split('T')[0];
  const attDate = document.getElementById('att-date');
  if (attDate) attDate.value = today;
};

// ═══════════════════════════════════════════
// USER SETUP
// ═══════════════════════════════════════════
function setupUser() {
  document.getElementById('user-name').textContent   = currentUser.username;
  document.getElementById('user-role').textContent   = currentUser.role;
  document.getElementById('user-avatar').textContent = currentUser.username[0].toUpperCase();
  document.getElementById('dash-welcome').textContent =
    `Welcome back, ${currentUser.username}! 👋`;
}

function logout() {
  sessionStorage.removeItem('user');
  window.location.href = 'login.html';
}

// ═══════════════════════════════════════════
// ROLE BASED ACCESS — FULLY FIXED
// ═══════════════════════════════════════════
function setupRoleAccess() {
  const role = currentUser.role;

  // first hide all role specific items
  document.querySelectorAll('.admin-only').forEach(el => el.style.display = 'none');
  document.querySelectorAll('.faculty-only').forEach(el => el.style.display = 'none');
  document.querySelectorAll('.student-only').forEach(el => el.style.display = 'none');
  document.querySelectorAll('.admin-faculty-only').forEach(el => el.style.display = 'none');

  if (role === 'admin') {
    // show admin items
    document.querySelectorAll('.admin-only').forEach(el => el.style.display = '');
    document.querySelectorAll('.admin-faculty-only').forEach(el => el.style.display = '');
    // also show students nav for admin
    document.querySelectorAll('.admin-only.faculty-only').forEach(el => el.style.display = '');
    // admin dashboard
    document.getElementById('admin-stats').style.display   = 'block';
    document.getElementById('student-stats').style.display = 'none';

  } else if (role === 'faculty') {
    // show faculty items
    document.querySelectorAll('.faculty-only').forEach(el => el.style.display = '');
    document.querySelectorAll('.admin-faculty-only').forEach(el => el.style.display = '');
    // faculty can see students list
    document.querySelectorAll('.admin-only.faculty-only').forEach(el => el.style.display = '');
    // faculty dashboard = admin stats view
    document.getElementById('admin-stats').style.display   = 'block';
    document.getElementById('student-stats').style.display = 'none';
    // hide student add form for faculty
    const sf = document.getElementById('student-form-card');
    if (sf) sf.style.display = 'none';

  } else if (role === 'student') {
    // show student only items
    document.querySelectorAll('.student-only').forEach(el => el.style.display = '');
    // student dashboard
    document.getElementById('admin-stats').style.display   = 'none';
    document.getElementById('student-stats').style.display = 'block';
    // load student dashboard data
    loadStudentDashboard();
  }
}

// ═══════════════════════════════════════════
// PAGE NAVIGATION
// ═══════════════════════════════════════════
function showPage(name, el) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  const page = document.getElementById('page-' + name);
  if (page) page.classList.add('active');
  if (el) el.classList.add('active');

  // load data per page
  const loaders = {
    dashboard    : loadDashboard,
    students     : () => { loadStudents(); loadDepartmentsDropdown(); },
    departments  : loadDepts,
    subjects     : () => { loadSubjects(); loadDepartmentsDropdown(); },
    attendance   : () => { loadDepartmentsDropdown(); },
    marks        : () => { loadStudentsDropdown(); loadSubjectsDropdown(); },
    leave        : loadLeave,
    fees         : () => { loadFees(); loadStudentsDropdown(); },
    myattendance : loadMyAttendance,
    mymarks      : loadMyMarks,
    myfees       : loadMyFees,
    myleave      : loadMyLeave,
  };
  if (loaders[name]) loaders[name]();
}

// ═══════════════════════════════════════════
// TOAST
// ═══════════════════════════════════════════
function showToast(msg, type = 'success') {
  const toast = document.getElementById('toast');
  toast.textContent   = msg;
  toast.className     = `toast ${type}`;
  toast.style.display = 'block';
  setTimeout(() => toast.style.display = 'none', 3500);
}

// ═══════════════════════════════════════════
// DASHBOARD
// ═══════════════════════════════════════════
async function loadDashboard() {
  if (currentUser.role !== 'student') {
    try {
      const [statsRes, studentsRes] = await Promise.all([
        fetch(`${API}/stats`),
        fetch(`${API}/students`)
      ]);
      const stats    = await statsRes.json();
      const students = await studentsRes.json();

      document.getElementById('stat-students').textContent = stats.total_students    || 0;
      document.getElementById('stat-active').textContent   = stats.active_students   || 0;
      document.getElementById('stat-depts').textContent    = stats.total_departments || 0;
      document.getElementById('stat-faculty').textContent  = stats.total_faculty     || 0;

      const tbody  = document.getElementById('recent-tbody');
      const recent = students.slice(0, 6);
      tbody.innerHTML = recent.length === 0
        ? '<tr><td colspan="4" class="empty-state">No students yet!</td></tr>'
        : recent.map(s => `
            <tr>
              <td>${s.name}</td>
              <td>${s.roll_no}</td>
              <td>${s.department_name || '—'}</td>
              <td><span class="badge badge-${s.status.toLowerCase()}">${s.status}</span></td>
            </tr>`).join('');
    } catch { showToast('❌ Cannot connect to server!', 'error'); }
  }
}

async function loadStudentDashboard() {
  const sid = currentUser.student_id;
  if (!sid) return;
  try {
    const [attRes, marksRes, feeRes] = await Promise.all([
      fetch(`${API}/attendance/student/${sid}`),
      fetch(`${API}/marks/student/${sid}`),
      fetch(`${API}/fees/student/${sid}`)
    ]);
    const att   = await attRes.json();
    const marks = await marksRes.json();
    const fee   = await feeRes.json();

    document.getElementById('my-att').textContent        = (att.percentage || 0) + '%';
    document.getElementById('my-att-leave').textContent  = (att.percentageWithLeave || 0) + '%';
    document.getElementById('my-gpa').textContent        = marks.gpa || '0.00';
    document.getElementById('my-fee-status').textContent = fee ? fee.status : 'N/A';
  } catch { showToast('❌ Error loading dashboard', 'error'); }
}

// ═══════════════════════════════════════════
// STUDENTS
// ═══════════════════════════════════════════
async function loadStudents() {
  try {
    const students = await (await fetch(`${API}/students`)).json();
    renderStudents(students);
  } catch { showToast('❌ Failed to load students', 'error'); }
}

function renderStudents(students) {
  const tbody = document.getElementById('students-tbody');
  const role  = currentUser.role;
  if (!tbody) return;

  tbody.innerHTML = students.length === 0
    ? '<tr><td colspan="7" class="empty-state">No students found.</td></tr>'
    : students.map(s => `
        <tr>
          <td>${s.name}</td>
          <td>${s.roll_no}</td>
          <td>${s.department_name || '—'}</td>
          <td>${s.email || '—'}</td>
          <td>${s.phone || '—'}</td>
          <td><span class="badge badge-${s.status.toLowerCase()}">${s.status}</span></td>
          <td>${role === 'admin' ? `
            <div style="display:flex;gap:6px">
              <button class="btn btn-edit btn-sm" onclick="editStudent(${s.id})">Edit</button>
              <button class="btn btn-danger btn-sm" onclick="deleteStudent(${s.id})">Delete</button>
            </div>` : '—'}</td>
        </tr>`).join('');
}

async function searchStudents() {
  const q = document.getElementById('student-search').value.trim();
  if (!q) { loadStudents(); return; }
  try {
    renderStudents(await (await fetch(`${API}/search?q=${encodeURIComponent(q)}`)).json());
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
    showToast('❌ Name, Roll No and Department required!', 'error'); return;
  }
  try {
    const res = await fetch(id ? `${API}/students/${id}` : `${API}/students`, {
      method : id ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body   : JSON.stringify(data)
    });
    if (!res.ok) { const e = await res.json(); showToast(e.error || '❌ Failed!', 'error'); return; }
    showToast(id ? '✅ Student updated!' : '✅ Student added!');
    resetStudentForm(); loadStudents(); loadStudentsDropdown();
  } catch { showToast('❌ Failed to save student', 'error'); }
}

async function editStudent(id) {
  try {
    const s = await (await fetch(`${API}/students/${id}`)).json();
    document.getElementById('edit-student-id').value         = s.id;
    document.getElementById('f-name').value                  = s.name;
    document.getElementById('f-roll').value                  = s.roll_no;
    document.getElementById('f-dept').value                  = s.department_id;
    document.getElementById('f-email').value                 = s.email || '';
    document.getElementById('f-phone').value                 = s.phone || '';
    document.getElementById('f-status').value                = s.status;
    document.getElementById('student-form-title').textContent= 'Edit Student';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } catch { showToast('❌ Could not load student', 'error'); }
}

async function deleteStudent(id) {
  if (!confirm('Delete this student?')) return;
  try {
    await fetch(`${API}/students/${id}`, { method: 'DELETE' });
    showToast('🗑️ Student deleted!');
    loadStudents(); loadStudentsDropdown();
  } catch { showToast('❌ Delete failed', 'error'); }
}

function resetStudentForm() {
  ['edit-student-id','f-name','f-roll','f-email','f-phone'].forEach(id => {
    document.getElementById(id).value = '';
  });
  document.getElementById('f-dept').value                   = '';
  document.getElementById('f-status').value                 = 'Active';
  document.getElementById('student-form-title').textContent = 'Add New Student';
}

// ═══════════════════════════════════════════
// DEPARTMENTS
// ═══════════════════════════════════════════
async function loadDepts() {
  try {
    const depts = await (await fetch(`${API}/departments`)).json();
    const tbody = document.getElementById('depts-tbody');
    if (!tbody) return;
    tbody.innerHTML = depts.length === 0
      ? '<tr><td colspan="3" class="empty-state">No departments yet.</td></tr>'
      : depts.map(d => `
          <tr>
            <td>${d.name}</td>
            <td>${d.hod || '—'}</td>
            <td>
              <div style="display:flex;gap:6px">
                <button class="btn btn-edit btn-sm"
                  onclick="editDept(${d.id},'${d.name}','${d.hod||''}')">Edit</button>
                <button class="btn btn-danger btn-sm"
                  onclick="deleteDept(${d.id})">Delete</button>
              </div>
            </td>
          </tr>`).join('');
  } catch { showToast('❌ Failed to load departments', 'error'); }
}

async function submitDept() {
  const id   = document.getElementById('edit-dept-id').value;
  const name = document.getElementById('d-name').value.trim();
  const hod  = document.getElementById('d-hod').value.trim();
  if (!name) { showToast('❌ Department name required!', 'error'); return; }
  try {
    await fetch(id ? `${API}/departments/${id}` : `${API}/departments`, {
      method : id ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body   : JSON.stringify({ name, hod })
    });
    showToast(id ? '✅ Department updated!' : '✅ Department added!');
    resetDeptForm(); loadDepts(); loadDepartmentsDropdown();
  } catch { showToast('❌ Failed', 'error'); }
}

function editDept(id, name, hod) {
  document.getElementById('edit-dept-id').value          = id;
  document.getElementById('d-name').value                = name;
  document.getElementById('d-hod').value                 = hod;
  document.getElementById('dept-form-title').textContent = 'Edit Department';
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function deleteDept(id) {
  if (!confirm('Delete this department?')) return;
  try {
    await fetch(`${API}/departments/${id}`, { method: 'DELETE' });
    showToast('🗑️ Department deleted!');
    loadDepts(); loadDepartmentsDropdown();
  } catch { showToast('❌ Failed', 'error'); }
}

function resetDeptForm() {
  document.getElementById('edit-dept-id').value          = '';
  document.getElementById('d-name').value                = '';
  document.getElementById('d-hod').value                 = '';
  document.getElementById('dept-form-title').textContent = 'Add Department';
}

// ═══════════════════════════════════════════
// SUBJECTS
// ═══════════════════════════════════════════
async function loadSubjects() {
  try {
    const subjects = await (await fetch(`${API}/subjects`)).json();
    const tbody    = document.getElementById('subjects-tbody');
    if (!tbody) return;
    tbody.innerHTML = subjects.length === 0
      ? '<tr><td colspan="4" class="empty-state">No subjects yet.</td></tr>'
      : subjects.map(s => `
          <tr>
            <td>${s.name}</td>
            <td>${s.department_name || '—'}</td>
            <td>${s.credits}</td>
            <td>
              <button class="btn btn-danger btn-sm"
                onclick="deleteSubject(${s.id})">Delete</button>
            </td>
          </tr>`).join('');
  } catch { showToast('❌ Failed to load subjects', 'error'); }
}

async function submitSubject() {
  const name    = document.getElementById('sub-name').value.trim();
  const dept_id = document.getElementById('sub-dept').value;
  const credits = document.getElementById('sub-credits').value;
  if (!name || !dept_id) {
    showToast('❌ Subject name and department required!', 'error'); return;
  }
  try {
    const res = await fetch(`${API}/subjects`, {
      method : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body   : JSON.stringify({ name, department_id: dept_id, credits: credits || 3 })
    });
    if (!res.ok) { const e = await res.json(); showToast(e.error || '❌ Failed!', 'error'); return; }
    showToast('✅ Subject added!');
    document.getElementById('sub-name').value    = '';
    document.getElementById('sub-dept').value    = '';
    document.getElementById('sub-credits').value = '3';
    loadSubjects(); loadSubjectsDropdown();
  } catch { showToast('❌ Failed', 'error'); }
}

async function deleteSubject(id) {
  if (!confirm('Delete this subject?')) return;
  try {
    await fetch(`${API}/subjects/${id}`, { method: 'DELETE' });
    showToast('🗑️ Subject deleted!');
    loadSubjects(); loadSubjectsDropdown();
  } catch { showToast('❌ Failed', 'error'); }
}

// ═══════════════════════════════════════════
// ATTENDANCE (Faculty ONLY)
// ═══════════════════════════════════════════
async function loadAttendanceList() {
  const date    = document.getElementById('att-date').value;
  const dept_id = document.getElementById('att-dept').value;
  if (!date || !dept_id) {
    showToast('❌ Select date and department!', 'error'); return;
  }
  try {
    const students = await (await fetch(
      `${API}/attendance?date=${date}&department_id=${dept_id}`
    )).json();
    const tbody = document.getElementById('att-list-tbody');

    tbody.innerHTML = students.length === 0
      ? `<tr><td colspan="3" style="text-align:center;padding:1rem;
          color:var(--muted)">No students in this department</td></tr>`
      : students.map(s => `
          <tr>
            <td style="padding:8px;font-size:13px">${s.roll_no}</td>
            <td style="padding:8px;font-size:13px">${s.name}</td>
            <td style="padding:8px">
              <div class="radio-group" id="att-${s.student_id}">
                <button class="radio-btn present ${s.status==='Present'?'selected':''}"
                  onclick="setAtt(${s.student_id},'Present')">✅ Present</button>
                <button class="radio-btn absent ${s.status==='Absent'?'selected':''}"
                  onclick="setAtt(${s.student_id},'Absent')">❌ Absent</button>
                <button class="radio-btn leave ${s.status==='Leave'?'selected':''}"
                  onclick="setAtt(${s.student_id},'Leave')">🟡 Leave</button>
              </div>
            </td>
          </tr>`).join('');

    document.getElementById('att-list-wrap').style.display = 'block';
  } catch { showToast('❌ Failed to load students', 'error'); }
}

function setAtt(student_id, status) {
  const group = document.getElementById('att-' + student_id);
  if (!group) return;
  group.querySelectorAll('.radio-btn').forEach(b => b.classList.remove('selected'));
  const idx = { Present: 0, Absent: 1, Leave: 2 };
  group.querySelectorAll('.radio-btn')[idx[status]].classList.add('selected');
}

async function submitAttendance() {
  const date    = document.getElementById('att-date').value;
  const dept_id = document.getElementById('att-dept').value;
  if (!date || !dept_id) { showToast('❌ Select date and department!', 'error'); return; }

  const records = [];
  document.querySelectorAll('#att-list-tbody tr').forEach(row => {
    const group = row.querySelector('.radio-group');
    if (!group) return;
    const student_id = group.id.replace('att-', '');
    const selected   = group.querySelector('.radio-btn.selected');
    let status = 'Absent';
    if (selected) {
      if (selected.classList.contains('present'))      status = 'Present';
      else if (selected.classList.contains('absent'))  status = 'Absent';
      else if (selected.classList.contains('leave'))   status = 'Leave';
    }
    records.push({ student_id: parseInt(student_id), date, status });
  });

  if (records.length === 0) { showToast('❌ No students!', 'error'); return; }

  try {
    const res = await fetch(`${API}/attendance`, {
      method : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body   : JSON.stringify({ records, marked_by: currentUser.id })
    });
    if (!res.ok) { showToast('❌ Failed to submit!', 'error'); return; }
    showToast('✅ Attendance submitted!');
  } catch { showToast('❌ Failed', 'error'); }
}

// ═══════════════════════════════════════════
// MARKS (Faculty ONLY — enter + edit)
// ═══════════════════════════════════════════

// check if marks already exist when student+subject selected
async function loadExistingMarks() {
  const student_id = document.getElementById('m-student').value;
  const subject_id = document.getElementById('m-subject').value;
  if (!student_id || !subject_id) return;

  try {
    const marks = await (await fetch(`${API}/marks/student/${student_id}`)).json();
    const existing = marks.marks.find(m => m.subject_id == subject_id);
    const infoBox  = document.getElementById('existing-marks-info');

    if (existing) {
      // pre fill with existing marks for editing
      document.getElementById('m-internal').value = existing.internal;
      document.getElementById('m-external').value = existing.external;
      infoBox.style.display = 'block';
    } else {
      document.getElementById('m-internal').value = '';
      document.getElementById('m-external').value = '';
      infoBox.style.display = 'none';
    }
  } catch {}
}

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
  if (data.internal === '' || data.external === '') {
    showToast('❌ Enter both internal and external marks!', 'error'); return;
  }

  try {
    const res = await fetch(`${API}/marks`, {
      method : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body   : JSON.stringify(data)
    });
    if (!res.ok) { const e = await res.json(); showToast(e.error || '❌ Failed!', 'error'); return; }
    showToast('✅ Marks saved!');
    clearMarksForm();
  } catch { showToast('❌ Failed to save marks', 'error'); }
}

function clearMarksForm() {
  document.getElementById('m-student').value          = '';
  document.getElementById('m-subject').value          = '';
  document.getElementById('m-internal').value         = '';
  document.getElementById('m-external').value         = '';
  document.getElementById('existing-marks-info').style.display = 'none';
}

async function viewMarksBySubject() {
  const subject_id = document.getElementById('view-marks-subject').value;
  if (!subject_id) { showToast('❌ Select a subject!', 'error'); return; }

  try {
    const marks = await (await fetch(`${API}/marks/subject/${subject_id}`)).json();
    const tbody  = document.getElementById('marks-tbody');
    const wrap   = document.getElementById('marks-table-wrap');
    wrap.style.display = 'block';

    if (marks.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7" class="empty-state">No marks entered yet</td></tr>';
      return;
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
        <td>
          <button class="btn btn-edit btn-sm"
            onclick="prefillMarksEdit(${m.student_id},${m.subject_id},${m.internal},${m.external})">
            Edit
          </button>
        </td>
      </tr>`).join('');
  } catch { showToast('❌ Failed to load marks', 'error'); }
}

// prefill form for editing existing marks
function prefillMarksEdit(student_id, subject_id, internal, external) {
  document.getElementById('m-student').value  = student_id;
  document.getElementById('m-subject').value  = subject_id;
  document.getElementById('m-internal').value = internal;
  document.getElementById('m-external').value = external;
  document.getElementById('existing-marks-info').style.display = 'block';
  window.scrollTo({ top: 0, behavior: 'smooth' });
  showToast('📝 Edit the marks and click Save!');
}

// ═══════════════════════════════════════════
// LEAVE (Admin + Faculty view and approve)
// ═══════════════════════════════════════════
let allLeaveRequests = [];

async function loadLeave() {
  try {
    const res    = await fetch(`${API}/leave`);
    allLeaveRequests = await res.json();
    renderLeave(allLeaveRequests);
    loadPendingLeaveBadge();
  } catch { showToast('❌ Failed to load leave requests', 'error'); }
}

function filterLeave() {
  const filter   = document.getElementById('leave-filter').value;
  const filtered = filter === 'all'
    ? allLeaveRequests
    : allLeaveRequests.filter(l => l.status === filter);
  renderLeave(filtered);
}

function renderLeave(leaves) {
  const tbody = document.getElementById('leave-tbody');
  const role  = currentUser.role;
  if (!tbody) return;

  if (leaves.length === 0) {
    tbody.innerHTML = '<tr><td colspan="9" class="empty-state">No leave requests found.</td></tr>';
    return;
  }

  tbody.innerHTML = leaves.map(l => `
    <tr>
      <td>${l.student_name || '—'}</td>
      <td>${l.roll_no || '—'}</td>
      <td>
        <span class="badge"
          style="background:rgba(108,99,255,0.12);color:#a89fff">
          ${getCategoryIcon(l.leave_category)} ${l.leave_category || 'Other'}
        </span>
      </td>
      <td>${l.from_date}</td>
      <td>${l.to_date}</td>
      <td style="max-width:120px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">
        ${l.reason}
      </td>
      <td>
        ${l.proof_document
          ? `<button class="btn btn-edit btn-sm"
              onclick="viewProof('${l.proof_document}')">📄 View</button>`
          : '<span style="color:var(--muted);font-size:12px">No file</span>'
        }
      </td>
      <td>
        <span class="badge badge-${l.status.toLowerCase()}">${l.status}</span>
      </td>
      <td>
        ${l.status === 'Pending' ? `
          <div style="display:flex;gap:6px">
            <button class="btn btn-success btn-sm"
              onclick="approveLeave(${l.id},'Approved')">✅ Approve</button>
            <button class="btn btn-danger btn-sm"
              onclick="approveLeave(${l.id},'Rejected')">❌ Reject</button>
          </div>` : '—'}
      </td>
    </tr>`).join('');
}

function viewProof(filename) {
  window.open(`${API}/leave/proof/${filename}`, '_blank');
}

function getCategoryIcon(category) {
  const icons = {
    'Medical': '🏥', 'Sports': '🏆',
    'Academic Event': '📚', 'Extra Curricular': '🎭',
    'Emergency': '🚨', 'Other': '📋'
  };
  return icons[category] || '📋';
}

async function approveLeave(id, status) {
  try {
    await fetch(`${API}/leave/${id}`, {
      method : 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body   : JSON.stringify({ status, approved_by: currentUser.id })
    });
    showToast(status === 'Approved' ? '✅ Leave Approved!' : '❌ Leave Rejected!');
    loadLeave();
  } catch { showToast('❌ Action failed', 'error'); }
}

async function loadPendingLeaveBadge() {
  if (currentUser.role === 'student') return;
  try {
    const leaves  = await (await fetch(`${API}/leave`)).json();
    const pending = leaves.filter(l => l.status === 'Pending').length;
    const badge   = document.getElementById('leave-badge');
    if (!badge) return;
    badge.textContent   = pending;
    badge.style.display = pending > 0 ? 'inline' : 'none';
  } catch {}
}

// ═══════════════════════════════════════════
// FEES (Admin ONLY)
// ═══════════════════════════════════════════
async function loadFees() {
  try {
    const fees  = await (await fetch(`${API}/fees`)).json();
    const tbody = document.getElementById('fees-tbody');
    if (!tbody) return;

    tbody.innerHTML = fees.length === 0
      ? '<tr><td colspan="8" class="empty-state">No fee records found.</td></tr>'
      : fees.map(f => `
          <tr>
            <td>${f.student_name || '—'}</td>
            <td>${f.roll_no || '—'}</td>
            <td>₹${Number(f.total_amount).toLocaleString()}</td>
            <td>₹${Number(f.paid_amount).toLocaleString()}</td>
            <td>₹${(Number(f.total_amount)-Number(f.paid_amount)).toLocaleString()}</td>
            <td>${f.due_date || '—'}</td>
            <td><span class="badge badge-${f.status.toLowerCase()}">${f.status}</span></td>
            <td>
              <button class="btn btn-edit btn-sm"
                onclick="editFee(${f.id},${f.total_amount},${f.paid_amount},'${f.due_date||''}',${f.student_id})">
                Edit
              </button>
            </td>
          </tr>`).join('');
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
    await fetch(id ? `${API}/fees/${id}` : `${API}/fees`, {
      method : id ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body   : JSON.stringify(data)
    });
    showToast(id ? '✅ Fee updated!' : '✅ Fee record added!');
    resetFeeForm(); loadFees();
  } catch { showToast('❌ Failed', 'error'); }
}

function editFee(id, total, paid, due, student_id) {
  document.getElementById('edit-fee-id').value           = id;
  document.getElementById('fee-student').value           = student_id;
  document.getElementById('fee-total').value             = total;
  document.getElementById('fee-paid').value              = paid;
  document.getElementById('fee-due').value               = due;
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
// MY ATTENDANCE (Student ONLY — own data)
// ═══════════════════════════════════════════
async function loadMyAttendance() {
  const sid = currentUser.student_id;
  if (!sid) { showToast('❌ Please logout and login again!', 'error'); return; }

  try {
    const data  = await (await fetch(`${API}/attendance/student/${sid}`)).json();

    // percentages
    const pctEl = document.getElementById('my-att-pct');
    pctEl.textContent = (data.percentage || 0) + '%';
    pctEl.className   = 'att-percent-value ' +
      (data.percentage >= 75 ? 'good' : data.percentage >= 60 ? 'warning' : 'danger');
    document.getElementById('my-att-pct-leave').textContent = (data.percentageWithLeave || 0) + '%';

    // counts
    document.getElementById('my-present').textContent    = data.present    || 0;
    document.getElementById('my-absent').textContent     = data.absent     || 0;
    document.getElementById('my-leave-count').textContent= data.leave      || 0;

    // records table
    const tbody = document.getElementById('my-att-tbody');
    tbody.innerHTML = !data.records || data.records.length === 0
      ? '<tr><td colspan="2" class="empty-state">No attendance records yet</td></tr>'
      : data.records.map(r => `
          <tr>
            <td>${r.date}</td>
            <td><span class="badge badge-${r.status.toLowerCase()}">${r.status}</span></td>
          </tr>`).join('');
  } catch { showToast('❌ Failed to load attendance', 'error'); }
}

// ═══════════════════════════════════════════
// MY MARKS (Student ONLY — own data)
// ═══════════════════════════════════════════
async function loadMyMarks() {
  const sid = currentUser.student_id;
  if (!sid) { showToast('❌ Please logout and login again!', 'error'); return; }

  try {
    const data  = await (await fetch(`${API}/marks/student/${sid}`)).json();
    document.getElementById('my-gpa-value').textContent = data.gpa || '0.00';

    const tbody = document.getElementById('my-marks-tbody');
    tbody.innerHTML = !data.marks || data.marks.length === 0
      ? '<tr><td colspan="5" class="empty-state">No marks yet</td></tr>'
      : data.marks.map(m => `
          <tr>
            <td>${m.subject_name}</td>
            <td>${m.internal}</td>
            <td>${m.external}</td>
            <td><strong>${m.total}</strong>/100</td>
            <td><span class="grade-${m.grade.replace('+','p')}">${m.grade}</span></td>
          </tr>`).join('');
  } catch { showToast('❌ Failed to load marks', 'error'); }
}

// ═══════════════════════════════════════════
// MY FEES (Student ONLY — own data)
// ═══════════════════════════════════════════
async function loadMyFees() {
  const sid = currentUser.student_id;
  if (!sid) { showToast('❌ Please logout and login again!', 'error'); return; }

  try {
    const fee = await (await fetch(`${API}/fees/student/${sid}`)).json();
    if (!fee) {
      document.getElementById('my-fee-card').innerHTML =
        '<div class="empty-state">No fee record found. Contact admin.</div>';
      return;
    }

    const balance = Number(fee.total_amount) - Number(fee.paid_amount);
    document.getElementById('fee-total-amt').textContent   = '₹' + Number(fee.total_amount).toLocaleString();
    document.getElementById('fee-paid-amt').textContent    = '₹' + Number(fee.paid_amount).toLocaleString();
    document.getElementById('fee-balance-amt').textContent = '₹' + balance.toLocaleString();
    document.getElementById('fee-due-date').textContent    = fee.due_date || '—';

    const badge = document.getElementById('fee-status-badge');
    badge.textContent = fee.status;
    badge.className   = `badge badge-${fee.status.toLowerCase()}`;
    badge.style.fontSize = '14px';
    badge.style.padding  = '6px 20px';
  } catch { showToast('❌ Failed to load fees', 'error'); }
}

// ═══════════════════════════════════════════
// MY LEAVE (Student ONLY)
// ═══════════════════════════════════════════
async function loadMyLeave() {
  const sid = currentUser.student_id;
  if (!sid) { showToast('❌ Please logout and login again!', 'error'); return; }

  try {
    const leaves = await (await fetch(`${API}/leave/student/${sid}`)).json();
    const tbody  = document.getElementById('my-leave-tbody');
    if (!tbody) return;

    tbody.innerHTML = leaves.length === 0
      ? '<tr><td colspan="6" class="empty-state">No leave requests yet.</td></tr>'
      : leaves.map(l => `
          <tr>
            <td>
              <span class="badge"
                style="background:rgba(108,99,255,0.12);color:#a89fff">
                ${getCategoryIcon(l.leave_category)} ${l.leave_category || 'Other'}
              </span>
            </td>
            <td>${l.from_date}</td>
            <td>${l.to_date}</td>
            <td style="max-width:120px;overflow:hidden;
              text-overflow:ellipsis;white-space:nowrap">${l.reason}</td>
            <td>
              ${l.proof_document
                ? `<button class="btn btn-edit btn-sm"
                    onclick="viewProof('${l.proof_document}')">📄 View</button>`
                : '<span style="color:var(--muted);font-size:12px">No file</span>'
              }
            </td>
            <td>
              <span class="badge badge-${l.status.toLowerCase()}">${l.status}</span>
            </td>
          </tr>`).join('');
  } catch { showToast('❌ Failed to load leave requests', 'error'); }
}

// ═══════════════════════════════════════════
// APPLY LEAVE (Student)
// ═══════════════════════════════════════════
function showProofHint() {
  const category = document.getElementById('l-category').value;
  const hintBox  = document.getElementById('proof-hint-box');
  const hintText = document.getElementById('proof-hint-text');
  const hints    = {
    'Medical'         : ' Doctor\'s certificate or medical prescription',
    'Sports'          : ' Signed registration form or selection letter',
    'Academic Event'  : ' Event invitation letter or participation certificate',
    'Extra Curricular': ' Participation letter or organizer\'s signed form',
    'Emergency'       : ' Any valid proof (optional)',
    'Other'           : ' Any relevant document (optional)'
  };
  if (category && hints[category]) {
    hintText.textContent  = hints[category];
    hintBox.style.display = 'block';
  } else {
    hintBox.style.display = 'none';
  }
}

function updateFileLabel() {
  const fileInput = document.getElementById('l-proof');
  const label     = document.getElementById('file-label');
  if (fileInput.files.length > 0) {
    const file  = fileInput.files[0];
    const sizeMB= (file.size / (1024 * 1024)).toFixed(2);
    label.textContent = `✅ ${file.name} (${sizeMB} MB)`;
    label.style.color = '#00d4aa';
  } else {
    label.textContent = 'Click to attach proof document';
    label.style.color = 'var(--muted)';
  }
}

async function applyLeave() {
  const sid      = currentUser.student_id;
  const category = document.getElementById('l-category').value;
  const from     = document.getElementById('l-from').value;
  const to       = document.getElementById('l-to').value;
  const reason   = document.getElementById('l-reason').value.trim();
  const fileInput= document.getElementById('l-proof');

  if (!sid)     { showToast('❌ Session expired! Logout and login again.', 'error'); return; }
  if (!category){ showToast('❌ Select leave category!', 'error'); return; }
  if (!from || !to) { showToast('❌ Select dates!', 'error'); return; }
  if (!reason)  { showToast('❌ Enter reason!', 'error'); return; }
  if (category === 'Medical' && fileInput.files.length === 0) {
    showToast('❌ Medical leave requires proof document!', 'error'); return;
  }

  // use FormData to send text + file together
  const formData = new FormData();
  formData.append('student_id'    , sid);
  formData.append('leave_category', category);
  formData.append('from_date'     , from);
  formData.append('to_date'       , to);
  formData.append('reason'        , reason);
  if (fileInput.files.length > 0) {
    formData.append('proof', fileInput.files[0]);
  }

  try {
    // NO Content-Type header — browser sets it automatically for FormData
    const res  = await fetch(`${API}/leave`, { method: 'POST', body: formData });
    const data = await res.json();
    if (!res.ok) { showToast(data.message || '❌ Failed!', 'error'); return; }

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

    loadMyLeave();
  } catch { showToast('❌ Failed to submit leave', 'error'); }
}

// ═══════════════════════════════════════════
// CHANGE PASSWORD
// ═══════════════════════════════════════════
async function changePassword() {
  const oldPass     = document.getElementById('cp-old').value.trim();
  const newPass     = document.getElementById('cp-new').value.trim();
  const confirmPass = document.getElementById('cp-confirm').value.trim();

  if (!oldPass || !newPass || !confirmPass) {
    showToast('❌ All fields required!', 'error'); return;
  }
  if (newPass.length < 6) {
    showToast('❌ Min 6 characters!', 'error'); return;
  }
  if (newPass !== confirmPass) {
    showToast('❌ Passwords do not match!', 'error'); return;
  }
  if (oldPass === newPass) {
    showToast('❌ New cannot be same as old!', 'error'); return;
  }

  try {
    const res  = await fetch(`${API}/change-password`, {
      method : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body   : JSON.stringify({
        username    : currentUser.username,
        old_password: oldPass,
        new_password: newPass
      })
    });
    const data = await res.json();
    if (!res.ok) { showToast(data.message, 'error'); return; }

    showToast('✅ Password changed! Logging out...');
    document.getElementById('cp-old').value     = '';
    document.getElementById('cp-new').value     = '';
    document.getElementById('cp-confirm').value = '';

    setTimeout(() => {
      sessionStorage.removeItem('user');
      window.location.href = 'login.html';
    }, 2000);
  } catch { showToast('❌ Failed', 'error'); }
}

// ═══════════════════════════════════════════
// DROPDOWNS
// ═══════════════════════════════════════════
async function loadDepartmentsDropdown() {
  try {
    const depts = await (await fetch(`${API}/departments`)).json();
    const opts  = depts.map(d => `<option value="${d.id}">${d.name}</option>`).join('');
    ['f-dept', 'att-dept', 'sub-dept'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.innerHTML = '<option value="">Select Department</option>' + opts;
    });
  } catch {}
}

async function loadStudentsDropdown() {
  try {
    const students = await (await fetch(`${API}/students`)).json();
    const opts     = students.map(s =>
      `<option value="${s.id}">${s.name} (${s.roll_no})</option>`).join('');
    ['m-student', 'fee-student'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.innerHTML = '<option value="">Select Student</option>' + opts;
    });
  } catch {}
}

async function loadSubjectsDropdown() {
  try {
    const subjects = await (await fetch(`${API}/subjects`)).json();
    const opts     = subjects.map(s =>
      `<option value="${s.id}">${s.name} (${s.department_name})</option>`).join('');
    ['m-subject', 'view-marks-subject'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.innerHTML = '<option value="">Select Subject</option>' + opts;
    });
  } catch {}
}
