import { Role, Stage } from '@/types';

export const ROLES: Role[] = ['Admin', 'Shooting', 'Editor', 'Checker', 'Video Cutting', 'Publisher'];
export const EMPLOYEE_ROLES: Role[] = ['Shooting', 'Editor', 'Checker', 'Video Cutting', 'Publisher'];

export const STAGES: Stage[] = ['Shooting', 'Editing', 'Checking', 'Cutting', 'Publishing', 'Published'];

export const STAGE_ROLE_MAP: Record<Stage, Role> = {
  Shooting: 'Shooting',
  Editing: 'Editor',
  Checking: 'Checker',
  Cutting: 'Video Cutting',
  Publishing: 'Publisher',
  Published: 'Publisher',
};

export const ROLE_STAGE_MAP: Record<Exclude<Role, 'Admin'>, Stage> = {
  Shooting: 'Shooting',
  Editor: 'Editing',
  Checker: 'Checking',
  'Video Cutting': 'Cutting',
  Publisher: 'Publishing',
};

export const NEXT_STAGE_MAP: Partial<Record<Stage, { stage: Stage; role: Role }>> = {
  Shooting: { stage: 'Editing', role: 'Editor' },
  Editing: { stage: 'Checking', role: 'Checker' },
  Checking: { stage: 'Cutting', role: 'Video Cutting' },
  Cutting: { stage: 'Publishing', role: 'Publisher' },
};

export function stageRole(stage: string): Role | null {
  return (STAGE_ROLE_MAP as Record<string, Role>)[stage] || null;
}

export function roleLabelPlural(role: string | null | undefined): string {
  if (!role) return 'team members';
  return role === 'Video Cutting' ? 'Video Cutting staff' : `${role}s`;
}

export const LANGUAGE_PRESETS = ['Marathi', 'Hindi', 'English', 'Gujarati', 'Kannada', 'Telugu', 'Tamil', 'Punjabi', 'Bengali'];

export const DEMO_ACCOUNTS = [
  { role: 'Admin', emails: ['admin@agromedia.demo'] },
  { role: 'Shooting', emails: ['shoot@agromedia.demo'] },
  { role: 'Editors', emails: ['editor@agromedia.demo', 'editor2@agromedia.demo'] },
  { role: 'Checkers', emails: ['checker@agromedia.demo', 'checker2@agromedia.demo'] },
  { role: 'Cutting', emails: ['cutting@agromedia.demo', 'cutting2@agromedia.demo'] },
  { role: 'Publishers', emails: ['publish@agromedia.demo', 'publish2@agromedia.demo'] },
];
