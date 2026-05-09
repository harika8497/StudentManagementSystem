// ─────────────────────────────────────────
// server.js — Main Backend Server
// All API routes for the SMS project
// Run: node server.js
// ─────────────────────────────────────────

const express    = require('express');
const cors       = require('cors');
const bodyParser = require('body-parser');
const db         = require('./db');
const multer     = require('multer');  // ← NEW: handles file uploads
const path       = require('path');    // ← NEW: handles file paths
const fs         = require('fs');
const bcrypt = require('bcryptjs');     // ← NEW: handles folder creation

const app  = express();
const PORT = 3000;

app.use(cors());
app.use(bodyParser.json());
app.use(express.static('public'));           // serves frontend files
app.use('/uploads', express.static('uploads')); // ← NEW: serves uploaded files

// ═══════════════════════════════════════════
// MULTER SETUP — File Upload Configuration
// Saves uploaded proof documents to /uploads
// Accepts PDF and images only
// ═══════════════════════════════════════════

// create uploads folder if it doesn't exist
if (!fs.existsSync('./uploads')) fs.mkdirSync('./uploads');

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, './uploads'); // save files in uploads folder
  },
  filename: (req, file, cb) => {
    // rename file: timestamp_originalname
    // example: 1712345678_certificate.pdf
    const uniqueName = Date.now() + '_' + file.originalname.replace(/\s+/g, '_');
    cb(null, uniqueName);
  }
});

// only allow PDF and image files
const fileFilter = (req, file, cb) => {
  const allowed = ['.pdf', '.jpg', '.jpeg', '.png'];
  const ext     = path.extname(file.originalname).toLowerCase();
  if (allowed.includes(ext)) cb(null, true);
  else cb(new Error('Only PDF, JPG, PNG files allowed!'), false);
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 } // max 5MB
});

// ═══════════════════════════════════════════
// AUTH ROUTES
// ═══════════════════════════════════════════

// POST /login — login for all 3 roles
 
app.post('/login', (req, res) => {
  const { username, password } = req.body;

  // check fields exist
  if (!username || !password) {
    return res.status(400).json({ message: '❌ Enter username and password!' });
  }

  // search by username ONLY — not password
  db.query(
    'SELECT * FROM users WHERE username = ?',
    [username],
    (err, result) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }

      // user not found
      if (result.length === 0) {
        return res.status(401).json({ message: '❌ Invalid username or password' });
      }

      const user = result[0];

      // compare entered password with hashed password in DB
      bcrypt.compare(password, user.password, (err2, isMatch) => {
        if (err2) {
          return res.status(500).json({ error: err2.message });
        }

        // wrong password
        if (!isMatch) {
          return res.status(401).json({ message: '❌ Invalid username or password' });
        }

        // if student role → get their student table id
        if (user.role === 'student') {
          db.query(
            'SELECT id FROM students WHERE user_id = ?',
            [user.id],
            (err3, stuResult) => {
              if (err3) {
                return res.status(500).json({ error: err3.message });
              }
              return res.json({
                message    : '✅ Login successful!',
                id         : user.id,
                username   : user.username,
                role       : user.role,
                student_id : stuResult[0] ? stuResult[0].id : null
              });
            }
          );
        } else {
          // admin or faculty
          return res.json({
            message    : '✅ Login successful!',
            id         : user.id,
            username   : user.username,
            role       : user.role,
            student_id : null
          });
        }
      });
    }
  );
});


// ═══════════════════════════════════════════
// DASHBOARD STATS
// ═══════════════════════════════════════════

// GET /stats — dashboard numbers
app.get('/stats', (req, res) => {
  const sql = `
    SELECT
      (SELECT COUNT(*) FROM students) AS total_students,
      (SELECT COUNT(*) FROM students WHERE status = 'Active') AS active_students,
      (SELECT COUNT(*) FROM departments) AS total_departments,
      (SELECT COUNT(*) FROM users WHERE role = 'faculty') AS total_faculty
  `;
  db.query(sql, (err, result) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(result[0]);
  });
});

// ═══════════════════════════════════════════
// STUDENT ROUTES
// ═══════════════════════════════════════════

// GET /students — fetch all students
app.get('/students', (req, res) => {
  const sql = `
    SELECT s.*, d.name AS department_name
    FROM students s
    LEFT JOIN departments d ON s.department_id = d.id
    ORDER BY s.created_at DESC
  `;
  db.query(sql, (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(results);
  });
});

// GET /students/:id — fetch single student
app.get('/students/:id', (req, res) => {
  const sql = `
    SELECT s.*, d.name AS department_name
    FROM students s
    LEFT JOIN departments d ON s.department_id = d.id
    WHERE s.id = ?
  `;
  db.query(sql, [req.params.id], (err, result) => {
    if (err) return res.status(500).json({ error: err.message });
    if (result.length === 0) return res.status(404).json({ message: 'Student not found' });
    res.json(result[0]);
  });
});

