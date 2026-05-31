import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";

// ─────────────────────────────────────────────
// FAKE IN-MEMORY DATA (no DB needed for testing)
// ─────────────────────────────────────────────

let bills = [
  {
    _id: "bill_001",
    name: "Vianet Internet",
    amount: 1000,
    daysLeft: 2,
    icon: "wifi",
    iconBg: "bg-red-50",
    iconColor: "text-red-500",
    urgent: true,
    status: "overdue",
    paid: false,
  },
  {
    _id: "bill_002",
    name: "Ncell Recharge",
    amount: 300,
    daysLeft: 0,
    icon: "smartphone",
    iconBg: "bg-red-50",
    iconColor: "text-red-500",
    urgent: true,
    status: "overdue",
    paid: false,
  },
  {
    _id: "bill_003",
    name: "NEA Electricity",
    amount: 850,
    daysLeft: 6,
    icon: "bolt",
    iconBg: "bg-yellow-50",
    iconColor: "text-yellow-500",
    urgent: false,
    status: "upcoming",
    paid: false,
  },
  {
    _id: "bill_004",
    name: "Sky TV Cable",
    amount: 450,
    daysLeft: 9,
    icon: "tv",
    iconBg: "bg-blue-50",
    iconColor: "text-blue-500",
    urgent: false,
    status: "upcoming",
    paid: false,
  },
  {
    _id: "bill_005",
    name: "WorldLink Fiber",
    amount: 1200,
    daysLeft: 14,
    icon: "router",
    iconBg: "bg-purple-50",
    iconColor: "text-purple-500",
    urgent: false,
    status: "upcoming",
    paid: false,
  },
];

let schedules = [
  {
    _id: "sch_001",
    name: "Auto-pay NEA",
    missedDate: "25 May",
    amount: 850,
    retried: false,
    scheduled: false,
  },
  {
    _id: "sch_002",
    name: "Auto-pay Vianet",
    missedDate: "22 May",
    amount: 1000,
    retried: false,
    scheduled: false,
  },
];

let notifications = [
  {
    _id: "notif_001",
    userId: "default",
    type: "bill_due",
    title: "Vianet Internet Overdue",
    message: "Your Vianet bill of NPR 1,000 is 2 days overdue. Pay now to avoid service interruption.",
    score: 95,
    shownCount: 1,
    lastShownAt: new Date(),
    dismissedAt: null,
    actionTaken: false,
    snoozedUntil: null,
    amount: 1000,
    daysLeft: 2,
  },
  {
    _id: "notif_002",
    userId: "default",
    type: "missed_payment",
    title: "Auto-pay Missed: NEA",
    message: "Scheduled payment of NPR 850 for NEA Electricity failed on 25 May.",
    score: 80,
    shownCount: 2,
    lastShownAt: new Date(),
    dismissedAt: null,
    actionTaken: false,
    snoozedUntil: null,
    amount: 850,
    daysLeft: null,
  },
  {
    _id: "notif_003",
    userId: "default",
    type: "pattern_suggestion",
    title: "Set Up Auto-Pay & Save Time",
    message: "You have 5 recurring bills. Automate them with Auto-Pay and never miss a due date.",
    score: 60,
    shownCount: 0,
    lastShownAt: null,
    dismissedAt: null,
    actionTaken: false,
    snoozedUntil: null,
    amount: 0,
    daysLeft: null,
  },
];

// In-memory chat sessions: { [sessionId]: [{ role, content }] }
const chatSessions = {};

// ─────────────────────────────────────────────
// FAKE AI RESPONSE
// ─────────────────────────────────────────────

