import { useState, useEffect } from 'react';

const API_BASE = 'http://localhost:3001/api';

interface Student {
  id: number;
  student_code: string;
  full_name: string;
  class_name: string;
  email: string;
}

interface Subject {
  id: number;
  subject_code: string;
  subject_name: string;
  credits: number;
}

interface Exam {
  id: number;
  subject_id: number;
  subject_name?: string;
  subject_code?: string;
  exam_date: string;
  exam_shift: 'Sang' | 'Chieu' | 'Toi';
  room: string;
}

interface Score {
  id: number;
  student_id: number;
  student_name?: string;
  student_code?: string;
  subject_id: number;
  subject_name?: string;
  subject_code?: string;
  score: number;
  note: string;
}

interface DashboardStats {
  total_students: number;
  total_subjects: number;
  total_exams: number;
  average_score: number;
}

export default function AdminPortal() {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'students' | 'subjects' | 'exams' | 'scores'>('dashboard');
  
  // Data States
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);
  const [scores, setScores] = useState<Score[]>([]);
  
  // Loading & Error States
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Search & Filter States
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStudentId, setFilterStudentId] = useState<string>('');
  const [filterSubjectId, setFilterSubjectId] = useState<string>('');

  // Modal State
  const [showModal, setShowModal] = useState(false);
  const [modalType, setModalType] = useState<'student' | 'subject' | 'exam' | 'score'>('student');
  const [editId, setEditId] = useState<number | null>(null);

  // Form Field States
  const [studentForm, setStudentForm] = useState({ student_code: '', full_name: '', class_name: '', email: '' });
  const [subjectForm, setSubjectForm] = useState({ subject_code: '', subject_name: '', credits: 3 });
  const [examForm, setExamForm] = useState({ subject_id: '', exam_date: '', exam_shift: 'Sang' as const, room: '' });
  const [scoreForm, setScoreForm] = useState({ student_id: '', subject_id: '', score: '', note: '' });

  // Clear success/error message after 4s
  useEffect(() => {
    if (successMsg) {
      const t = setTimeout(() => setSuccessMsg(null), 4000);
      return () => clearTimeout(t);
    }
  }, [successMsg]);

  useEffect(() => {
    if (error) {
      const t = setTimeout(() => setError(null), 6000);
      return () => clearTimeout(t);
    }
  }, [error]);

  // Fetch functions
  const fetchStats = async () => {
    try {
      const res = await fetch(`${API_BASE}/dashboard`);
      if (res.ok) setStats(await res.json());
    } catch (e) {
      console.error(e);
    }
  };

  const fetchStudents = async () => {
    try {
      const res = await fetch(`${API_BASE}/students`);
      if (res.ok) setStudents(await res.json());
    } catch (e) {
      console.error(e);
    }
  };

  const fetchSubjects = async () => {
    try {
      const res = await fetch(`${API_BASE}/subjects`);
      if (res.ok) setSubjects(await res.json());
    } catch (e) {
      console.error(e);
    }
  };

  const fetchExams = async () => {
    try {
      const res = await fetch(`${API_BASE}/exams`);
      if (res.ok) setExams(await res.json());
    } catch (e) {
      console.error(e);
    }
  };

  const fetchScores = async () => {
    try {
      const queryParams = new URLSearchParams();
      if (filterStudentId) queryParams.append('student_id', filterStudentId);
      if (filterSubjectId) queryParams.append('subject_id', filterSubjectId);
      
      const res = await fetch(`${API_BASE}/scores?${queryParams.toString()}`);
      if (res.ok) setScores(await res.json());
    } catch (e) {
      console.error(e);
    }
  };

  // Fetch all dependencies when loading/switching tabs
  const loadAllData = async () => {
    setLoading(true);
    await Promise.all([
      fetchStats(),
      fetchStudents(),
      fetchSubjects(),
      fetchExams(),
      fetchScores()
    ]);
    setLoading(false);
  };

  useEffect(() => {
    loadAllData();
  }, [filterStudentId, filterSubjectId]);

  useEffect(() => {
    const handleDatabaseUpdate = () => {
      loadAllData();
    };
    window.addEventListener('database-updated', handleDatabaseUpdate);
    return () => {
      window.removeEventListener('database-updated', handleDatabaseUpdate);
    };
  }, [filterStudentId, filterSubjectId]);

  // ==========================================
  // FORM HANDLERS
  // ==========================================
  const handleOpenAddModal = (type: typeof modalType) => {
    setModalType(type);
    setEditId(null);
    setError(null);
    
    // Reset forms
    if (type === 'student') setStudentForm({ student_code: '', full_name: '', class_name: '', email: '' });
    if (type === 'subject') setSubjectForm({ subject_code: '', subject_name: '', credits: 3 });
    if (type === 'exam') setExamForm({ subject_id: subjects[0]?.id.toString() || '', exam_date: '', exam_shift: 'Sang', room: '' });
    if (type === 'score') setScoreForm({ student_id: students[0]?.id.toString() || '', subject_id: subjects[0]?.id.toString() || '', score: '', note: '' });
    
    setShowModal(true);
  };

  const handleOpenEditModal = (type: typeof modalType, item: any) => {
    setModalType(type);
    setEditId(item.id);
    setError(null);

    if (type === 'student') {
      setStudentForm({
        student_code: item.student_code,
        full_name: item.full_name,
        class_name: item.class_name,
        email: item.email
      });
    } else if (type === 'subject') {
      setSubjectForm({
        subject_code: item.subject_code,
        subject_name: item.subject_name,
        credits: item.credits
      });
    } else if (type === 'exam') {
      setExamForm({
        subject_id: item.subject_id.toString(),
        exam_date: item.exam_date,
        exam_shift: item.exam_shift,
        room: item.room
      });
    } else if (type === 'score') {
      setScoreForm({
        student_id: item.student_id.toString(),
        subject_id: item.subject_id.toString(),
        score: item.score.toString(),
        note: item.note || ''
      });
    }
    
    setShowModal(true);
  };

  const handleDelete = async (type: typeof modalType, id: number) => {
    if (!window.confirm('Bạn có chắc chắn muốn xóa mục này không?')) return;
    
    try {
      const res = await fetch(`${API_BASE}/${type}s/${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (res.ok) {
        setSuccessMsg('Xóa thành công!');
        loadAllData();
      } else {
        setError(data.error || 'Có lỗi xảy ra khi xóa');
      }
    } catch (e: any) {
      setError(e.message || 'Lỗi kết nối server');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    let body = {};
    let url = `${API_BASE}/${modalType}s`;
    let method = 'POST';

    if (editId) {
      url += `/${editId}`;
      method = 'PUT';
    }

    if (modalType === 'student') {
      if (!studentForm.student_code || !studentForm.full_name || !studentForm.class_name || !studentForm.email) {
        setError('Vui lòng nhập đầy đủ thông tin sinh viên');
        return;
      }
      body = studentForm;
    } else if (modalType === 'subject') {
      if (!subjectForm.subject_code || !subjectForm.subject_name || subjectForm.credits <= 0) {
        setError('Thông tin môn học không hợp lệ');
        return;
      }
      body = subjectForm;
    } else if (modalType === 'exam') {
      if (!examForm.subject_id || !examForm.exam_date || !examForm.exam_shift || !examForm.room) {
        setError('Vui lòng nhập đầy đủ thông tin lịch thi');
        return;
      }
      body = examForm;
    } else if (modalType === 'score') {
      const scoreVal = parseFloat(scoreForm.score);
      if (!scoreForm.student_id || !scoreForm.subject_id || isNaN(scoreVal) || scoreVal < 0 || scoreVal > 10) {
        setError('Điểm số phải là số từ 0 đến 10');
        return;
      }
      body = {
        student_id: Number(scoreForm.student_id),
        subject_id: Number(scoreForm.subject_id),
        score: scoreVal,
        note: scoreForm.note
      };
    }

    try {
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      
      const data = await res.json();
      
      if (res.ok) {
        setSuccessMsg(editId ? 'Cập nhật thành công!' : 'Thêm mới thành công!');
        setShowModal(false);
        loadAllData();
      } else {
        setError(data.error || 'Có lỗi xảy ra');
      }
    } catch (e: any) {
      setError(e.message || 'Lỗi kết nối server');
    }
  };

  // Filter lists based on search
  const filteredStudents = students.filter(s => 
    s.full_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    s.student_code.toLowerCase().includes(searchTerm.toLowerCase()) ||
    s.class_name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const filteredSubjects = subjects.filter(sub => 
    sub.subject_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    sub.subject_code.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const filteredExams = exams.filter(ex => 
    ex.subject_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    ex.room.toLowerCase().includes(searchTerm.toLowerCase()) ||
    ex.exam_shift.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const filteredScores = scores.filter(sc => 
    sc.student_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    sc.student_code?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    sc.subject_name?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-transparent text-slate-800 flex flex-col justify-between p-6 select-none font-sans">
      
      {/* TOP HEADER */}
      <header className="w-full flex justify-between items-center border border-slate-350 bg-white rounded-xl p-4 mb-6 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-lg bg-sky-600 text-white shadow-sm border border-sky-700">
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-6 h-6">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4.26 10.147a60.438 60.438 0 0 0-.491 6.347A48.62 48.62 0 0 1 12 20.904a48.62 48.62 0 0 1 8.232-4.41 60.46 60.46 0 0 0-.491-6.347m-15.482 0a50.57 50.57 0 0 0-2.658-.813A59.906 59.906 0 0 1 12 3.493a59.902 59.902 0 0 1 10.399 5.84c-.896.248-1.783.52-2.658.814m-15.482 0A50.697 50.697 0 0 1 12 13.489a50.702 50.702 0 0 1 7.74-3.342M12 2.25V4.5m0 11.25V21" />
            </svg>
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-slate-800 border border-slate-200 px-3 py-0.5 rounded bg-slate-50 w-fit">
              Exam Administration Portal
            </h1>
            <div className="text-xs text-sky-700 font-mono border border-sky-200 px-2 py-0.5 rounded bg-sky-50 inline-block mt-1 font-bold">
              EXAM MANAGEMENT SERVICE v1.0
            </div>
          </div>
        </div>
        <div>
          <a
            href="/"
            className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-350 hover:border-slate-400 text-xs font-mono font-bold text-slate-700 shadow-sm transition-all"
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4 text-sky-600">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 18.75a6 6 0 0 0 6-6v-1.5m-6 7.5a6 6 0 0 1-6-6v-1.5m-3 7.5h18" />
            </svg>
            <span className="border-b border-dashed border-slate-400 pb-0.5">BACK TO VOICE CHAT</span>
          </a>
        </div>
      </header>

      {/* NOTIFICATIONS */}
      {successMsg && (
        <div className="fixed top-6 right-6 z-50 flex items-center gap-3 px-4 py-3 rounded-lg bg-sky-50 border-2 border-sky-400 text-sky-700 text-sm shadow-xl font-bold animate-slide-in">
          <div className="w-2.5 h-2.5 rounded-full bg-sky-500 animate-ping border border-sky-600" />
          <span className="border border-sky-200 bg-white px-2 py-0.5 rounded">{successMsg}</span>
        </div>
      )}
      {error && (
        <div className="fixed top-6 right-6 z-50 flex items-center gap-3 px-4 py-3 rounded-lg bg-rose-50 border-2 border-rose-400 text-rose-700 text-sm shadow-xl font-bold animate-slide-in">
          <div className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-ping border border-rose-600" />
          <span className="border border-rose-200 bg-white px-2 py-0.5 rounded">{error}</span>
        </div>
      )}

      {/* CORE CONTAINER */}
      <div className="flex-1 flex flex-col md:flex-row gap-6">
        
        {/* SIDEBAR TABS */}
        <aside className="w-full md:w-64 shrink-0 flex flex-col gap-2.5">
          {[
            { id: 'dashboard', label: 'Dashboard', icon: (
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5">
                <path strokeLinecap="round" strokeLinejoin="round" d="m2.25 12 8.954-8.955c.44-.439 1.152-.439 1.591 0L21.75 12M4.5 9.75v10.125c0 .621.504 1.125 1.125 1.125H9.75v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21h4.125c.621 0 1.125-.504 1.125-1.125V9.75M8.25 21h8.25" />
              </svg>
            )},
            { id: 'students', label: 'Sinh viên', icon: (
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 19.128a9.38 9.38 0 0 0 2.625.372 9.337 9.337 0 0 0 4.121-.952 4.125 4.125 0 0 0-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.109A11.386 11.386 0 0 1 10.089 20c-2.228 0-4.303-.64-6.059-1.745a3.379 3.379 0 0 1-.9-3.495 3.751 3.751 0 0 1 7.244-1.866 4.124 4.124 0 0 1 3.83 3.83M5.05 6.05a3.5 3.5 0 1 1 4.95 4.95 3.5 3.5 0 0 1-4.95-4.95Zm10-1.005a3 3 0 1 1 4.242 4.242 3 3 0 0 1-4.242-4.242Z" />
              </svg>
            )},
            { id: 'subjects', label: 'Môn thi', icon: (
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.042A8.967 8.967 0 0 0 6 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 0 1 6 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 0 1 6-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0 0 18 18a8.967 8.967 0 0 0-6 2.292m0-14.25v14.25" />
              </svg>
            )},
            { id: 'exams', label: 'Lịch thi', icon: (
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 0 1 2.25-2.25h13.5A2.25 2.25 0 0 1 21 7.5v11.25m-18 0A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75m-18 0v-7.5A2.25 2.25 0 0 1 5.25 9h13.5A2.25 2.25 0 0 1 21 11.25v7.5m-9-6h.008v.008H12v-.008ZM12 15h.008v.008H12V15Zm0 2.25h.008v.008H12v-.008ZM9.75 15h.008v.008H9.75V15Zm0 2.25h.008v.008H9.75v-.008ZM7.5 15h.008v.008H7.5V15Zm0 2.25h.008v.008H7.5v-.008Zm6.75-4.5h.008v.008h-.008v-.008Zm0 2.25h.008v.008h-.008V15Zm0 2.25h.008v.008h-.008v-.008Zm2.25-4.5h.008v.008H16.5v-.008Zm0 2.25h.008v.008H16.5V15Z" />
              </svg>
            )},
            { id: 'scores', label: 'Điểm thi', icon: (
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M11.35 3.836c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 0 0 .75-.75 2.25 2.25 0 0 0-.1-.664m-5.8 0A2.251 2.251 0 0 1 13.5 2.25H15c1.03 0 1.9.693 2.166 1.636m-5.8 0a2.25 2.25 0 0 0-1.026 1.984v12a2.25 2.25 0 0 0 2.25 2.25h9a2.25 2.25 0 0 0 2.25-2.25v-12a2.25 2.25 0 0 0-2.25-2.25h-.166m-5.8 0h5.8M12.75 14h.008v.008h-.008V14Zm0 2.25h.008v.008h-.008v-.008ZM9.75 14h.008v.008H9.75V14Zm0 2.25h.008v.008H9.75v-.008ZM7.5 14h.008v.008H7.5V14Zm0 2.25h.008v.008H7.5v-.008Zm6.75-4.5h.008v.008h-.008v-.008Zm0 2.25h.008v.008h-.008V15Zm0 2.25h.008v.008h-.008v-.008Zm2.25-4.5h.008v.008H16.5v-.008Zm0 2.25h.008v.008H16.5V15Z" />
              </svg>
            )}
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => {
                setActiveTab(tab.id as any);
                setSearchTerm('');
              }}
              className={`flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-bold border transition-all ${
                activeTab === tab.id
                  ? 'bg-sky-100/70 text-sky-850 border-sky-400 shadow-sm'
                  : 'bg-white hover:bg-slate-50 text-slate-650 hover:text-slate-800 border-slate-300'
              }`}
            >
              <span className="p-1 rounded bg-white border border-slate-200 text-sky-600">{tab.icon}</span>
              <span className="border border-transparent px-1">{tab.label}</span>
            </button>
          ))}
        </aside>

        {/* MAIN PANEL */}
        <main className="flex-1 min-w-0 bg-white border border-slate-350 rounded-xl p-6 shadow-sm">
          {loading ? (
            <div className="h-64 flex flex-col items-center justify-center gap-3">
              <div className="w-10 h-10 border-4 border-sky-200 border-t-sky-600 rounded-full animate-spin" />
              <p className="text-xs font-mono text-slate-500 border border-slate-200 px-2 py-0.5 rounded">LOADING DATABASE OBJECTS...</p>
            </div>
          ) : (
            <>
              {/* ==========================================
                  TAB 1: DASHBOARD
                 ========================================== */}
              {activeTab === 'dashboard' && stats && (
                <div className="flex flex-col gap-8">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {[
                      { label: 'Tổng số sinh viên', value: stats.total_students },
                      { label: 'Tổng số môn thi', value: stats.total_subjects },
                      { label: 'Số lịch thi', value: stats.total_exams },
                      { label: 'Điểm trung bình', value: `${stats.average_score} / 10` }
                    ].map((card, idx) => (
                      <div key={idx} className="p-5 rounded-lg bg-white border border-slate-300 shadow-sm flex flex-col justify-between">
                        <div className="border border-slate-200 bg-slate-50 text-slate-600 px-2.5 py-1 rounded text-xs font-mono font-bold w-fit">
                          {card.label}
                        </div>
                        <div className="border border-sky-200 bg-sky-50 text-sky-800 text-3xl font-black mt-3 px-3 py-1.5 rounded w-fit font-mono">
                          {card.value}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Seed Info / General instructions */}
                  <div className="p-6 rounded-lg bg-slate-50 border border-slate-300">
                    <div className="border border-slate-200 bg-white px-3 py-1 rounded w-fit text-sm font-bold text-slate-800 mb-3 flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-sky-500 border border-sky-600" />
                      Thông tin cơ sở dữ liệu thi
                    </div>
                    <div className="border border-slate-200 bg-white p-4 rounded-lg text-sm text-slate-700 leading-relaxed">
                      Dữ liệu nghiệp vụ quản trị thi cử được lưu trữ cục bộ trong tệp cơ sở dữ liệu SQLite (<code className="border border-sky-100 bg-sky-50/50 text-sky-700 px-1.5 py-0.5 rounded font-mono font-bold">exam_portal.db</code>).
                      Giao diện này cho phép ban quản trị thực hiện đầy đủ các tác vụ CRUD để quản lý Sinh viên, Môn thi, Lịch thi và cập nhật Điểm số.
                      Hệ thống đã tự động cài đặt sẵn dữ liệu mẫu (seed data) để người dùng có thể trải nghiệm ngay lập tức.
                    </div>
                  </div>
                </div>
              )}

              {/* ==========================================
                  TAB 2: STUDENTS
                 ========================================== */}
              {activeTab === 'students' && (
                <div className="flex flex-col gap-4">
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                    <div className="border border-slate-300 rounded-lg p-1 bg-white w-full sm:w-80 flex items-center">
                      <input
                        type="text"
                        placeholder="Tìm kiếm sinh viên..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full px-3 py-1.5 bg-transparent text-sm text-slate-800 placeholder-slate-400 outline-none"
                      />
                    </div>
                    <button
                      onClick={() => handleOpenAddModal('student')}
                      className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-xs font-bold tracking-wider text-white border border-sky-700 transition-all shadow-sm"
                    >
                      <span className="border border-sky-500/40 bg-sky-700/50 px-1 py-0.5 rounded">+</span>
                      <span>THÊM SINH VIÊN</span>
                    </button>
                  </div>

                  <div className="overflow-x-auto rounded-lg border border-slate-300 bg-slate-50/30">
                    <table className="w-full text-left text-sm border-collapse">
                      <thead>
                        <tr className="bg-slate-100/80 border-b border-slate-300 text-xs text-slate-600 font-mono tracking-wider">
                          <th className="border border-slate-300 px-6 py-4">Mã SV</th>
                          <th className="border border-slate-300 px-6 py-4">Họ và tên</th>
                          <th className="border border-slate-300 px-6 py-4">Lớp</th>
                          <th className="border border-slate-300 px-6 py-4">Email</th>
                          <th className="border border-slate-300 px-6 py-4 text-center">Thao tác</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredStudents.length > 0 ? (
                          filteredStudents.map((item) => (
                            <tr
                              key={item.id}
                              className="hover:bg-slate-50 transition-colors cursor-pointer"
                              data-entity="student"
                              data-id={item.id}
                              data-label={item.full_name}
                              data-student-code={item.student_code}
                              data-full-name={item.full_name}
                              data-class-name={item.class_name}
                              data-email={item.email}
                            >
                              <td className="border border-slate-300 px-6 py-4 font-mono font-bold text-sky-700">
                                <span className="border border-sky-200 bg-sky-50/50 px-2 py-0.5 rounded">{item.student_code}</span>
                              </td>
                              <td className="border border-slate-300 px-6 py-4 font-medium text-slate-800">
                                <span className="border border-slate-150 px-2 py-0.5 rounded bg-white">{item.full_name}</span>
                              </td>
                              <td className="border border-slate-300 px-6 py-4 font-mono text-slate-600">
                                <span className="border border-slate-200 px-2 py-0.5 rounded bg-white">{item.class_name}</span>
                              </td>
                              <td className="border border-slate-300 px-6 py-4 text-slate-600">
                                <span className="border border-slate-200 px-2 py-0.5 rounded bg-white">{item.email}</span>
                              </td>
                              <td className="border border-slate-300 px-6 py-4 text-center">
                                <button
                                  onClick={() => handleOpenEditModal('student', item)}
                                  className="text-xs text-sky-700 hover:text-sky-900 border border-sky-300 bg-sky-50 px-2 py-1 rounded font-mono font-bold mr-2"
                                >
                                  SỬA
                                </button>
                                <button
                                  onClick={() => handleDelete('student', item.id)}
                                  className="text-xs text-rose-700 hover:text-rose-900 border border-rose-300 bg-rose-50 px-2 py-1 rounded font-mono font-bold"
                                >
                                  XÓA
                                </button>
                              </td>
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td colSpan={5} className="border border-slate-300 px-6 py-8 text-center text-slate-500 italic bg-white">Không tìm thấy sinh viên nào</td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* ==========================================
                  TAB 3: SUBJECTS
                 ========================================== */}
              {activeTab === 'subjects' && (
                <div className="flex flex-col gap-4">
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                    <div className="border border-slate-300 rounded-lg p-1 bg-white w-full sm:w-80 flex items-center">
                      <input
                        type="text"
                        placeholder="Tìm kiếm môn học..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full px-3 py-1.5 bg-transparent text-sm text-slate-800 placeholder-slate-400 outline-none"
                      />
                    </div>
                    <button
                      onClick={() => handleOpenAddModal('subject')}
                      className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-xs font-bold tracking-wider text-white border border-sky-700 transition-all shadow-sm"
                    >
                      <span className="border border-sky-500/40 bg-sky-700/50 px-1 py-0.5 rounded">+</span>
                      <span>THÊM MÔN HỌC</span>
                    </button>
                  </div>

                  <div className="overflow-x-auto rounded-lg border border-slate-300 bg-slate-50/30">
                    <table className="w-full text-left text-sm border-collapse">
                      <thead>
                        <tr className="bg-slate-100/80 border-b border-slate-300 text-xs text-slate-600 font-mono tracking-wider">
                          <th className="border border-slate-300 px-6 py-4">Mã môn</th>
                          <th className="border border-slate-300 px-6 py-4">Tên môn</th>
                          <th className="border border-slate-300 px-6 py-4">Số tín chỉ</th>
                          <th className="border border-slate-300 px-6 py-4 text-center">Thao tác</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredSubjects.length > 0 ? (
                          filteredSubjects.map((item) => (
                            <tr
                              key={item.id}
                              className="hover:bg-slate-50 transition-colors cursor-pointer"
                              data-entity="subject"
                              data-id={item.id}
                              data-label={item.subject_name}
                              data-subject-code={item.subject_code}
                              data-subject-name={item.subject_name}
                              data-credits={item.credits}
                            >
                              <td className="border border-slate-300 px-6 py-4 font-mono font-bold text-sky-700">
                                <span className="border border-sky-200 bg-sky-50/50 px-2 py-0.5 rounded">{item.subject_code}</span>
                              </td>
                              <td className="border border-slate-300 px-6 py-4 font-medium text-slate-800">
                                <span className="border border-slate-150 px-2 py-0.5 rounded bg-white">{item.subject_name}</span>
                              </td>
                              <td className="border border-slate-300 px-6 py-4 font-mono text-slate-600">
                                <span className="border border-slate-200 px-2.5 py-0.5 bg-white rounded">{item.credits}</span>
                              </td>
                              <td className="border border-slate-300 px-6 py-4 text-center">
                                <button
                                  onClick={() => handleOpenEditModal('subject', item)}
                                  className="text-xs text-sky-700 hover:text-sky-900 border border-sky-300 bg-sky-50 px-2 py-1 rounded font-mono font-bold mr-2"
                                >
                                  SỬA
                                </button>
                                <button
                                  onClick={() => handleDelete('subject', item.id)}
                                  className="text-xs text-rose-700 hover:text-rose-900 border border-rose-300 bg-rose-50 px-2 py-1 rounded font-mono font-bold"
                                >
                                  XÓA
                                </button>
                              </td>
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td colSpan={4} className="border border-slate-300 px-6 py-8 text-center text-slate-500 italic bg-white">Không tìm thấy môn học nào</td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* ==========================================
                  TAB 4: EXAMS
                 ========================================== */}
              {activeTab === 'exams' && (
                <div className="flex flex-col gap-4">
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                    <div className="border border-slate-300 rounded-lg p-1 bg-white w-full sm:w-80 flex items-center">
                      <input
                        type="text"
                        placeholder="Tìm kiếm phòng, môn, ca thi..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full px-3 py-1.5 bg-transparent text-sm text-slate-800 placeholder-slate-400 outline-none"
                      />
                    </div>
                    <button
                      onClick={() => handleOpenAddModal('exam')}
                      className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-xs font-bold tracking-wider text-white border border-sky-700 transition-all shadow-sm"
                    >
                      <span className="border border-sky-500/40 bg-sky-700/50 px-1 py-0.5 rounded">+</span>
                      <span>THÊM LỊCH THI</span>
                    </button>
                  </div>

                  <div className="overflow-x-auto rounded-lg border border-slate-300 bg-slate-50/30">
                    <table className="w-full text-left text-sm border-collapse">
                      <thead>
                        <tr className="bg-slate-100/80 border-b border-slate-300 text-xs text-slate-600 font-mono tracking-wider">
                          <th className="border border-slate-300 px-6 py-4">Môn thi</th>
                          <th className="border border-slate-300 px-6 py-4">Ngày thi</th>
                          <th className="border border-slate-300 px-6 py-4">Ca thi</th>
                          <th className="border border-slate-300 px-6 py-4">Phòng thi</th>
                          <th className="border border-slate-300 px-6 py-4 text-center">Thao tác</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredExams.length > 0 ? (
                          filteredExams.map((item) => (
                            <tr
                              key={item.id}
                              className="hover:bg-slate-50 transition-colors cursor-pointer"
                              data-entity="exam"
                              data-id={item.id}
                              data-subject-id={item.subject_id}
                              data-label={`${item.subject_name} - ${item.exam_date}`}
                              data-exam-date={item.exam_date}
                              data-exam-shift={item.exam_shift}
                              data-room={item.room}
                            >
                              <td className="border border-slate-300 px-6 py-4">
                                <span className="border border-slate-200 px-2 py-1 rounded bg-white inline-block">
                                  <p className="font-bold text-slate-800">{item.subject_name}</p>
                                  <p className="text-xs text-slate-500 font-mono mt-0.5">Mã môn: {item.subject_code}</p>
                                </span>
                              </td>
                              <td className="border border-slate-300 px-6 py-4 font-mono text-slate-700">
                                <span className="border border-slate-200 px-2 py-0.5 rounded bg-white">{item.exam_date}</span>
                              </td>
                              <td className="border border-slate-300 px-6 py-4">
                                <span className={`px-2.5 py-0.5 rounded text-xs font-mono font-bold border ${
                                  item.exam_shift === 'Sang' ? 'bg-amber-50 text-amber-800 border-amber-300' :
                                  item.exam_shift === 'Chieu' ? 'bg-sky-50 text-sky-800 border-sky-300' :
                                  'bg-slate-100 text-slate-800 border-slate-300'
                                }`}>
                                  {item.exam_shift}
                                </span>
                              </td>
                              <td className="border border-slate-300 px-6 py-4 font-mono font-bold text-slate-800">
                                <span className="border border-slate-200 px-2 py-0.5 rounded bg-white">{item.room}</span>
                              </td>
                              <td className="border border-slate-300 px-6 py-4 text-center">
                                <button
                                  onClick={() => handleOpenEditModal('exam', item)}
                                  className="text-xs text-sky-700 hover:text-sky-900 border border-sky-300 bg-sky-50 px-2 py-1 rounded font-mono font-bold mr-2"
                                >
                                  SỬA
                                </button>
                                <button
                                  onClick={() => handleDelete('exam', item.id)}
                                  className="text-xs text-rose-700 hover:text-rose-900 border border-rose-300 bg-rose-50 px-2 py-1 rounded font-mono font-bold"
                                >
                                  XÓA
                                </button>
                              </td>
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td colSpan={5} className="border border-slate-300 px-6 py-8 text-center text-slate-500 italic bg-white">Không tìm thấy lịch thi nào</td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* ==========================================
                  TAB 5: SCORES
                 ========================================== */}
              {activeTab === 'scores' && (
                <div className="flex flex-col gap-4">
                  <div className="flex flex-col lg:flex-row lg:justify-between lg:items-center gap-4 bg-slate-50 p-4 rounded-lg border border-slate-300">
                    <div className="flex flex-wrap gap-3 items-center flex-1">
                      <div className="border border-slate-300 rounded-lg p-1 bg-white">
                        <select
                          value={filterStudentId}
                          onChange={(e) => setFilterStudentId(e.target.value)}
                          className="px-2 py-1 bg-transparent text-xs text-slate-700 outline-none"
                        >
                          <option value="">-- Tất cả Sinh viên --</option>
                          {students.map(s => (
                            <option key={s.id} value={s.id}>{s.student_code} - {s.full_name}</option>
                          ))}
                        </select>
                      </div>

                      <div className="border border-slate-300 rounded-lg p-1 bg-white">
                        <select
                          value={filterSubjectId}
                          onChange={(e) => setFilterSubjectId(e.target.value)}
                          className="px-2 py-1 bg-transparent text-xs text-slate-700 outline-none"
                        >
                          <option value="">-- Tất cả Môn thi --</option>
                          {subjects.map(sub => (
                            <option key={sub.id} value={sub.id}>{sub.subject_code} - {sub.subject_name}</option>
                          ))}
                        </select>
                      </div>

                      <div className="border border-slate-300 rounded-lg p-1 bg-white flex items-center">
                        <input
                          type="text"
                          placeholder="Tìm kiếm điểm số..."
                          value={searchTerm}
                          onChange={(e) => setSearchTerm(e.target.value)}
                          className="px-3 py-1 bg-transparent text-xs text-slate-800 placeholder-slate-400 outline-none"
                        />
                      </div>
                    </div>
                    
                    <button
                      onClick={() => handleOpenAddModal('score')}
                      className="w-full lg:w-auto flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-xs font-bold tracking-wider text-white border border-sky-700 transition-all shadow-sm shrink-0"
                    >
                      <span className="border border-sky-500/40 bg-sky-700/50 px-1 py-0.5 rounded">+</span>
                      <span>NHẬP ĐIỂM THI</span>
                    </button>
                  </div>

                  <div className="overflow-x-auto rounded-lg border border-slate-300 bg-slate-50/30">
                    <table className="w-full text-left text-sm border-collapse">
                      <thead>
                        <tr className="bg-slate-100/80 border-b border-slate-300 text-xs text-slate-600 font-mono tracking-wider">
                          <th className="border border-slate-300 px-6 py-4">Sinh viên</th>
                          <th className="border border-slate-300 px-6 py-4">Môn thi</th>
                          <th className="border border-slate-300 px-6 py-4">Điểm số</th>
                          <th className="border border-slate-300 px-6 py-4">Ghi chú</th>
                          <th className="border border-slate-300 px-6 py-4 text-center">Thao tác</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredScores.length > 0 ? (
                          filteredScores.map((item) => (
                            <tr
                              key={item.id}
                              className="hover:bg-slate-50 transition-colors cursor-pointer"
                              data-entity="score"
                              data-id={item.id}
                              data-student-id={item.student_id}
                              data-student-code={item.student_code}
                              data-student-name={item.student_name}
                              data-subject-id={item.subject_id}
                              data-subject-code={item.subject_code}
                              data-subject-name={item.subject_name}
                              data-score={item.score}
                              data-note={item.note || ''}
                            >
                              <td className="border border-slate-300 px-6 py-4">
                                <span className="border border-slate-200 px-2.5 py-1 rounded bg-white inline-block">
                                  <p className="font-bold text-slate-800">{item.student_name}</p>
                                  <p className="text-xs text-slate-500 font-mono mt-0.5">Mã SV: {item.student_code}</p>
                                </span>
                              </td>
                              <td className="border border-slate-300 px-6 py-4">
                                <span className="border border-slate-200 px-2.5 py-1 rounded bg-white inline-block">
                                  <p className="font-bold text-slate-800">{item.subject_name}</p>
                                  <p className="text-xs text-slate-500 font-mono mt-0.5">Mã môn: {item.subject_code}</p>
                                </span>
                              </td>
                              <td className="border border-slate-300 px-6 py-4 font-mono font-bold">
                                <span className={`px-2.5 py-0.5 rounded text-xs border ${
                                  item.score >= 5 
                                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300' 
                                    : 'bg-rose-50 text-rose-800 border-rose-300'
                                }`}>
                                  {item.score}
                                </span>
                              </td>
                              <td className="border border-slate-300 px-6 py-4 text-slate-650 italic text-xs">
                                <span className={item.note ? 'border border-slate-200 bg-white px-2 py-0.5 rounded' : ''}>
                                  {item.note || '-'}
                                </span>
                              </td>
                              <td className="border border-slate-300 px-6 py-4 text-center">
                                <button
                                  onClick={() => handleOpenEditModal('score', item)}
                                  className="text-xs text-sky-700 hover:text-sky-900 border border-sky-300 bg-sky-50 px-2 py-1 rounded font-mono font-bold mr-2"
                                >
                                  SỬA
                                </button>
                                <button
                                  onClick={() => handleDelete('score', item.id)}
                                  className="text-xs text-rose-700 hover:text-rose-900 border border-rose-300 bg-rose-50 px-2 py-1 rounded font-mono font-bold"
                                >
                                  XÓA
                                </button>
                              </td>
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td colSpan={5} className="border border-slate-300 px-6 py-8 text-center text-slate-500 italic bg-white">Không tìm thấy bản ghi điểm nào</td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {/* FORM MODAL */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="w-full max-w-md bg-white border-2 border-slate-400 rounded-xl shadow-xl overflow-hidden">
            <header className="px-6 py-4 border-b border-slate-300 flex justify-between items-center bg-slate-50">
              <h2 className="text-base font-extrabold text-slate-800 border border-slate-200 px-2.5 py-0.5 bg-white rounded">
                {editId ? 'Cập Nhật' : 'Thêm Mới'} {
                  modalType === 'student' ? 'Sinh Viên' :
                  modalType === 'subject' ? 'Môn Học' :
                  modalType === 'exam' ? 'Lịch Thi' : 'Điểm Số'
                }
              </h2>
              <button
                onClick={() => setShowModal(false)}
                className="text-slate-450 hover:text-slate-700 border border-slate-300 bg-white p-1 rounded-lg transition-colors"
              >
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-4 h-4">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
                </svg>
              </button>
            </header>

            <form onSubmit={handleSubmit} className="p-6 flex flex-col gap-4">
              
              {/* STUDENT FORM */}
              {modalType === 'student' && (
                <>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] font-mono text-slate-500 uppercase tracking-wider font-bold border border-slate-200 bg-slate-50 px-2 py-0.5 rounded w-fit">Mã sinh viên</label>
                    <input
                      type="text"
                      placeholder="VD: SV006"
                      value={studentForm.student_code}
                      onChange={(e) => setStudentForm({ ...studentForm, student_code: e.target.value })}
                      disabled={!!editId}
                      className="px-4 py-2 rounded-lg bg-slate-50 border border-slate-300 text-sm text-slate-800 outline-none focus:border-sky-500 disabled:opacity-50"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] font-mono text-slate-500 uppercase tracking-wider font-bold border border-slate-200 bg-slate-50 px-2 py-0.5 rounded w-fit">Họ và tên</label>
                    <input
                      type="text"
                      placeholder="VD: Nguyen Van F"
                      value={studentForm.full_name}
                      onChange={(e) => setStudentForm({ ...studentForm, full_name: e.target.value })}
                      className="px-4 py-2 rounded-lg bg-slate-50 border border-slate-300 text-sm text-slate-800 outline-none focus:border-sky-500"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] font-mono text-slate-500 uppercase tracking-wider font-bold border border-slate-200 bg-slate-50 px-2 py-0.5 rounded w-fit">Lớp</label>
                    <input
                      type="text"
                      placeholder="VD: IT-03"
                      value={studentForm.class_name}
                      onChange={(e) => setStudentForm({ ...studentForm, class_name: e.target.value })}
                      className="px-4 py-2 rounded-lg bg-slate-50 border border-slate-300 text-sm text-slate-800 outline-none focus:border-sky-500"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] font-mono text-slate-500 uppercase tracking-wider font-bold border border-slate-200 bg-slate-50 px-2 py-0.5 rounded w-fit">Email</label>
                    <input
                      type="email"
                      placeholder="VD: nvf@hutech.edu.vn"
                      value={studentForm.email}
                      onChange={(e) => setStudentForm({ ...studentForm, email: e.target.value })}
                      className="px-4 py-2 rounded-lg bg-slate-50 border border-slate-300 text-sm text-slate-800 outline-none focus:border-sky-500"
                    />
                  </div>
                </>
              )}

              {/* SUBJECT FORM */}
              {modalType === 'subject' && (
                <>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] font-mono text-slate-500 uppercase tracking-wider font-bold border border-slate-200 bg-slate-50 px-2 py-0.5 rounded w-fit">Mã môn học</label>
                    <input
                      type="text"
                      placeholder="VD: CS104"
                      value={subjectForm.subject_code}
                      onChange={(e) => setSubjectForm({ ...subjectForm, subject_code: e.target.value })}
                      disabled={!!editId}
                      className="px-4 py-2 rounded-lg bg-slate-50 border border-slate-300 text-sm text-slate-800 outline-none focus:border-sky-500 disabled:opacity-50"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] font-mono text-slate-500 uppercase tracking-wider font-bold border border-slate-200 bg-slate-50 px-2 py-0.5 rounded w-fit">Tên môn học</label>
                    <input
                      type="text"
                      placeholder="VD: He dieu hanh"
                      value={subjectForm.subject_name}
                      onChange={(e) => setSubjectForm({ ...subjectForm, subject_name: e.target.value })}
                      className="px-4 py-2 rounded-lg bg-slate-50 border border-slate-300 text-sm text-slate-800 outline-none focus:border-sky-500"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] font-mono text-slate-500 uppercase tracking-wider font-bold border border-slate-200 bg-slate-50 px-2 py-0.5 rounded w-fit">Số tín chỉ</label>
                    <input
                      type="number"
                      min={1}
                      max={10}
                      value={subjectForm.credits}
                      onChange={(e) => setSubjectForm({ ...subjectForm, credits: parseInt(e.target.value) || 0 })}
                      className="px-4 py-2 rounded-lg bg-slate-50 border border-slate-300 text-sm text-slate-800 outline-none focus:border-sky-500"
                    />
                  </div>
                </>
              )}

              {/* EXAM FORM */}
              {modalType === 'exam' && (
                <>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] font-mono text-slate-500 uppercase tracking-wider font-bold border border-slate-200 bg-slate-50 px-2 py-0.5 rounded w-fit">Môn thi</label>
                    <select
                      value={examForm.subject_id}
                      onChange={(e) => setExamForm({ ...examForm, subject_id: e.target.value })}
                      className="px-4 py-2 rounded-lg bg-slate-50 border border-slate-300 text-sm text-slate-800 outline-none focus:border-sky-500"
                    >
                      {subjects.map(s => (
                        <option key={s.id} value={s.id}>{s.subject_code} - {s.subject_name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] font-mono text-slate-500 uppercase tracking-wider font-bold border border-slate-200 bg-slate-50 px-2 py-0.5 rounded w-fit">Ngày thi</label>
                    <input
                      type="date"
                      value={examForm.exam_date}
                      onChange={(e) => setExamForm({ ...examForm, exam_date: e.target.value })}
                      className="px-4 py-2 rounded-lg bg-slate-50 border border-slate-300 text-sm text-slate-800 outline-none focus:border-sky-500"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] font-mono text-slate-500 uppercase tracking-wider font-bold border border-slate-200 bg-slate-50 px-2 py-0.5 rounded w-fit">Ca thi</label>
                    <select
                      value={examForm.exam_shift}
                      onChange={(e) => setExamForm({ ...examForm, exam_shift: e.target.value as any })}
                      className="px-4 py-2 rounded-lg bg-slate-50 border border-slate-300 text-sm text-slate-800 outline-none focus:border-sky-500"
                    >
                      <option value="Sang">Sáng</option>
                      <option value="Chieu">Chiều</option>
                      <option value="Toi">Tối</option>
                    </select>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] font-mono text-slate-500 uppercase tracking-wider font-bold border border-slate-200 bg-slate-50 px-2 py-0.5 rounded w-fit">Phòng thi</label>
                    <input
                      type="text"
                      placeholder="VD: E-02.05"
                      value={examForm.room}
                      onChange={(e) => setExamForm({ ...examForm, room: e.target.value })}
                      className="px-4 py-2 rounded-lg bg-slate-50 border border-slate-300 text-sm text-slate-800 outline-none focus:border-sky-500"
                    />
                  </div>
                </>
              )}

              {/* SCORE FORM */}
              {modalType === 'score' && (
                <>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] font-mono text-slate-500 uppercase tracking-wider font-bold border border-slate-200 bg-slate-50 px-2 py-0.5 rounded w-fit">Sinh viên</label>
                    <select
                      value={scoreForm.student_id}
                      onChange={(e) => setScoreForm({ ...scoreForm, student_id: e.target.value })}
                      disabled={!!editId}
                      className="px-4 py-2 rounded-lg bg-slate-50 border border-slate-300 text-sm text-slate-800 outline-none focus:border-sky-500 disabled:opacity-50"
                    >
                      {students.map(s => (
                        <option key={s.id} value={s.id}>{s.student_code} - {s.full_name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] font-mono text-slate-500 uppercase tracking-wider font-bold border border-slate-200 bg-slate-50 px-2 py-0.5 rounded w-fit">Môn thi</label>
                    <select
                      value={scoreForm.subject_id}
                      onChange={(e) => setScoreForm({ ...scoreForm, subject_id: e.target.value })}
                      disabled={!!editId}
                      className="px-4 py-2 rounded-lg bg-slate-50 border border-slate-300 text-sm text-slate-800 outline-none focus:border-sky-500 disabled:opacity-50"
                    >
                      {subjects.map(s => (
                        <option key={s.id} value={s.id}>{s.subject_code} - {s.subject_name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] font-mono text-slate-500 uppercase tracking-wider font-bold border border-slate-200 bg-slate-50 px-2 py-0.5 rounded w-fit">Điểm số (0 - 10)</label>
                    <input
                      type="text"
                      placeholder="VD: 7.5"
                      value={scoreForm.score}
                      onChange={(e) => setScoreForm({ ...scoreForm, score: e.target.value })}
                      className="px-4 py-2 rounded-lg bg-slate-50 border border-slate-300 text-sm text-slate-800 outline-none focus:border-sky-500"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] font-mono text-slate-500 uppercase tracking-wider font-bold border border-slate-200 bg-slate-50 px-2 py-0.5 rounded w-fit">Ghi chú</label>
                    <input
                      type="text"
                      placeholder="Nhập ghi chú hoặc lý do nếu rớt (tùy chọn)"
                      value={scoreForm.note}
                      onChange={(e) => setScoreForm({ ...scoreForm, note: e.target.value })}
                      className="px-4 py-2 rounded-lg bg-slate-50 border border-slate-300 text-sm text-slate-800 outline-none focus:border-sky-500"
                    />
                  </div>
                </>
              )}

              {/* MODAL ERROR FEEDBACK */}
              {error && (
                <div className="px-4 py-2 rounded-lg bg-rose-50 border border-rose-300 text-rose-700 text-xs font-mono font-bold">
                  LỖI: {error}
                </div>
              )}

              <footer className="mt-4 flex gap-3">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="flex-1 px-4 py-2.5 rounded-lg border border-slate-300 hover:border-slate-400 text-xs font-mono font-bold text-slate-600 hover:text-slate-800 bg-white transition-colors"
                >
                  HỦY BỎ
                </button>
                <button
                  type="submit"
                  className="flex-1 px-4 py-2.5 rounded-lg bg-sky-650 hover:bg-sky-600 text-xs font-mono font-bold text-white border border-sky-700 transition-all shadow-sm"
                >
                  XÁC NHẬN
                </button>
              </footer>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
