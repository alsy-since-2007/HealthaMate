# HealthMate Product Requirements Document

Version 1.0 draft.

## 1. Vision

HealthMate is an AI-powered nutrition intelligence platform for university students. Most calorie trackers only record the past and expect the user to do the hard work: searching for foods, weighing portions, and deciding what to do next. Students eating in a mess have a different problem. The food is fixed, the menu changes daily, portions are served rather than measured, and the student rarely knows how a meal fits their goal.

HealthMate closes that gap with three layers working together. Past analysis shows what the student has eaten and how it compares with their targets. Current analysis turns a photo of the mess tray into a logged meal in seconds. Future planning uses tomorrow's and this week's menu to suggest what to eat next and how to adjust the rest of today.

The product should feel like a personal dietician and an AI health coach that already knows today's mess menu.

## 2. Objectives and success measures

O1. Make logging a mess meal take under 20 seconds from camera open to confirmed entry for the typical tray.

O2. Make the nutrition estimate trustworthy enough that students keep using it, measured by correction rate and retention.

O3. Turn tracking into action by giving every meal a score with a clear next step and by producing a plan for the rest of the day and for tomorrow.

O4. Never block the user. Unknown foods, special menus and outside food must always be loggable.

O5. Keep users safe. No plan may breach safety floors, allergies or medical restrictions.

Success measures, to be baselined in beta: percentage of scans that complete without manual entry; average items corrected per scan; percentage of detected items mapped to the correct menu item; day-7 and day-30 retention; weekly active logging days per user; percentage of plan suggestions accepted; user-reported usefulness of the coach; scan failure rate by reason; and zero known incidents of a plan breaching an allergy or safety floor.

## 3. Personas

Aarav, the muscle-gain student. He is 20, goes to the gym five days a week and wants to hit protein targets from the mess food. He needs fast logging, protein tracking, and to know which menu items help him.

Meera, the weight-loss student. She is 21 and wants a gentle, sustainable deficit without skipping meals. She needs satiety-aware suggestions, reassurance after treat foods and no shame.

Rohan, the busy student with a condition. He is 22 and has Type 2 diabetes. He needs to know which mess foods are safe for him and when to be careful with rice and sweets.

Priya, the PCOS student. She is 20 and wants lower glycemic choices and balanced meals.

Imran, the religious or fasting student. He observes fasting days and needs plans that follow religious rules and still meet protein and energy needs.

Sana, the casual user. She is 19, has no strict goal and wants a general sense of whether her eating is healthy and what to eat tomorrow.

The mess administrator is a secondary stakeholder, supplying menu data and receiving anonymized waste and preference insights.

## 4. Scope and phasing

Phase 1 (V1): onboarding and consent, profile and targets, photo scan with YOLO food detection, menu mapping with fallbacks, count-based roti handling, simple portion estimation, nutrition calculation, daily tracking, meal score, health score, AI Coach for core questions, planning events for skipped meals, fasting and outside food, party mode, tomorrow's menu suggestions, gamification basics and all legal requirements.

Phase 2: weekly menu strategy, food waste module, richer coach, favorites-driven planning, travel, exam and gym day refinement.

Phase 3: segmentation, depth estimation and volume estimation for gram-level accuracy, mess analytics for administrators, additional medical nutrients such as saturated fat, cholesterol and phosphorus.

Not in scope: diagnosing conditions, medication guidance, minors, pregnancy planning, supplements and food ordering.

## 5. Module overview

M1 Onboarding, consent and legal. M2 User profile and targets. M3 Camera and capture guidance. M4 Food detection and validation. M5 Menu intelligence and mapping. M6 Quantity estimation. M7 Nutrition engine and database. M8 Daily tracking dashboard. M9 Meal Score and Health Score. M10 Planning engine and life events. M11 AI Coach. M12 Future menu intelligence. M13 Outside food and special food logging. M14 Food waste. M15 Gamification. M16 Notifications. M17 Settings, data export and account deletion.

## 6. Functional requirements and user stories

Each story lists acceptance criteria written so that QA can test them.

