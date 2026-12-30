/* Constants and seed data for the roadmap demo.
   Loaded before app.js; declared as plain top-level vars (no module system)
   so app.js can reference them directly as globals.

   All seed data is synthetic: an invented restaurant group, invented brands and
   people, and fake Jira keys. See docs/adr/0001-synthetic-data-only.md. */

// Seven statuses, fixed for v1 — each one carries rules (dates required, board
// placement, Data check), so adding one is a code change, not a setting.
var STATUSES = ["Discovery","Not Started","In Progress","Blocked","Complete","Deferred","Cancelled"];
var STATUS_COLOR = {
  "Discovery": "var(--status-discovery)", "Not Started": "var(--status-not-started)", "In Progress": "var(--status-in-progress)",
  "Blocked": "var(--status-blocked)", "Complete": "var(--status-complete)", "Deferred": "var(--status-deferred)", "Cancelled": "var(--status-cancelled)"
};
var STATUS_COLOR_HEX = {
  "Discovery": "#9A9384", "Not Started": "#4C6FA5", "In Progress": "#B8862F",
  "Blocked": "#B5502E", "Complete": "#3F7D58", "Deferred": "#7D6BA6", "Cancelled": "#6B7280"
};
var DATES_REQUIRED_FROM = ["In Progress","Blocked","Complete"];

var ALL_BRANDS = "ALL";
var BRANDS = [
  { id:"CK", name:"Copper Kettle Coffee", color:"var(--brand-a)", hex:"#6E56CF" },
  { id:"BR", name:"Blue Ridge Burgers", color:"var(--brand-b)", hex:"#2A9D8F" },
  { id:"SB", name:"Saltbox Tacos", color:"var(--brand-c)", hex:"#C2547B" },
  { id:"NP", name:"Northside Pizza Co.", color:"var(--brand-d)", hex:"#4C6FA5" },
  { id:"GS", name:"Grove Street Deli", color:"var(--brand-e)", hex:"#B8862F" },
  { id:"FC", name:"Frostline Creamery", color:"var(--brand-f)", hex:"#6C8A54" }
];

// A theme is one set of values for the colour, type, shape and texture tokens in css/styles.css
// (the data-theme blocks), plus the word on the Flight Plan's today flag. Exports always use
// the first one, Original.
var THEMES = [
  { id: "original", label: "Original", todayWord: "Today ·" },
  { id: "pastel", label: "Pastel", todayWord: "Today ·" },
  { id: "sticker", label: "Sticker sheet", todayWord: "Today ·" },
  { id: "night", label: "Night shift", todayWord: "Now ·" },
  { id: "brick", label: "Brick set", todayWord: "You are here ·" }
];

// Profile icons: a fixed set of small drawn animals a person can pick to mark themselves. They are
// drawn with currentColor so a theme can colour them. Shown beside a PM owner's name.
var ANIMALS = [
  { id: "fox", label: "Fox", svg: '<svg class="animal" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 4l5 3.5h6L20 4l-.8 8.2C18.8 16.5 15.6 20 12 20s-6.8-3.5-7.2-7.8z"/><circle cx="9" cy="12.5" r=".9" fill="currentColor" stroke="none"/><circle cx="15" cy="12.5" r=".9" fill="currentColor" stroke="none"/><path d="M10.8 16h2.4l-1.2 1.4z" fill="currentColor"/></svg>' },
  { id: "owl", label: "Owl", svg: '<svg class="animal" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4.5l3 2.5h8l3-2.5v9.5c0 3.5-3 6-7 6s-7-2.5-7-6z"/><circle cx="9" cy="11" r="2.2"/><circle cx="15" cy="11" r="2.2"/><circle cx="9" cy="11" r=".7" fill="currentColor" stroke="none"/><circle cx="15" cy="11" r=".7" fill="currentColor" stroke="none"/><path d="M12 13.2l-1 1.8h2z" fill="currentColor"/></svg>' },
  { id: "bear", label: "Bear", svg: '<svg class="animal" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="13" r="7"/><circle cx="6.2" cy="6.8" r="2.2"/><circle cx="17.8" cy="6.8" r="2.2"/><circle cx="9.3" cy="11.8" r=".9" fill="currentColor" stroke="none"/><circle cx="14.7" cy="11.8" r=".9" fill="currentColor" stroke="none"/><ellipse cx="12" cy="15.4" rx="2" ry="1.5"/></svg>' },
  { id: "rabbit", label: "Rabbit", svg: '<svg class="animal" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8.5 10C6.5 9 6.5 3 8.3 3s2.4 4.5 2.1 7"/><path d="M15.5 10c2-1 2-7 .2-7s-2.4 4.5-2.1 7"/><circle cx="12" cy="15" r="5.5"/><circle cx="10" cy="14.5" r=".9" fill="currentColor" stroke="none"/><circle cx="14" cy="14.5" r=".9" fill="currentColor" stroke="none"/><path d="M11 17.2l1 .8 1-.8"/></svg>' },
  { id: "penguin", label: "Penguin", svg: '<svg class="animal" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><ellipse cx="12" cy="12.5" rx="6.5" ry="8.5"/><path d="M12 9c-2.5 0-4 2.2-4 5.2 0 2.7 1.8 4.6 4 4.6s4-1.9 4-4.6C16 11.2 14.5 9 12 9z"/><circle cx="10" cy="7.2" r=".8" fill="currentColor" stroke="none"/><circle cx="14" cy="7.2" r=".8" fill="currentColor" stroke="none"/><path d="M11 10.2h2l-1 1.2z" fill="currentColor"/></svg>' },
  { id: "frog", label: "Frog", svg: '<svg class="animal" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="7" r="2.6"/><circle cx="16" cy="7" r="2.6"/><path d="M5.4 8.5C3.5 11 4 16 8 18.5c2.4 1.4 5.6 1.4 8 0 4-2.5 4.5-7.5 2.6-10"/><circle cx="8" cy="7" r=".9" fill="currentColor" stroke="none"/><circle cx="16" cy="7" r=".9" fill="currentColor" stroke="none"/><path d="M8.5 14c2 1.6 5 1.6 7 0"/></svg>' }
];