// POST /students — add new student (Admin only)
app.post('/students', (req, res) => {
  const { name, roll_no, department_id, email, phone, status } = req.body;
  // first create a user account for the student
  const username = roll_no.toLowerCase();
  const password = roll_no.toLowerCase(); // default password = roll number
  const userSql  = 'INSERT INTO users (username, password, role) VALUES (?, ?, "student")';
  db.query(userSql, [username, password], (err, userResult) => {
    if (err) return res.status(500).json({ error: err.message });
    const user_id     = userResult.insertId;
    const studentSql  = 'INSERT INTO students (user_id, name, roll_no, department_id, email, phone, status) VALUES (?, ?, ?, ?, ?, ?, ?)';
    db.query(studentSql, [user_id, name, roll_no, department_id, email, phone, status || 'Active'], (err2, result) => {
      if (err2) return res.status(500).json({ error: err2.message });
      res.json({ message: '✅ Student added successfully!', id: result.insertId });
    });
  });
});

// PUT /students/:id — update student (Admin only)
app.put('/students/:id', (req, res) => {
  const { name, roll_no, department_id, email, phone, status } = req.body;
  const sql = 'UPDATE students SET name=?, roll_no=?, department_id=?, email=?, phone=?, status=? WHERE id=?';
  db.query(sql, [name, roll_no, department_id, email, phone, status, req.params.id], (err) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ message: '✅ Student updated successfully!' });
  });
});

// DELETE /students/:id — delete student (Admin only)
app.delete('/students/:id', (req, res) => {
  const sql = 'DELETE FROM students WHERE id = ?';
  db.query(sql, [req.params.id], (err) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ message: '✅ Student deleted successfully!' });
  });
});

// GET /search — search students
app.get('/search', (req, res) => {
  const { q } = req.query;
  const sql    = `
    SELECT s.*, d.name AS department_name
    FROM students s
    LEFT JOIN departments d ON s.department_id = d.id
    WHERE s.name LIKE ? OR s.roll_no LIKE ? OR d.name LIKE ?
  `;
  const search = `%${q}%`;
  db.query(sql, [search, search, search], (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(results);
  });
});

// ═══════════════════════════════════════════
// DEPARTMENT ROUTES
// ═══════════════════════════════════════════

// GET /departments — fetch all departments
app.get('/departments', (req, res) => {
  db.query('SELECT * FROM departments ORDER BY name', (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(results);
  });
});

// POST /departments — add department (Admin only)
app.post('/departments', (req, res) => {
  const { name, hod } = req.body;
  db.query('INSERT INTO departments (name, hod) VALUES (?, ?)', [name, hod], (err, result) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ message: '✅ Department added!', id: result.insertId });
  });
});

// PUT /departments/:id — update department
app.put('/departments/:id', (req, res) => {
  const { name, hod } = req.body;
  db.query('UPDATE departments SET name=?, hod=? WHERE id=?', [name, hod, req.params.id], (err) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ message: '✅ Department updated!' });
  });
});

// DELETE /departments/:id — delete department
app.delete('/departments/:id', (req, res) => {
  db.query('DELETE FROM departments WHERE id = ?', [req.params.id], (err) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ message: '✅ Department deleted!' });
  });
});

// ═══════════════════════════════════════════
// SUBJECT ROUTES
// ═══════════════════════════════════════════

// GET /subjects — fetch all subjects
app.get('/subjects', (req, res) => {
  const sql = `
    SELECT s.*, d.name AS department_name
    FROM subjects s
    LEFT JOIN departments d ON s.department_id = d.id
  `;
  db.query(sql, (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(results);
  });
});

// POST /subjects — add subject
app.post('/subjects', (req, res) => {
  const { name, department_id, credits } = req.body;
  db.query('INSERT INTO subjects (name, department_id, credits) VALUES (?, ?, ?)', [name, department_id, credits || 3], (err, result) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ message: '✅ Subject added!', id: result.insertId });
  });
});

// ═══════════════════════════════════════════
// ATTENDANCE ROUTES
// ═══════════════════════════════════════════

// GET /attendance — fetch attendance by date and department
app.get('/attendance', (req, res) => {
  const { date, department_id } = req.query;
  const sql = `
    SELECT s.id AS student_id, s.name, s.roll_no,
           IFNULL(a.status, 'Not Marked') AS status
    FROM students s
    LEFT JOIN attendance a ON s.id = a.student_id AND a.date = ?
    WHERE s.department_id = ?
    ORDER BY s.roll_no
  `;
  db.query(sql, [date, department_id], (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(results);
  });
});