function fakeAI(userMessage, contextData = null) {
  const msg = userMessage.toLowerCase();

  // ── Context-driven session greeting ──────────────────────────────────────
  if (contextData?.pendingNotifications > 0) {
    return `You have ${contextData.pendingNotifications} pending reminder(s). Your most urgent: Vianet Internet is overdue — NPR 1,000. Would you like to pay or snooze this?`;
  }

  // ── Scheduling intent ─────────────────────────────────────────────────────
  if (
    msg.includes("schedule") ||
    (msg.includes("set up") && msg.includes("pay")) ||
    msg.includes("auto pay") ||
    msg.includes("auto-pay") ||
    msg.includes("autopay") ||
    msg.includes("automate")
  ) {
    // Check if user named a specific bill
    const unpaidBills = bills.filter((b) => !b.paid);
    const matched = unpaidBills.find((b) =>
      b.name
        .toLowerCase()
        .split(" ")
        .some((word) => word.length > 2 && msg.includes(word.toLowerCase()))
    );

    if (matched) {
      // Schedule this specific bill
      const exists = schedules.find(
        (s) => s.name.toLowerCase().includes(matched.name.toLowerCase()) && s.scheduled
      );
      if (exists) {
        return `✅ **${matched.name}** is already scheduled for auto-pay! NPR ${matched.amount.toLocaleString()} will be paid automatically 1 day before the due date.\n\nWould you like to schedule any other bills?`;
      }
      schedules.push({
        _id: "sch_" + Date.now(),
        name: `Auto-pay ${matched.name}`,
        missedDate: null,
        amount: matched.amount,
        retried: false,
        scheduled: true,
        dueDate: `In ${matched.daysLeft} days`,
      });
      return `📆 **Scheduled!** Auto-pay is now set for **${matched.name}** (NPR ${matched.amount.toLocaleString()}).\n\n• Payment will be made 1 day before the due date\n• You'll get a reminder 3 days before\n• Funds deducted from your eSewa balance\n\nWould you like to schedule your other bills too?`;
    }

    // No specific bill named — show the full list
    const billList = unpaidBills
      .map((b) => `• ${b.name} — NPR ${b.amount.toLocaleString()} (due in ${b.daysLeft} days)`)
      .join("\n");
    return `Which bill would you like to schedule for auto-pay?\n\n${billList}\n\nJust say something like **"Schedule Vianet"** or **"Schedule all"** and I'll set it up instantly.`;
  }

  // ── Schedule all ──────────────────────────────────────────────────────────
  if (msg.includes("schedule all") || msg.includes("automate all") || msg.includes("set up all")) {
    const unpaidBills = bills.filter((b) => !b.paid);
    unpaidBills.forEach((bill) => {
      const exists = schedules.find(
        (s) => s.name.toLowerCase().includes(bill.name.toLowerCase()) && s.scheduled
      );
      if (!exists) {
        schedules.push({
          _id: "sch_" + Date.now() + "_" + bill._id,
          name: `Auto-pay ${bill.name}`,
          missedDate: null,
          amount: bill.amount,
          retried: false,
          scheduled: true,
          dueDate: `In ${bill.daysLeft} days`,
        });
      }
    });
    const total = unpaidBills.reduce((s, b) => s + b.amount, 0);
    return `📆 **All ${unpaidBills.length} bills scheduled for auto-pay!**\n\nTotal automated: NPR ${total.toLocaleString()}/month\n\n${unpaidBills.map((b) => `✅ ${b.name}`).join("\n")}\n\nYou'll receive reminders 3 days before each payment.`;
  }

  // ── Overdue ───────────────────────────────────────────────────────────────
  if (msg.includes("overdue")) {
    const overdue = bills.filter((b) => b.status === "overdue" && !b.paid);
    if (overdue.length === 0)
      return "Great news! You have no overdue bills right now. 🎉";
    const total = overdue.reduce((s, b) => s + b.amount, 0);
    return `You have ${overdue.length} overdue bill(s) totalling NPR ${total.toLocaleString()}:\n${overdue
      .map(
        (b) =>
          `• ${b.name} — NPR ${b.amount.toLocaleString()} (${
            b.daysLeft === 0 ? "overdue today!" : b.daysLeft + " days overdue"
          })`
      )
      .join("\n")}\n\nWould you like to pay now or schedule auto-pay?`;
  }

  // ── Upcoming ──────────────────────────────────────────────────────────────
  if (msg.includes("upcoming") || msg.includes("scheduled")) {
    const upcoming = bills.filter((b) => b.status === "upcoming" && !b.paid);
    if (upcoming.length === 0) return "No upcoming bills found!";
    const total = upcoming.reduce((s, b) => s + b.amount, 0);
    return `You have ${upcoming.length} upcoming payment(s) totalling NPR ${total.toLocaleString()}:\n${upcoming
      .map((b) => `• ${b.name} — NPR ${b.amount.toLocaleString()} due in ${b.daysLeft} days`)
      .join("\n")}\n\nWant me to schedule auto-pay for any of these?`;
  }

  // ── Missed / retry ────────────────────────────────────────────────────────
  if (msg.includes("missed") || msg.includes("retry")) {
    const missed = schedules.filter((s) => !s.retried && !s.scheduled);
    if (missed.length === 0)
      return "No missed schedules — you're all caught up! ✅";
    return `You have ${missed.length} missed auto-pay schedule(s):\n${missed
      .map(
        (s) =>
          `• ${s.name} — NPR ${s.amount.toLocaleString()} missed on ${s.missedDate}`
      )
      .join("\n")}\n\nWould you like me to retry these payments?`;
  }

  // ── Summary ───────────────────────────────────────────────────────────────
  if (
    msg.includes("summary") ||
    msg.includes("overview") ||
    msg.includes("total")
  ) {
    const overdue = bills.filter((b) => b.status === "overdue" && !b.paid);
    const upcoming = bills.filter((b) => b.status === "upcoming" && !b.paid);
    const missed = schedules.filter((s) => !s.retried && !s.scheduled);
    const scheduled = schedules.filter((s) => s.scheduled);
    const total = [...overdue, ...upcoming].reduce((s, b) => s + b.amount, 0);
    return `📊 **Your eSewa Summary**\n\n• Total Due: NPR ${total.toLocaleString()}\n• Overdue Bills: ${overdue.length}\n• Upcoming Bills: ${upcoming.length}\n• Missed Schedules: ${missed.length}\n• Auto-pay Active: ${scheduled.length} bills\n\nWould you like to pay, schedule, or set up auto-pay?`;
  }

  // ── Pay / payment ─────────────────────────────────────────────────────────
  if (msg.includes("pay") || msg.includes("payment")) {
    return "You can pay any bill directly from the bill card by tapping **Pay Now**. Would you like to see your overdue or upcoming bills?";
  }

  // ── Greetings ─────────────────────────────────────────────────────────────
  if (
    msg.includes("hello") ||
    msg.includes("hi") ||
    msg.includes("hey") ||
    msg.includes("greet")
  ) {
    return "Hello! 👋 Welcome to eSewa Smart Assistant. I can help you with bill payments, overdue reminders, missed schedules, and auto-pay setup. What would you like to do today?";
  }

  // ── Reminder / notification ───────────────────────────────────────────────
  if (msg.includes("reminder") || msg.includes("notification")) {
    const pending = notifications.filter((n) => !n.actionTaken && !n.dismissedAt);
    return `You have ${pending.length} pending reminder(s). The most urgent: ${
      pending[0]?.title || "none"
    }.`;
  }

  // ── Default ───────────────────────────────────────────────────────────────
  return "I can help with bills, payments, schedules, and auto-pay in Nepal (NPR). Try asking:\n• 'Show overdue bills'\n• 'Schedule Vianet'\n• 'Schedule all bills'\n• 'My summary' 😊";
}

