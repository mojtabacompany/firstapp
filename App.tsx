import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  AppState,
  AppStateStatus,
  I18nManager,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import * as Notifications from "expo-notifications";

I18nManager.allowRTL(true);
I18nManager.forceRTL(true);

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

type TabKey = "home" | "focus" | "tasks" | "planner" | "stats";
type Priority = "low" | "medium" | "high";
type PlanView = "day" | "week" | "month";

type Task = {
  id: string;
  title: string;
  notes?: string;
  due: "today" | "tomorrow" | "week";
  priority: Priority;
  estimate: number;
  completed: boolean;
  createdAt: string;
};

type Habit = {
  id: string;
  title: string;
  icon: string;
  color: string;
  target: number;
  completions: Record<string, number>;
};

type PlanItem = {
  id: string;
  title: string;
  dateKey: string;
  start: string;
  duration: number;
  type: "study" | "work" | "life" | "break";
};

type FocusSession = {
  id: string;
  title: string;
  minutes: number;
  mode: string;
  dateKey: string;
  finishedAt: string;
};

type AppData = {
  tasks: Task[];
  habits: Habit[];
  plans: PlanItem[];
  sessions: FocusSession[];
  settings: {
    dailyGoalMinutes: number;
    strictMode: boolean;
  };
};

const STORAGE_KEY = "focusino_pro_v1";
const CREAM = "#FFF7EA";
const INK = "#202236";
const MUTED = "#7C7F8B";
const CARD = "#FFFFFF";
const SOFT = "#F4EFE6";
const CORAL = "#FF6B6B";
const PURPLE = "#7C5CFF";
const BLUE = "#45A3FF";
const GREEN = "#40C979";
const YELLOW = "#FFC84D";

const focusPresets = [
  { label: "فوکوس", minutes: 25, color: CORAL, emoji: "🎯" },
  { label: "دیپ فوکوس", minutes: 50, color: PURPLE, emoji: "⚡" },
  { label: "مطالعه کوتاه", minutes: 15, color: BLUE, emoji: "📘" },
  { label: "استراحت", minutes: 5, color: GREEN, emoji: "☕" },
];

