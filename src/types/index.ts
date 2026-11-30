export type Role = 'Admin' | 'Shooting' | 'Editor' | 'Checker' | 'Video Cutting' | 'Publisher';
export type Stage = 'Shooting' | 'Editing' | 'Checking' | 'Cutting' | 'Publishing' | 'Published';
export type VideoStatus = 'Open' | 'Pending' | 'In Progress' | 'Rework' | 'Completed' | 'Published';
export type AssignmentMode = 'single' | 'open';

export interface IUser {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  role: Role;
  employeeId?: string;
  active: boolean;
  joiningDate?: string;
  createdAt: string;
}

export interface IStageAssignment {
  mode: AssignmentMode;
  userId?: string | null;
  userName?: string;
  role?: Role;
  at: string;
}

export interface IStageAcceptance {
  userId: string;
  userName: string;
  at: string;
  mode: AssignmentMode;
}

export interface IAcceptanceHistoryEntry extends IStageAcceptance {
  stage: Stage;
  isRework?: boolean;
}

export interface IReworkEntry {
  remark: string;
  by: string;
  byName: string;
  at: string;
}

export interface IHistoryEntry {
  userId: string;
  userName?: string;
  action: string;
  detail?: string;
  at: string;
}

export interface IVideo {
  _id: string;
  videoId: string;
  title: string;
  cutTitle?: string;
  category?: string;
  language?: string;
  shootDate?: string;
  duration?: string;
  type: 'Main' | 'Child';
  parentId?: string | null;
  createdBy: string;
  shootingEmployee?: string;
  assignedTo?: string | null;
  openForRole?: Role | null;
  stage: Stage;
  status: VideoStatus;
  stageAssignments: Record<string, IStageAssignment>;
  stageAcceptances: Record<string, IStageAcceptance>;
  acceptanceHistory: IAcceptanceHistoryEntry[];
  reworkHistory: IReworkEntry[];
  lastReworkRemark?: string;
  lastReworkBy?: string;
  lastReworkAt?: string;
  isRework?: boolean;
  parts: string[];
  outputUrl?: string;
  youtubeUrl?: string;
  fileUrl?: string;
  thumbnailUrl?: string;
  publishTitle?: string;
  channelName?: string;
  publishDate?: string;
  scheduledDate?: string;
  stageRemarks?: string;
  remarks?: string;
  history: IHistoryEntry[];
  createdAt: string;
  updatedAt?: string;
  publishedAt?: string;
  cuttingCompletedAt?: string;
}

export interface ITask {
  _id: string;
  videoId: string;
  stage: Stage;
  assignedTo?: string | null;
  assignedRole: Role;
  assignmentMode: AssignmentMode;
  acceptedBy?: string | null;
  acceptedAt?: string | null;
  isRework: boolean;
  reworkRemark?: string;
  reworkAt?: string | null;
  completedAt?: string | null;
  status: VideoStatus;
  createdAt: string;
  updatedAt?: string;
  video?: IVideo;
  assignedUser?: IUser | null;
  acceptedUser?: IUser | null;
}

export interface ILog {
  _id: string;
  videoId?: string;
  action: string;
  by: string;
  byUserId?: string;
  detail?: string;
  at: string;
}

export interface DashboardSummary {
  totalVideos: number;
  mainVideos: number;
  childVideos: number;
  activeTeam: number;
  activeTasks: number;
  openTasks: number;
  myActiveTasks: number;
  inProgressTasks: number;
  completedTasks: number;
  publishedCount: number;
  stageCounts: Record<Stage, number>;
}

export interface StageAuditInfo {
  userId?: string;
  name: string;
  status: string;
  acceptedAt?: string;
  completedAt?: string;
  at?: string;
  remark?: string;
}

export interface StagePassInfo extends StageAuditInfo {
  isRework?: boolean;
}

export interface VideoShootAuditInfo {
  userId?: string;
  name: string;
  employeeId?: string;
  shootDate: string;
  at: string;
}

export interface VideoPublishAuditInfo extends StageAuditInfo {
  publishDate?: string;
  scheduledDate?: string;
  channelName?: string;
  youtubeUrl?: string;
}

export interface VideoAuditRecord {
  _id: string;
  videoId: string;
  title: string;
  type: 'Main' | 'Child';
  parentId: string | null;
  category: string;
  language: string;
  parts: string[];
  currentStage: Stage;
  currentStatus: VideoStatus;
  stageNote: string;
  currentHolder: string;
  shooted: VideoShootAuditInfo;
  edited: StageAuditInfo;
  editingPasses: StagePassInfo[];
  checked: StageAuditInfo;
  checkingPasses: StagePassInfo[];
  cut: StageAuditInfo;
  published: VideoPublishAuditInfo;
  createdAt: string;
  updatedAt?: string;
}

export interface EmployeeWorkItem {
  videoId: string;
  title: string;
  stage: Stage;
  status: string;
  actionLabel: string;
  shootDate?: string;
  at: string;
}

export interface EmployeePeriodStats {
  _id: string;
  name: string;
  email: string;
  phone: string;
  role: Role;
  employeeId: string;
  active: boolean;
  shooted: number;
  edited: number;
  editedUniqueVideos: number;
  checked: number;
  checkedApproved: number;
  checkedRework: number;
  cut: number;
  cutPartsCreated: number;
  published: number;
  assigned: number;
  acceptedOpen: number;
  completed: number;
  activeNow: number;
  primaryCount: number;
  workItems: EmployeeWorkItem[];
}

export interface ReportsSummary {
  totalVideos: number;
  mainVideos: number;
  childVideos: number;
  publishedVideos: number;
  inPipelineVideos: number;
  periodShooted: number;
  periodEdited: number;
  periodChecked: number;
  periodCut: number;
  periodPublished: number;
}

export interface ReportsPayload {
  period: {
    from: string | null;
    to: string | null;
  };
  summary: ReportsSummary;
  employeeStats: EmployeePeriodStats[];
  videoAudits: VideoAuditRecord[];
}
