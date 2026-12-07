// Little notes the app shows by itself, picked to suit the time of day.
// {name} becomes the person's first name and {days} the days left to their ceremony.

export type Period = "morning" | "afternoon" | "evening" | "night";

export const periodOf = (hour: number): Period =>
  hour >= 5 && hour < 11 ? "morning" : hour >= 11 && hour < 17 ? "afternoon" : hour >= 17 && hour < 21 ? "evening" : "night";

export const NOTES: Record<Period, string[]> = {
  morning: [
    "Rise and shine, {name}!",
    "We need to see your beautiful face today. Snap one.",
    "Better hit the gym today.",
    "Good morning! {days} days ’til we walk.",
    "Breakfast first. Then conquer the day.",
    "Did you make it to your 8:30? Be honest.",
    "Water before coffee. Trust us.",
    "New day, new snap. Show us the view.",
    "Make your bed. Small wins count.",
    "Up and at ’em, {name}. The group’s waiting.",
  ],
  afternoon: [
    "Hit the gym. Future you says thanks.",
    "Lunch break? Snap what you’re eating.",
    "Go touch some grass.",
    "Library or nap? Choose wisely.",
    "Halfway through the day. You’re doing great, {name}.",
    "Stretch. You’ve been hunched over for hours.",
    "That assignment won’t start itself.",
    "Drink some water. Seriously.",
    "{days} days left. Make today count.",
    "Send the group something that made you laugh.",
  ],
  evening: [
    "Look up, the sky’s putting on a show.",
    "Golden hour. Perfect time for a snap.",
    "Dinner with the crew tonight?",
    "Read your books, then you can relax.",
    "One chapter. Just one. You can do it.",
    "Call home. Someone misses you.",
    "{days} days left. Make tonight count.",
    "Haven’t snapped today? There’s still time, {name}.",
    "Evening walk? Bring your camera.",
  ],
  night: [
    "You should get some rest.",
    "Why aren’t you sleeping?",
    "Phone down, eyes closed. Goodnight, {name}.",
    "Read your books… or sleep. Just not more scrolling.",
    "Still up? Tomorrow-you is going to be tired.",
    "Late-night study session? Proud of you. Now sleep.",
    "Midnight snack? At least snap it.",
    "The moon’s out. Your lights should be too.",
    "Sleep now, walk the stage later.",
  ],
};

export function pickNote(hour: number, who: { name: string; days: number }, random = Math.random) {
  // Counting days only makes sense before the day itself, and "1 days" reads badly.
  const list = NOTES[periodOf(hour)].filter((n) => who.days > 1 || !n.includes("{days}"));
  const note = list[Math.floor(random() * list.length)];
  return note.replaceAll("{name}", who.name).replaceAll("{days}", String(who.days));
}
