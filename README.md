# FocusMate

A lightweight React planner for interviews, examinations (including TCS), online assessments, application deadlines, personal tasks and daily goals. Each entry has its own date and one or more alert times. All runtime assets ship in public/, including React 19.1.1. No npm install, build step, CDN, account, or application backend is required.

## Run on Windows

Extract the ZIP, open PowerShell in the FocusMate folder containing this README, and run:

    py -m http.server 5173 --bind 127.0.0.1 --directory public

Open http://localhost:5173 in desktop Chrome. On macOS/Linux use python3 in place of py. The command only serves static files. For hosting, upload the contents of public/ to a static HTTPS origin. Open it as a top-level page.

## Use the planner

Select New reminder or a category under Quick add. Choose a future local date and time, then select any combination of one day, three hours, thirty minutes and at the scheduled time. Dates are saved as absolute timestamps, and displayed in the current device's time zone. Daily goals are individual dated entries.

Select Enable Notifications in Dashboard or Settings. Allow Chrome's permission request, then select Test notification. If blocked, open the site's permission settings in Chrome, allow notifications, and return to FocusMate. Scheduled and test alerts play a short ringtone while FocusMate is open, as well as using the device's notification tone. Browsers do not let websites select the system notification sound, so alerts received after FocusMate is closed use the device's default tone. Settings controls future reminders' default offsets, pauses delivery, and allows or silences both sounds. System sound, focus modes, and Android notification channel settings still apply. The status badge reflects browser permission independently of the delivery switch.

Select a date in Week view to filter the agenda. Select a reminder title to edit it. Use its circle to complete or reopen it. Add an optional HTTP(S) link to a reminder to keep an application page handy; the app makes it unavailable after that reminder's date and labels it expired. Overdue reminders show a Delete button. Notifications include Mark done and, while a saved link is still valid, Open link actions.

## Delivery and storage

The open page checks every 15 seconds, on launch, on focus, and on return to visibility. It catches up alerts less than five minutes late, ignores alerts that preceded creation, and skips completed items. Chrome's Web Locks serialize writes and delivery across tabs. Successful deliveries are recorded in localStorage with a stable tag derived from item ID, scheduled timestamp and offset. Failed displays remain eligible for retry within the grace period. OS display and localStorage are separate operations; an abrupt crash between them can cause a retry with the same tag.

Reminders, preferences and delivery history are JSON under focusmate.planner.v1, scoped to this browser profile and origin. Clearing site data removes them. Data does not sync between devices. The service worker caches the app shell and handles notification clicks. When changing cached files, increment the cache version in sw.js.

Installation gives you a standalone window and offline access after the first successful load. The app cannot guarantee alerts after Chrome is closed or when Android suspends it. Keeping the app installed does not schedule future OS alarms.

## Android Chrome and PWA check

Use a static HTTPS deployment on your phone. For USB development you can instead use Android platform-tools with an authorized device: run the desktop static server, then run adb reverse tcp:5173 tcp:5173 and open http://localhost:5173 in Android Chrome. An ordinary HTTP LAN address is insufficient for notifications and service workers.

1. Open FocusMate in a normal Chrome tab. Check that permission is requested only after Enable Notifications. Allow the site and, if prompted, Android's Chrome notification permission.
2. Select Test notification and verify the FocusMate alert in the notification shade. Tap it with FocusMate open, then repeat after closing its tab to verify reopening.
3. Add an examination two minutes ahead with only At scheduled time. Open a second FocusMate tab at the same origin. Keep the app awake and confirm a single alert, including after refresh.
4. Switch sound and delivery off separately in Settings. Verify silent delivery with sound off, and no scheduled delivery while paused.
5. In Chrome's menu use Install app or Add to Home screen, then launch FocusMate from its icon. After the first online load, verify that the dashboard opens offline.
6. Repeat the notification and click checks on desktop Chrome. Browser and OS settings can suppress visible banners even when the API accepts the request.

## Tests and implementation

Run npm test with Node 20+ from this folder. Tests cover each schedule, stale and completed entries, duplicate suppression, permission, pause, native sound, louder in-app ringtone, interactive notification actions, retry after failure and click routing. Delivery and click tests use substitutes for OS/browser services.

Test environment: the dashboard rendered in desktop Chrome. The managed browser supplied denied permission and the Enable Notifications and Test notification buttons both showed the expected feedback. Successful native delivery, OS sound, install UI and tap-to-open still require device verification. An Android Chrome device or emulator was unavailable.

public/app.js contains the React views. public/planner.js owns schedule selection, persistence, permission checks and notification display. public/sw.js owns offline caching and click routing. To add Web Push later, store opt-in subscriptions and a synchronized schedule on a server, use a server-side scheduler to send due events, then have a service-worker push listener show notifications with the same event tags. Coordinate delivery ownership at migration time to avoid a local reminder and a push both alerting for the same occurrence.