// ─────────────────────────────────────────────
// EXPRESS APP
// ─────────────────────────────────────────────

const app = express();
app.use(cors());
app.use(helmet());
app.use(morgan("dev"));
app.use(express.json());

app.get("/", (req, res) => {
  res.json({
    status: "ok",
    message: "eSewa Chatbot API running (fake data mode)",
  });
});

// ─────────────────────────────────────────────
// CHAT API
// ─────────────────────────────────────────────

app.post("/api/chat", (req, res) => {
  const { message, sessionId = "default" } = req.body;
  if (!message) return res.status(400).json({ error: "message required" });

  if (!chatSessions[sessionId]) chatSessions[sessionId] = [];
  const history = chatSessions[sessionId];

  const aiText = fakeAI(message);

  history.push({ role: "user", content: message });
  history.push({ role: "model", content: aiText });

  res.json({
    text: aiText,
    time: new Date().toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
    }),
  });
});

// ─────────────────────────────────────────────
// SESSION START — called once per popup open
// ─────────────────────────────────────────────

app.post("/api/session/start", (req, res) => {
  const { userId = "default" } = req.body;

  const pendingCount = notifications.filter(
    (n) => n.userId === userId && !n.actionTaken && !n.dismissedAt
  ).length;

  if (pendingCount === 0) {
    return res.json({
      hasReminder: false,
      text: "Hello! 👋 Everything looks good with your bills. No urgent items right now. How can I help you today?",
    });
  }

  const text = fakeAI("User opened app. Show one friendly reminder.", {
    pendingNotifications: pendingCount,
  });
  res.json({
    hasReminder: true,
    text,
    notificationId: notifications[0]?._id,
  });
});

// ─────────────────────────────────────────────
// BILLS
// ─────────────────────────────────────────────

app.get("/api/bills/overdue", (req, res) => {
  res.json(bills.filter((b) => b.status === "overdue" && !b.paid));
});