// Timeline range is user-configurable: how many quarters of trailing history to
// show, plus how many quarters forward from the current one (current quarter
// counts as the first forward quarter). See rebuildTimelineRange() in app.js.
var HISTORY_OPTIONS = [0,1,2,4];
var FORWARD_OPTIONS = [3,4,6,8,12];
var DEFAULT_HISTORY_QUARTERS = 1;
var DEFAULT_FORWARD_QUARTERS = 3;

var OWNERS = ["Alex Rivera","Dana Ortiz","Jordan Lee","Marcus Hill","Priya Shah"];

var SORT_OPTIONS = [
  {id:"start", label:"Start date"},
  {id:"end", label:"End date"},
  {id:"status", label:"Status"},
  {id:"priority", label:"Priority"},
  {id:"name", label:"Name (A–Z)"}
];
var STATUS_SORT_RANK = {"Discovery":0,"Not Started":1,"In Progress":2,"Blocked":3,"Complete":4,"Deferred":5,"Cancelled":6};
var PRIORITY_SORT_RANK = {"High":0,"Medium":1,"Low":2};

// Jira reference links are this base plus the key. A placeholder domain in the mock;
// a real deployment changes this one line.
var JIRA_BASE_URL = "https://jira.example.com/browse/";

var VALUE_DRIVERS = ["Top Line Growth","Profitability","KTLO"];

// Item description is a short summary, not a spec — capped by word count.
var DESCRIPTION_MAX_WORDS = 50;

// Seed dates are relative to the current quarter so the demo's examples (last
// quarter's deliveries, overdue work, future starts) stay true whenever it's opened.
// qd(-1, 1, 15) = the 15th of the second month of last quarter.
function qd(quarterOffset, monthInQuarter, day){
  var now = new Date();
  var d = new Date(now.getFullYear(), Math.floor(now.getMonth() / 3) * 3 + quarterOffset * 3 + monthInQuarter, day);
  var m = d.getMonth() + 1, dd = d.getDate();
  return d.getFullYear() + "-" + (m < 10 ? "0" : "") + m + "-" + (dd < 10 ? "0" : "") + dd;
}

// Two work streams are deliberately missing leads, so Data check has examples.
var SEED_WS = [
  {id:"ws_dig", name:"Digital Ordering", pmLead:"Sam Patel", engLead:"Jamie Ahmed", pmo:"Riley Morgan"},
  {id:"ws_loy", name:"Loyalty & CRM", pmLead:"Casey Nguyen", engLead:"", pmo:""},
  {id:"ws_ops", name:"Restaurant Operations", pmLead:"Morgan Diaz", engLead:"Avery Kim", pmo:""},
  {id:"ws_menu", name:"Menu & Pricing Data", pmLead:"Jordan Lee", engLead:"Taylor Brooks", pmo:"Riley Morgan"},
  {id:"ws_data", name:"Data Platform & Analytics", pmLead:"Quinn Foster", engLead:"Drew Collins", pmo:"Riley Morgan"}
];

