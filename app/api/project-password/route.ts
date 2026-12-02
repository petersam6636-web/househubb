import { createSupabaseServerClient } from "@/lib/supabase-server";
import { isProjectOwnerOrLinkedUser } from "@/lib/projectAccess";

type ProjectPasswordRequest = {
  action?: unknown;
  projectId?: unknown;
  password?: unknown;
  scope?: unknown;
  mode?: unknown;
  studentId?: unknown;
  transactionId?: unknown;
};

type TransactionDeleteRequest =
  | {
      action: "delete-transactions";
      scope: "project";
      mode: "all";
    }
  | {
      action: "delete-transactions";
      scope: "project" | "student";
      mode: "single";
      studentId: string;
      transactionId: string;
    }
  | {
      action: "delete-transactions";
      scope: "student";
      mode: "all";
      studentId: string;
    };

function isRecord(value: unknown): value is ProjectPasswordRequest {
  return typeof value === "object" && value !== null;
}

function isTransactionDeleteRequest(
  value: ProjectPasswordRequest
): value is TransactionDeleteRequest {
  if (
    value.action !== "delete-transactions" ||
    (value.scope !== "project" && value.scope !== "student")
  ) {
    return false;
  }

  if (value.mode === "single") {
    return (
      typeof value.studentId === "string" &&
      Boolean(value.studentId) &&
      typeof value.transactionId === "string" &&
      Boolean(value.transactionId)
    );
  }

  if (value.mode === "all" && value.scope === "student") {
    return typeof value.studentId === "string" && Boolean(value.studentId);
  }

  return value.mode === "all";
}

function errorResponse(message: string, status: number) {
  return Response.json({ error: message }, { status });
}

export async function POST(request: Request) {
  let payload: unknown;

  try {
    payload = await request.json();
  } catch {
    return errorResponse("Invalid request body.", 400);
  }

  if (
    !isRecord(payload) ||
    (payload.action !== "verify" &&
      payload.action !== "delete-transactions") ||
    typeof payload.projectId !== "string" ||
    !payload.projectId ||
    typeof payload.password !== "string" ||
    !payload.password
  ) {
    return errorResponse("Project password details are invalid.", 400);
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return errorResponse("Sign in to verify the project password.", 401);
  }

  const { data: project, error: projectError } = await supabase
    .from("projects")
    .select("id, password, user_id")
    .eq("id", payload.projectId)
    .maybeSingle();

  if (projectError) {
    console.error("Could not verify project password access.", projectError);
    return errorResponse("Could not verify project access.", 500);
  }

  if (!project) {
    return errorResponse("The project could not be found.", 404);
  }

  let canAccessProject: boolean;
  try {
    canAccessProject = await isProjectOwnerOrLinkedUser(
      supabase,
      user.id,
      project.user_id
    );
  } catch (error) {
    console.error("Could not verify linked project access.", error);
    return errorResponse("Could not verify project access.", 500);
  }

  if (!canAccessProject) {
    return errorResponse("The project could not be found.", 404);
  }

  if (!project.password || project.password !== payload.password) {
    return errorResponse("The project password is incorrect.", 401);
  }

  if (payload.action === "verify") {
    return Response.json({ verified: true });
  }

  if (!isTransactionDeleteRequest(payload)) {
    return errorResponse("Transaction deletion details are invalid.", 400);
  }

  let studentIds: string[];
  if (payload.scope === "student") {
    const { data: student, error: studentError } = await supabase
      .from("student_details")
      .select("id")
      .eq("id", payload.studentId)
      .eq("project_id", project.id)
      .maybeSingle();

    if (studentError) {
      console.error("Could not verify transaction student access.", studentError);
      return errorResponse("Could not verify the student.", 500);
    }

    if (!student) {
      return errorResponse("The student could not be found.", 404);
    }
    studentIds = [student.id];
  } else if (payload.mode === "single") {
    const { data: student, error: studentError } = await supabase
      .from("student_details")
      .select("id")
      .eq("id", payload.studentId)
      .eq("project_id", project.id)
      .maybeSingle();

    if (studentError) {
      console.error("Could not verify transaction student access.", studentError);
      return errorResponse("Could not verify the student.", 500);
    }
    if (!student) {
      return errorResponse("The student could not be found.", 404);
    }
    studentIds = [student.id];
  } else {
    const { data: students, error: studentsError } = await supabase
      .from("student_details")
      .select("id")
      .eq("project_id", project.id);

    if (studentsError) {
      console.error("Could not load project students for deletion.", studentsError);
      return errorResponse("Could not load project students.", 500);
    }
    studentIds = (students ?? []).map((student) => student.id);
  }

  if (studentIds.length === 0) {
    return Response.json({ deletedIds: [] });
  }

  let deleteQuery = supabase
    .from("transactions")
    .delete()
    .in("student_id", studentIds);

  if (payload.scope === "project") {
    deleteQuery = deleteQuery.in("state", ["deposit", "withdraw"]);
  }

  if (payload.mode === "single") {
    deleteQuery = deleteQuery.eq("id", payload.transactionId);
  }

  const { data, error } = await deleteQuery.select("id");
  if (error) {
    console.error("Could not delete password-authorized transactions.", error);
    return errorResponse("Could not delete the selected transactions.", 500);
  }

  return Response.json({
    deletedIds: (data ?? []).map((transaction) => transaction.id),
  });
}
