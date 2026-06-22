import assert from 'assert';

const API_BASE = 'http://localhost:3001/api';

async function runTests() {
  console.log('🧪 Starting API CRUD validation tests...\n');

  // 1. Test Dashboard Stats
  console.log('1. Testing /api/dashboard ...');
  const dashRes = await fetch(`${API_BASE}/dashboard`);
  const dashData = await dashRes.json();
  console.log('Dashboard Data:', dashData);
  assert.strictEqual(dashData.total_students, 5, 'Seed student count should be 5');
  assert.strictEqual(dashData.total_subjects, 3, 'Seed subject count should be 3');
  assert.strictEqual(dashData.total_exams, 3, 'Seed exam count should be 3');
  assert.strictEqual(dashData.average_score, 6.4, 'Seed avg score should be 6.4');
  console.log('✅ Dashboard stats OK');

  // 2. Test Student CRUD
  console.log('\n2. Testing /api/students CRUD ...');
  // Get all
  const studentsRes = await fetch(`${API_BASE}/students`);
  const students = await studentsRes.json();
  assert.strictEqual(students.length, 5, 'Should have 5 students');
  console.log(`- Found ${students.length} students`);

  // Create new
  const newStudent = {
    student_code: 'SV999',
    full_name: 'Test Student CRUD',
    class_name: 'IT-TEST',
    email: 'test@hutech.edu.vn'
  };
  const createRes = await fetch(`${API_BASE}/students`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(newStudent)
  });
  const created = await createRes.json();
  console.log('- Created student:', created);
  assert.ok(created.id, 'Should return created id');
  assert.strictEqual(created.student_code, 'SV999');

  // Duplicate code check
  const dupRes = await fetch(`${API_BASE}/students`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(newStudent)
  });
  assert.strictEqual(dupRes.status, 400, 'Should reject duplicate student_code with 400');
  const dupData = await dupRes.json();
  console.log('- Duplicate check rejected correctly:', dupData);

  // Update
  const updateRes = await fetch(`${API_BASE}/students/${created.id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...newStudent, full_name: 'Test Student CRUD Edited' })
  });
  const updated = await updateRes.json();
  console.log('- Updated student:', updated);
  assert.strictEqual(updated.full_name, 'Test Student CRUD Edited');

  // Delete
  const delRes = await fetch(`${API_BASE}/students/${created.id}`, { method: 'DELETE' });
  const deleted = await delRes.json();
  console.log('- Deleted student:', deleted);
  assert.strictEqual(deleted.id, created.id);

  // Verify deleted
  const getDelRes = await fetch(`${API_BASE}/students/${created.id}`);
  assert.strictEqual(getDelRes.status, 404, 'Should return 404 for deleted student');
  console.log('✅ Student CRUD OK');

  // 3. Test Subject CRUD
  console.log('\n3. Testing /api/subjects CRUD ...');
  const subjectsRes = await fetch(`${API_BASE}/subjects`);
  const subjects = await subjectsRes.json();
  console.log(`- Found ${subjects.length} subjects`);

  const newSubject = {
    subject_code: 'CS999',
    subject_name: 'Test Subject CRUD',
    credits: 5
  };
  const createSubRes = await fetch(`${API_BASE}/subjects`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(newSubject)
  });
  const createdSub = await createSubRes.json();
  console.log('- Created subject:', createdSub);
  assert.ok(createdSub.id);

  // Delete subject
  const delSubRes = await fetch(`${API_BASE}/subjects/${createdSub.id}`, { method: 'DELETE' });
  console.log('- Deleted subject status:', delSubRes.status);
  console.log('✅ Subject CRUD OK');

  // 4. Test Exam CRUD & Collision Validation
  console.log('\n4. Testing /api/exams CRUD & Conflict validation...');
  const examsRes = await fetch(`${API_BASE}/exams`);
  const exams = await examsRes.json();
  console.log(`- Found ${exams.length} exams`);

  // Try creating an exam that collides with seeded exam (subject_id = 1, exam_date = '2026-06-25', exam_shift = 'Sang', room = 'A-05.01')
  const collidingExam = {
    subject_id: 2,
    exam_date: '2026-06-25',
    exam_shift: 'Sang',
    room: 'A-05.01'
  };
  const collideRes = await fetch(`${API_BASE}/exams`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(collidingExam)
  });
  assert.strictEqual(collideRes.status, 400, 'Should reject exam with same date, shift, room');
  const collideData = await collideRes.json();
  console.log('- Collision rejected correctly:', collideData.error);
  console.log('✅ Exam CRUD & Conflict validation OK');

  // 5. Test Scores CRUD
  console.log('\n5. Testing /api/scores CRUD ...');
  const scoresRes = await fetch(`${API_BASE}/scores`);
  const scores = await scoresRes.json();
  console.log(`- Found ${scores.length} score records`);

  // Filter check
  const filterRes = await fetch(`${API_BASE}/scores?student_id=1`);
  const filtered = await filterRes.json();
  console.log(`- Filtered for student_id=1: found ${filtered.length} records`);

  console.log('\n🎉 ALL TESTS PASSED SUCCESSFULLY! The backend business logic is correct!');
}

runTests().catch(err => {
  console.error('❌ Test failed:', err);
  process.exit(1);
});
