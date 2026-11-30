export type UserRole =
  | 'pastor_admin'
  | 'secretary'
  | 'treasurer'
  | 'operations'
  | 'viewer';

export type PermissionKey =
  | 'can_access_admin'
  | 'can_manage_admin'
  | 'can_access_finance'
  | 'can_manage_finance'
  | 'can_access_operations'
  | 'can_manage_operations'
  | 'can_manage_users'
  | 'can_view_reports';

export type RolePermissions = Record<PermissionKey, boolean>;

export interface Church {
  id: string;
  name: string;
  denomination: string | null;
  address: string | null;
  city: string | null;
  province: string | null;
  country: string;
  phone: string | null;
  email: string | null;
  timezone: string;
  currency: string;
  created_at: string;
  updated_at: string;
}

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  phone: string | null;
  preferred_language: string;
  created_at: string;
  updated_at: string;
}

export interface ChurchMembership extends RolePermissions {
  id: string;
  church_id: string;
  user_id: string;
  role: UserRole;
  is_active: boolean;
  invited_by: string | null;
  created_at: string;
  updated_at: string;
  church?: Church;
  profile?: Profile;
}

export interface ChurchInvitation extends RolePermissions {
  id: string;
  church_id: string;
  email: string;
  role: UserRole;
  status: 'pending' | 'accepted' | 'cancelled';
  invited_by: string | null;
  expires_at: string;
  created_at: string;
  updated_at: string;
}

export type MembershipStatus =
  | 'active'
  | 'inactive'
  | 'visitor'
  | 'transferred'
  | 'deceased';

export interface Member {
  id: string;
  church_id: string;
  first_name: string;
  last_name: string;
  contact_number: string | null;
  email: string | null;
  address: string | null;
  date_registered: string;
  membership_status: MembershipStatus;
  ministry_department: string | null;
  notes: string | null;
  created_by: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}

export type OfficialRecordType = 'baptism' | 'wedding' | 'funeral';

export interface OfficialRecord {
  id: string;
  church_id: string;
  record_type: OfficialRecordType;
  person_involved: string;
  secondary_person: string | null;
  event_date: string;
  reference_number: string | null;
  officiant: string | null;
  location: string | null;
  notes: string | null;
  created_by: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}

export type DocumentCategory =
  | 'administrative'
  | 'official_record'
  | 'ministry'
  | 'financial'
  | 'policy'
  | 'other';

export interface ChurchDocument {
  id: string;
  church_id: string;
  title: string;
  category: DocumentCategory;
  bucket_name: 'church-documents' | 'financial-documents';
  storage_path: string;
  file_name: string;
  file_size: number;
  mime_type: string;
  is_financial: boolean;
  notes: string | null;
  uploaded_by: string | null;
  created_at: string;
  updated_at: string;
}

export type TransactionType = 'income' | 'expense';

export interface FinancialTransaction {
  id: string;
  church_id: string;
  transaction_type: TransactionType;
  category: string;
  amount: number;
  transaction_date: string;
  description: string;
  reference_number: string | null;
  department_name: string | null;
  receipt_document_id: string | null;
  receipt_document?: Pick<
    ChurchDocument,
    'id' | 'title' | 'file_name' | 'storage_path' | 'bucket_name'
  > | null;
  created_by: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface Budget {
  id: string;
  church_id: string;
  category: string;
  period_year: number;
  period_month: number | null;
  allocated_amount: number;
  notes: string | null;
  created_by: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}

export type EventCategory =
  | 'worship_service'
  | 'prayer_meeting'
  | 'bible_study'
  | 'wedding'
  | 'baptism'
  | 'church_gathering'
  | 'ministry_activity'
  | 'other';

export type EventStatus = 'scheduled' | 'completed' | 'postponed' | 'cancelled';

export interface ChurchEvent {
  id: string;
  church_id: string;
  title: string;
  category: EventCategory;
  event_date: string;
  start_time: string;
  end_time: string | null;
  venue: string;
  description: string | null;
  coordinator_name: string | null;
  ministry_department: string | null;
  status: EventStatus;
  created_by: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}

export type VolunteerStatus = 'assigned' | 'confirmed' | 'completed' | 'declined';

export interface VolunteerAssignment {
  id: string;
  church_id: string;
  event_id: string | null;
  volunteer_name: string;
  role_task: string;
  ministry_team: string;
  assignment_date: string;
  status: VolunteerStatus;
  notes: string | null;
  event?: Pick<ChurchEvent, 'id' | 'title' | 'event_date'> | null;
  created_by: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface Announcement {
  id: string;
  church_id: string;
  title: string;
  body: string;
  publish_date: string;
  expires_on: string | null;
  is_pinned: boolean;
  is_active: boolean;
  created_by: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}

export type SupportSection =
  | 'administrative'
  | 'finance'
  | 'operations'
  | 'general_login';

export type SupportStatus =
  | 'submitted'
  | 'under_review'
  | 'in_progress'
  | 'resolved';

export interface SupportRequest {
  id: string;
  church_id: string;
  submitted_by: string;
  submitted_by_name: string;
  affected_section: SupportSection;
  problem_category: string;
  issue_type: string;
  description: string;
  status: SupportStatus;
  resolution_notes: string | null;
  reviewed_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface DashboardActivityItem {
  id: string;
  kind: 'member' | 'official_record' | 'event';
  title: string;
  subtitle: string;
  occurred_at: string;
}

export interface DashboardSummary {
  active_members_count: number;
  total_members_count: number;
  official_records_count: number;
  upcoming_events_count: number;
  upcoming_volunteers_count: number;
  open_support_requests_count: number | null;
  recent_activities: DashboardActivityItem[];
}

export type PeriodPreset =
  | 'current_month'
  | 'previous_month'
  | 'current_year'
  | 'custom';

export interface DateRange {
  startDate: string;
  endDate: string;
  label: string;
}

export interface PaginatedResult<T> {
  items: T[];
  totalCount: number;
}