app.get("/api/bills/upcoming", (req, res) => {
  res.json(bills.filter((b) => b.status === "upcoming" && !b.paid));
});

app.post("/api/bills/:id/pay", (req, res) => {
  const bill = bills.find((b) => b._id === req.params.id);
  if (!bill) return res.status(404).json({ error: "Bill not found" });
  bill.paid = true;
  res.json({ success: true, message: `${bill.name} marked as paid.`, bill });
});

// ─────────────────────────────────────────────
// SCHEDULES
// ─────────────────────────────────────────────

app.get("/api/schedules/missed", (req, res) => {
  res.json(schedules.filter((s) => !s.retried && !s.scheduled));
});

app.get("/api/schedules/active", (req, res) => {
  res.json(schedules.filter((s) => s.scheduled));
});

app.post("/api/schedules/:id/retry", (req, res) => {
  const schedule = schedules.find((s) => s._id === req.params.id);
  if (!schedule) return res.status(404).json({ error: "Schedule not found" });
  schedule.retried = true;
  res.json({
    success: true,
    message: `${schedule.name} retry initiated.`,
    schedule,
  });
});

// NEW — create a schedule via chat
app.post("/api/schedules/create", (req, res) => {
  const { name, amount, dueDate } = req.body;
  if (!name) return res.status(400).json({ error: "name required" });

  const newSchedule = {
    _id: "sch_" + Date.now(),
    name: `Auto-pay ${name}`,
    missedDate: null,
    amount: amount || 0,
    retried: false,
    scheduled: true,
    dueDate: dueDate || null,
  };
  schedules.push(newSchedule);
  res.json({ success: true, schedule: newSchedule });
});

// ─────────────────────────────────────────────
// SUMMARY
// ─────────────────────────────────────────────

app.get("/api/summary", (req, res) => {
  const overdue = bills.filter((b) => b.status === "overdue" && !b.paid);
  const upcoming = bills.filter((b) => b.status === "upcoming" && !b.paid);
  const missed = schedules.filter((s) => !s.retried && !s.scheduled);
  const total = [...overdue, ...upcoming].reduce((s, b) => s + b.amount, 0);

  res.json({
    total,
    overdue: overdue.length,
    upcoming: upcoming.length,
    missed: missed.length,
  });
});

// ─────────────────────────────────────────────
// NOTIFICATIONS
// ─────────────────────────────────────────────

app.get("/api/notifications", (req, res) => {
  const { userId = "default" } = req.query;
  const now = new Date();
  res.json(
    notifications.filter(
      (n) =>
        n.userId === userId &&
        !n.actionTaken &&
        !n.dismissedAt &&
        (!n.snoozedUntil || new Date(n.snoozedUntil) <= now)
    )
  );
});

app.post("/api/notifications/:id/dismiss", (req, res) => {
  const n = notifications.find((n) => n._id === req.params.id);
  if (!n) return res.status(404).json({ error: "Notification not found" });
  n.dismissedAt = new Date();
  res.json({ success: true });
});

app.post("/api/notifications/:id/snooze", (req, res) => {
  const n = notifications.find((n) => n._id === req.params.id);
  if (!n) return res.status(404).json({ error: "Notification not found" });
  const { hours = 4 } = req.body;
  n.snoozedUntil = new Date(Date.now() + hours * 60 * 60 * 1000);
  res.json({ success: true, snoozedUntil: n.snoozedUntil });
});

// ─────────────────────────────────────────────
// SEED (reset fake data to defaults)
// ─────────────────────────────────────────────

app.post("/api/seed", (req, res) => {
  bills.forEach((b) => (b.paid = false));
  schedules = schedules.filter((s) => ["sch_001", "sch_002"].includes(s._id));
  schedules.forEach((s) => {
    s.retried = false;
    s.scheduled = false;
  });
  notifications.forEach((n) => {
    n.dismissedAt = null;
    n.actionTaken = false;
    n.snoozedUntil = null;
    n.shownCount = 0;
  });
  Object.keys(chatSessions).forEach((k) => delete chatSessions[k]);
  res.json({ success: true, message: "Fake data reset to defaults." });
});

// ─────────────────────────────────────────────
// ERROR HANDLER
// ─────────────────────────────────────────────

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: err.message || "Server error" });
});

// ─────────────────────────────────────────────
// START SERVER
// ─────────────────────────────────────────────

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`🚀 eSewa API running on http://localhost:${PORT}`);
});