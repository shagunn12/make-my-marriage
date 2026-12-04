"use client";

import Link from "next/link";
import { useMemo, useState, type FormEvent } from "react";
import type { WeddingTask } from "@/lib/tasks/repository";

function formatDueDate(value: string | null): string {
  if (!value) return "No due date";
  const date = new Date(`${value}T00:00:00`);
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" }).format(date);
}

async function responseError(response: Response): Promise<string> {
  const result = await response.json().catch(() => ({})) as { error?: string };
  return result.error ?? "We couldn’t save that change. Please try again.";
}

function sortTasks(tasks: WeddingTask[]): WeddingTask[] {
  return tasks.sort((a, b) => {
    if (a.status !== b.status) return a.status === "OPEN" ? -1 : 1;
    if (a.dueDate === null) return b.dueDate === null ? b.createdAt.localeCompare(a.createdAt) : 1;
    if (b.dueDate === null) return -1;
    return a.dueDate.localeCompare(b.dueDate) || b.createdAt.localeCompare(a.createdAt);
  });
}

export default function WeddingTasks({
  workspaceSlug,
  initialTasks,
  mode = "full",
}: {
  workspaceSlug: string;
  initialTasks: WeddingTask[];
  mode?: "preview" | "full";
}) {
  const [tasks, setTasks] = useState(initialTasks);
  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [pendingTask, setPendingTask] = useState("");
  const [editingTask, setEditingTask] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDueDate, setEditDueDate] = useState("");
  const [filter, setFilter] = useState<"OPEN" | "COMPLETED" | "ALL">("OPEN");
  const baseUrl = `/api/workspace/${encodeURIComponent(workspaceSlug)}/tasks`;
  const openCount = useMemo(() => tasks.filter((task) => task.status === "OPEN").length, [tasks]);
  const completedCount = useMemo(() => tasks.filter((task) => task.status === "COMPLETED").length, [tasks]);
  const displayedTasks = useMemo(() => {
    if (mode === "preview") return tasks.filter((task) => task.status === "OPEN").slice(0, 4);
    return filter === "ALL" ? tasks : tasks.filter((task) => task.status === filter);
  }, [filter, mode, tasks]);
  const emptyState = mode === "full" && filter === "COMPLETED"
    ? { title: "No completed tasks yet", description: "Completed items will collect here." }
    : mode === "full" && filter === "OPEN" && completedCount > 0
      ? { title: "No open tasks", description: "You’re all caught up. Switch to Completed to review finished tasks." }
      : mode === "preview" && openCount === 0 && completedCount > 0
        ? { title: "You’re all caught up", description: "Your completed wedding tasks are in the full task list." }
        : { title: "Your task list starts here", description: "Add a task to keep the next step clear for both of you." };

  async function addTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const submittedTitle = String(formData.get("title") ?? "");
    const submittedDueDate = String(formData.get("dueDate") ?? "");
    setBusy(true);
    setError("");
    try {
      const response = await fetch(baseUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: submittedTitle, dueDate: submittedDueDate || null }),
      });
      if (!response.ok) throw new Error(await responseError(response));
      const result = await response.json() as { task: WeddingTask };
      setTasks((current) => sortTasks([...current, result.task]));
      setTitle("");
      setDueDate("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "We couldn’t add that task.");
    } finally {
      setBusy(false);
    }
  }

  async function setTaskStatus(task: WeddingTask) {
    setPendingTask(task.id);
    setError("");
    const status = task.status === "OPEN" ? "COMPLETED" : "OPEN";
    try {
      const response = await fetch(`${baseUrl}/${task.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!response.ok) throw new Error(await responseError(response));
      setTasks((current) => sortTasks(current.map((item) => item.id === task.id ? { ...item, status } : item)));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "We couldn’t update that task.");
    } finally {
      setPendingTask("");
    }
  }

  function startEdit(task: WeddingTask) {
    setEditingTask(task.id);
    setEditTitle(task.title);
    setEditDueDate(task.dueDate ?? "");
    setError("");
  }

  async function saveEdit(event: FormEvent<HTMLFormElement>, taskId: string) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const submittedTitle = String(formData.get("title") ?? "");
    const submittedDueDate = String(formData.get("dueDate") ?? "");
    setPendingTask(taskId);
    setError("");
    try {
      const response = await fetch(`${baseUrl}/${taskId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: submittedTitle, dueDate: submittedDueDate || null }),
      });
      if (!response.ok) throw new Error(await responseError(response));
      setTasks((current) => sortTasks(current.map((task) => task.id === taskId ? { ...task, title: submittedTitle.trim(), dueDate: submittedDueDate || null } : task)));
      setEditingTask(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "We couldn’t update that task.");
    } finally {
      setPendingTask("");
    }
  }

  async function removeTask(task: WeddingTask) {
    if (!window.confirm(`Remove “${task.title}” from the wedding task list?`)) return;
    setPendingTask(task.id);
    setError("");
    try {
      const response = await fetch(`${baseUrl}/${task.id}`, { method: "DELETE" });
      if (!response.ok) throw new Error(await responseError(response));
      setTasks((current) => current.filter((item) => item.id !== task.id));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "We couldn’t remove that task.");
    } finally {
      setPendingTask("");
    }
  }

  return <section className={`admin-panel wedding-tasks wedding-tasks-${mode}${mode === "preview" ? " admin-action-panel" : ""}`} id="tasks" aria-labelledby={`wedding-tasks-heading-${mode}`}>
    <div className="admin-panel-heading wedding-tasks-heading">
      <div><p className="admin-eyebrow">PLAN IT TOGETHER</p><h2 id={`wedding-tasks-heading-${mode}`}>Wedding tasks</h2><p className="wedding-tasks-summary">{openCount} {openCount === 1 ? "task" : "tasks"} to do</p></div>
      {mode === "preview" && <Link className="admin-text-action" href={`/workspace/${workspaceSlug}/tasks`}>All tasks <span aria-hidden="true">→</span></Link>}
      {mode === "full" && <span className="wedding-task-total">{tasks.length} total</span>}
    </div>

    {mode === "preview" && tasks.length > 0 && <div className="wedding-task-progress">
      <div><span>{completedCount} of {tasks.length} completed</span><span>{Math.round((completedCount / tasks.length) * 100)}%</span></div>
      <progress value={completedCount} max={tasks.length} aria-label={`${completedCount} of ${tasks.length} wedding tasks completed`}/>
    </div>}

    <form className="wedding-task-form" onSubmit={addTask}>
      <label className="sr-only" htmlFor={`new-task-title-${mode}`}>New task</label>
      <input id={`new-task-title-${mode}`} name="title" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="What needs to be done?" maxLength={140} minLength={2} required />
      <label className="sr-only" htmlFor={`new-task-date-${mode}`}>Due date (optional)</label>
      <input id={`new-task-date-${mode}`} name="dueDate" type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} aria-label="Due date (optional)" />
      <button type="submit" disabled={busy}>{busy ? "Adding…" : "Add task"}</button>
    </form>

    {mode === "full" && <div className="wedding-task-filters" role="group" aria-label="Filter tasks">
      {(["OPEN", "COMPLETED", "ALL"] as const).map((value) => <button key={value} type="button" className={filter === value ? "is-selected" : ""} onClick={() => setFilter(value)}>{value === "OPEN" ? "To do" : value === "COMPLETED" ? "Completed" : "All tasks"}</button>)}
    </div>}

    {error && <p className="wedding-task-error" role="alert">{error}</p>}
    {displayedTasks.length === 0 ? <div className="wedding-tasks-empty"><span aria-hidden="true">✦</span><strong>{emptyState.title}</strong><p>{emptyState.description}</p></div> : <ul className="wedding-task-list">
      {displayedTasks.map((task) => <li className={`wedding-task-row${task.status === "COMPLETED" ? " is-completed" : ""}`} key={task.id}>
        <button className="wedding-task-check" type="button" onClick={() => setTaskStatus(task)} disabled={pendingTask === task.id} aria-label={task.status === "OPEN" ? `Mark ${task.title} complete` : `Reopen ${task.title}`}>{task.status === "COMPLETED" ? "✓" : ""}</button>
        {editingTask === task.id ? <form className="wedding-task-edit" onSubmit={(event) => void saveEdit(event, task.id)}>
          <input aria-label="Edit task name" name="title" value={editTitle} onChange={(event) => setEditTitle(event.target.value)} maxLength={140} minLength={2}/>
          <input aria-label="Edit due date" name="dueDate" type="date" value={editDueDate} onChange={(event) => setEditDueDate(event.target.value)}/>
          <button type="submit" disabled={pendingTask === task.id}>Save</button><button type="button" className="wedding-task-cancel" onClick={() => setEditingTask(null)}>Cancel</button>
        </form> : <>
          <div className="wedding-task-copy"><strong>{task.title}</strong><small>{task.dueDate ? `Due ${formatDueDate(task.dueDate)}` : "No due date"}</small></div>
          <div className="wedding-task-actions"><button type="button" onClick={() => startEdit(task)} disabled={pendingTask === task.id}>Edit</button><button type="button" onClick={() => removeTask(task)} disabled={pendingTask === task.id}>Remove</button></div>
        </>}
      </li>)}
    </ul>}
  </section>;
}