### M1 Onboarding, consent and legal

Story 1.1. As a new user, I must accept the legal documents so that I can use the app lawfully.
Acceptance: The Terms, Privacy Policy and Consent Screen are shown before any data entry. The user cannot proceed without accepting. Acceptance is stored with version and timestamp. Photo use for model training is a separate optional choice.

Story 1.2. As a user, I see AI and nutrition disclaimers so I understand the limits of the product.
Acceptance: The AI Disclaimer appears at onboarding and at the first coach conversation. The Nutrition Disclaimer appears on nutrition summaries, plans and scores.

Story 1.3. As a user, I can request deletion of my account.
Acceptance: Deletion is reachable from settings, requires confirmation, signs the user out immediately, and removes or anonymizes data within the stated period. The user receives confirmation.

### M2 Profile and targets

Story 2.1. As a user, I enter name, age, gender, height, weight, activity level, goal, favorite foods, disliked foods, medical conditions and allergies.
Acceptance: Required fields are validated. BMI is computed, not typed. Goals offered are Weight Loss, Muscle Gain, Maintenance, Lean Bulk and Body Recomposition. Conditions offered are Diabetes, PCOS, Kidney Disease, Hypertension, High Cholesterol and Food Allergies. Under-18 entries are declined politely.

Story 2.2. As a user, I see my daily targets for calories, protein, fiber, sodium and hydration.
Acceptance: Targets follow the business rules, respect safety floors, and show a short reason. Restricted profiles show no deficit plans.

### M3 and M4 Camera, capture guidance and detection

Story 3.1. As a user, I am told how to take a good photo before scanning.
Acceptance: The five instructions are displayed: entire tray visible, all food visible, good lighting, one tray only, avoid blur.

Story 3.2. As a user, I get an immediate, specific message if my photo is unusable.
Acceptance: Blur, poor lighting, partial tray, hands, spoons or bottles blocking food are each detected and named. The user can retake or choose manual entry.

Story 3.3. As a user, if two trays appear in the photo, processing stops.
Acceptance: The message "Multiple trays detected. Please capture only your tray." is shown. No nutrition is calculated.

Story 3.4. As a user, I see the detected foods and can correct them.
Acceptance: Detected items are listed with mapped names. The user can rename, add, remove or change quantity. Corrections are saved for feedback.

### M5 Menu intelligence

Story 5.1. As a user, my generic detections map to today's actual dishes.
Acceptance: Rice maps to the day's rice dish; Paneer maps to the day's paneer dish. Ambiguity prompts one question at most.

Story 5.2. As a user, scanning a food not on the menu still works.
Acceptance: The item falls back to Special Food, Festival Food, Outside Food or Manual Entry. No error blocks the scan.

### M6 Quantity

Story 6.1. As a user, I log portions in natural units.
Acceptance: Rice and dal in bowls, roti in pieces, pizza and cake in slices, tea in cups. No grams are requested from the user.

Story 6.2. As a user, I am asked about roti count once.
Acceptance: When roti, paratha, kulcha or phulka is detected, one question appears with options 1, 2, 3, 4 and 5+. No per-piece questions.

### M7 and M8 Nutrition and daily tracking

Story 7.1. As a user, I see calories, protein, carbs, fat, fiber, sugar, sodium, potassium, calcium and iron for each meal and for the day.
Acceptance: Totals match the sum of confirmed meals. Edits recalculate instantly. Outside and low-confidence items are labeled as estimates.

Story 8.1. As a user, I can see my day, week and month history.
Acceptance: Untracked days show as not tracked. History is not rewritten when targets change.

### M9 Scores

Story 9.1. As a user, each meal gets a Meal Score with an explanation and suggestions.
Acceptance: The explanation is in plain language, has no judgmental wording, and suggestions are available from the menu.

Story 9.2. As a user, I see a daily Health Score from 0 to 100.
Acceptance: Score is based on calories, protein, fiber, hydration, meal timing and goal alignment. Days with insufficient data show "Not enough data".

### M10 Planning

