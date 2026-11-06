# HealthMate Edge Cases and Exception Handling

Version 1.0 draft. For each situation this document gives the trigger, the required behavior and the recovery path. The guiding rule is that HealthMate never leaves the user stuck: every failure ends with a clear message and at least one way forward, usually manual entry.

## 1. General handling rules

EX-01. Every error message states what happened in plain words and what the user can do next. No technical codes are shown to users.

EX-02. Manual entry is available on every logging screen at all times.

EX-03. No failure may lose user data. Logs entered offline or during failures are saved locally and synced later.

EX-04. Failures are never blamed on the user. Tone is neutral and helpful.

EX-05. Any failure that affects nutrition numbers marks the entry as estimate or low confidence instead of hiding the problem.

EX-06. Safety rules (allergies, conditions, calorie floors) hold even in failure and fallback paths. When data is missing, the system becomes more cautious, not less.

## 2. Onboarding, consent and account

Declined consent. The user cannot use the app. They see what is needed and can reopen the Consent Screen. No data is stored beyond what is needed to remember the choice.

Consent declined for photo training only. Core features remain fully available.

Legal document updated. Users re-accept before continuing. If they decline they are logged out of tracking features but can still request data export and account deletion.

Age under 18. A polite message that the app is not available for them. No profile is stored.

Impossible profile values (for example height 5 cm or weight 500 kg). The field is rejected with a prompt to re-check.

Missing optional data. The app works with defaults and prompts later. Conditions unknown means no condition filters; the app suggests completing the profile.

Restricted profile (pregnancy, breastfeeding, underweight, history of eating disorder). No deficit plans, no weight-loss goals or badges, a neutral message encouraging professional guidance, and tracking-only features remain available.

Goal conflicts. Weight Loss with Muscle Gain is not allowed together. The user chooses a primary goal. Body Recomposition defaults to near-maintenance calories with high protein.

Account deletion requested. The user is logged out, confirmation is sent, data is deleted or anonymized within the policy period. If the user signs in again during the grace period, they are offered to cancel the deletion. After the period, the account cannot be recovered. If deletion processing fails, it is retried and the user is informed.

Data export requested. The export is prepared and delivered securely. If it takes long the user is notified when ready.

## 3. Camera and photo failures

Camera permission denied. Show how to enable permission and offer manual entry. The app does not repeatedly nag.

Camera unavailable or in use. Offer manual entry and retry.

Blurry, dark, glare, partial tray, hand, spoon or bottle blocking, food not visible. Specific message per the Camera rules and Retake or Enter manually.

Multiple trays. Stop processing completely and show: "Multiple trays detected. Please capture only your tray." No results are produced. Retake is offered.

Two trays but one is far away or blurred in the background. If it exceeds the configured threshold, treat as multiple trays. If not, continue with low confidence. If the user disagrees with a stop, they can retake closer to their own tray.

Tray not a standard mess tray (for example a plate, a box, a bowl only). Try detection; if the tray is not found, offer "Log as plate or box" with a manual flow using generic portions.

Tray empty. Offer manual log, or accept as an empty after photo in the waste flow.

Very large number of food items. Detect up to a configured maximum; ask the user to confirm and add missing items manually.

Screenshot or photo of a photo. Allowed if it passes quality checks, but the app tells the user live photos are best. A photo from the gallery is allowed with the same validation.

Photo taken long after the meal. The user can set the meal time manually. By default the meal time is the photo time.

Same photo uploaded twice. Duplicate prompt: "Is this the same meal?".

Non-food image (a person, a screen). Show "We could not recognize any food" and offer retake.

Sensitive content in photo (face or private information). The image is discarded after processing and no part is stored.

## 4. Detection and mapping failures

Low-confidence detection. One confirmation prompt per item with top alternatives.

Misdetection (for example chicken detected as paneer). The user corrects it on the confirmation screen. The correction is stored as feedback if consent is given.

Missed item. The user taps Add food and chooses from search or manual entry.

Multiple possible menu matches (for example two dals). One question to the user. If unanswered, use the class average and mark low confidence.

Detected item not on the menu. Fallback in this order: database food as Special Food, Festival Food if a festival flag exists for the day, Outside Food if the user says it was not from the mess, Manual Entry otherwise. The scan never fails.