// POST /attendance — mark attendance for a day
app.post('/attendance', (req, res) => {
  const { records, marked_by } = req.body;
  // records = [{ student_id, date, status }, ...]
  // delete existing for that date and reinsert
  if (!records || records.length === 0) return res.json({ message: 'No records' });
  const date     = records[0].date;
  const dept_sql = 'SELECT department_id FROM students WHERE id = ?';
  // delete old attendance for this date for these students
  const ids      = records.map(r => r.student_id);
  const delSql   = `DELETE FROM attendance WHERE date = ? AND student_id IN (${ids.map(() => '?').join(',')})`;
  db.query(delSql, [date, ...ids], (err) => {
    if (err) return res.status(500).json({ error: err.message });
    const values = records.map(r => [r.student_id, r.date, r.status, marked_by]);
    db.query('INSERT INTO attendance (student_id, date, status, marked_by) VALUES ?', [values], (err2) => {
      if (err2) return res.status(500).json({ error: err2.message });
      res.json({ message: '✅ Attendance marked successfully!' });
    });
  });
});

// GET /attendance/student/:id — get attendance for a student
app.get('/attendance/student/:id', (req, res) => {
  const sql = `
    SELECT date, status
    FROM attendance
    WHERE student_id = ?
    ORDER BY date DESC
  `;
  db.query(sql, [req.params.id], (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    // calculate both percentages
    const total    = results.length;
    const present  = results.filter(r => r.status === 'Present').length;
    const absent   = results.filter(r => r.status === 'Absent').length;
    const leave    = results.filter(r => r.status === 'Leave').length;
    const pct      = total ? ((present / total) * 100).toFixed(1) : 0;
    const pctLeave = total ? (((present + leave) / total) * 100).toFixed(1) : 0;
    res.json({ records: results, total, present, absent, leave, percentage: pct, percentageWithLeave: pctLeave });
  });
});

// ═══════════════════════════════════════════
// LEAVE REQUEST ROUTES (UPDATED with file upload)
// ═══════════════════════════════════════════

// GET /leave — get all leave requests (Admin/Faculty)
app.get('/leave', (req, res) => {
  const sql = `
    SELECT lr.*, s.name AS student_name, s.roll_no
    FROM leave_requests lr
    JOIN students s ON lr.student_id = s.id
    ORDER BY lr.applied_on DESC
  `;
  db.query(sql, (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(results);
  });
});

// GET /leave/student/:id — get leave requests for a student
app.get('/leave/student/:id', (req, res) => {
  db.query('SELECT * FROM leave_requests WHERE student_id = ? ORDER BY applied_on DESC',
    [req.params.id], (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(results);
  });
});

// POST /leave — student applies for leave WITH file upload
// upload.single('proof') means accept ONE file with field name 'proof'
app.post('/leave', upload.single('proof'), (req, res) => {
  const { student_id, from_date, to_date, reason, leave_category } = req.body;

  // if file was uploaded → save its filename, else null
  const proof_document = req.file ? req.file.filename : null;

  // Medical leave MUST have proof document
  if (leave_category === 'Medical' && !proof_document) {
    return res.status(400).json({ message: '❌ Medical leave requires proof document!' });
  }

  db.query(
    'INSERT INTO leave_requests (student_id, from_date, to_date, reason, leave_category, proof_document) VALUES (?,?,?,?,?,?)',
    [student_id, from_date, to_date, reason, leave_category || 'Other', proof_document],
    (err, result) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ message: '✅ Leave request submitted!', id: result.insertId });
    }
  );
});

// PUT /leave/:id — approve or reject leave
app.put('/leave/:id', (req, res) => {
  const { status, approved_by } = req.body;
  db.query('UPDATE leave_requests SET status=?, approved_by=? WHERE id=?',
    [status, approved_by, req.params.id], (err) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ message: `✅ Leave ${status}!` });
  });
});

// GET /leave/proof/:filename — view uploaded proof document
// Faculty clicks "View Proof" → this serves the file
app.get('/leave/proof/:filename', (req, res) => {
  const filePath = path.join(__dirname, 'uploads', req.params.filename);
  if (fs.existsSync(filePath)) {
    res.sendFile(filePath); // opens the file in browser
  } else {
    res.status(404).json({ message: 'File not found' });
  }
});

// ═══════════════════════════════════════════
// MARKS ROUTES
// ═══════════════════════════════════════════

// GET /marks/subject/:id — get all students marks for a subject
app.get('/marks/subject/:id', (req, res) => {
  const sql = `
    SELECT m.*, s.name AS student_name, s.roll_no,
           sub.name AS subject_name, sub.credits
    FROM marks m
    JOIN students s ON m.student_id = s.id
    JOIN subjects sub ON m.subject_id = sub.id
    WHERE m.subject_id = ?
    ORDER BY s.roll_no
  `;
  db.query(sql, [req.params.id], (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(results);
  });
});

