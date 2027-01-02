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
