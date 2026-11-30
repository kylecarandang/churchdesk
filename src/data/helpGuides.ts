export interface HelpGuideItem {
  id: string;
  title: string;
  steps: string[];
}

export const GETTING_STARTED_GUIDES: HelpGuideItem[] = [
  {
    id: 'login',
    title: '1. Logging in to ChurchDesk',
    steps: [
      'Open ChurchDesk in Google Chrome or your phone browser.',
      'Type your authorized church email address and password, then tap "Sign In".',
      'If you forgot your password, tap "Forgot your password?" and follow the link sent to your email.',
    ],
  },
  {
    id: 'dashboard',
    title: '2. Navigating the Dashboard',
    steps: [
      'On a phone, use the bottom navigation bar (Home, Admin, Finance, Operations, and More).',
      'On a tablet or computer, use the left sidebar. Sections you are not authorized to open are hidden automatically.',
      'The Dashboard shows member counts, upcoming church activities, recent updates, and announcements.',
    ],
  },
  {
    id: 'members',
    title: '3. Adding Church Members',
    steps: [
      'Open Administrative (or tap "Add Member" from the Dashboard).',
      'Tap "Add Member", fill in First Name, Last Name, Date Registered, and Status.',
      'Tap "Save Changes". You can search, filter by status, edit, or view member profiles anytime.',
    ],
  },
  {
    id: 'official-records',
    title: '4. Managing Official Records',
    steps: [
      'Go to Administrative -> Official Records.',
      'Tap "Add Official Record" and choose Baptism, Wedding, or Funeral.',
      'Enter the person(s) involved, date, and optional reference number, then tap "Save Changes".',
    ],
  },
  {
    id: 'finance',
    title: '5. Recording Income and Expenses (Authorized Treasurers & Pastors)',
    steps: [
      'Open Finance from the main navigation.',
      'Use "Income & Offerings" to record Tithes, General Offerings, Special Offerings, or Donations.',
      'Use "Expenses" to record utility bills, ministry expenses, and optional receipt files.',
    ],
  },
  {
    id: 'events',
    title: '6. Creating Church Events & Volunteer Duties',
    steps: [
      'Open Operations and tap "Create Event".',
      'Enter the event name, category (such as Worship Service or Prayer Meeting), date, time, and venue.',
      'Switch to "Volunteer Assignments" to record who is serving as usher, song leader, or technician.',
    ],
  },
  {
    id: 'reports',
    title: '7. Viewing, Printing & Exporting Reports',
    steps: [
      'Open Reports (under More on mobile, or the sidebar on desktop).',
      'Pick a report such as Member Directory, Upcoming Events, or authorized Finance Summaries.',
      'Tap "Print Report" for a paper copy or "Export CSV" to open in Excel or Google Sheets.',
    ],
  },
  {
    id: 'android-install',
    title: '8. Installing ChurchDesk on an Android Phone Home Screen',
    steps: [
      'Open ChurchDesk using Google Chrome on your Android phone.',
      'Tap the three-dot menu (⋮) in the top-right corner of Chrome.',
      'Tap "Install app" or "Add to Home screen", then confirm "Install".',
      'ChurchDesk will now open full-screen from your home screen like a regular Android app.',
    ],
  },
];

export const TECHNICAL_REQUIREMENTS: string[] = [
  'An Android smartphone, iPhone, tablet, laptop, or desktop computer.',
  'An active internet connection via Wi-Fi or mobile data.',
  'An updated web browser (Google Chrome, Microsoft Edge, or Safari).',
  'An authorized ChurchDesk account created or invited by your church administrator.',
  'A printer (optional, only if your church wants to print physical reports).',
  'No office server, complicated software setup, or dedicated IT staff is needed.',
];

export const TROUBLESHOOTING_ITEMS: HelpGuideItem[] = [
  {
    id: 'login-problems',
    title: 'Login problems or "Incorrect email or password"',
    steps: [
      'Double-check that your email address has no extra spaces or typos.',
      'Make sure Caps Lock is off when typing your password.',
      'If you just created an account, check your email inbox for a confirmation link first.',
    ],
  },
  {
    id: 'forgotten-password',
    title: 'Forgotten password',
    steps: [
      'On the Sign In screen, tap "Forgot your password?".',
      'Enter your email address and tap "Send Reset Link".',
      'Check both your Inbox and Spam/Junk folder, then click the link to set a new password.',
    ],
  },
  {
    id: 'slow-internet',
    title: 'Slow mobile data or weak Wi-Fi',
    steps: [
      'Wait a few seconds for the loading spinner to finish before tapping buttons again.',
      'Move to an area with stronger signal or switch between mobile data and Wi-Fi.',
      'Avoid uploading very large photo attachments while on weak mobile data.',
    ],
  },
  {
    id: 'not-loading',
    title: 'Website not loading or showing offline banner',
    steps: [
      'Check if your phone or computer has an active internet connection.',
      'Tap the browser Refresh button to reload the page.',
      'If you see the yellow offline notice, wait until internet returns before saving records.',
    ],
  },
  {
    id: 'cannot-save',
    title: 'Cannot save information',
    steps: [
      'Check for red validation messages under required fields marked with *.',
      'Confirm that you are online and your role has permission to edit (Viewers have read-only access).',
      'If your session timed out after being idle, sign out and sign back in.',
    ],
  },
  {
    id: 'cannot-find',
    title: 'Cannot find a member, event, or transaction',
    steps: [
      'Clear the search box and reset any category, status, or date period filters.',
      'In Finance, check the Reporting Period dropdown (for example, switch from Current Month to Current Year).',
      'In Operations, switch the timeframe filter between Upcoming, Past Events, and All Events.',
    ],
  },
  {
    id: 'cannot-access-docs',
    title: 'Cannot access or download documents',
    steps: [
      'Make sure your account has permission for Administrative documents or Finance receipts.',
      'Allow pop-ups or downloads in your mobile browser when tapping Download.',
      'If the file fails to open, ask your Pastor or Administrator to check your church permissions.',
    ],
  },
  {
    id: 'general-errors',
    title: 'General errors or unexpected screen message',
    steps: [
      'Tap "Try Again" if shown on screen, or refresh your browser tab.',
      'Take note of what screen you were using and submit a Support Request below (never include passwords).',
    ],
  },
];
