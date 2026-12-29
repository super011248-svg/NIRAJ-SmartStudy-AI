const VOLATILE_PATTERNS =
  /\b(breaking news|today'?s news|current affairs|headlines|latest news|live news|rally|yatra|daura|sabha|aaj ki khabar|aaj ka samachar|kal kaun|who is visiting|stock price today|weather today|live score|election result today)\b/i;

export function isVolatileStudyContent(input: {
  volatile?: boolean;
  sourceType?: string;
  text?: string;
}): boolean {
  if (input.volatile === true) return true;
  const st = String(input.sourceType || '').toLowerCase();
  if (st === 'current_affairs' || st === 'live_news' || st === 'daily_brief') return true;
  if (input.text && VOLATILE_PATTERNS.test(input.text.slice(0, 450))) return true;
  return false;
}