// Each initiative's comment explains which demo case it covers, where it isn't obvious.
var SEED = [
  /* Digital Ordering */
  {id:"d1", name:"Mobile app checkout redesign", ws:"ws_dig", brands:["ALL"], status:"Complete", priority:"High", owner:"Alex Rivera",
   start:qd(-2,0,6), end:qd(-1,1,20), deps:[], valueDriver:"Top Line Growth", jira:"DO-112", budget:420000,
   description:"Rebuild checkout in the mobile app as a single screen with saved payment and pickup time, to cut drop-off between cart and order."}, // Last quarter column
  {id:"d2", name:"Group ordering for catering", ws:"ws_dig", brands:["BR","NP"], status:"In Progress", priority:"High", owner:"Alex Rivera",
   start:qd(-1,1,1), end:qd(1,1,14), deps:[], valueDriver:"Top Line Growth", jira:"DO-131", budget:260000,
   description:"Let one guest start a shared cart that coworkers add to, with a single payment and scheduled pickup for office catering orders."},
  {id:"d3", name:"Curbside arrival notifications", ws:"ws_dig", brands:["SB","GS"], status:"In Progress", priority:"Medium", owner:"Priya Shah",
   start:qd(-2,1,1), end:qd(-1,2,15), deps:[], valueDriver:"Profitability", jira:"DO-127", budget:null,
   description:"Guests tap \"I'm here\" in the app and the store gets an alert with their parking spot, so curbside orders go out faster."}, // overdue
  {id:"d4", name:"Third-party delivery menu parity", ws:"ws_dig", brands:["ALL"], status:"Not Started", priority:"Medium", owner:"Priya Shah",
   start:qd(0,0,15), end:qd(1,2,15), deps:["d1"], valueDriver:"Top Line Growth", jira:"DO-140", budget:90000,
   description:"Keep items, modifiers and prices on delivery marketplaces in step with our own app so guests see the same menu everywhere."}, // Not Started, start date passed
  {id:"d5", name:"Voice ordering pilot", ws:"ws_dig", brands:["NP"], status:"Deferred", priority:"Low", owner:"Alex Rivera",
   start:qd(2,0,1), end:"", deps:[], valueDriver:"Top Line Growth", jira:"", budget:null,
   description:"Pilot phone ordering through a voice assistant at a handful of pizza stores during peak hours."}, // Backlog, Deferred, tentative start only

  /* Loyalty & CRM */
  {id:"l1", name:"Tiered rewards launch", ws:"ws_loy", brands:["CK","FC"], status:"In Progress", priority:"High", owner:"Dana Ortiz",
   start:qd(-1,0,10), end:qd(1,2,12), deps:["m2"], valueDriver:"Top Line Growth", jira:"LY-204", budget:350000,
   description:"Introduce Silver and Gold tiers with faster point earning and member-only offers for the coffee and ice cream brands."}, // In Progress, dependency not Complete
  {id:"l2", name:"Birthday offer automation", ws:"ws_loy", brands:["CK"], status:"Complete", priority:"Medium", owner:"Dana Ortiz",
   start:qd(-1,0,5), end:qd(-1,2,10), deps:[], valueDriver:"Top Line Growth", jira:"LY-188", budget:40000,
   description:"Send each loyalty member a free drink offer during their birthday week, with no manual list pulls."}, // Last quarter column
  {id:"l3", name:"Personalized offers engine", ws:"ws_loy", brands:[], status:"Discovery", priority:"Medium", owner:"Dana Ortiz",
   start:qd(1,2,1), end:"", deps:["a3"], valueDriver:"Top Line Growth", jira:"", budget:null,
   description:"Explore choosing each member's offers from their order history instead of one offer for everyone."}, // blank brand; depends on a Deferred initiative but has no dates, so not flagged
  {id:"l4", name:"Guest feedback surveys", ws:"ws_loy", brands:["ALL"], status:"Cancelled", priority:"Low", owner:"Marcus Hill",
   start:qd(-1,0,1), end:qd(0,1,15), deps:[], valueDriver:"KTLO", jira:"LY-176", budget:null,
   description:"Build our own post-visit survey and reporting instead of the vendor tool."}, // hidden unless Cancelled is ticked

  {id:"l5", name:"Partner offer pilot", ws:"ws_loy", brands:["SB"], status:"Not Started", priority:"Low", owner:"Dana Ortiz",
   start:qd(-1,2,1), end:"", deps:[], valueDriver:"Top Line Growth", jira:"LY-211", budget:null,
   description:"Trial a shared offer with a neighborhood partner business at a few taco locations."}, // approved but no end date, so it can't be placed on the Flight Plan: Data check

  /* Restaurant Operations */
  {id:"o1", name:"Kitchen display system rollout", ws:"ws_ops", brands:["BR","SB"], status:"Blocked", priority:"High", owner:"Marcus Hill",
   start:qd(-1,1,1), end:qd(1,0,28), deps:[], valueDriver:"Profitability", jira:"OP-310", budget:780000,
   description:"Replace printed kitchen tickets with screens that route items by station and track ticket times."},
  {id:"o2", name:"Labor scheduling integration", ws:"ws_ops", brands:["ALL"], status:"In Progress", priority:"Medium", owner:"Marcus Hill",
   start:qd(-1,2,1), end:"", deps:[], valueDriver:"Profitability", jira:"OP-322", budget:150000,
   description:"Feed sales forecasts into the scheduling tool so managers build shifts against expected demand."}, // In Progress with no end date
  {id:"o3", name:"Service recovery workflow", ws:"ws_ops", brands:["ALL"], status:"Not Started", priority:"Medium", owner:"Priya Shah",
   start:qd(1,0,15), end:qd(2,0,28), deps:["l4"], valueDriver:"KTLO", jira:"OP-335", budget:null,
   description:"Route unhappy guest feedback to the store manager with a make-good offer they can send in one tap."}, // depends on a Cancelled initiative
  {id:"o4", name:"Equipment maintenance tickets", ws:"ws_ops", brands:["GS"], status:"In Progress", priority:"Low", owner:"Marcus Hill",
   start:qd(1,0,12), end:qd(2,2,1), deps:[], valueDriver:"KTLO", jira:"OP-341", budget:60000,
   description:"Let crew log broken equipment from the back-office tablet and track repairs through to closure."}, // In Progress, start date in the future
  {id:"o5", name:"Back-office tablet refresh", ws:"ws_ops", brands:["NP","GS"], status:"In Progress", priority:"Low", owner:"Marcus Hill",
   start:qd(-4,1,10), end:qd(-3,1,15), deps:[], valueDriver:"KTLO", jira:"OP-298", budget:35000,
   description:"Swap aging back-office tablets for a single supported model across pizza and deli stores."}, // overdue by more than a quarter: ended before the default Flight Plan range, so it shows a left-edge arrow instead of a bar

  /* Menu & Pricing Data */
  {id:"m1", name:"Allergen data standardization", ws:"ws_menu", brands:["ALL"], status:"Complete", priority:"High", owner:"Jordan Lee",
   start:qd(-4,0,5), end:qd(-2,2,20), deps:[], valueDriver:"KTLO", jira:"MN-090", budget:120000,
   description:"One allergen list and format for every item across all six brands."}, // completed two quarters ago: off the board
  {id:"m2", name:"Unified price book", ws:"ws_menu", brands:["ALL"], status:"In Progress", priority:"High", owner:"Jordan Lee",
   start:qd(-1,1,1), end:qd(2,0,28), deps:[], valueDriver:"Profitability", jira:"MN-112", budget:510000,
   description:"A single source for item prices by store and channel, replacing per-brand spreadsheets."},
  {id:"m3", name:"Nutrition calculator", ws:"ws_menu", brands:["SB","GS"], status:"Not Started", priority:"Medium", owner:"Priya Shah",
   start:qd(1,1,1), end:qd(2,2,15), deps:["m2"], valueDriver:"Top Line Growth", jira:"MN-120", budget:null,
   description:"Show calories and macros as guests customize an order, on the web and in the app."}, // starts before its dependency ends
  {id:"m4", name:"Limited-time offer scheduler", ws:"ws_menu", brands:["FC","CK"], status:"Complete", priority:"Medium", owner:"Jordan Lee",
   start:qd(0,0,1), end:qd(0,1,20), deps:[], valueDriver:"Top Line Growth", jira:"MN-117", budget:75000,
   description:"Schedule seasonal items to switch on and off across every channel automatically."}, // Complete this quarter: stays in Now

  /* Data Platform & Analytics */
  {id:"a1", name:"Sales data warehouse migration", ws:"ws_data", brands:["ALL"], status:"In Progress", priority:"High", owner:"Alex Rivera",
   start:qd(-1,0,15), end:qd(2,2,15), deps:[], valueDriver:"KTLO", jira:"DP-401", budget:900000,
   description:"Move sales reporting off the legacy warehouse to the cloud platform, one brand at a time."},
  {id:"a2", name:"Hourly sales dashboards", ws:"ws_data", brands:["ALL"], status:"Not Started", priority:"Medium", owner:"Dana Ortiz",
   start:qd(1,1,1), end:qd(2,0,28), deps:["a3"], valueDriver:"Profitability", jira:"DP-418", budget:null,
   description:"Store and area managers see sales by hour against forecast, refreshed through the day."}, // depends on a Deferred initiative and has a start date
  {id:"a3", name:"Real-time sales streaming", ws:"ws_data", brands:["ALL"], status:"Deferred", priority:"Medium", owner:"Dana Ortiz",
   start:qd(-1,1,1), end:"", deps:[], valueDriver:"Profitability", jira:"DP-420", budget:null,
   description:"Stream POS transactions to the data platform within minutes instead of the overnight batch."},
  {id:"a4", name:"Forecasting model refresh", ws:"ws_data", brands:["ALL"], status:"Complete", priority:"Medium", owner:"Alex Rivera",
   start:qd(0,1,1), end:qd(1,0,20), deps:[], valueDriver:"Profitability", jira:"DP-409", budget:85000,
   description:"Retrain the demand forecast with this year's promotions and weather data."}, // marked Complete but end date is in the future
  {id:"a5", name:"Guest data retention review", ws:"ws_data", brands:["ALL"], status:"Not Started", priority:"Low", owner:"Dana Ortiz",
   start:qd(3,0,10), end:qd(3,2,20), deps:[], valueDriver:"KTLO", jira:"DP-455", budget:null,
   description:"Review how long guest order and loyalty data is kept and set one retention schedule for every brand."} // starts after the default Flight Plan range, so it shows a right-edge arrow instead of a bar
];

