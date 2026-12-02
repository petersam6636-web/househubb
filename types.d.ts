
import type { User as SupabaseAuthUser } from "@supabase/supabase-js";

export type StudentMessageRole =
  | "house_master"
  | "student";

export type StudentMessage = {
  id: string;
  student_id: string;

  sender_name: string;

  message: string;

  created_at: string;

  is_read: boolean;
};

export type StudentFee = {
  id: string;
  student_id: string;

  academic_year: string;
  semester: string;

  fee_name: string;
  amount: number;

  description: string | null;
  due_date: string | null;

  created_at: string;
};

export type Amount = {
  id: string;
  student_id: string;
  amount: number | string | null;

  [key: string]: unknown;
};

export type StudentsPartTimeJobType =
  | "daily"
  | "part_time";

export type StudentPartTimeJob = {
  id: string;
  part_time_job_id: string | null;

  student_id: string;

  level: string;
  semester: string;
  academic_year: string;

  job_type: StudentsPartTimeJobType;

  created_at: string;
};

export type StudentsSemesterJobType =
  | "daily"
  | "part_time";

export type StudentSemesterJob = {
  id: string;
  psemester_job_id: string | null;

  student_id: string;

  level: string;
  semester: string;
  academic_year: string;

  job_type: StudentsSemesterJobType;

  created_at: string;
};


export type PartTimeJob = {
  id: string;
  project_id: string;

  job_name: string;
  description: string | null;

  level: string;
  semester: string;
  job_day: string;

  start_time: string | null;
  end_time: string | null;

  created_at: string;
};

export type DailyJob = {
  id: string;
  project_id: string;

  job_name: string;
  description: string | null;

  level: string;
  semester: string;

  start_time: string | null;
  end_time: string | null;

  created_at: string;
};

 
export type StudentFeedback = {
  id: string;
  student_id: string;

  feedback_date: string;
  created_at: string;
};

export type Product = {
  id: string;
  student_id: string;

  name: string;
  price: number;
  quantity: number;

  product_image: string;

  created_at: string;
};

export type TransactionState =
  | "loan"
  | "deposit"
  | "transfer"
  | "withdraw"
  | "message";

export type TransactionStatus =
  | "pending"
  | "completed"
  | "failed"
  | "cancelled";

export type Transaction = {
  id: string;
  student_id: string;

  state: TransactionState;
  created_at: string;

  amount: number | null;
  description: string | null;
  status: TransactionStatus | null;
  reference: string | null;

  updated_at: string;
};



export interface MessageRead {
  message_id: Message["id"];
  user_id: SupabaseAuthUser["id"];
  is_read: boolean;
  message?: Message;
  user?: AuthUserReference;
}


export interface Message {
  id: string;
  sender_id: SupabaseAuthUser["id"];
  context: string | null;
  files: string | null;
  documents: string | null;
  created_at: string;
}

export type MessageWithReadState = Message & {
  is_read: boolean;
};

export interface MessageAttachment {
  name: string;
  path: string;
  type: string;
  size: number;
  url?: string;
}


export type AuthUserReference = Pick<SupabaseAuthUser, "id" | "email">;

export type MessageWithSender = Message & {
  sender: AuthUserReference | null;
};

export interface Admin {
  id: string;
  admin_id: string;
}

// Student has many related records
export type StudentDetailsWithRelations = {
  id: string;
  project_id: string;

  full_name: string;
  index_number: string | null;
  email_address: string | null;

  nhi_image: string | null;
  nhi_number: string;

  birth_cer_image: string;

  mother_name: string;
  father_name: string;

  mother_contact: string;
  father_contact: string;

  emergency_number: string;

  location: string;
  gender: string;
  password: string;
  profile_image: string | null;
  created_at: string;

  amounts: Amount[];
  transactions: Transaction[];
  products: Product[];
  fees: StudentFee[];
  messages: StudentMessage[];
  feedback: StudentFeedback[];
  meesages: Message[];
  semester_jobs: StudentSemesterJob[];
  part_time_jobs: StudentPartTimeJob[];
};

export type LinkUser = {
  user_id: string;
  link_user_id: string;
  block: boolean;
  created_at: string
}

export type Exeat = {
  id: string;
  project_id: string;
  student_id: string;
  exeat_image: string;
  date: string;
  housemaster_name: string;
  message: string;
  created_at: string
}
// Project has many students and jobs
export type ProjectWithRelations = {
  id: string;

  title: string;
  school_name: string;
  location: string | null;
  logo_image: string | null;
  daily_time: string | null;
  part_time: string | null;
  part_time_next_run_at?: string | null;
  daily_next_ran_at?: string | null;
  start_date: string | null;
  link: string | null;
  academic_year: string;

  user_id: string;

  created_at: string | null;

  students: StudentDetailsWithRelations[];
  daily_jobs: DailyJob[];
  part_time_jobs: PartTimeJob[];
};

export type Password = {
  id:  string;
  user_id: string;
  password: string;
  created_at: string;
}
export type ProjectSummary = Pick<
  ProjectWithRelations,
  | "id"
  | "title"
  | "school_name"
  | "location"
  | "logo_image"
  | "start_date"
  | "academic_year"
  | "user_id"
  | "created_at"
>;

export interface Conversation {
  id: string;
  created_at: string;
}


// ======================================
// SUPABASE CHAT RELATION TYPES
// ======================================