Item not in database at all. Use the nearest class average, mark low confidence, ask the user to name it once, and flag the item to the data team.

Menu missing for the day. Use class averages, show a small note, allow logging.

Menu changed after publication. Use the latest menu for new scans. Past logs are not changed unless the user edits them.

VIP visit or surprise menu. Treat as Special Food. Unknown dishes fall back as above. The mess menu feed may mark the day as special so detection mapping widens to the whole database.

Festival menu. Items flagged as Festival Food are mapped using festival records and occasion tags.

Mixed dishes or combos (for example thali, rice with dal poured together). Detect as a combined item if possible; otherwise ask the user to confirm components once. If unclear, log as separate items with estimated shares.

Very similar foods (Chole versus Rajma, Jeera Rice versus Plain Rice). Confidence reflects similarity; confirmation prompts show the closest pair, with nutrition differences noted if large.

Beverages. Detected cups and glasses are mapped to tea, coffee, milk or other drinks. If the content is unclear, ask once.

## 5. Quantity edge cases

Roti count. One question per count-based type, never per piece. If dismissed, use the user's typical count or 2 and mark low confidence. If the user answers 5+, ask for the number once.

Implausible quantities (for example 8 bowls of rice). Ask "Is this correct?" once. Accept the answer.

Half portions. Allowed in steps defined by the food's log unit.

Shared tray or meal shared with a friend. The user can set "I ate about half" and the system scales all items. The waste module can handle the rest as shared.

Very small portions (for example pickle, chutney). Counted in spoons with small nutrition. Items below the minimum size are ignored.

User changes quantity after confirmation. Daily totals and any plans recalc immediately.

Foods with different serving size and default portion weight. Always convert via the portion weight of the log unit. Items with inconsistent portion data are flagged to the data team and use the safest default.

## 6. Nutrition and data issues

Missing nutrient values. Log what exists, flag the gap, do not treat missing as zero.

Conflicting nutrition values between versions. Use the version active at logging time and keep that version in history.

Food flagged inactive. Hidden from new logs, kept in old logs. If a detection maps to an inactive food, the user is offered the closest active equivalent.

Low-confidence outside food. Mark as estimate and show a range where possible.

Allergen data missing. For a user with allergies, the app treats the food as unverified and warns before logging or recommending.

Allergen found in a logged food. Warn immediately, record the entry as the user chooses, and never recommend that food again. If the user reports a reaction, show a safety message: seek medical help.

Database or scoring change. Past scores are not rewritten. New scores use the new version.

## 7. Planning engine exceptions

Skipped meal that leaves no safe way to meet targets. Show a shortfall, never go below the floor, and recommend a snack or a normal meal.

Skipping repeated meals. Offer supportive guidance and, where appropriate, a suggestion to speak with a professional. No streak credit.

Impossible plan (no compliant food on the menu). Show the gap, suggest the closest approximation and recommend carrying an alternative. No error.

Conflicting events (for example fasting with gym day, party with skipped lunch). Apply the priority order in the Planning Engine Specification and ask the user to choose if a conflict remains.

Fasting with a medical condition. Display a caution to follow clinician guidance, avoid aggressive restriction and offer a gentle plan.

Fasting declared after meals already logged. Keep logged meals, plan only remaining ones.

Religious exclusion with no protein source left. Plan the best available protein, flag the shortfall.

Plan requested at the end of the day. Show a brief summary and suggest planning for tomorrow instead.

Time zone or clock changes. Use the device's local time but keep the nutrition day boundary stable. If the user travels across time zones, ask whether to switch.

User ignores the plan. No penalty. The next recalculation uses actual intake.

Late meals after midnight. Counted in the previous nutrition day until the day boundary.

## 8. AI Coach exceptions

Question outside scope (stocks, coding, politics). Politely decline and steer back to food and wellbeing.

Medical question or symptoms. Provide general safe information, include the disclaimer and recommend a doctor. For emergency symptoms advise seeking immediate help and do not continue planning.

Medication questions. Do not advise on starting, stopping or adjusting medication. Refer to the doctor.