var SEED_COMMENTS = {
  d5: [{ who:"Alex Rivera", when:"Aug 12", body:"Deferring this: the voice partner moved their ordering API to next year. Revisit at annual planning." }],
  l1: [{ who:"Dana Ortiz", when:"Sep 10", body:"We can launch tiers before the new price book lands, but point values will need a manual update once it does." }],
  l4: [{ who:"Marcus Hill", when:"Aug 28", body:"Cancelling: we're standardizing on the existing survey vendor instead of building our own. Keeping this on record." }],
  o1: [
    { who:"Marcus Hill", when:"Sep 3", body:"Blocked on hardware delivery for the pilot stores. The vendor now says late next month." },
    { who:"Chris Walker", when:"Sep 4", body:"Does this still make the holiday season for the pilot markets?" }
  ]
};


// Approval: every initiative has an approval month ("YYYY-MM"), tentative until a PMO approves it,
// then locked. Kept as a map of qm(quarterOffset, monthInQuarter) values so the examples stay
// relative to the current quarter, like qd(). The Approvals board has five columns (earlier, this
// month, next month, the month after, later), so the seed covers each. Everything before the current
// month is approved; this month and later is tentative, to be approved from the initiative panel.
function qm(quarterOffset, monthInQuarter){ return qd(quarterOffset, monthInQuarter, 1).slice(0, 7); }
var SEED_APPROVAL = {
  d1: [true, qm(-2,0)],  d2: [true, qm(-1,1)],  d3: [true, qm(-2,1)],  d4: [false, qm(0,0)],  d5: [false, qm(2,0)],
  l1: [true, qm(-1,0)],  l2: [true, qm(-1,0)],  l3: [true, qm(-1,2)],  l4: [true, qm(-1,0)],  l5: [true, qm(-1,2)],
  o1: [true, qm(-1,1)],  o2: [false, qm(0,2)],  o3: [false, qm(0,1)],  o4: [false, qm(0,2)],  o5: [true, qm(-4,1)],
  m1: [true, qm(-4,0)],  m2: [true, qm(-1,1)],  m3: [false, qm(0,2)],  m4: [false, qm(0,0)],
  a1: [true, qm(-1,0)],  a2: [false, qm(1,0)],  a3: [false, qm(1,2)],  a4: [false, qm(0,1)],  a5: [false, qm(3,0)]
};
SEED.forEach(function(it){
  var a = SEED_APPROVAL[it.id];
  it.approved = a[0];
  it.approvalMonth = a[1];
});
