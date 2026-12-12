# Possible features

Ideas for later. Nothing here is built yet. Each one notes roughly how big it is and anything to decide first.

Size guide: **S** = an evening, **M** = a session or two, **L** = several sessions, **XL** = a big change to how the app works.

## Next up (recommended first)

| Feature | What it is | Size |
|---|---|---|
| **Streaks** 🔥 | A flame and a number on each avatar for days in a row with a snap, plus a group streak for days when everyone posted. The 8:30pm nudge can say "Don't break your 12-day streak". | M |
| **Daily challenge** 🎯 | One prompt each morning, the same for everyone ("Show us your study spot", "Your outfit today"). Answers are grouped together on the home screen. | M |
| **Yearbook signing** ✍️ | Everyone writes a message on each friend's yearbook page, sealed until graduation day, when each person opens a page full of notes. Builds on time capsules. | M |

## Quick wins

- **Tag friends in a snap.** They get a notification and the snap shows on their profile. *S–M*
- **Group polls.** "Where are we eating Friday?" with a notification when one is posted. *M*
- **Monthly awards** 🏆. Most Snaps, Night Owl, Early Bird, Most Reacted Snap, shown at the end of each month. *M*
- **Plans with RSVP.** "Movie night Sat 8pm. Who's in?" Tap "I'm in" and get a reminder before it starts. *M*
- **Photo frames.** Choose a frame when sending a snap: polaroid, film strip, graduation cap, a seasonal one, a "days to go" ticket. The frame is burned into the picture like the countdown stamp is now. *S–M*

## Day in the life

- **Day-in-the-life challenge.** On a chosen day, everyone posts several snaps through the day (morning, lunch, evening, night) to show what a whole day looks like for them, even if they're away, abroad or on placement. At the end, the app stitches them into one story per person and one for the group. *M–L*
- **"While you were away."** For someone who hasn't opened the app in a few days, a short catch-up story of what they missed. *S–M*

## Later in the year

- **"One year ago today."** Brings back old throwbacks people uploaded. *S*
- **Profile pages.** Each person's snaps, streak, awards, yearbook and countdown in one place. *M*

## Friends' locations and a map 🗺️

- **Share my location with the group.** Each person chooses: off (default), "share while the app is open", or "share for the next 1 / 4 / 8 hours". *L*
- **Map view.** Friends' avatars on a map, with "last seen 10 min ago". *L*
- **Snap map.** Optionally tag a snap with a place, so the archive can be browsed on a map ("everywhere we went this year"). *M*
- **Map settings.** Choose who can see you, how exact (exact spot or just the neighbourhood or city), and turn it off any time.

**To decide first:**
- Must be strictly opt-in and easy to switch off.
- On iPhone, a home-screen web app can't share location in the background, only while it's open. True live tracking would need a real App Store app (see below).
- The free map options (OpenStreetMap tiles via Leaflet or MapLibre) work without a paid account.

## Many groups, a hub, families, paid plans

Right now each copy of the app holds exactly one group. These ideas turn it into an app anyone can use.

- **Anyone can create their own group.** People can be in several groups (a friend group, a class, a family) and switch between them. Each group has its own countdown date and occasion, not only graduation. *XL: needs a database change, since today's rules assume one group.*
- **The hub.** A home screen that lists all your groups with their countdowns, unread snaps and today's activity, plus a combined feed. *L*
- **Family groups.** For a family counting down to something: a wedding, a baby, a reunion, someone coming home. Includes simpler sign-up for parents and grandparents, maybe a view-only member type, and printable or emailed monthly recaps for people who don't use the app. *L*
- **Other occasions.** Templates for weddings, trips, moving away, exams, a new baby, retirement: each with its own wording, frames and finale. *M per template*
- **Paid options.** Free groups stay free. Possible paid extras:
  - more storage (longer videos, full-quality photos);
  - bigger groups (above 15);
  - a printed photo book or yearbook at the end;
  - the finale replay exported as a video;
  - extra frames and themes.

**To decide first:**
- Payments would go through Stripe. Inside an App Store app, Apple takes a cut and has its own rules.
- Storage costs grow with paid users, so price above the storage cost (Cloudflare R2 is about $0.015 per GB per month after the free 10 GB).
- Many groups means stronger privacy rules, reporting and blocking, and terms of use.

## Bigger platform steps

- **App Store and Play Store apps.** Wrapping the app (for example with Capacitor) unlocks background location, widgets (a countdown on the home or lock screen) and more reliable notifications. It costs $99/year for Apple's developer account and $25 once for Google's.
- **Email for accounts.** Self-service "Forgot password" by email instead of asking the owner. Needs an email sender, for example Resend's free plan with your own domain.