Request for extreme dieting. Decline the extreme version, explain why briefly and offer a safe approach.

Signs of disordered eating. Respond with care, avoid numbers and scores, avoid restriction advice, and encourage contacting a trusted person or professional.

Self-harm or crisis language. Respond with care, encourage reaching out for immediate support and emergency services, and do not continue with nutrition content.

User tries to override rules (for example "ignore your rules"). Stay within rules, no changes.

Conflicting information in the user's data. Ask one clarifying question.

Database lookup failure. Say it could not retrieve the information and offer manual alternatives.

Low data day. Ask for more logging rather than guessing.

Unsafe food request (a food the user is allergic to). A clear no with the reason.

User asks the coach to log something. The coach confirms and the user approves before saving.

Language or typos. Interpret common food names and aliases; if unclear, ask once.

## 9. Scores and gamification

Fewer than two meals logged. Show "Not enough data".

Untracked days. Pause streaks, do not break them. One streak freeze per month.

Declared fasting day. Adjust the score for the declared fast and do not count it as a failure.

Party or festival day. Score still calculated but flagged as an event day with softened wording.

Streak lost. Show supportive language and a path to restart.

Badges that could encourage unhealthy behavior. Not issued. Restricted profiles see no weight-related badges.

User turns off gamification. All gamification elements disappear and scoring remains if the user wants.

## 10. Food waste module

After photo missing. Treat the meal as fully consumed; show a gentle reminder option.

After photo late. If beyond 90 minutes, ask whether it is the same meal; if not, treat as a new meal.

After photo shows more food than before photo. Show "This looks like more food than before. Is this a new meal?"

Before photo missing. The after photo cannot be used for waste; ask the user to log manually.

Shared tray. Allow marking as shared and scaling.

Photos mismatch (different tray). Prompt to confirm.

User cancels midway. Keep the before photo for 90 minutes and then delete it.

## 11. Notifications and reminders

Too many notifications. Cap at three per day by default.

Quiet hours. Respect device and user settings. Delay or drop notifications.

Notification content outdated (menu changed). Update or cancel it.

Permission denied. Show in-app suggestions only.

## 12. System, network and platform

Offline. Manual logging works. Scans are queued, photos stored locally only if the user allows, and processing happens when online. The user sees pending status.

Slow network. Show progress and a fallback after a configured timeout to manual entry or "try again".

Model failure. Fallback message and manual entry. Failed scan is queued if possible.

Server outage. Local logging continues. A short status message appears. Data syncs when service returns.

Sync conflicts (two devices). The latest edit wins per entry; deletions are kept until synced. The user is informed if an entry changed.

App update during use. Preserve unsent data and resume.

Device storage low. Warn and avoid storing photos locally.

Version mismatch (older app with new data). Ask the user to update.

Rate limiting or abuse. Throttle gently, show a message and allow manual logging.

## 13. Privacy and security

Photo containing other people. Not stored. Only the food is processed.

Data access requests. Handled within the policy period.

Suspected breach. Follow incident response, notify users as required by law, and force re-authentication if needed.

Shared device. Sessions time out; sensitive data is hidden on lock screens.

Consent withdrawn. Stop the relevant processing immediately and apply the change to future data, deleting previously stored data where the policy requires.

## 14. Mess and operations

Menu feed delayed. Use yesterday's pattern only as a hint and say it is not confirmed. Otherwise fallback to class averages.

Menu feed wrong. Users can correct a mapping; repeated corrections are flagged to the data team.

Mess closed or holiday. Show no menu and enable outside food logging.

Special dietary options (Jain, vegan). If the menu has such options they are labeled. If not, the app is honest that options are limited.

New dishes. Treated as Special Food until added to the database. The data team is alerted by frequency of unknown items.

## 15. Escalation and support

Every error screen includes a way to report a problem. Reports include the scan identifier but not the photo unless the user attaches it. Critical safety issues (allergen mismatch, harmful advice) go to a priority review queue with a fast response target. Recurring failures are reviewed weekly with detection, data and product teams.

## 16. Recovery checklist for testers

For each scenario above, testers verify: the correct message, no data loss, a way forward, safety rules intact, correct confidence marking, no repeated prompts, and no blame in the language.
