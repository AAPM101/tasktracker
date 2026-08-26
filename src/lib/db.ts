import { promises as fs } from "fs";
import path from "path";
import type { ActionItem, DataStore, Meeting } from "./types";

// The JSON file at DATA_FILE is this app's source of truth for meetings and
// action items. It's intentionally simple (no external database to stand up)
// so the tracker works out of the box; swap this module for a real database
// client later without touching any callers, since everything goes through
// the functions below.
const DATA_DIR = path.join(process.cwd(), "data");
const DATA_FILE = path.join(DATA_DIR, "store.json");

const EMPTY_STORE: DataStore = { meetings: [], actionItems: [] };

// Serializes reads/writes within this process so concurrent API requests
// can't interleave a read-modify-write and clobber each other's changes.
let queue: Promise<unknown> = Promise.resolve();
function serialize<T>(fn: () => Promise<T>): Promise<T> {
  const run = queue.then(fn, fn);
  queue = run.catch(() => undefined);
  return run;
}

async function readStoreRaw(): Promise<DataStore> {
  try {
    const raw = await fs.readFile(DATA_FILE, "utf-8");
    const parsed = JSON.parse(raw) as Partial<DataStore>;
    return {
      meetings: parsed.meetings ?? [],
      actionItems: parsed.actionItems ?? [],
    };
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") {
      return { ...EMPTY_STORE };
    }
    throw err;
  }
}

async function writeStoreRaw(store: DataStore): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmpFile = `${DATA_FILE}.tmp-${process.pid}-${Date.now()}`;
  await fs.writeFile(tmpFile, JSON.stringify(store, null, 2), "utf-8");
  await fs.rename(tmpFile, DATA_FILE);
}

async function mutate<T>(fn: (store: DataStore) => T): Promise<T> {
  return serialize(async () => {
    const store = await readStoreRaw();
    const result = fn(store);
    await writeStoreRaw(store);
    return result;
  });
}

export function newId(): string {
  return crypto.randomUUID();
}

export async function getStore(): Promise<DataStore> {
  return serialize(() => readStoreRaw());
}

// ---- Action items ----------------------------------------------------

export async function listActionItems(): Promise<ActionItem[]> {
  const store = await getStore();
  return store.actionItems;
}

export async function getActionItem(id: string): Promise<ActionItem | undefined> {
  const store = await getStore();
  return store.actionItems.find((item) => item.id === id);
}

export type NewActionItem = Pick<ActionItem, "title"> &
  Partial<Omit<ActionItem, "id" | "title" | "createdAt" | "updatedAt">>;

export async function createActionItem(input: NewActionItem): Promise<ActionItem> {
  return mutate((store) => {
    const now = new Date().toISOString();
    const item: ActionItem = {
      id: newId(),
      title: input.title,
      description: input.description ?? "",
      assignee: input.assignee ?? "",
      status: input.status ?? "open",
      dueDate: input.dueDate ?? null,
      meetingId: input.meetingId ?? null,
      sourceType: input.sourceType ?? "manual",
      sourceUrl: input.sourceUrl ?? null,
      sourceExcerpt: input.sourceExcerpt ?? null,
      confluencePageId: input.confluencePageId ?? null,
      createdAt: now,
      updatedAt: now,
    };
    store.actionItems.push(item);
    return item;
  });
}

export async function createActionItems(inputs: NewActionItem[]): Promise<ActionItem[]> {
  return mutate((store) => {
    const now = new Date().toISOString();
    const created = inputs.map((input): ActionItem => ({
      id: newId(),
      title: input.title,
      description: input.description ?? "",
      assignee: input.assignee ?? "",
      status: input.status ?? "open",
      dueDate: input.dueDate ?? null,
      meetingId: input.meetingId ?? null,
      sourceType: input.sourceType ?? "manual",
      sourceUrl: input.sourceUrl ?? null,
      sourceExcerpt: input.sourceExcerpt ?? null,
      confluencePageId: input.confluencePageId ?? null,
      createdAt: now,
      updatedAt: now,
    }));
    store.actionItems.push(...created);
    return created;
  });
}

export async function updateActionItem(
  id: string,
  patch: Partial<Omit<ActionItem, "id" | "createdAt">>,
): Promise<ActionItem | undefined> {
  return mutate((store) => {
    const item = store.actionItems.find((i) => i.id === id);
    if (!item) return undefined;
    Object.assign(item, patch, { updatedAt: new Date().toISOString() });
    return item;
  });
}

export async function deleteActionItem(id: string): Promise<boolean> {
  return mutate((store) => {
    const before = store.actionItems.length;
    store.actionItems = store.actionItems.filter((i) => i.id !== id);
    return store.actionItems.length < before;
  });
}

// ---- Meetings -----------------------------------------------------------

export async function listMeetings(): Promise<Meeting[]> {
  const store = await getStore();
  return store.meetings;
}

export async function getMeeting(id: string): Promise<Meeting | undefined> {
  const store = await getStore();
  return store.meetings.find((m) => m.id === id);
}

export type NewMeeting = Pick<Meeting, "title"> &
  Partial<Omit<Meeting, "id" | "title" | "createdAt" | "updatedAt">>;

export async function createMeeting(input: NewMeeting): Promise<Meeting> {
  return mutate((store) => {
    const now = new Date().toISOString();
    const meeting: Meeting = {
      id: newId(),
      title: input.title,
      date: input.date ?? now.slice(0, 10),
      attendees: input.attendees ?? [],
      notes: input.notes ?? "",
      createdAt: now,
      updatedAt: now,
    };
    store.meetings.push(meeting);
    return meeting;
  });
}

export async function updateMeeting(
  id: string,
  patch: Partial<Omit<Meeting, "id" | "createdAt">>,
): Promise<Meeting | undefined> {
  return mutate((store) => {
    const meeting = store.meetings.find((m) => m.id === id);
    if (!meeting) return undefined;
    Object.assign(meeting, patch, { updatedAt: new Date().toISOString() });
    return meeting;
  });
}

export async function deleteMeeting(id: string): Promise<boolean> {
  return mutate((store) => {
    const before = store.meetings.length;
    store.meetings = store.meetings.filter((m) => m.id !== id);
    return store.meetings.length < before;
  });
}

export async function listActionItemsForMeeting(meetingId: string): Promise<ActionItem[]> {
  const store = await getStore();
  return store.actionItems.filter((item) => item.meetingId === meetingId);
}
