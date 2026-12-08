/**
 * Hand-curated release notes for the "What's new" popover, newest first.
 * Entries are plain English for dashboard users — features and fixes only.
 * `date` (ISO day) doubles as the entry's identity for seen-tracking.
 */
export type ChangelogEntry = {
  date: string;
  title: string;
  items: string[];
};

export const CHANGELOG: ChangelogEntry[] = [
  {
    date: "2026-11-30",
    title: "Pick any date range on Explore",
    items: [
      "Explore's period picker has a new Custom option: choose any start and end date on a calendar — a billing cycle like 15 Oct – 14 Nov — and every total, chart and ranking shows that span. ‹ and › step to the previous and next cycle.",
      "On a custom range, seats and subscriptions count for the share of their month that falls inside it.",
      "Vercel's plan and tax charges now show on the day Vercel charged them, instead of being spread across the month.",
    ],
  },
  {
    date: "2026-11-23",
    title: "Totals fit on narrow screens",
    items: [
      "The totals at the top of the Company, team and person pages now shrink to fit their cards on a narrow window or with the sidebar open, instead of spilling over the edge.",
    ],
  },
  {
    date: "2026-11-14",
    title: "Faster pages",
    items: [
      "The Company and team pages send the browser far less data, so they open and switch period faster. The figures are the same.",
      "The API Platforms page no longer re-reads all of its history each time it is opened.",
      "Data opens faster: the Cursor reconciliation on the Health tab is now refreshed every 15 minutes instead of on every view.",
    ],
  },
  {
    date: "2026-11-03",
    title: "Premium seat recommendations and Cursor usage",
    items: [
      "A new Recommendations page lists people on a Standard seat whose extra spend over the last four weeks was more than the step up to Premium, with each week's extra spend and what Premium could save.",
      "Data → Imports can take Cursor's members export. Premium Cursor seats now count at $120 a month from the month the export is uploaded.",
      "A Monday Slack message lists the week's recommendations once the data is complete. Pick who gets it on Data → Notifications (Premium recommendations), preview it there, and send it now.",
      "Admins see Cursor usage on person pages and the Cursor page: active days, requests and lines of code kept, the most active people, and seats with little or no use.",
      "Data → Sync has a new \"Rebuild Cursor usage\" to fill it from July 2026; from now on it is collected every night.",
    ],
  },
  {
    date: "2026-11-02",
    title: "Cursor sync no longer fails at month end",
    items: [
      "The nightly Cursor sync failed on the 31st and on the first three days of each month (Cursor refuses date ranges over 30 days), so seats and on-demand spend for those days arrived late or not at all. It now asks Cursor in 30-day pieces and completes every night.",
      "Cursor's usage data had grown so large that saving a copy of it crashed the database, leaving the Cursor sync stuck at \"running\" (30 Oct, and twice on 2 Nov) and skipping Vercel that night. Oversized copies are no longer kept (a short summary is stored instead), and a Cursor request that gets no answer now fails after a minute with a clear message.",
    ],
  },
  {
    date: "2026-10-27",
    title: "See when each source was last updated",
    items: [
      "The lists in Slack summaries (a manager's teams and top people, a team's top people, the company's top teams and people) are now bulleted with the amount first, in bold whole dollars, so the figures line up and read at a glance. Counts are spelled out: \"(7 people)\", \"3 more teams\", \"34 others\".",
      "Slack chart titles are bolder and just say whose numbers they are (\"YOU\", \"COMPANY\"): no period, which the message heading already gives, and no \"usage\" or \"total\". The personal summary's heading is now \"AI spend\", not \"Your AI spend\".",
      "Slack summaries no longer repeat each section's name above its chart (the chart carries it), and the company section no longer shows a headcount.",
      "The person at the top of the reporting chain no longer gets a \"Your reports\" section (it would be the whole company): their summary shows the company report instead. The first message's wording is shorter and plainer.",
      "A test send to someone who hasn't had a real Slack summary yet now opens with the welcome message and banner, exactly as their first real one will.",
      "Monthly Slack recaps can start from a chosen month (Data → Notifications, next to the mode): earlier months are never sent, by the schedule, Send now or the Live test, and the digests table says so.",
      "Data → Notifications has a Live test panel: tick a few people on the Pilot list and send them their real first Slack messages now, before switching everyone to Live. It counts as their first live message, so going Live later doesn't repeat it.",
      "On Explore, the Breakdown card has a \"Last updated\" switch that shows, next to each tool, the day its figures were last refreshed: the last successful sync for automatic sources, the latest paste for ChatGPT Business and Claude Team. It stays off until you turn it on, and your choice is remembered on that browser.",
      "The first Slack summary now says that, to start with, only department heads and the people with the highest AI spend receive these.",
    ],
  },
  {
    date: "2026-10-26",
    title: "Slack summaries: switch to live, see what's due, send now",
    items: [
      "Admins can switch Slack messages between Off, Preview and Live on Data → Notifications, see each weekly and monthly digest's status and when it goes out, and send one now.",
      "Adding people to the Pilot list can send them the latest weekly and monthly straight away, and the whole list can be emptied in one go.",
      "Month-end reminders to paste Claude Team spend now arrive at 09:30, 15:00 and 17:30 on the month's last working day, and stop once it's pasted. The Monday reminder in the month's final week says which day that is.",
      "The nightly sync no longer overloads the database late in the month. Vercel (and some nights Cursor and OpenAI) had been left half-finished since 20 October and showed as not synced on Data → Sync and in the Monday reminder; the heavy sources now take turns and write in smaller pieces.",
    ],
  },
  {
    date: "2026-10-21",
    title: "Weekly summaries wait for complete figures",
    items: [
      "Weekly Slack summaries now wait until the week's figures are complete — including Claude Team spend, which now counts in weekly summaries — and monthly recaps wait for their imports instead of going out with warnings.",
      "Admins can get a Monday Slack reminder of what's left to update, and a month-end reminder to paste Claude Team spend. Add people on Data → Notifications.",
      "Claude Team spend now shows on the days it was used in Explore, instead of all on the 1st.",
      "The dashboard has its own app icon in the browser tab and on phone home screens.",
      "Slack summaries open with the AI spend icon instead of a bar-chart emoji.",
      "Cursor's automated accounts can be named and given a team on Data → Tools. Bugbot, Cursor's pull-request reviewer, now counts toward Engineering instead of Unattributed.",
    ],
  },
  {
    date: "2026-10-20",
    title: "A welcome with the first Slack summary",
    items: [
      "Each person's first Slack summary now opens with a short hello by first name: what the summaries show, when they'll arrive, and who to ask. Admins can see it in the preview on Data → Notifications.",
      "The welcome opens with an Intent HQ banner, and the charts in Slack summaries now use the brand colours, with the latest week or month in the dashboard's tool colours and earlier ones faded.",
    ],
  },
  {
    date: "2026-10-19",
    title: "Exchange rates from the ECB",
    items: [
      "Pound and euro rates now update daily from the European Central Bank. The £ → $ rate for Claude Team imports and the £/€ rate for recurring tool costs start from the latest ECB rate (marked with its date); you can still type your own.",
      "Data → Sync now names every source it runs, exchange rates included.",
    ],
  },
  {
    date: "2026-10-19",
    title: "Reporting lines for Slack summaries",
    items: [
      "Data → Notifications has a Reporting lines view of who reports to whom. Pick people, a manager's whole branch, just the managers in it, all managers or the senior leaders, and add them to the personal summary or the company report in one go.",
      "Senior leaders (managers of managers) now see their reports' spend by team in their Slack summary, one line per direct report, before the top individuals.",
    ],
  },
  {
    date: "2026-10-19",
    title: "OpenAI spend updates nightly again",
    items: [
      "OpenAI's nightly update was often turned away for asking at a busy minute, so OpenAI spend could lag by days. It now waits and tries again.",
    ],
  },
  {
    date: "2026-10-16",
    title: "OpenRouter workspace owners",
    items: [
      "On Data → Tools, an OpenRouter workspace can now have an owner. Spend from the workspace's shared keys then shows under that person (and their team) instead of as a team-level cost, including past spend.",
    ],
  },
  {
    date: "2026-10-16",
    title: "Cursor spend corrected",
    items: [
      "Cursor usage spend now counts only what Cursor bills on top of seats. Usage the plan already includes was being counted as extra spend as well, so people's Cursor figures were too high.",
      "Cursor usage by service accounts (background agents and API use) is now counted, shown as not tied to a person, instead of being left out.",
    ],
  },
  {
    date: "2026-10-16",
    title: "A clearer Imports tab",
    items: [
      "Data → Imports now opens with what's due this month: ChatGPT credits, Claude spend and both vendors' seat counts, each marked done or still needed, plus anything last month is missing.",
      "Each vendor has its own column, regular imports first; seat-tier uploads are tucked away until someone's tier changes. Claude's £ → $ rate is entered once for both spend and seats.",
      "Seat history and coverage show the last six months (with Show all), coverage marks which seat figures are estimates, and removing a seat entry now asks first.",
    ],
  },
  {
    date: "2026-10-16",
    title: "Add admins on the Access tab",
    items: [
      "Admins can now make anyone on Data → Access an admin as well as a viewer, and change it later. Admins added there can do everything, including managing access; the change applies on their next page load.",
    ],
  },
  {
    date: "2026-10-13",
    title: "Dashboard access by invitation",
    items: [
      "The dashboard is now open only to admins and to people an admin adds on the new Data → Access tab. Anyone else who signs in is asked to contact Workplace Tech.",
      "Slack spend summaries show the Open in dashboard button and links to names only to people who can open the dashboard. Everyone else gets the same figures without them.",
    ],
  },
  {
    date: "2026-10-13",
    title: "Former users in Unmatched identities",
    items: [
      "On Data → Health you can now mark unmatched spend as a former user's: give their name, email, old team and (optionally) the month they left, and the spend moves out of the queue and shows under that team on Explore.",
      "Assignments for Anthropic and OpenAI keys now stick through later syncs instead of being undone when the month is rebuilt.",
    ],
  },
  {
    date: "2026-10-13",
    title: "Clearer \"Unattributed\" row",
    items: [
      "Explore's Unattributed row now tells unmatched keys (which you can assign to someone on Data) apart from costs that belong to no one, such as OpenAI's organisation-level charges — those are listed under \"Not person-attributable\" on Data.",
    ],
  },
  {
    date: "2026-10-09",
    title: "A company-wide AI spend report in Slack",
    items: [
      "Admins can now pick people to receive a company AI spend report in Slack, daily, weekly or monthly, under Data → Notifications. It's its own message, separate from anyone's personal summary, and arrives at the same time.",
      "It shows the company's AI usage with a chart, the teams and people spending the most, and the company's seats and subscriptions bill compared with last month. The monthly report ends with the month's total, matching the dashboard's Company page.",
    ],
  },
  {
    date: "2026-10-08",
    title: "See which Slack spend summaries get opened",
    items: [
      "Admins can now see on Data → Notifications which Slack spend summaries were opened in the dashboard, and the share opened over the last 30 days. It counts clicks on a summary's Open in dashboard button; test sends aren't counted.",
    ],
  },
  {
    date: "2026-10-08",
    title: "Projections count Claude Team usage properly",
    items: [
      "A Claude Team usage paste only covers the month up to the day it was taken, but projections treated it as the whole month — so the projected total for the month (and the \"on track for\" line in Slack summaries) came out too low. Projections now carry Claude Team's pace forward to the end of the month, blended with last month's, like every other tool. Before the first paste of a month, last month's pace is used.",
    ],
  },
  {
    date: "2026-10-07",
    title: "Choose whether Slack digests include seats and subscriptions",
    items: [
      "Admins can now choose whether Slack spend summaries count seats and subscriptions, under Data → Notifications. By default they don't, so every summary shows spend people actually drive.",
      "Turn them on for everyone, or just for particular teams or people. When they're included, daily and weekly summaries get each day's share of the month's cost and monthly summaries the full amount, matching the dashboard.",
    ],
  },
  {
    date: "2026-10-07",
    title: "Totals on every bar in Slack digest charts",
    items: [
      "Every bar in the Slack spend charts now shows its total, so you can compare periods at a glance. The highlighted bar is the period the big number is about and shows its exact total; earlier bars stay faded with a short total such as $6.2k.",
    ],
  },
  {
    date: "2026-10-07",
    title: "Slack spend digests arrive at 10:30 on weekdays",
    items: [
      "Spend summaries in Slack now arrive at 10:30 in your own time zone, Monday to Friday only, so they come when your Slack notifications are on instead of silently first thing in the morning.",
      "Nothing is sent at weekends. Monday's daily summary covers Friday, and Monday's weekly summary still covers the whole previous week, weekend included.",
      "A Monday's spend is now compared with the Friday before it, not with a near-empty Sunday.",
    ],
  },
  {
    date: "2026-10-07",
    title: "Bigger totals in Slack spend digests",
    items: [
      "Each chart in the Slack spend summary now opens with its total in large orange numbers and the change from last time beside it, in Intent's brand font. The line of text above each chart is now just its label, so the number isn't shown twice.",
    ],
  },
  {
    date: "2026-10-07",
    title: "Claude Team usage lands on the right days",
    items: [
      "A Claude Team usage paste only covers the month up to the day you copied it, so the daily chart now spreads it across those days only. Before, a paste taken on the 7th was spread over the whole month, so the first week looked too low and days that hadn't happened yet already showed Claude spend. Monthly totals don't change.",
    ],
  },
  {
    date: "2026-10-01",
    title: "Test any Slack digest",
    items: [
      "On Data → Notifications you can now preview the Slack summary for any person or any whole team, not just the pilot recipients. Pick one from the new list at the top of the preview.",
      "A new Send test button sends what you're previewing to yourself, straight to that person, or to anyone you choose. Every test message says it's a test and who sent it, and it never counts as one of the real scheduled summaries.",
    ],
  },
  {
    date: "2026-10-01",
    title: "New joiners back on the dashboard",
    items: [
      "The nightly sync of people and teams had been stuck since late July because one person's email address changed. It's fixed: everyone who joined since then appears again, team moves and leavers are up to date, and their spend moves from Unmatched to their name.",
    ],
  },
  {
    date: "2026-10-01",
    title: "Slack spend digests (setup)",
    items: [
      "Admins have a new Data → Notifications tab to choose who gets a Slack summary of their AI spend — daily, weekly or monthly — with managers also seeing everyone who reports to them.",
      "A preview shows exactly what each person would get, with a small chart per section, and can be sent to yourself first. Messages only go out once the pilot is switched on.",
    ],
  },
  {
    date: "2026-09-30",
    title: "Tidier API breakdowns",
    items: [
      "The API page now lists only line items with actual spend. Vercel reports dozens of usage lines at $0.00, which are now hidden; the totals are unchanged.",
    ],
  },
  {
    date: "2026-09-29",
    title: "Hide the menu",
    items: [
      "The round ‹› button on the edge of the left menu hides it, giving the page the full width of the screen. Click it again to bring the menu back.",
      "Your choice is remembered in this browser. The menu now also stays in place as you scroll down long pages.",
    ],
  },
  {
    date: "2026-09-28",
    title: "ChatGPT Premium seats",
    items: [
      "ChatGPT Business now has Standard ($25) and Premium ($125) seats, like Claude Team. Upload the workspace members CSV on Data → Imports to set each person's licence level — Premium holders are then charged $125 on their own row and their team's, instead of everyone counting as a $25 seat.",
      "Who holds a seat still comes from the Okta access-chatgpt group each night; the upload only sets the level. Upload again whenever someone moves between Standard and Premium.",
      "Monthly seat entries for ChatGPT now take separate Standard and Premium counts, the same way Claude's do. Earlier ChatGPT entries are now listed as Standard.",
    ],
  },
  {
    date: "2026-09-12",
    title: "Trends (beta)",
    items: [
      "Explore pages now have a Trends section showing how the selected period moved against the previous one: the overall change, the biggest increases and decreases (teams on the company page, people and tools on a team page, vendors and models on a person page), anything spending for the first time, and anything that has gone quiet.",
      "Month, quarter and year views also list notable days — days where usage spend ran well above a typical day in that period — with who drove them.",
      "A period that is still in progress is compared like-for-like: the same number of elapsed days on each side, with seats and subscriptions left out so a half-finished month doesn't read as a drop.",
      "It's marked beta because the thresholds may still change. There's nothing on the All time view, since there's no earlier period to compare with.",
    ],
  },
  {
    date: "2026-09-11",
    title: "Day and week views",
    items: [
      "The period picker now offers Day and Week alongside Month, Quarter, Year and All time — on Explore, API, Cursor and OpenRouter. Weeks run Monday to Sunday.",
      "A single day's chart would be one lone bar, so the Day view charts the fortnight leading up to the day you picked, with that day highlighted. The totals and breakdown beside it still cover the selected day alone.",
      "Seats and subscriptions are billed by the month, so on day and week views they're spread evenly across that month's days — a week that doesn't happen to include the 1st still shows its share of them, instead of reading as free.",
      "Day and week views don't show a projection: the forecast works in whole months, and a few days of spend isn't enough to forecast from.",
      "Two labels are clearer: 'Where it's going' is now 'Breakdown', and the 'Total to date' tile is now 'All time'.",
    ],
  },
  {
    date: "2026-08-08",
    title: "OpenRouter chart shows the subscription base",
    items: [
      "The OpenRouter spend chart now includes the monthly platform subscription, spread evenly across the month's days like Explore does — so every day shows the flat base with usage stacked on top, instead of empty space on days without API calls. The Spend tile includes it too, noted separately.",
    ],
  },
  {
    date: "2026-08-07",
    title: "OpenRouter: people and workspace keys listed separately",
    items: [
      "The OpenRouter page's 'By person' list no longer mixes in workspace-owned API keys — those now have their own 'Workspace keys' panel, so the person list is actually people.",
      "The OpenRouter spend chart now matches the Explore trend's styling (same axis, tooltip with total, and bar look), and long model lists expand in place instead of truncating.",
    ],
  },
  {
    date: "2026-08-06",
    title: "OpenRouter spend & usage",
    items: [
      "New OpenRouter page: spend, tokens, and requests by model and by person, with the same month/quarter/year period picker as the rest of the dashboard.",
      "OpenRouter spend syncs nightly and is attributed to people via their OpenRouter organization email, so it also shows up in Explore under each person and team.",
      "The API page now covers the direct platforms only (Anthropic, OpenAI — kept as the historical record as they're wound down in favour of OpenRouter); OpenRouter lives on its own page rather than appearing in both.",
      "A recurring tool cost can now be filed under a real vendor instead of 'Other tools' — so a platform fee (like OpenRouter's monthly subscription) and its usage spend show as one vendor row in Explore, split into Subscription and API, instead of two rows with the same name.",
      "The OpenRouter spend-over-time chart shows one bar per day or month, starting at the first date with data — the per-model split lives in the 'By model' list (where dated model snapshots now merge into their base model).",
      "In Explore's by-vendor trend, fixed costs (seats and subscriptions) now stack at the bottom of each bar and usage-based spend on top — the flat base reads as the floor, with day-to-day variation visible above it.",
      "OpenRouter usage is now tracked per workspace: usage from workspace-owned API keys (not tied to a person) attributes to the workspace's department — workspaces map to departments on the Data → Tools page, defaulting to their own name. Each person's row on the OpenRouter page now also shows which models they used.",
    ],
  },
  {
    date: "2026-08-05",
    title: "Other AI tools: real reasons when an entry won't save",
    items: [
      "Adding or ending a recurring tool cost used to fail with an unreadable technical message that hid the actual reason. The reason is now shown — for example that the end month falls before the start month, which is easy to do when a contract runs into the following year.",
      "That month mix-up is now flagged as you type, before you press Add entry.",
    ],
  },
  {
    date: "2026-07-31",
    title: "Clearer 'Latest data' for Claude Team and ChatGPT Business",
    items: [
      "Data Health now shows seat coverage and usage coverage as separate dates for Claude Team and ChatGPT Business. Because both sources date their monthly figures to the 1st, one combined date looked identical whether or not that month's usage had been imported — the nightly seat sync alone was enough to make the source look up to date.",
      "If the usage import is missing or a month behind the seats, that date is now highlighted, so a forgotten paste or export is visible at a glance.",
    ],
  },
  {
    date: "2026-07-17",
    title: "Smarter projections",
    items: [
      "Projections now respect each source's own data horizon — a credits export imported through the 10th no longer waters down that source's daily rate with days it knows nothing about.",
      "Each source's recent pace is balanced against last month's, so a couple of unusual days early in a month no longer swing the whole forecast.",
      "Forecasts now follow the direction of travel: a vendor whose spend has been falling for months projects downward (and rising spend projects upward), with sensible limits so one trend can't run away.",
      "Explore now opens on the Year view.",
      "Projections now show their honest range: a low–high spread under the Projected tile and a shaded band around the dashed trend line, spanning the model's conservative and aggressive readings.",
      "Data Health and Imports are now one tabbed 'Data' page — Health, Imports, Tools & projects, and Sync — so the import workflow no longer lives on one very long page. Old links redirect.",
      "Month and quarter charts now spread seats, subscriptions, and monthly imports evenly across the month instead of piling them all on the 1st.",
    ],
  },
  {
    date: "2026-07-15",
    title: "Projected spend + Vercel sync",
    items: [
      "New 'Projected' tile on Explore: a forecast to the end of the selected period — month, quarter, or year — with a comparison to the previous one. Seats and subscriptions are counted exactly; usage is projected from the recent daily rate.",
      "Year and All-time trend charts now extend three months ahead with a dashed projection line, so growth is visible before the money is spent.",
      "The Teams list can now be sorted by cost per head as well as total spend.",
      "Removed the 'idle seat' tag from People lists — plan usage isn't metered, so having no usage-based spend doesn't mean a seat is unused.",
      "Vercel hosting costs now flow in automatically from Vercel's billing API — plan charges as Subscription, usage as API, per project per day.",
      "Assign each Vercel project to a department on the Imports page and its cost lands on that team's row; team pages list projects under 'Tools & infrastructure' beside recurring tools.",
      "Pages load much faster: the dashboard now caches its data between changes instead of re-reading everything on every view — syncs and imports refresh it instantly.",
    ],
  },
  {
    date: "2026-07-14",
    title: "Seats sync themselves",
    items: [
      "ChatGPT seat members now come straight from Okta (the access-chatgpt group), refreshed nightly — the end-of-month membership becomes that month's seat count, with exact person attribution. The analytics-table paste is gone.",
      "Your manual monthly seat entry still wins when present — synced members share the entered total.",
      "The API platforms are now labelled 'Anthropic API' and 'OpenAI API' to distinguish them from Claude Team and ChatGPT Business.",
      "Seat cost now always sits at the base of Explore's stacked bars and leads the team/person split bars, so charts read consistently (fixed cost first, usage on top).",
      "Claude seat members now sync nightly from Okta (the access-claude group), with each person's standard or premium tier applied automatically — the roster CSV is only needed when a tier changes.",
      "You can backfill any month's Claude seat costs per tier, entered in £ with your exchange rate (stored alongside the $ conversion).",
      "The most recent price you enter becomes the default seat price for later months — for both Claude and ChatGPT.",
      "Explore's team list now shows backfilled seat months as their own 'Shared seats' row instead of swelling 'Unattributed' — what's left in Unattributed is genuinely unmatched and worth fixing (see Data Health).",
      "Data Health no longer offers to assign person-less spend (unassigned seats, org-level costs) to individuals — it moved to its own explained list, and a new section shows exactly who has no department in Okta.",
      "You can now add any other AI tool's costs by hand — a monthly price or an up-front contract spread across its months, in £, $, or € — attributed to the department of your choice. Each tool shows up in Explore as its own vendor with its own colour.",
      "Tool costs now show as their own 'Subscription' category (violet) instead of blending into Seat, and team pages list tools separately from people.",
      "Small polish: the Explore header now says 'drill into a team or person', and the redundant lone breadcrumb on the company page is gone.",
    ],
  },
  {
    date: "2026-07-13",
    title: "ChatGPT credit usage, per person per day",
    items: [
      "New import: the OpenAI credit-usage CSV (from the admin billing page) brings daily, per-person, per-model ChatGPT credit spend into the dashboard — Codex vs chat usage is now visible everywhere.",
      "ChatGPT overage now counts only additional (paid) credits — bundled seat credits are no longer misbooked as extra spend.",
      "The ChatGPT paste import now handles seats only, and the import-coverage table shows seats and credits separately.",
      "The credits import card shows how far imported data reaches and where to download the export.",
      "You can now enter a month's ChatGPT seat count and per-seat price by hand (default $25, override per month) — pasted members share the entered total, and any extra seats show as 'unassigned seats'.",
      "Fixed the credits import failing on Codex task rows (their usage counts can be fractional).",
    ],
  },
  {
    date: "2026-07-08",
    title: "Tidier people lists",
    items: [
      "The Cursor 'By person' list now shows each person's active-day count — that's what the list is sorted by.",
      "Long people lists show the top 10 with a 'Show all' toggle.",
      "Explore can now be filtered to a single vendor — use the chips at the top or click a vendor in the composition chart; the filter follows you as you drill into teams and people.",
      "Department and people bars now use the exact same colors as the charts.",
      "The Imports page now shows which months each manual source has been imported for, and the ChatGPT import explains how to export a single calendar month (the rolling 1M window double-counts).",
    ],
  },
  {
    date: "2026-07-07",
    title: "Sturdier syncs, safer sign-in — and this panel",
    items: [
      "Added this What's new panel — the sparkle glows when there's something you haven't seen.",
      "Pages now show a friendly error screen instead of crashing when something goes wrong.",
      "Fixed totals that could drop rows for teams with many people.",
      "Nightly data syncs now recover cleanly if a vendor API fails mid-run, and sign-in is locked down tighter.",
      "API Platforms now shows spend per vendor (click a vendor tile to filter) and spend per person.",
      "Cursor Usage now shows spend: totals for the period, overage by model, and spend per person.",
    ],
  },
  {
    date: "2026-06-30",
    title: "Better Cursor numbers & clearer charts",
    items: [
      "Cursor seat counts now come straight from the team roster, so idle seats are no longer missed.",
      "Ranked spend bars are color-coded by what the money went on (seats, overage, API).",
      "Employee data now comes from Okta, so team assignments stay in sync automatically.",
      "Data Health cross-checks our Cursor totals against Cursor's own numbers.",
    ],
  },
  {
    date: "2026-06-22",
    title: "Find anyone fast",
    items: [
      "New search box in the top bar — jump straight to any team or person.",
      "Month labels on trend charts no longer overlap on narrow screens.",
    ],
  },
];

/** True when the newest entry is newer than what this browser last saw. */
export function hasUnseen(latestDate: string, lastSeen: string | null): boolean {
  if (!lastSeen) return true;
  // ISO YYYY-MM-DD dates compare correctly as strings.
  return lastSeen < latestDate;
}
