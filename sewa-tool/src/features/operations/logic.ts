import type { FollowUp } from "./types";

export function isActiveFollowUp(followUp: FollowUp) {
  return followUp.actionRequired === "Yes"
    && followUp.status !== "Done"
    && followUp.status !== "Cancelled";
}

export function compareFollowUps(left: FollowUp, right: FollowUp) {
  if (!left.dueDate && right.dueDate) return 1;
  if (left.dueDate && !right.dueDate) return -1;
  if (left.dueDate !== right.dueDate) return left.dueDate.localeCompare(right.dueDate);
  return right.date.localeCompare(left.date);
}

export function getFollowUpMetrics(followUps: FollowUp[], today = localDateString()) {
  const active = followUps.filter(isActiveFollowUp);
  const weekAgo = shiftDate(today, -7);

  return {
    active: active.length,
    dueToday: active.filter((followUp) => followUp.dueDate === today).length,
    overdue: active.filter((followUp) => followUp.dueDate && followUp.dueDate < today).length,
    completedToday: followUps.filter((followUp) => {
      const completed = followUp.completedDate || (followUp.status === "Done" ? followUp.date : "");
      return followUp.status === "Done" && completed === today;
    }).length,
    completedThisWeek: followUps.filter((followUp) => {
      const completed = followUp.completedDate || (followUp.status === "Done" ? followUp.date : "");
      return followUp.status === "Done" && completed >= weekAgo && completed <= today;
    }).length,
    missingOwner: active.filter((followUp) => !followUp.owner).length,
    missingDueDate: active.filter((followUp) => !followUp.dueDate).length,
  };
}

export function filterFollowUps(
  followUps: FollowUp[],
  filters: {
    owner?: string;
    status?: string | string[];
    type?: string;
    subjectId?: string;
    search?: string;
    activeOnly?: boolean;
  },
) {
  const search = filters.search?.trim().toLocaleLowerCase();

  return followUps
    .filter((followUp) => !filters.activeOnly || isActiveFollowUp(followUp))
    .filter((followUp) => !filters.owner || filters.owner === "All staff" || followUp.owner === filters.owner)
    .filter((followUp) => {
      if (!filters.status || filters.status === "All statuses") return true;
      return Array.isArray(filters.status)
        ? filters.status.length === 0 || filters.status.includes(followUp.status)
        : followUp.status === filters.status;
    })
    .filter((followUp) => !filters.type || filters.type === "All types" || followUp.type === filters.type)
    .filter((followUp) => !filters.subjectId || filters.subjectId === "All people" || followUp.subjectId === filters.subjectId)
    .filter((followUp) => !search || [followUp.name, followUp.note, followUp.owner, followUp.resultNote]
      .some((value) => value.toLocaleLowerCase().includes(search)))
    .sort(compareFollowUps);
}

export function getFollowUpThread(
  followUps: FollowUp[],
  followUp: FollowUp,
) {
  const threadId = followUp.threadId || followUp.id;
  return followUps
    .filter((item) => (item.threadId || item.id) === threadId || item.id === followUp.parentId)
    .sort((left, right) => {
      const depth = (item: FollowUp) => followUpDepth(item, followUps);
      return depth(left) - depth(right)
        || left.date.localeCompare(right.date)
        || (left.updatedAt || "").localeCompare(right.updatedAt || "");
    });
}

function followUpDepth(followUp: FollowUp, followUps: FollowUp[]) {
  let depth = 0;
  let parentId = followUp.parentId;
  const visited = new Set<string>([followUp.id]);
  while (parentId && !visited.has(parentId)) {
    visited.add(parentId);
    depth += 1;
    parentId = followUps.find((item) => item.id === parentId)?.parentId;
  }
  return depth;
}

export function mergeFollowUps(workbookFollowUps: FollowUp[], localFollowUps: FollowUp[]) {
  const edits = new Map(localFollowUps.map((followUp) => [followUp.id, followUp]));
  const merged = workbookFollowUps.map((followUp) => edits.get(followUp.id) || followUp);
  const workbookIds = new Set(workbookFollowUps.map((followUp) => followUp.id));
  return [...merged, ...localFollowUps.filter((followUp) => !workbookIds.has(followUp.id))];
}

export function localDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function shiftDate(date: string, days: number) {
  const parsed = new Date(`${date}T12:00:00`);
  parsed.setDate(parsed.getDate() + days);
  return localDateString(parsed);
}

export function formatDate(date: string) {
  if (!date) return "—";
  const parsed = new Date(`${date}T12:00:00`);
  if (Number.isNaN(parsed.getTime())) return date;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(parsed);
}

