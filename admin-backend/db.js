import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbPath = path.join(__dirname, 'exam_portal.db');

console.log(`💾 Initializing SQLite database at: ${dbPath}`);
const db = new DatabaseSync(dbPath);

// Enable foreign keys
db.exec('PRAGMA foreign_keys = ON;');

// Create tables
db.exec(`
  CREATE TABLE IF NOT EXISTS students (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    student_code TEXT UNIQUE NOT NULL,
    full_name TEXT NOT NULL,
    class_name TEXT NOT NULL,
    email TEXT NOT NULL
  );
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS subjects (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    subject_code TEXT UNIQUE NOT NULL,
    subject_name TEXT NOT NULL,
    credits INTEGER NOT NULL
  );
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS exams (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    subject_id INTEGER NOT NULL,
    exam_date TEXT NOT NULL,
    exam_shift TEXT NOT NULL,
    room TEXT NOT NULL,
    FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE,
    UNIQUE(exam_date, exam_shift, room)
  );
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS scores (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    student_id INTEGER NOT NULL,
    subject_id INTEGER NOT NULL,
    score REAL NOT NULL CHECK(score >= 0 AND score <= 10),
    note TEXT,
    FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
    FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE,
    UNIQUE(student_id, subject_id)
  );
`);

// Function to seed initial data if database is empty
export function seedData() {
  // Check if students exist
  const studentCountQuery = db.prepare('SELECT COUNT(*) as count FROM students');
  const studentCount = studentCountQuery.get().count;

  if (studentCount === 0) {
    console.log('🌱 Seeding default data...');

    // Seed Students
    const insertStudent = db.prepare(`
      INSERT INTO students (student_code, full_name, class_name, email)
      VALUES (?, ?, ?, ?)
    `);
    const students = [
      ['SV001', 'Nguyen Van A', 'IT-01', 'nva@hutech.edu.vn'],
      ['SV002', 'Tran Thi B', 'IT-01', 'ttb@hutech.edu.vn'],
      ['SV003', 'Le Van C', 'IT-02', 'lvc@hutech.edu.vn'],
      ['SV004', 'Pham Thi D', 'IT-02', 'ptd@hutech.edu.vn'],
      ['SV005', 'Hoang Van E', 'IT-03', 'hve@hutech.edu.vn']
    ];
    for (const s of students) {
      insertStudent.run(s[0], s[1], s[2], s[3]);
    }

    // Seed Subjects
    const insertSubject = db.prepare(`
      INSERT INTO subjects (subject_code, subject_name, credits)
      VALUES (?, ?, ?)
    `);
    const subjects = [
      ['CS101', 'Lap trinh C/C++', 3],
      ['CS102', 'Cau truc du lieu va Giai thuat', 4],
      ['CS103', 'Co so du lieu', 3]
    ];
    for (const sub of subjects) {
      insertSubject.run(sub[0], sub[1], sub[2]);
    }

    // Get Subject IDs for references
    const subIds = db.prepare('SELECT id, subject_code FROM subjects').all();
    const subIdMap = {};
    subIds.forEach(row => {
      subIdMap[row.subject_code] = row.id;
    });

    // Seed Exams
    const insertExam = db.prepare(`
      INSERT INTO exams (subject_id, exam_date, exam_shift, room)
      VALUES (?, ?, ?, ?)
    `);
    const exams = [
      [subIdMap['CS101'], '2026-06-25', 'Sang', 'A-05.01'],
      [subIdMap['CS102'], '2026-06-26', 'Chieu', 'B-03.02'],
      [subIdMap['CS103'], '2026-06-27', 'Toi', 'C-02.04']
    ];
    for (const ex of exams) {
      insertExam.run(ex[0], ex[1], ex[2], ex[3]);
    }

    // Get Student IDs for references
    const studIds = db.prepare('SELECT id, student_code FROM students').all();
    const studIdMap = {};
    studIds.forEach(row => {
      studIdMap[row.student_code] = row.id;
    });

    // Seed Scores
    const insertScore = db.prepare(`
      INSERT INTO scores (student_id, subject_id, score, note)
      VALUES (?, ?, ?, ?)
    `);
    const scores = [
      [studIdMap['SV001'], subIdMap['CS101'], 8.5, 'Thi tot'],
      [studIdMap['SV001'], subIdMap['CS102'], 4.5, 'Can co gang'],
      [studIdMap['SV002'], subIdMap['CS101'], 9.0, 'Xuat sac'],
      [studIdMap['SV003'], subIdMap['CS103'], 7.0, ''],
      [studIdMap['SV004'], subIdMap['CS102'], 3.0, 'Thi lai']
    ];
    for (const sc of scores) {
      insertScore.run(sc[0], sc[1], sc[2], sc[3]);
    }

    console.log('🌱 Default data seeded successfully!');
  }
}

export default db;
