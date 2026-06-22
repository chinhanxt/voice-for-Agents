import express from 'express';
import cors from 'cors';
import db, { seedData } from './db.js';

const app = express();
const port = process.env.PORT || 3001; // Run admin backend on port 3001 to avoid conflicts

app.use(cors());
app.use(express.json());

// Seed data on start
seedData();

// Helper to check if a record exists
const exists = (table, id) => {
  try {
    const stmt = db.prepare(`SELECT 1 FROM ${table} WHERE id = ?`);
    return !!stmt.get(id);
  } catch (err) {
    return false;
  }
};

// ==========================================
// 1. STUDENTS API
// ==========================================
app.get('/api/students', (req, res) => {
  try {
    const stmt = db.prepare('SELECT * FROM students ORDER BY student_code ASC');
    const students = stmt.all();
    res.json(students);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/students/:id', (req, res) => {
  try {
    const stmt = db.prepare('SELECT * FROM students WHERE id = ?');
    const student = stmt.get(req.params.id);
    if (!student) return res.status(404).json({ error: 'Student not found' });
    res.json(student);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/students', (req, res) => {
  const { student_code, full_name, class_name, email } = req.body;
  if (!student_code || !full_name || !class_name || !email) {
    return res.status(400).json({ error: 'All fields (student_code, full_name, class_name, email) are required' });
  }
  try {
    // Check duplicate student_code
    const checkStmt = db.prepare('SELECT id FROM students WHERE student_code = ?');
    if (checkStmt.get(student_code)) {
      return res.status(400).json({ error: `Student code ${student_code} already exists` });
    }

    const stmt = db.prepare(`
      INSERT INTO students (student_code, full_name, class_name, email)
      VALUES (?, ?, ?, ?)
    `);
    const result = stmt.run(student_code.trim(), full_name.trim(), class_name.trim(), email.trim());
    res.status(201).json({ id: result.lastInsertRowid, student_code, full_name, class_name, email });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.put('/api/students/:id', (req, res) => {
  const { id } = req.params;
  try {
    const existingStmt = db.prepare('SELECT * FROM students WHERE id = ?');
    const existing = existingStmt.get(id);
    if (!existing) {
      return res.status(404).json({ error: 'Student not found' });
    }

    const student_code = req.body.student_code !== undefined ? req.body.student_code : existing.student_code;
    const full_name = req.body.full_name !== undefined ? req.body.full_name : existing.full_name;
    const class_name = req.body.class_name !== undefined ? req.body.class_name : existing.class_name;
    const email = req.body.email !== undefined ? req.body.email : existing.email;

    if (!student_code || !full_name || !class_name || !email) {
      return res.status(400).json({ error: 'Fields cannot be empty' });
    }

    // Check duplicate student_code for other students
    const checkStmt = db.prepare('SELECT id FROM students WHERE student_code = ? AND id != ?');
    if (checkStmt.get(student_code, id)) {
      return res.status(400).json({ error: `Student code ${student_code} is already used by another student` });
    }

    const stmt = db.prepare(`
      UPDATE students 
      SET student_code = ?, full_name = ?, class_name = ?, email = ?
      WHERE id = ?
    `);
    stmt.run(student_code.trim(), full_name.trim(), class_name.trim(), email.trim(), id);
    res.json({ id: Number(id), student_code, full_name, class_name, email });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.delete('/api/students/:id', (req, res) => {
  const { id } = req.params;
  try {
    if (!exists('students', id)) {
      return res.status(404).json({ error: 'Student not found' });
    }
    const stmt = db.prepare('DELETE FROM students WHERE id = ?');
    stmt.run(id);
    res.json({ message: 'Student deleted successfully', id: Number(id) });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ==========================================
// 2. SUBJECTS API
// ==========================================
app.get('/api/subjects', (req, res) => {
  try {
    const stmt = db.prepare('SELECT * FROM subjects ORDER BY subject_code ASC');
    const subjects = stmt.all();
    res.json(subjects);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/subjects/:id', (req, res) => {
  try {
    const stmt = db.prepare('SELECT * FROM subjects WHERE id = ?');
    const subject = stmt.get(req.params.id);
    if (!subject) return res.status(404).json({ error: 'Subject not found' });
    res.json(subject);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/subjects', (req, res) => {
  const { subject_code, subject_name, credits } = req.body;
  if (!subject_code || !subject_name || credits === undefined) {
    return res.status(400).json({ error: 'All fields (subject_code, subject_name, credits) are required' });
  }
  const creditsNum = Number(credits);
  if (isNaN(creditsNum) || creditsNum <= 0) {
    return res.status(400).json({ error: 'Credits must be a positive number' });
  }
  try {
    // Check duplicate subject_code
    const checkStmt = db.prepare('SELECT id FROM subjects WHERE subject_code = ?');
    if (checkStmt.get(subject_code)) {
      return res.status(400).json({ error: `Subject code ${subject_code} already exists` });
    }

    const stmt = db.prepare(`
      INSERT INTO subjects (subject_code, subject_name, credits)
      VALUES (?, ?, ?)
    `);
    const result = stmt.run(subject_code.trim(), subject_name.trim(), creditsNum);
    res.status(201).json({ id: result.lastInsertRowid, subject_code, subject_name, credits: creditsNum });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.put('/api/subjects/:id', (req, res) => {
  const { id } = req.params;
  try {
    const existingStmt = db.prepare('SELECT * FROM subjects WHERE id = ?');
    const existing = existingStmt.get(id);
    if (!existing) {
      return res.status(404).json({ error: 'Subject not found' });
    }

    const subject_code = req.body.subject_code !== undefined ? req.body.subject_code : existing.subject_code;
    const subject_name = req.body.subject_name !== undefined ? req.body.subject_name : existing.subject_name;
    const credits = req.body.credits !== undefined ? req.body.credits : existing.credits;

    if (!subject_code || !subject_name || credits === undefined) {
      return res.status(400).json({ error: 'Fields cannot be empty' });
    }
    const creditsNum = Number(credits);
    if (isNaN(creditsNum) || creditsNum <= 0) {
      return res.status(400).json({ error: 'Credits must be a positive number' });
    }

    // Check duplicate subject_code
    const checkStmt = db.prepare('SELECT id FROM subjects WHERE subject_code = ? AND id != ?');
    if (checkStmt.get(subject_code, id)) {
      return res.status(400).json({ error: `Subject code ${subject_code} is already used by another subject` });
    }

    const stmt = db.prepare(`
      UPDATE subjects 
      SET subject_code = ?, subject_name = ?, credits = ?
      WHERE id = ?
    `);
    stmt.run(subject_code.trim(), subject_name.trim(), creditsNum, id);
    res.json({ id: Number(id), subject_code, subject_name, credits: creditsNum });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.delete('/api/subjects/:id', (req, res) => {
  const { id } = req.params;
  try {
    if (!exists('subjects', id)) {
      return res.status(404).json({ error: 'Subject not found' });
    }
    const stmt = db.prepare('DELETE FROM subjects WHERE id = ?');
    stmt.run(id);
    res.json({ message: 'Subject deleted successfully', id: Number(id) });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ==========================================
// 3. EXAMS API (Exam Schedule)
// ==========================================
app.get('/api/exams', (req, res) => {
  try {
    const stmt = db.prepare(`
      SELECT exams.*, subjects.subject_name, subjects.subject_code 
      FROM exams 
      JOIN subjects ON exams.subject_id = subjects.id
      ORDER BY exams.exam_date ASC, exams.exam_shift ASC
    `);
    const exams = stmt.all();
    res.json(exams);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/exams/:id', (req, res) => {
  try {
    const stmt = db.prepare(`
      SELECT exams.*, subjects.subject_name, subjects.subject_code 
      FROM exams 
      JOIN subjects ON exams.subject_id = subjects.id
      WHERE exams.id = ?
    `);
    const exam = stmt.get(req.params.id);
    if (!exam) return res.status(404).json({ error: 'Exam not found' });
    res.json(exam);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/exams', (req, res) => {
  const { subject_id, exam_date, exam_shift, room } = req.body;
  if (!subject_id || !exam_date || !exam_shift || !room) {
    return res.status(400).json({ error: 'All fields (subject_id, exam_date, exam_shift, room) are required' });
  }

  // Validate shift value
  const validShifts = ['Sang', 'Chieu', 'Toi'];
  if (!validShifts.includes(exam_shift)) {
    return res.status(400).json({ error: 'exam_shift must be one of: Sang, Chieu, Toi' });
  }

  try {
    // Validate subject existence
    if (!exists('subjects', subject_id)) {
      return res.status(400).json({ error: 'Subject does not exist' });
    }

    // Validate no collision (same day, shift, room)
    const checkStmt = db.prepare(`
      SELECT id FROM exams 
      WHERE exam_date = ? AND exam_shift = ? AND room = ?
    `);
    if (checkStmt.get(exam_date, exam_shift, room)) {
      return res.status(400).json({ error: `Collision: Room ${room} is already booked for shift ${exam_shift} on ${exam_date}` });
    }

    const stmt = db.prepare(`
      INSERT INTO exams (subject_id, exam_date, exam_shift, room)
      VALUES (?, ?, ?, ?)
    `);
    const result = stmt.run(Number(subject_id), exam_date.trim(), exam_shift.trim(), room.trim());
    res.status(201).json({ id: result.lastInsertRowid, subject_id, exam_date, exam_shift, room });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.put('/api/exams/:id', (req, res) => {
  const { id } = req.params;

  try {
    const existingStmt = db.prepare(`SELECT * FROM exams WHERE id = ?`);
    const existing = existingStmt.get(id);
    if (!existing) {
      return res.status(404).json({ error: 'Exam not found' });
    }

    const subject_id = req.body.subject_id !== undefined ? req.body.subject_id : existing.subject_id;
    const exam_date = req.body.exam_date !== undefined ? req.body.exam_date : existing.exam_date;
    const exam_shift = req.body.exam_shift !== undefined ? req.body.exam_shift : existing.exam_shift;
    const room = req.body.room !== undefined ? req.body.room : existing.room;

    const validShifts = ['Sang', 'Chieu', 'Toi'];
    if (!validShifts.includes(exam_shift)) {
      return res.status(400).json({ error: 'exam_shift must be one of: Sang, Chieu, Toi' });
    }

    if (!exists('subjects', subject_id)) {
      return res.status(400).json({ error: 'Subject does not exist' });
    }

    // Validate no collision for other exams
    const checkStmt = db.prepare(`
      SELECT id FROM exams 
      WHERE exam_date = ? AND exam_shift = ? AND room = ? AND id != ?
    `);
    if (checkStmt.get(exam_date, exam_shift, room, id)) {
      return res.status(400).json({ error: `Collision: Room ${room} is already booked for shift ${exam_shift} on ${exam_date}` });
    }

    const stmt = db.prepare(`
      UPDATE exams 
      SET subject_id = ?, exam_date = ?, exam_shift = ?, room = ?
      WHERE id = ?
    `);
    stmt.run(Number(subject_id), exam_date.trim(), exam_shift.trim(), room.trim(), id);
    res.json({ id: Number(id), subject_id, exam_date, exam_shift, room });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.delete('/api/exams/:id', (req, res) => {
  const { id } = req.params;
  try {
    if (!exists('exams', id)) {
      return res.status(404).json({ error: 'Exam not found' });
    }
    const stmt = db.prepare('DELETE FROM exams WHERE id = ?');
    stmt.run(id);
    res.json({ message: 'Exam deleted successfully', id: Number(id) });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ==========================================
// 4. SCORES API
// ==========================================
app.get('/api/scores', (req, res) => {
  try {
    const { student_id, subject_id } = req.query;
    let query = `
      SELECT scores.*, 
             students.full_name as student_name, students.student_code, 
             subjects.subject_name, subjects.subject_code 
      FROM scores 
      JOIN students ON scores.student_id = students.id
      JOIN subjects ON scores.subject_id = subjects.id
    `;
    const params = [];

    if (student_id && subject_id) {
      query += ` WHERE scores.student_id = ? AND scores.subject_id = ?`;
      params.push(student_id, subject_id);
    } else if (student_id) {
      query += ` WHERE scores.student_id = ?`;
      params.push(student_id);
    } else if (subject_id) {
      query += ` WHERE scores.subject_id = ?`;
      params.push(subject_id);
    }

    query += ` ORDER BY students.student_code ASC, subjects.subject_code ASC`;

    const stmt = db.prepare(query);
    const scores = stmt.all(...params);
    res.json(scores);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/scores/:id', (req, res) => {
  try {
    const stmt = db.prepare(`
      SELECT scores.*, 
             students.full_name as student_name, students.student_code, 
             subjects.subject_name, subjects.subject_code 
      FROM scores 
      JOIN students ON scores.student_id = students.id
      JOIN subjects ON scores.subject_id = subjects.id
      WHERE scores.id = ?
    `);
    const score = stmt.get(req.params.id);
    if (!score) return res.status(404).json({ error: 'Score record not found' });
    res.json(score);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/scores', (req, res) => {
  const { student_id, subject_id, score, note } = req.body;
  if (student_id === undefined || subject_id === undefined || score === undefined) {
    return res.status(400).json({ error: 'All fields (student_id, subject_id, score) are required' });
  }

  const scoreNum = Number(score);
  if (isNaN(scoreNum) || scoreNum < 0 || scoreNum > 10) {
    return res.status(400).json({ error: 'Score must be a number between 0 and 10' });
  }

  try {
    if (!exists('students', student_id)) {
      return res.status(400).json({ error: 'Student does not exist' });
    }
    if (!exists('subjects', subject_id)) {
      return res.status(400).json({ error: 'Subject does not exist' });
    }

    // Check duplicate student + subject
    const checkStmt = db.prepare(`
      SELECT id FROM scores 
      WHERE student_id = ? AND subject_id = ?
    `);
    if (checkStmt.get(student_id, subject_id)) {
      return res.status(400).json({ error: 'This student already has a score for this subject. Use PUT to update.' });
    }

    const stmt = db.prepare(`
      INSERT INTO scores (student_id, subject_id, score, note)
      VALUES (?, ?, ?, ?)
    `);
    const result = stmt.run(Number(student_id), Number(subject_id), scoreNum, note ? note.trim() : '');
    res.status(201).json({ id: result.lastInsertRowid, student_id, subject_id, score: scoreNum, note });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.put('/api/scores/:id', (req, res) => {
  const { id } = req.params;

  try {
    const existingStmt = db.prepare(`SELECT * FROM scores WHERE id = ?`);
    const existing = existingStmt.get(id);
    if (!existing) {
      return res.status(404).json({ error: 'Score record not found' });
    }

    const student_id = req.body.student_id !== undefined ? req.body.student_id : existing.student_id;
    const subject_id = req.body.subject_id !== undefined ? req.body.subject_id : existing.subject_id;
    const score = req.body.score !== undefined ? req.body.score : existing.score;
    const note = req.body.note !== undefined ? (req.body.note !== null ? req.body.note : '') : existing.note;

    const scoreNum = Number(score);
    if (isNaN(scoreNum) || scoreNum < 0 || scoreNum > 10) {
      return res.status(400).json({ error: 'Score must be a number between 0 and 10' });
    }

    if (!exists('students', student_id)) {
      return res.status(400).json({ error: 'Student does not exist' });
    }
    if (!exists('subjects', subject_id)) {
      return res.status(400).json({ error: 'Subject does not exist' });
    }

    // Check duplicate student + subject for other records
    const checkStmt = db.prepare(`
      SELECT id FROM scores 
      WHERE student_id = ? AND subject_id = ? AND id != ?
    `);
    if (checkStmt.get(student_id, subject_id, id)) {
      return res.status(400).json({ error: 'Another record already exists for this student and subject' });
    }

    const stmt = db.prepare(`
      UPDATE scores 
      SET student_id = ?, subject_id = ?, score = ?, note = ?
      WHERE id = ?
    `);
    stmt.run(Number(student_id), Number(subject_id), scoreNum, typeof note === 'string' ? note.trim() : '', id);
    res.json({ id: Number(id), student_id, subject_id, score: scoreNum, note });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.delete('/api/scores/:id', (req, res) => {
  const { id } = req.params;
  try {
    if (!exists('scores', id)) {
      return res.status(404).json({ error: 'Score record not found' });
    }
    const stmt = db.prepare('DELETE FROM scores WHERE id = ?');
    stmt.run(id);
    res.json({ message: 'Score record deleted successfully', id: Number(id) });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ==========================================
// 5. DASHBOARD STATS API
// ==========================================
app.get('/api/dashboard', (req, res) => {
  try {
    const studentCount = db.prepare('SELECT COUNT(*) as count FROM students').get().count;
    const subjectCount = db.prepare('SELECT COUNT(*) as count FROM subjects').get().count;
    const examCount = db.prepare('SELECT COUNT(*) as count FROM exams').get().count;
    
    // Average score across all students and subjects
    const avgScoreResult = db.prepare('SELECT AVG(score) as avg FROM scores').get();
    const avgScore = avgScoreResult.avg !== null ? Number(avgScoreResult.avg.toFixed(2)) : 0;

    res.json({
      total_students: studentCount,
      total_subjects: subjectCount,
      total_exams: examCount,
      average_score: avgScore
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.listen(port, () => {
  console.log(`🚀 Admin Backend server running at http://localhost:${port}`);
});