function uid() {
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function dateKey(date = new Date()) {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

function addDays(days: number) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d;
}

function formatFa(date = new Date(), opts: Intl.DateTimeFormatOptions = {}) {
  try {
    return new Intl.DateTimeFormat("fa-IR", opts).format(date);
  } catch {
    return date.toLocaleDateString();
  }
}

function defaultData(): AppData {
  const today = dateKey();
  const tomorrow = dateKey(addDays(1));
  return {
    settings: { dailyGoalMinutes: 120, strictMode: false },
    sessions: [],
    tasks: [
      {
        id: uid(),
        title: "مرور درس یا پروژه اصلی امروز",
        notes: "اولویت شماره ۱ روز",
        due: "today",
        priority: "high",
        estimate: 50,
        completed: false,
        createdAt: new Date().toISOString(),
      },
      {
        id: uid(),
        title: "۳۰ دقیقه مطالعه بدون گوشی",
        due: "today",
        priority: "medium",
        estimate: 30,
        completed: false,
        createdAt: new Date().toISOString(),
      },
      {
        id: uid(),
        title: "برنامه‌ریزی کارهای هفته",
        due: "week",
        priority: "low",
        estimate: 20,
        completed: false,
        createdAt: new Date().toISOString(),
      },
    ],
    habits: [
      { id: uid(), title: "مطالعه", icon: "📚", color: BLUE, target: 1, completions: {} },
      { id: uid(), title: "ژورنال", icon: "🌿", color: GREEN, target: 1, completions: {} },
      { id: uid(), title: "مدیتیشن", icon: "🧘", color: "#E056C7", target: 1, completions: {} },
      { id: uid(), title: "دیپ فوکوس", icon: "⏱️", color: YELLOW, target: 1, completions: {} },
    ],
    plans: [
      { id: uid(), title: "فوکوس روی کار اصلی", dateKey: today, start: "09:00", duration: 50, type: "work" },
      { id: uid(), title: "استراحت و پیاده‌روی", dateKey: today, start: "11:00", duration: 20, type: "break" },
      { id: uid(), title: "مطالعه / یادگیری", dateKey: today, start: "16:00", duration: 45, type: "study" },
      { id: uid(), title: "چک‌لیست فردا", dateKey: tomorrow, start: "20:30", duration: 20, type: "life" },
    ],
  };
}

export default function App() {
  const [tab, setTab] = useState<TabKey>("home");
  const [data, setData] = useState<AppData>(defaultData());
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    loadData();
    Notifications.requestPermissionsAsync();
  }, []);

  const loadData = async () => {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      if (raw) setData(JSON.parse(raw));
    } catch {
      Alert.alert("خطا", "اطلاعات ذخیره‌شده خوانده نشد.");
    } finally {
      setLoaded(true);
    }
  };

  const updateData = async (next: AppData) => {
    setData(next);
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      Alert.alert("خطا", "ذخیره اطلاعات انجام نشد.");
    }
  };

  const todayMinutes = useMemo(
    () => data.sessions.filter((s) => s.dateKey === dateKey()).reduce((sum, s) => sum + s.minutes, 0),
    [data.sessions]
  );

  if (!loaded) {
    return (
      <SafeAreaView style={styles.loading}>
        <StatusBar barStyle="dark-content" />
        <Text style={styles.appName}>تمرکزینو</Text>
        <Text style={styles.mutedText}>در حال آماده‌سازی...</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" />
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.flex}>
        {tab === "home" && <HomeScreen data={data} updateData={updateData} todayMinutes={todayMinutes} go={setTab} />}
        {tab === "focus" && <FocusScreen data={data} updateData={updateData} />}
        {tab === "tasks" && <TasksScreen data={data} updateData={updateData} />}
        {tab === "planner" && <PlannerScreen data={data} updateData={updateData} />}
        {tab === "stats" && <StatsScreen data={data} updateData={updateData} />}
        <BottomNav active={tab} onChange={setTab} />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function AppHeader({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <View style={styles.header}>
      <Text style={styles.headerTitle}>{title}</Text>
      <Text style={styles.headerSub}>{subtitle}</Text>
    </View>
  );
}

function HomeScreen({ data, updateData, todayMinutes, go }: { data: AppData; updateData: (d: AppData) => void; todayMinutes: number; go: (t: TabKey) => void }) {
  const today = dateKey();
  const goal = data.settings.dailyGoalMinutes;
  const progress = Math.min(100, Math.round((todayMinutes / goal) * 100));
  const todayTasks = data.tasks.filter((t) => t.due === "today");
  const doneTasks = todayTasks.filter((t) => t.completed).length;
  const plans = data.plans.filter((p) => p.dateKey === today).sort((a, b) => a.start.localeCompare(b.start));

  const toggleHabit = async (habit: Habit) => {
    const count = habit.completions[today] || 0;
    const completions = { ...habit.completions, [today]: count >= habit.target ? 0 : count + 1 };
    await updateData({ ...data, habits: data.habits.map((h) => (h.id === habit.id ? { ...h, completions } : h)) });
    Haptics.selectionAsync();
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
      <AppHeader title="امروز" subtitle={formatFa(new Date(), { weekday: "long", day: "numeric", month: "long" })} />

      <LinearGradient colors={["#FFE0A8", "#FF8D8D", "#7C5CFF"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.heroGlow}>
        <View style={styles.heroInner}>
          <Text style={styles.heroEmoji}>👍</Text>
          <Text style={styles.heroPercent}>{progress}%</Text>
          <Text style={styles.heroCaption}>پیشرفت هدف تمرکز امروز</Text>
          <View style={styles.goalRow}>
            <Text style={styles.goalText}>{todayMinutes} دقیقه انجام شده</Text>
            <Text style={styles.goalText}>هدف: {goal} دقیقه</Text>
          </View>
        </View>
      </LinearGradient>

      <View style={styles.floatingCard}>
        <View style={[styles.iconBox, { backgroundColor: "#E8F4FF" }]}><Text style={styles.iconText}>📘</Text></View>
        <View style={styles.cardFill}>
          <Text style={styles.cardTitle}>فوکوس بعدی</Text>
          <Text style={styles.cardSub}>{todayTasks.find((t) => !t.completed)?.title || "همه کارهای امروز انجام شده"}</Text>
          <ProgressBar progress={Math.min(1, todayMinutes / goal)} color={BLUE} />
        </View>
        <Pressable style={styles.smallRoundButton} onPress={() => go("focus")}><Text style={styles.smallRoundText}>شروع</Text></Pressable>
      </View>

      <SectionTitle title="عادت‌های امروز" action="مدیریت" onPress={() => go("stats")} />
      <View style={styles.habitGrid}>
        {data.habits.map((habit) => {
          const done = (habit.completions[today] || 0) >= habit.target;
          return (
            <Pressable key={habit.id} onPress={() => toggleHabit(habit)} style={[styles.habitCard, done && styles.habitCardDone]}>
              <Text style={styles.habitIcon}>{habit.icon}</Text>
              <Text style={styles.habitTitle}>{habit.title}</Text>
              <ProgressBar progress={done ? 1 : 0.25} color={habit.color} />
              <Text style={[styles.habitStatus, done && { color: GREEN }]}>{done ? "انجام شد" : "در انتظار"}</Text>
            </Pressable>
          );
        })}
      </View>

      <SectionTitle title="برنامه امروز" action="همه" onPress={() => go("planner")} />
      <View style={styles.card}>
        {plans.length === 0 ? <EmptyText text="برای امروز برنامه‌ای ثبت نشده." /> : plans.map((p) => <PlanRow key={p.id} item={p} />)}
      </View>

      <SectionTitle title="کارهای امروز" action={`${doneTasks}/${todayTasks.length}`} onPress={() => go("tasks")} />
      <View style={styles.card}>
        {todayTasks.slice(0, 4).map((task) => (
          <TaskMiniRow key={task.id} task={task} onToggle={() => updateData({ ...data, tasks: data.tasks.map((t) => (t.id === task.id ? { ...t, completed: !t.completed } : t)) })} />
        ))}
      </View>
    </ScrollView>
  );
}

function FocusScreen({ data, updateData }: { data: AppData; updateData: (d: AppData) => void }) {
  const [preset, setPreset] = useState(focusPresets[0]);
  const [secondsLeft, setSecondsLeft] = useState(focusPresets[0].minutes * 60);
  const [running, setRunning] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(data.tasks.find((t) => !t.completed)?.id || null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const lastBackgroundAt = useRef<number | null>(null);

  const selectedTask = data.tasks.find((t) => t.id === selectedTaskId);
  const total = preset.minutes * 60;
  const progress = 1 - secondsLeft / total;

  useEffect(() => {
    const sub = AppState.addEventListener("change", onAppState);
    return () => sub.remove();
  }, [running, secondsLeft]);

  useEffect(() => {
    if (running) {
      timerRef.current = setInterval(() => {
        setSecondsLeft((s) => {
          if (s <= 1) {
            completeSession();
            return preset.minutes * 60;
          }
          return s - 1;
        });
      }, 1000);
    } else if (timerRef.current) {
      clearInterval(timerRef.current);
    }
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [running, preset.minutes]);

  const onAppState = (state: AppStateStatus) => {
    if (!running) return;
    if (state !== "active") lastBackgroundAt.current = Date.now();
    if (state === "active" && lastBackgroundAt.current) {
      const gone = Math.floor((Date.now() - lastBackgroundAt.current) / 1000);
      setSecondsLeft((s) => Math.max(1, s - gone));
      lastBackgroundAt.current = null;
    }
  };

  const changePreset = (p: typeof focusPresets[number]) => {
    setPreset(p);
    setSecondsLeft(p.minutes * 60);
    setRunning(false);
  };

  const completeSession = async () => {
    setRunning(false);
    const session: FocusSession = {
      id: uid(),
      title: selectedTask?.title || preset.label,
      minutes: preset.minutes,
      mode: preset.label,
      dateKey: dateKey(),
      finishedAt: new Date().toISOString(),
    };
    const taskUpdate = selectedTask
      ? data.tasks.map((t) => (t.id === selectedTask.id ? { ...t, completed: true } : t))
      : data.tasks;
    await updateData({ ...data, tasks: taskUpdate, sessions: [session, ...data.sessions] });
    await Notifications.scheduleNotificationAsync({
      content: { title: "جلسه کامل شد 🎉", body: `${preset.minutes} دقیقه تمرکز به آمار امروزت اضافه شد.` },
      trigger: null,
    });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  const mm = Math.floor(secondsLeft / 60).toString().padStart(2, "0");
  const ss = (secondsLeft % 60).toString().padStart(2, "0");

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
      <AppHeader title="فوکوس تایمر" subtitle="تمرکز عمیق، استراحت کوتاه، رکورد روزانه" />

      <View style={styles.presetRow}>
        {focusPresets.map((p) => (
          <Pressable key={p.label} style={[styles.presetChip, preset.label === p.label && { backgroundColor: p.color }]} onPress={() => changePreset(p)}>
            <Text style={[styles.presetText, preset.label === p.label && styles.presetTextActive]}>{p.emoji} {p.label}</Text>
          </Pressable>
        ))}
      </View>

      <LinearGradient colors={[preset.color, "#202236"]} style={styles.focusCard}>
        <Text style={styles.focusMode}>{preset.label}</Text>
        <Text style={styles.timerText}>{mm}:{ss}</Text>
        <Text style={styles.focusTask}>{selectedTask?.title || "یک کار برای این جلسه انتخاب کن"}</Text>
        <View style={styles.timerBars}>
          {Array.from({ length: 18 }).map((_, i) => (
            <View key={i} style={[styles.timerBar, { opacity: i / 18 < progress ? 1 : 0.25, height: 18 + ((i % 5) * 6) }]} />
          ))}
        </View>
        <View style={styles.focusActions}>
          <Pressable style={styles.playButton} onPress={() => setRunning(!running)}>
            <Text style={styles.playText}>{running ? "توقف" : "شروع"}</Text>
          </Pressable>
          <Pressable style={styles.ghostButton} onPress={() => { setRunning(false); setSecondsLeft(preset.minutes * 60); }}>
            <Text style={styles.ghostText}>ریست</Text>
          </Pressable>
        </View>
      </LinearGradient>

      <SectionTitle title="انتخاب کار برای تمرکز" action="کارها" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.taskPicker}>
        {data.tasks.filter((t) => !t.completed).map((task) => (
          <Pressable key={task.id} onPress={() => setSelectedTaskId(task.id)} style={[styles.pickTask, selectedTaskId === task.id && styles.pickTaskActive]}>
            <Text style={styles.pickTaskTitle}>{task.title}</Text>
            <Text style={styles.pickTaskSub}>{task.estimate} دقیقه • {priorityLabel(task.priority)}</Text>
          </Pressable>
        ))}
      </ScrollView>

      <SectionTitle title="جلسه‌های اخیر" action={`${data.sessions.length} جلسه`} />
      <View style={styles.card}>
        {data.sessions.slice(0, 5).length === 0 ? <EmptyText text="هنوز جلسه‌ای ثبت نشده. اولین فوکوس را شروع کن." /> : data.sessions.slice(0, 5).map((s) => <SessionRow key={s.id} session={s} />)}
      </View>
    </ScrollView>
  );
}

function TasksScreen({ data, updateData }: { data: AppData; updateData: (d: AppData) => void }) {
  const [title, setTitle] = useState("");
  const [due, setDue] = useState<Task["due"]>("today");
  const [priority, setPriority] = useState<Priority>("medium");
  const [filter, setFilter] = useState<"all" | "open" | "done">("open");

  const tasks = data.tasks.filter((t) => filter === "all" || (filter === "open" ? !t.completed : t.completed));

  const addTask = async () => {
    if (!title.trim()) return;
    const task: Task = { id: uid(), title: title.trim(), due, priority, estimate: priority === "high" ? 50 : 25, completed: false, createdAt: new Date().toISOString() };
    await updateData({ ...data, tasks: [task, ...data.tasks] });
    setTitle("");
    Haptics.selectionAsync();
  };

  const removeTask = (id: string) => Alert.alert("حذف کار", "این کار حذف شود؟", [
    { text: "نه", style: "cancel" },
    { text: "حذف", style: "destructive", onPress: () => updateData({ ...data, tasks: data.tasks.filter((t) => t.id !== id) }) },
  ]);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
      <AppHeader title="تودو لیست" subtitle="کارهای امروز، هفته و اولویت‌های مهم" />

      <View style={styles.addCard}>
        <TextInput value={title} onChangeText={setTitle} placeholder="مثلاً: ۲۵ دقیقه تمرین ریاضی" placeholderTextColor="#A7A7B5" style={styles.input} textAlign="right" />
        <View style={styles.chipsRow}>
          <Chip label="امروز" active={due === "today"} onPress={() => setDue("today")} />
          <Chip label="فردا" active={due === "tomorrow"} onPress={() => setDue("tomorrow")} />
          <Chip label="این هفته" active={due === "week"} onPress={() => setDue("week")} />
        </View>
        <View style={styles.chipsRow}>
          <Chip label="معمولی" active={priority === "low"} onPress={() => setPriority("low")} />
          <Chip label="مهم" active={priority === "medium"} onPress={() => setPriority("medium")} />
          <Chip label="فوری" active={priority === "high"} onPress={() => setPriority("high")} />
        </View>
        <Pressable style={styles.fullButton} onPress={addTask}><Text style={styles.fullButtonText}>افزودن کار</Text></Pressable>
      </View>

      <View style={styles.segment}>
        <Chip label="باز" active={filter === "open"} onPress={() => setFilter("open")} />
        <Chip label="انجام‌شده" active={filter === "done"} onPress={() => setFilter("done")} />
        <Chip label="همه" active={filter === "all"} onPress={() => setFilter("all")} />
      </View>

      <View style={styles.card}>
        {tasks.length === 0 ? <EmptyText text="کاری در این بخش نیست." /> : tasks.map((task) => (
          <TaskRow
            key={task.id}
            task={task}
            onToggle={() => updateData({ ...data, tasks: data.tasks.map((t) => (t.id === task.id ? { ...t, completed: !t.completed } : t)) })}
            onDelete={() => removeTask(task.id)}
          />
        ))}
      </View>
    </ScrollView>
  );
}

function PlannerScreen({ data, updateData }: { data: AppData; updateData: (d: AppData) => void }) {
  const [view, setView] = useState<PlanView>("day");
  const [title, setTitle] = useState("");
  const [start, setStart] = useState("18:00");
  const [duration, setDuration] = useState("25");

  const addPlan = async () => {
    if (!title.trim()) return;
    const item: PlanItem = { id: uid(), title: title.trim(), dateKey: dateKey(), start, duration: Number(duration) || 25, type: "study" };
    await updateData({ ...data, plans: [...data.plans, item] });
    setTitle("");
  };

  const removePlan = (id: string) => updateData({ ...data, plans: data.plans.filter((p) => p.id !== id) });

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
      <AppHeader title="برنامه‌ریزی" subtitle="روزانه، هفتگی و ماهانه" />
      <View style={styles.segment}>
        <Chip label="روزانه" active={view === "day"} onPress={() => setView("day")} />
        <Chip label="هفتگی" active={view === "week"} onPress={() => setView("week")} />
        <Chip label="ماهانه" active={view === "month"} onPress={() => setView("month")} />
      </View>

      <View style={styles.addCard}>
        <Text style={styles.formLabel}>افزودن برنامه امروز</Text>
        <TextInput value={title} onChangeText={setTitle} placeholder="عنوان برنامه" placeholderTextColor="#A7A7B5" style={styles.input} textAlign="right" />
        <View style={styles.inputRow}>
          <TextInput value={start} onChangeText={setStart} placeholder="18:00" style={[styles.input, styles.halfInput]} textAlign="center" />
          <TextInput value={duration} onChangeText={setDuration} placeholder="25" keyboardType="number-pad" style={[styles.input, styles.halfInput]} textAlign="center" />
        </View>
        <Pressable style={styles.fullButton} onPress={addPlan}><Text style={styles.fullButtonText}>ثبت در برنامه امروز</Text></Pressable>
      </View>

      {view === "day" && <DayPlan data={data} onRemove={removePlan} />}
      {view === "week" && <WeekPlan data={data} />}
      {view === "month" && <MonthPlan data={data} />}
    </ScrollView>
  );
}

function DayPlan({ data, onRemove }: { data: AppData; onRemove: (id: string) => void }) {
  const plans = data.plans.filter((p) => p.dateKey === dateKey()).sort((a, b) => a.start.localeCompare(b.start));
  return (
    <View style={styles.card}>
      {plans.length === 0 ? <EmptyText text="برای امروز چیزی ثبت نشده." /> : plans.map((p) => (
        <Pressable key={p.id} onLongPress={() => onRemove(p.id)}>
          <PlanRow item={p} />
        </Pressable>
      ))}
    </View>
  );
}

function WeekPlan({ data }: { data: AppData }) {
  const days = Array.from({ length: 7 }).map((_, i) => addDays(i));
  return (
    <View style={styles.card}>
      {days.map((d) => {
        const key = dateKey(d);
        const plans = data.plans.filter((p) => p.dateKey === key);
        return (
          <View key={key} style={styles.weekRow}>
            <View style={styles.weekDay}><Text style={styles.weekDayText}>{formatFa(d, { weekday: "short" })}</Text><Text style={styles.weekDate}>{formatFa(d, { day: "numeric" })}</Text></View>
            <View style={styles.weekItems}>{plans.length === 0 ? <Text style={styles.weekEmpty}>آزاد</Text> : plans.slice(0, 3).map((p) => <Text key={p.id} style={styles.weekItem}>• {p.start} {p.title}</Text>)}</View>
          </View>
        );
      })}
    </View>
  );
}

function MonthPlan({ data }: { data: AppData }) {
  const days = Array.from({ length: 30 }).map((_, i) => addDays(i));
  return (
    <View style={styles.monthGrid}>
      {days.map((d) => {
        const key = dateKey(d);
        const count = data.plans.filter((p) => p.dateKey === key).length + data.sessions.filter((s) => s.dateKey === key).length;
        return (
          <View key={key} style={[styles.monthCell, count > 0 && styles.monthCellActive]}>
            <Text style={styles.monthNumber}>{formatFa(d, { day: "numeric" })}</Text>
            <View style={[styles.monthDot, { opacity: count > 0 ? 1 : 0.2 }]} />
          </View>
        );
      })}
    </View>
  );
}

function StatsScreen({ data, updateData }: { data: AppData; updateData: (d: AppData) => void }) {
  const [habitTitle, setHabitTitle] = useState("");
  const totalMinutes = data.sessions.reduce((sum, s) => sum + s.minutes, 0);
  const today = dateKey();
  const week = Array.from({ length: 7 }).map((_, i) => dateKey(addDays(-6 + i)));
  const maxDay = Math.max(25, ...week.map((k) => data.sessions.filter((s) => s.dateKey === k).reduce((sum, s) => sum + s.minutes, 0)));

  const addHabit = async () => {
    if (!habitTitle.trim()) return;
    const colors = [BLUE, GREEN, CORAL, PURPLE, YELLOW];
    const habit: Habit = { id: uid(), title: habitTitle.trim(), icon: "⭐", color: colors[data.habits.length % colors.length], target: 1, completions: {} };
    await updateData({ ...data, habits: [...data.habits, habit] });
    setHabitTitle("");
  };

  const resetAll = () => Alert.alert("ریست کامل", "همه اطلاعات اپ پاک شود؟", [
    { text: "لغو", style: "cancel" },
    { text: "پاک کن", style: "destructive", onPress: () => updateData(defaultData()) },
  ]);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
      <AppHeader title="آمار و عادت‌ها" subtitle="روند تمرکز، رکوردها و چالش‌ها" />

      <View style={styles.statsGrid}>
        <StatCard label="کل تمرکز" value={`${totalMinutes}`} unit="دقیقه" color={CORAL} />
        <StatCard label="جلسه‌ها" value={`${data.sessions.length}`} unit="عدد" color={BLUE} />
        <StatCard label="کارهای انجام‌شده" value={`${data.tasks.filter((t) => t.completed).length}`} unit="کار" color={GREEN} />
        <StatCard label="عادت فعال" value={`${data.habits.filter((h) => (h.completions[today] || 0) >= h.target).length}`} unit="امروز" color={PURPLE} />
      </View>

      <SectionTitle title="نمودار ۷ روز اخیر" action="دقیقه" />
      <View style={styles.chartCard}>
        {week.map((k, i) => {
          const minutes = data.sessions.filter((s) => s.dateKey === k).reduce((sum, s) => sum + s.minutes, 0);
          return (
            <View key={k} style={styles.chartColumn}>
              <View style={[styles.chartBar, { height: 18 + (minutes / maxDay) * 110 }]} />
              <Text style={styles.chartLabel}>{formatFa(addDays(-6 + i), { weekday: "short" })}</Text>
            </View>
          );
        })}
      </View>

      <SectionTitle title="عادت‌ها" action="تکمیل امروز با لمس" />
      <View style={styles.addCard}>
        <TextInput value={habitTitle} onChangeText={setHabitTitle} placeholder="عادت جدید؛ مثلاً: آب خوردن" placeholderTextColor="#A7A7B5" style={styles.input} textAlign="right" />
        <Pressable style={styles.fullButton} onPress={addHabit}><Text style={styles.fullButtonText}>افزودن عادت</Text></Pressable>
      </View>
      <View style={styles.card}>
        {data.habits.map((h) => <HabitRow key={h.id} habit={h} />)}
      </View>

      <Pressable style={styles.resetButton} onPress={resetAll}><Text style={styles.resetText}>ریست دیتای نمونه</Text></Pressable>
    </ScrollView>
  );
}

