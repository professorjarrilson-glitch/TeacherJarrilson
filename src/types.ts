export type UserRole = 'student' | 'teacher';

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  createdAt: number;
  classCode?: string;
  blocked?: boolean;
}

export interface Class {
  id?: string;
  name: string;
  code: string;
  teacherId: string;
  createdAt: number;
}

export interface Branding {
  appName: string;
  logoUrl?: string;
  primaryColor?: string; // e.g. 'indigo', 'blue', 'emerald', 'violet', 'rose', 'amber'
  secondaryColor?: string;
  updatedBy: string;
  updatedAt: number;
}

export type ActivityType = 'game_quiz' | 'game_match' | 'video' | 'audio' | 'exercise' | 'game_arcade' | 'test';
export type ActivityStatus = 'draft' | 'published';

export interface Activity {
  id?: string;
  title: string;
  description: string;
  type: ActivityType;
  contentUrl?: string; // For video/audio
  contentData?: string; // JSON holding config for games like quiz questions or matching pairs
  dueDate?: number;
  teacherId: string;
  createdAt: number;
  updatedAt: number;
  status: ActivityStatus;
  classCodes?: string[];
}

export type ProgressStatus = 'pending' | 'completed';

export interface Progress {
  id?: string;
  studentId: string;
  activityId: string;
  status: ProgressStatus;
  score?: number;
  completedAt?: number;
  lastAccessed: number;
  answers?: string;
  correctAnswersCount?: number;
  totalQuestionsCount?: number;
  timeElapsed?: number; // duration in seconds
}

export interface Message {
  id?: string;
  senderId: string;
  senderName: string;
  type: 'individual' | 'class';
  recipientId: string; // userId or classCode
  recipientName?: string; // student's name or class's name
  title: string;
  text: string;
  createdAt: number;
}
