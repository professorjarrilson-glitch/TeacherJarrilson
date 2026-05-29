import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { collection, query, where, getDocs, doc, getDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Activity, Progress, User } from '../types';
import { ArrowLeft, CheckCircle2, Circle, Clock } from 'lucide-react';
import { format } from 'date-fns';

export function ActivitySubmissions() {
  const { id } = useParams<{ id: string }>();
  const [activity, setActivity] = useState<Activity | null>(null);
  const [submissions, setSubmissions] = useState<{ student: User, progress: Progress | null }[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedAnswers, setSelectedAnswers] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;

    const fetchData = async () => {
      try {
        // Fetch activity
        const actSnap = await getDoc(doc(db, 'activities', id));
        if (actSnap.exists()) {
          setActivity({ id: actSnap.id, ...actSnap.data() } as Activity);
        }

        // Fetch all students
        const qStudents = query(collection(db, 'users'), where('role', '==', 'student'));
        const studentsSnap = await getDocs(qStudents);
        const students = studentsSnap.docs.map(d => ({ id: d.id, ...d.data() } as User));

        // Fetch progress for each student
        const subs = await Promise.all(students.map(async (student) => {
          const progRef = doc(db, 'users', student.id, 'progress', id);
          const progSnap = await getDoc(progRef);
          return {
            student,
            progress: progSnap.exists() ? { id: progSnap.id, ...progSnap.data() } as Progress : null,
          };
        }));

        setSubmissions(subs);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [id]);

  if (loading) return <div className="p-8 text-center text-slate-500">Loading...</div>;
  if (!activity) return <div className="p-8 text-center text-slate-500">Activity not found.</div>;

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <Link to="/admin" className="inline-flex items-center text-sm font-medium text-slate-500 hover:text-slate-900 transition-colors">
        <ArrowLeft className="w-4 h-4 mr-1" /> Back to Dashboard
      </Link>
      
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Submissions: {activity.title}</h1>
        <p className="text-slate-500 mt-1">View student progress and answers.</p>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
        <table className="w-full text-left text-sm text-slate-600">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-800 font-bold">
            <tr>
              <th className="px-6 py-4">Student Name</th>
              <th className="px-6 py-4">Status</th>
              <th className="px-6 py-4">Completed At</th>
              <th className="px-6 py-4">Score</th>
              <th className="px-6 py-4">Answers</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {submissions.map(({ student, progress }) => (
              <tr key={student.id} className="hover:bg-slate-50 transition-colors">
                <td className="px-6 py-4 font-medium text-slate-900">{student.name}</td>
                <td className="px-6 py-4">
                  {progress?.status === 'completed' ? (
                    <span className="inline-flex items-center gap-1.5 text-green-700 font-medium bg-green-50 px-2.5 py-1.5 rounded-lg border border-green-200">
                      <CheckCircle2 className="w-4 h-4" /> Completed
                    </span>
                  ) : progress?.status === 'pending' ? (
                    <span className="inline-flex items-center gap-1.5 text-amber-700 font-medium bg-amber-50 px-2.5 py-1.5 rounded-lg border border-amber-200">
                      <Clock className="w-4 h-4" /> In Progress
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-slate-500 font-medium bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-200">
                      <Circle className="w-4 h-4" /> Not Started
                    </span>
                  )}
                </td>
                <td className="px-6 py-4">
                  {progress?.completedAt ? format(new Date(progress.completedAt), 'MMM d, yyyy h:mm a') : '-'}
                </td>
                <td className="px-6 py-4 font-medium">
                  {progress?.score !== undefined ? `${progress.score}%` : '-'}
                </td>
                <td className="px-6 py-4">
                  {progress?.answers ? (
                     <button
                       onClick={() => setSelectedAnswers(progress.answers || null)}
                       className="text-indigo-600 hover:text-indigo-800 font-medium"
                     >
                       View Answers
                     </button>
                  ) : (
                    <span className="text-slate-400">-</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {selectedAnswers && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[80vh] flex flex-col overflow-hidden">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-xl font-bold text-slate-900">Student Answers</h2>
              <button onClick={() => setSelectedAnswers(null)} className="text-slate-400 hover:text-slate-600">
                &times;
              </button>
            </div>
            <div className="p-6 overflow-y-auto bg-slate-50">
              <AnswerViewer answersJson={selectedAnswers} activityType={activity.type} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function AnswerViewer({ answersJson, activityType }: { answersJson: string, activityType: string }) {
  try {
    const data = JSON.parse(answersJson);
    if (activityType === 'game_quiz' || activityType === 'game_arcade') {
      return (
        <div className="space-y-4">
          {data.map((item: any, idx: number) => (
            <div key={idx} className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
              <div className="font-medium text-slate-900 mb-2">Q: {item.q}</div>
              <div className={`text-sm rounded-md p-2 border ${item.correct ? 'bg-green-50 border-green-200 text-green-800' : 'bg-red-50 border-red-200 text-red-800'}`}>
                Ans: {item.given} {item.correct ? '✓' : '✗'}
              </div>
            </div>
          ))}
        </div>
      );
    }
    return <pre className="text-sm bg-white p-4 rounded-xl border border-slate-200 overflow-x-auto whitespace-pre-wrap">{JSON.stringify(data, null, 2)}</pre>;
  } catch (e) {
    return <div className="text-red-500">Failed to parse answers</div>;
  }
}
