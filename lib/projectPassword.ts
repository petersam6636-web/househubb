type ProjectPasswordRequest =
  | {
      action: "verify";
      projectId: string;
      password: string;
    }
  | {
      action: "delete-transactions";
      projectId: string;
      password: string;
      scope: "project" | "student";
      mode: "all" | "single";
      studentId?: string;
      transactionId?: string;
    };

type ProjectPasswordResponse = {
  verified?: boolean;
  deletedIds?: string[];
  error?: string;
};

async function requestProjectPassword(
  body: ProjectPasswordRequest
): Promise<ProjectPasswordResponse> {
  const response = await fetch("/api/project-password", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  const result = (await response.json()) as ProjectPasswordResponse;
  if (!response.ok) {
    throw new Error(result.error || "Could not verify the project password.");
  }

  return result;
}

export async function verifyProjectPassword(
  projectId: string,
  password: string
) {
  const result = await requestProjectPassword({
    action: "verify",
    projectId,
    password,
  });

  if (result.verified !== true) {
    throw new Error("The project password could not be verified.");
  }
}

export async function deleteTransactionsWithProjectPassword({
  projectId,
  password,
  scope,
  mode,
  studentId,
  transactionId,
}: {
  projectId: string;
  password: string;
  scope: "project" | "student";
  mode: "all" | "single";
  studentId?: string;
  transactionId?: string;
}) {
  const result = await requestProjectPassword({
    action: "delete-transactions",
    projectId,
    password,
    scope,
    mode,
    studentId,
    transactionId,
  });

  if (!Array.isArray(result.deletedIds)) {
    throw new Error("The deleted transactions could not be confirmed.");
  }

  return result.deletedIds;
}