function BottomNav({ active, onChange }: { active: TabKey; onChange: (t: TabKey) => void }) {
  const items: { key: TabKey; label: string; icon: string }[] = [
    { key: "home", label: "خانه", icon: "🏠" },
    { key: "focus", label: "فوکوس", icon: "🎯" },
    { key: "tasks", label: "کارها", icon: "✅" },
    { key: "planner", label: "برنامه", icon: "📅" },
    { key: "stats", label: "آمار", icon: "📊" },
  ];
  return (
    <View style={styles.nav}>
      {items.map((it) => {
        const is = active === it.key;
        return (
          <Pressable key={it.key} style={[styles.navItem, is && styles.navItemActive]} onPress={() => onChange(it.key)}>
            <Text style={styles.navIcon}>{it.icon}</Text>
            <Text style={[styles.navLabel, is && styles.navLabelActive]}>{it.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function SectionTitle({ title, action, onPress }: { title: string; action?: string; onPress?: () => void }) {
  return (
    <View style={styles.sectionTitle}>
      <Text style={styles.sectionText}>{title}</Text>
      {!!action && <Pressable onPress={onPress}><Text style={styles.sectionAction}>{action}</Text></Pressable>}
    </View>
  );
}

function ProgressBar({ progress, color }: { progress: number; color: string }) {
  return <View style={styles.progressTrack}><View style={[styles.progressFill, { width: `${Math.max(5, Math.min(100, progress * 100))}%`, backgroundColor: color }]} /></View>;
}

function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return <Pressable style={[styles.chip, active && styles.chipActive]} onPress={onPress}><Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text></Pressable>;
}

function EmptyText({ text }: { text: string }) { return <Text style={styles.empty}>{text}</Text>; }

function TaskMiniRow({ task, onToggle }: { task: Task; onToggle: () => void }) {
  return (
    <Pressable style={styles.miniRow} onPress={onToggle}>
      <View style={[styles.check, task.completed && styles.checkDone]}><Text style={styles.checkMark}>{task.completed ? "✓" : ""}</Text></View>
      <View style={styles.cardFill}>
        <Text style={[styles.miniTitle, task.completed && styles.doneText]}>{task.title}</Text>
        <Text style={styles.miniSub}>{task.estimate} دقیقه • {priorityLabel(task.priority)}</Text>
      </View>
    </Pressable>
  );
}

function TaskRow({ task, onToggle, onDelete }: { task: Task; onToggle: () => void; onDelete: () => void }) {
  return (
    <Pressable style={styles.taskRow} onLongPress={onDelete} onPress={onToggle}>
      <View style={[styles.priorityPill, { backgroundColor: priorityColor(task.priority) }]} />
      <View style={styles.cardFill}>
        <Text style={[styles.taskTitle, task.completed && styles.doneText]}>{task.title}</Text>
        <Text style={styles.taskMeta}>{dueLabel(task.due)} • {task.estimate} دقیقه • {priorityLabel(task.priority)}</Text>
      </View>
      <View style={[styles.bigCheck, task.completed && styles.checkDone]}><Text style={styles.checkMark}>{task.completed ? "✓" : ""}</Text></View>
    </Pressable>
  );
}

function PlanRow({ item }: { item: PlanItem }) {
  return (
    <View style={styles.planRow}>
      <View style={[styles.planType, { backgroundColor: typeColor(item.type) }]} />
      <View style={styles.cardFill}>
        <Text style={styles.planTitle}>{item.title}</Text>
        <Text style={styles.planSub}>{item.start} • {item.duration} دقیقه</Text>
      </View>
      <Text style={styles.planEmoji}>{typeEmoji(item.type)}</Text>
    </View>
  );
}

function SessionRow({ session }: { session: FocusSession }) {
  return (
    <View style={styles.sessionRow}>
      <Text style={styles.sessionIcon}>🏆</Text>
      <View style={styles.cardFill}>
        <Text style={styles.sessionTitle}>{session.title}</Text>
        <Text style={styles.sessionSub}>{session.mode} • {session.minutes} دقیقه</Text>
      </View>
      <Text style={styles.sessionDate}>{session.dateKey.slice(5)}</Text>
    </View>
  );
}

function HabitRow({ habit }: { habit: Habit }) {
  const days = Array.from({ length: 7 }).map((_, i) => dateKey(addDays(-6 + i)));
  return (
    <View style={styles.habitRow}>
      <Text style={styles.habitRowIcon}>{habit.icon}</Text>
      <View style={styles.cardFill}>
        <Text style={styles.habitRowTitle}>{habit.title}</Text>
        <View style={styles.dotsRow}>{days.map((d) => <View key={d} style={[styles.dot, { backgroundColor: (habit.completions[d] || 0) >= habit.target ? habit.color : "#E7E2DA" }]} />)}</View>
      </View>
    </View>
  );
}

function StatCard({ label, value, unit, color }: { label: string; value: string; unit: string; color: string }) {
  return (
    <View style={styles.statCard}>
      <View style={[styles.statBadge, { backgroundColor: color }]} />
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statUnit}>{unit}</Text>
    </View>
  );
}

function priorityLabel(p: Priority) { return p === "high" ? "فوری" : p === "medium" ? "مهم" : "معمولی"; }
function priorityColor(p: Priority) { return p === "high" ? CORAL : p === "medium" ? YELLOW : GREEN; }
function dueLabel(d: Task["due"]) { return d === "today" ? "امروز" : d === "tomorrow" ? "فردا" : "این هفته"; }
function typeColor(t: PlanItem["type"]) { return t === "study" ? BLUE : t === "work" ? CORAL : t === "break" ? GREEN : PURPLE; }
function typeEmoji(t: PlanItem["type"]) { return t === "study" ? "📚" : t === "work" ? "💻" : t === "break" ? "☕" : "🌙"; }

const styles = StyleSheet.create({
  flex: { flex: 1 },
  safe: { flex: 1, backgroundColor: CREAM },
  loading: { flex: 1, backgroundColor: CREAM, alignItems: "center", justifyContent: "center" },
  appName: { fontSize: 38, fontWeight: "900", color: INK },
  mutedText: { color: MUTED, marginTop: 10 },
  screen: { flex: 1, backgroundColor: CREAM },
  scrollContent: { padding: 20, paddingBottom: 120 },
  header: { marginTop: 6, marginBottom: 18, alignItems: "flex-start" },
  headerTitle: { fontSize: 34, fontWeight: "900", color: INK, letterSpacing: -0.5 },
  headerSub: { marginTop: 6, fontSize: 15, color: MUTED },
  heroGlow: { width: 230, height: 230, borderRadius: 115, alignSelf: "center", alignItems: "center", justifyContent: "center", marginBottom: -20, shadowColor: CORAL, shadowOffset: { width: 0, height: 20 }, shadowOpacity: 0.25, shadowRadius: 30, elevation: 8 },
  heroInner: { width: 188, height: 188, borderRadius: 94, backgroundColor: "rgba(255,255,255,0.88)", alignItems: "center", justifyContent: "center", padding: 18 },
  heroEmoji: { fontSize: 24 },
  heroPercent: { fontSize: 52, fontWeight: "900", color: INK, marginTop: 4 },
  heroCaption: { color: MUTED, fontSize: 13, marginTop: -2 },
  goalRow: { marginTop: 12, width: "100%", flexDirection: "row-reverse", justifyContent: "space-between" },
  goalText: { color: INK, fontSize: 11, fontWeight: "700" },
  floatingCard: { backgroundColor: CARD, borderRadius: 24, padding: 16, flexDirection: "row-reverse", alignItems: "center", marginTop: 8, marginBottom: 20, shadowColor: "#000", shadowOffset: { width: 0, height: 14 }, shadowOpacity: 0.1, shadowRadius: 22, elevation: 5 },
  iconBox: { width: 52, height: 52, borderRadius: 16, alignItems: "center", justifyContent: "center", marginLeft: 12 },
  iconText: { fontSize: 27 },
  cardFill: { flex: 1 },
  cardTitle: { fontSize: 16, fontWeight: "900", color: INK, textAlign: "right" },
  cardSub: { fontSize: 12, color: MUTED, marginTop: 4, textAlign: "right" },
  smallRoundButton: { backgroundColor: INK, paddingVertical: 10, paddingHorizontal: 14, borderRadius: 16, marginRight: 10 },
  smallRoundText: { color: "white", fontWeight: "900", fontSize: 12 },
  sectionTitle: { flexDirection: "row-reverse", justifyContent: "space-between", alignItems: "center", marginTop: 18, marginBottom: 10 },
  sectionText: { fontSize: 20, fontWeight: "900", color: INK },
  sectionAction: { color: CORAL, fontWeight: "800", fontSize: 13 },
  habitGrid: { flexDirection: "row-reverse", flexWrap: "wrap", justifyContent: "space-between" },
  habitCard: { width: "48%", backgroundColor: CARD, borderRadius: 24, padding: 16, marginBottom: 12, shadowColor: "#000", shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.06, shadowRadius: 14, elevation: 2 },
  habitCardDone: { borderWidth: 1, borderColor: "#CDEEDB" },
  habitIcon: { fontSize: 28, textAlign: "right" },
  habitTitle: { fontSize: 15, fontWeight: "900", color: INK, marginVertical: 8, textAlign: "right" },
  habitStatus: { fontSize: 11, color: MUTED, marginTop: 8, fontWeight: "800", textAlign: "right" },
  progressTrack: { height: 7, backgroundColor: "#ECE6DD", borderRadius: 10, overflow: "hidden", marginTop: 8 },
  progressFill: { height: "100%", borderRadius: 10 },
  card: { backgroundColor: CARD, borderRadius: 24, padding: 14, shadowColor: "#000", shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.06, shadowRadius: 16, elevation: 2 },
  miniRow: { flexDirection: "row-reverse", alignItems: "center", paddingVertical: 10, borderBottomColor: "#F1EEE8", borderBottomWidth: 1 },
  check: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: "#D8D2C9", alignItems: "center", justifyContent: "center", marginLeft: 10 },
  bigCheck: { width: 34, height: 34, borderRadius: 17, borderWidth: 2, borderColor: "#D8D2C9", alignItems: "center", justifyContent: "center", marginRight: 10 },
  checkDone: { backgroundColor: GREEN, borderColor: GREEN },
  checkMark: { color: "white", fontWeight: "900" },
  miniTitle: { fontSize: 14, color: INK, fontWeight: "800", textAlign: "right" },
  miniSub: { fontSize: 12, color: MUTED, marginTop: 3, textAlign: "right" },
  doneText: { textDecorationLine: "line-through", color: "#B8B3AA" },
  presetRow: { flexDirection: "row-reverse", flexWrap: "wrap", marginBottom: 14 },
  presetChip: { paddingHorizontal: 14, paddingVertical: 10, backgroundColor: CARD, borderRadius: 18, marginLeft: 8, marginBottom: 8 },
  presetText: { color: INK, fontWeight: "800" },
  presetTextActive: { color: "white" },
  focusCard: { borderRadius: 34, padding: 24, minHeight: 360, alignItems: "center", justifyContent: "center", shadowColor: CORAL, shadowOffset: { width: 0, height: 18 }, shadowOpacity: 0.18, shadowRadius: 26, elevation: 5 },
  focusMode: { color: "rgba(255,255,255,0.75)", fontWeight: "900", marginBottom: 8 },
  timerText: { color: "white", fontSize: 74, fontWeight: "200", letterSpacing: 1 },
  focusTask: { color: "rgba(255,255,255,0.82)", textAlign: "center", marginTop: 8, minHeight: 40, lineHeight: 22 },
  timerBars: { height: 80, flexDirection: "row", alignItems: "center", justifyContent: "center", marginVertical: 18 },
  timerBar: { width: 5, borderRadius: 5, backgroundColor: "white", marginHorizontal: 3 },
  focusActions: { flexDirection: "row-reverse", alignItems: "center" },
  playButton: { width: 92, height: 92, borderRadius: 46, borderWidth: 2, borderColor: "rgba(255,255,255,0.75)", alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.18)", marginLeft: 14 },
  playText: { color: "white", fontSize: 18, fontWeight: "900" },
  ghostButton: { paddingHorizontal: 20, paddingVertical: 14, borderRadius: 16, backgroundColor: "rgba(255,255,255,0.15)" },
  ghostText: { color: "white", fontWeight: "900" },
  taskPicker: { paddingVertical: 4, paddingLeft: 20 },
  pickTask: { width: 180, backgroundColor: CARD, borderRadius: 22, padding: 16, marginLeft: 12, borderWidth: 1, borderColor: "transparent" },
  pickTaskActive: { borderColor: CORAL, backgroundColor: "#FFF1F1" },
  pickTaskTitle: { fontWeight: "900", color: INK, textAlign: "right", minHeight: 42 },
  pickTaskSub: { color: MUTED, fontSize: 12, marginTop: 8, textAlign: "right" },
  sessionRow: { flexDirection: "row-reverse", alignItems: "center", paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: "#F1EEE8" },
  sessionIcon: { fontSize: 24, marginLeft: 10 },
  sessionTitle: { fontWeight: "900", color: INK, textAlign: "right" },
  sessionSub: { color: MUTED, fontSize: 12, marginTop: 4, textAlign: "right" },
  sessionDate: { color: MUTED, fontSize: 12, marginRight: 8 },
  addCard: { backgroundColor: CARD, borderRadius: 24, padding: 14, shadowColor: "#000", shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.06, shadowRadius: 16, elevation: 2, marginBottom: 14 },
  input: { backgroundColor: "#F7F4EF", borderRadius: 16, paddingHorizontal: 14, paddingVertical: 14, color: INK, fontSize: 15, fontWeight: "700", marginBottom: 10 },
  chipsRow: { flexDirection: "row-reverse", flexWrap: "wrap", marginBottom: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 16, backgroundColor: "#F0ECE4", marginLeft: 8, marginBottom: 8 },
  chipActive: { backgroundColor: INK },
  chipText: { color: MUTED, fontWeight: "800", fontSize: 12 },
  chipTextActive: { color: "white" },
  fullButton: { backgroundColor: CORAL, borderRadius: 18, paddingVertical: 15, alignItems: "center", justifyContent: "center" },
  fullButtonText: { color: "white", fontWeight: "900", fontSize: 15 },
  segment: { flexDirection: "row-reverse", alignItems: "center", marginBottom: 12 },
  taskRow: { flexDirection: "row-reverse", alignItems: "center", paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: "#F1EEE8" },
  priorityPill: { width: 8, height: 44, borderRadius: 8, marginLeft: 12 },
  taskTitle: { fontWeight: "900", color: INK, fontSize: 15, textAlign: "right" },
  taskMeta: { color: MUTED, fontSize: 12, marginTop: 4, textAlign: "right" },
  formLabel: { color: INK, fontWeight: "900", fontSize: 15, textAlign: "right", marginBottom: 10 },
  inputRow: { flexDirection: "row-reverse" },
  halfInput: { flex: 1, marginLeft: 8 },
  planRow: { flexDirection: "row-reverse", alignItems: "center", paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: "#F1EEE8" },
  planType: { width: 8, height: 46, borderRadius: 8, marginLeft: 12 },
  planTitle: { fontWeight: "900", color: INK, textAlign: "right" },
  planSub: { color: MUTED, fontSize: 12, marginTop: 4, textAlign: "right" },
  planEmoji: { fontSize: 22, marginRight: 8 },
  weekRow: { flexDirection: "row-reverse", alignItems: "center", paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: "#F1EEE8" },
  weekDay: { width: 72, borderRadius: 18, backgroundColor: "#F7F4EF", paddingVertical: 10, alignItems: "center", marginLeft: 12 },
  weekDayText: { color: MUTED, fontWeight: "800", fontSize: 12 },
  weekDate: { color: INK, fontWeight: "900", fontSize: 18 },
  weekItems: { flex: 1 },
  weekItem: { color: INK, fontWeight: "700", marginBottom: 4, textAlign: "right" },
  weekEmpty: { color: MUTED, textAlign: "right" },
  monthGrid: { flexDirection: "row-reverse", flexWrap: "wrap", justifyContent: "space-between" },
  monthCell: { width: "18%", aspectRatio: 1, backgroundColor: CARD, borderRadius: 18, marginBottom: 10, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "transparent" },
  monthCellActive: { borderColor: "#FFD3D3", backgroundColor: "#FFF0F0" },
  monthNumber: { color: INK, fontWeight: "900", fontSize: 16 },
  monthDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: CORAL, marginTop: 6 },
  statsGrid: { flexDirection: "row-reverse", flexWrap: "wrap", justifyContent: "space-between" },
  statCard: { width: "48%", backgroundColor: CARD, borderRadius: 24, padding: 16, marginBottom: 12, minHeight: 132, shadowColor: "#000", shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.06, shadowRadius: 14, elevation: 2 },
  statBadge: { width: 30, height: 8, borderRadius: 10, marginBottom: 15, alignSelf: "flex-end" },
  statValue: { fontSize: 34, fontWeight: "900", color: INK, textAlign: "right" },
  statLabel: { color: MUTED, fontSize: 12, textAlign: "right", marginTop: 2 },
  statUnit: { color: INK, fontSize: 12, fontWeight: "800", textAlign: "right", marginTop: 8 },
  chartCard: { backgroundColor: CARD, borderRadius: 24, padding: 18, height: 190, flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", shadowColor: "#000", shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.06, shadowRadius: 16, elevation: 2 },
  chartColumn: { alignItems: "center", justifyContent: "flex-end", flex: 1 },
  chartBar: { width: 18, borderRadius: 12, backgroundColor: CORAL, marginBottom: 8 },
  chartLabel: { fontSize: 10, color: MUTED, fontWeight: "800" },
  habitRow: { flexDirection: "row-reverse", alignItems: "center", paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: "#F1EEE8" },
  habitRowIcon: { fontSize: 26, marginLeft: 12 },
  habitRowTitle: { fontWeight: "900", color: INK, textAlign: "right", marginBottom: 8 },
  dotsRow: { flexDirection: "row-reverse" },
  dot: { width: 12, height: 12, borderRadius: 6, marginLeft: 7 },
  empty: { color: MUTED, textAlign: "center", paddingVertical: 22, fontWeight: "700" },
  resetButton: { alignSelf: "center", marginTop: 20, paddingVertical: 12, paddingHorizontal: 18, borderRadius: 16, backgroundColor: "#F0ECE4" },
  resetText: { color: MUTED, fontWeight: "900" },
  nav: { position: "absolute", left: 16, right: 16, bottom: 16, backgroundColor: "rgba(255,255,255,0.96)", borderRadius: 28, padding: 8, flexDirection: "row-reverse", justifyContent: "space-between", shadowColor: "#000", shadowOffset: { width: 0, height: 12 }, shadowOpacity: 0.12, shadowRadius: 24, elevation: 8 },
  navItem: { flex: 1, paddingVertical: 9, alignItems: "center", borderRadius: 22 },
  navItemActive: { backgroundColor: "#FFF0F0" },
  navIcon: { fontSize: 18 },
  navLabel: { marginTop: 3, fontSize: 10, color: MUTED, fontWeight: "800" },
  navLabelActive: { color: CORAL },
});