Story 10.1. As a user, when I skip a meal the rest of my day is recalculated.
Acceptance: Updated lunch, snacks, dinner and protein targets are produced. Safety floors hold. The plan states trade-offs.

Story 10.2. As a user, I can declare life events such as fasting day, party day, travel day, exam day, gym day and outside food.
Acceptance: Each event changes the plan as defined in the Planning Engine Specification.

Story 10.3. As a user on a religious or fasting day, I exclude foods and get a compliant plan.
Acceptance: Excluded foods such as chicken, egg and fish never appear. A vegetarian plan is generated automatically.

### M11 AI Coach

Story 11.1. As a user, I can ask the coach questions about food, my day and my plan.
Acceptance: Questions such as "Can I eat Jalebi today?", "How much protein have I consumed?" and "What should I eat tomorrow?" return grounded, personalized answers using my data and the food database.

Story 11.2. As a user with a medical condition, coach answers respect it.
Acceptance: Answers mention the condition where relevant, include the disclaimer, and never contradict an allergy.

### M12 Future menu intelligence

Story 12.1. As a user, I get proactive suggestions based on tomorrow's menu.
Acceptance: If a favorite or high-calorie food is coming, the app can suggest adjusting today's intake within safety limits.

### M13 Outside and special food

Story 13.1. As a user, I can log pizza, burger, cake, momos or restaurant food.
Acceptance: Database averages are used, labeled as estimates, daily totals update, and recommendations follow.

### M14 Food waste

Story 14.1. As a user, I can add before and after photos to see what I consumed and wasted.
Acceptance: Consumed equals before minus after. Waste percent is shown. Nutrition counts only what was consumed.

### M15 Gamification

Story 15.1. As a user, I earn streaks, badges and weekly goals for healthy habits.
Acceptance: Streaks cover healthy days, protein and hydration. No reward encourages skipping meals or extreme deficits. Gamification can be disabled.

### M17 Settings

Story 17.1. As a user, I can edit my profile, notification preferences, consent choices, export my data and delete my account.

## 7. Data requirements

The food database holds nutrition values, allergen and diet flags, portion and volume metadata (density, portion method, default portion weight, log unit), glycemic index and category, satiety score, protein quality score, food priority, best meal times, meal component, menu type (regular, special, festival), religious diet tags, condition recommended-for and avoid-for lists, source, confidence, active flag and update time. Menu data holds the date, meal, items and mess location. User data holds the profile, targets, logs, plans, scores, streaks and consents.

## 8. Non-functional requirements

Performance: a scan result within 5 seconds on a typical student smartphone connection, with a graceful offline path for manual logging that syncs later.

Reliability: scan, logging and menu mapping must degrade into fallbacks rather than fail.

Privacy and security: health data is encrypted in transit and at rest, access is minimal, photos are deleted by default after processing, and consent is honored in all data uses.

Accessibility: readable text sizes, sufficient contrast, support for screen readers on core flows.

Localization: English first, with Hinglish food aliases for search and voice. Units are metric.

Explainability: every score, plan and recommendation can show why it was produced.

Fairness: detection must work across lighting conditions, tray types and common mess dishes. Model evaluation must report accuracy per food class.

## 9. Assumptions

The mess provides a daily menu in a structured form. Students use a smartphone. Trays are of a few standard types. The food database covers the mess's common dishes. A nutritionist reviews the scoring values.

## 10. Risks and mitigations

Detection errors: confirmation screen, easy correction, per-class evaluation. Portion error: natural units, count-based roti, later volume estimation. Menu data missing or late: fallbacks. Health harm from poor advice: safety floors, restricted profiles, disclaimers, grounded coach, nutritionist review. Eating-disorder risk: no shaming, no extreme-deficit plans, no rewards for skipping. Data privacy: consent, minimization, deletion. Over-reliance on AI: clear estimates and disclaimers.

## 11. Open questions

Is the minimum age 18 acceptable for launch. Which mess menu data source and format will be integrated. Who is the reviewing nutritionist. What accuracy target is acceptable for gram-level estimation before Phase 3 release. Should restricted profiles be offered a tracking-only mode.
