export type ThemePreference = "auto" | "light" | "dark";

export interface Item {
  id: string;
  slotNumber: number;
  title: string;
  daysOfWeek: number[];
  startTime: string;
  endTime: string;
  remindBeforeMinutes: number;
  note: string;
  enabled: boolean;
  colorId: number;
  group: string;
}

export interface Note {
  id: string;
  text: string;
  createdAt: number;
  updatedAt: number;
  pinned: boolean;
}

export interface PomodoroDay {
  sessions: number;
  minutes: number;
}

export interface PomodoroStats {
  days: Record<string, PomodoroDay>;
}

export type PomodoroPhase = "focus" | "short" | "long";

/** One arm of the timer, measured on the wall clock so it stays correct while the app is closed.
    `completedFocus` is how many focus sessions had finished before this one, which is what decides
    whether the break that follows is the long one. */
export interface RunningSession {
  phase: PomodoroPhase;
  minutes: number;
  startedAt: number;
  endsAt: number;
  completedFocus: number;
}

/** What lives under `tempinum:v1:pomodoro`. The session is device-local: an export carries the history
    and never the running session. */
export interface StoredPomodoro extends PomodoroStats {
  session?: RunningSession | null;
}

export interface ExportFile {
  app: "tempinum";
  version: 4;
  items: Item[];
  notes: Note[];
  pomodoro?: PomodoroStats;
}

/** One bloc of a built-in timetable. The two timetables live in `src/templates.ts`; the shape is
    declared here because the edit sheet and the template preview both read it. */
export interface TemplateBloc {
  title: string;
  startTime: string;
  endTime: string;
  enabled: boolean;
  colorId: number;
  group: string;
}

export type TemplateKey = "student" | "worker";
