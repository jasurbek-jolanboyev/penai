const limits = { basic: 50, premium: 200, business: Infinity };
const usage = {}; // { userId: { date: "YYYY-MM-DD", count: 0 } }

export function checkRateLimit(userId, plan) {
  const today = new Date().toISOString().slice(0, 10);
  if (!usage[userId]) usage[userId] = { date: today, count: 0 };
  if (usage[userId].date !== today) usage[userId] = { date: today, count: 0 };
  if (usage[userId].count >= limits[plan]) return false;
  usage[userId].count++;
  return true;
}