// GET /marks/student/:id — get all marks for a student (with GPA)
app.get('/marks/student/:id', (req, res) => {
  const sql = `
    SELECT m.*, sub.name AS subject_name, sub.credits
    FROM marks m
    JOIN subjects sub ON m.subject_id = sub.id
    WHERE m.student_id = ?
  `;
  db.query(sql, [req.params.id], (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    // calculate GPA
    let totalPoints  = 0;
    let totalCredits = 0;
    results.forEach(r => {
      totalCredits += r.credits;
      totalPoints  += r.credits * gradePoint(r.total);
    });
    const gpa = totalCredits ? (totalPoints / totalCredits).toFixed(2) : '0.00';
    res.json({ marks: results, gpa });
  });
});

// POST /marks — enter marks (Admin/Faculty)
app.post('/marks', (req, res) => {
  const { student_id, subject_id, internal, external, entered_by } = req.body;
  const total = parseInt(internal) + parseInt(external);
  const grade = calcGrade(total);
  // check if marks already exist
  db.query('SELECT id FROM marks WHERE student_id=? AND subject_id=?', [student_id, subject_id], (err, existing) => {
    if (err) return res.status(500).json({ error: err.message });
    if (existing.length > 0) {
      // update existing
      db.query('UPDATE marks SET internal=?, external=?, total=?, grade=?, entered_by=? WHERE student_id=? AND subject_id=?',
        [internal, external, total, grade, entered_by, student_id, subject_id], (err2) => {
        if (err2) return res.status(500).json({ error: err2.message });
        res.json({ message: '✅ Marks updated!' });
      });
    } else {
      // insert new
      db.query('INSERT INTO marks (student_id, subject_id, internal, external, total, grade, entered_by) VALUES (?,?,?,?,?,?,?)',
        [student_id, subject_id, internal, external, total, grade, entered_by], (err2, result) => {
        if (err2) return res.status(500).json({ error: err2.message });
        res.json({ message: '✅ Marks entered!', id: result.insertId });
      });
    }
  });
});

// ═══════════════════════════════════════════
// FEES ROUTES
// ═══════════════════════════════════════════

// GET /fees — get all fees (Admin)
app.get('/fees', (req, res) => {
  const sql = `
    SELECT f.*, s.name AS student_name, s.roll_no, d.name AS department_name
    FROM fees f
    JOIN students s ON f.student_id = s.id
    LEFT JOIN departments d ON s.department_id = d.id
    ORDER BY f.status
  `;
  db.query(sql, (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(results);
  });
});

// GET /fees/student/:id — get fee for a student
app.get('/fees/student/:id', (req, res) => {
  db.query('SELECT * FROM fees WHERE student_id = ?', [req.params.id], (err, result) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(result[0] || null);
  });
});

// POST /fees — add fee record (Admin)
app.post('/fees', (req, res) => {
  const { student_id, total_amount, paid_amount, due_date } = req.body;
  const paid   = parseFloat(paid_amount) || 0;
  const total  = parseFloat(total_amount);
  const status = paid >= total ? 'Paid' : paid > 0 ? 'Partial' : 'Unpaid';
  db.query('INSERT INTO fees (student_id, total_amount, paid_amount, due_date, status) VALUES (?,?,?,?,?)',
    [student_id, total, paid, due_date, status], (err, result) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ message: '✅ Fee record added!', id: result.insertId });
  });
});

// PUT /fees/:id — update fee payment (Admin)
app.put('/fees/:id', (req, res) => {
  const { paid_amount, total_amount, due_date } = req.body;
  const paid   = parseFloat(paid_amount) || 0;
  const total  = parseFloat(total_amount);
  const status = paid >= total ? 'Paid' : paid > 0 ? 'Partial' : 'Unpaid';
  db.query('UPDATE fees SET paid_amount=?, total_amount=?, due_date=?, status=? WHERE id=?',
    [paid, total, due_date, status, req.params.id], (err) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ message: '✅ Fee updated!' });
  });
});

// ═══════════════════════════════════════════
// HELPER FUNCTIONS
// ═══════════════════════════════════════════

// calculates grade based on total marks out of 100
function calcGrade(total) {
  if (total >= 90) return 'O';
  if (total >= 80) return 'A+';
  if (total >= 70) return 'A';
  if (total >= 60) return 'B+';
  if (total >= 50) return 'B';
  return 'F';
}

// returns grade point for GPA calculation
function gradePoint(total) {
  if (total >= 90) return 10;
  if (total >= 80) return 9;
  if (total >= 70) return 8;
  if (total >= 60) return 7;
  if (total >= 50) return 6;
  return 0;
}

// ═══════════════════════════════════════════
app.listen(PORT, () => {
  console.log(`🚀 Server running at http://localhost:${PORT}`);
  console.log(`📂 Open http://localhost:${PORT}/login.html in your browser`);
});
