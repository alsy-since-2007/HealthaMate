# HealthMate Planning Engine Specification

Version 1.0 draft. The planning engine turns a user's targets, what they have eaten so far, the available menu and any life events into a plan for the rest of today and, through Future Menu Intelligence, for coming days. It has no code in this document; it defines rules and expected behavior.

## 1. Purpose

The engine answers one question: given everything known right now, what should this person eat for the remaining meals so the day still works for their goal, health and life? It must recalculate whenever something changes: a meal is logged or edited, a meal is skipped, an event is declared, or the menu changes.

## 2. Inputs

User inputs: profile, goal, daily targets (calories, protein, fiber, sodium, hydration), safety floors, medical conditions, allergies, dietary choice, disliked foods, favorite foods, and active life events.

Day state: meals already logged and their totals, meals marked skipped, current time, remaining meal slots, and remaining targets.

Food and menu inputs: the menu for each remaining meal, and for outside or special foods the user has declared. Every food carries its nutrition values, log unit, glycemic index and category, satiety score, protein quality score, food priority (core, occasional, treat), best meal times, meal component, religious diet tags, condition tags and allergen flags.

History inputs: the user's recent days, typical meal sizes, accepted and dismissed suggestions, and favorite foods.

## 3. Outputs

For each remaining meal: a suggested set of foods from the menu with quantities in natural units, the expected calories and macros, and a short reason. For the day: updated protein target remaining, updated calorie budget remaining, hydration guidance, expected end-of-day totals, any shortfalls or warnings, and a short summary the coach can read aloud. Every plan includes a note of what was changed and why.

## 4. Core planning principles

PL-01. Constraints first. Allergies, medical avoid tags, dietary choice, religious or fasting exclusions and disliked foods are hard filters applied before scoring. A filtered food never appears.

PL-02. Safety floors always. The planned total for the day, including food already eaten, never falls below the calorie floor and never exceeds a configurable ceiling above target. The engine will not compensate for a skipped meal by pushing remaining meals above a reasonable size.

PL-03. Spread protein. Protein is distributed across meals, aiming for a meaningful amount at each main meal rather than one large intake. A configurable per-meal protein range is used. Protein quality scores break ties.

PL-04. Use what exists. Plans are made only from foods on the menu for that meal, plus declared outside or special foods. If the target cannot be met, the engine says what is missing and offers the nearest approximation.

PL-05. Balance the plate. For lunch and dinner the engine tries to include a staple, a protein main or side, a vegetable side and optionally an accompaniment such as curd or salad, using each food's meal component.

PL-06. Respect the goal. Weight Loss prefers higher satiety and lower calorie density. Muscle Gain and Lean Bulk prefer higher protein and energy density with good protein quality. Maintenance and Body Recomposition keep targets near balance. Conditions add filters and weights: Diabetes and PCOS favor lower glycemic load; Hypertension favors lower sodium; High Cholesterol favors lower saturated fat sources; Kidney Disease limits protein and potassium.

PL-07. Respect priority. Core foods are the default. Occasional foods are allowed in limited frequency. Treat foods are only suggested when the user asks for them or in party and festival contexts, and always with a plan to absorb them.

PL-08. Respect meal timing. Foods are matched to their best meal times where possible. A food marked for breakfast is not suggested at dinner unless it is marked any time or nothing else fits.

PL-09. Prefer favorites without ignoring health. Favorite foods get a mild boost. They never override constraints or safety floors.

PL-10. Avoid repetition. The engine avoids suggesting the same protein main for every meal and varies across the day and across days where the menu allows.

PL-11. Explain. Every plan can show a short reason for each choice and each change.

PL-12. Minimal disruption. When recalculating after a change, only affected meals are altered. Meals already logged are never changed and meals the user has already accepted are kept unless the change makes them invalid.

## 5. Daily budget model

The day is described as total targets minus consumed so far equals remaining budget, split across remaining meals. Default meal shares of the daily calorie target are breakfast about 25 percent, lunch about 35 percent, snacks about 10 percent and dinner about 30 percent. Defaults are configurable and adjusted for the user's habits. When a meal is skipped or eaten larger or smaller than planned, the remaining budget is redistributed over the remaining slots according to their shares, then bounded by the minimum and maximum meal size rules in section 6.

## 6. Meal size limits

A single planned meal may not exceed about 150 percent of its default share, and no meal below a minimum meaningful size for a main meal is planned unless the user has chosen it. If bounds make the plan impossible, the engine adds a snack slot rather than inflating a meal, and if even that fails it reports a shortfall and does not push beyond the safe ceiling.

## 7. Life events

Several events can be active in a day. Priority when events conflict is: safety and medical constraints, allergies, religious or fasting rules, then event-specific logic, then goal optimization.

### 7.1 SKIP_BREAKFAST, SKIP_LUNCH, SKIP_DINNER

Trigger: the user says they will skip a meal, or a meal's window passes with no log and the user confirms they skipped.

Rules. Do not assume the skipped calories are simply added to later meals. Recalculate the full day. Move a sensible portion of the missing calories and protein to the remaining meals and snacks within meal size limits. Offer a snack slot if needed. If the skipped meal is the only protein-heavy meal, increase protein in the remaining meals and flag the protein shortfall if it cannot be met. For users with Diabetes, avoid long gaps; the plan inserts a small low glycemic snack and the coach mentions regular timing. For users on Weight Loss, accept some of the saved calories as part of the deficit, but never below the floor. Never praise skipping meals, and never use skipping as a streak or achievement criterion. A user who skips repeatedly (for example three or more days in a week) receives a gentle supportive message and a suggestion to talk to a professional if appropriate.

Output: updated remaining meals, updated snacks, updated protein targets, and a one-line trade-off note.

### 7.2 FASTING_DAY

Trigger: the user declares a fasting day.

The engine first asks, once, which fasting type: full fast, partial fast (for example one meal or restricted foods), or a religious fast with specific rules. It then applies the corresponding rules.

Rules. Respect the user's chosen fasting window; never advise fasting for users with a medical condition where it is a risk, and if the user has Diabetes or is on medication, tell them to follow their clinician and offer only a gentle plan. Use the fasting-friendly flag and religious diet tags (such as vrat, sattvic or jain) to pick foods during the eating window. During the eating window concentrate calories and protein into the available meals but within meal size limits, prioritize hydration and electrolytes, and avoid foods high in sugar and fat as the only energy source. The daily calorie floor is relaxed only to the extent the user's explicit fast requires it, and the engine records that the day was a declared fast so it is not scored as a failure. The Health Score for a declared fasting day is adjusted for the missing meals.

### 7.3 RELIGIOUS_DAY

Trigger: the user declares a religious day and optionally lists foods they will not eat (for example chicken, egg, fish, or onion and garlic).

Rules. Apply the exclusions as hard filters. Non-vegetarian exclusions switch the plan to a vegetarian plan automatically, with a protein strategy built from dairy, paneer, dal, legumes and soy (where not excluded). If the user also excludes dairy or eggs, the plan becomes vegan and protein shortfalls are flagged. Use religious diet tags to honor specific traditions. When the menu offers no compliant food for a meal, the engine says so and suggests simple compliant combinations from the available items, or recommends carrying a snack. The religious day setting can be saved as a recurring weekly rule.

### 7.4 PARTY_DAY

Trigger: the user says they have a party, event or dinner out.

Rules. Ask once for the meal time and rough expectation (light, normal, heavy) or default to normal. Create a calorie banking strategy: spread a modest reduction over earlier meals, never more than a configured share of the day's budget (default 15 to 20 percent) and never below the floor; keep protein and fiber high to lower hunger; keep hydration high; avoid arriving very hungry; do not recommend skipping meals to bank calories. Plan the party as a flexible meal: set a target range for it and suggest simple choices, such as protein first and moderate portions of treat foods. After the party, plan the next day normally without punishment or compensation beyond a small, gentle rebalancing. Users on Diabetes, Hypertension or other conditions get condition-aware cautions for the event. Weight Loss users are reminded that one event does not undo progress.

### 7.5 OUTSIDE_FOOD

Trigger: the user logs food eaten outside the mess, or says they will.

Rules. Log using database averages, labeled as estimates and low confidence. After logging, recalculate the remaining day: reduce or adjust the remaining mess meals as needed, keep protein targets, and recommend lighter or higher-protein options for the next meal if the outside meal was high in calories, fat, sugar or sodium. If outside food is planned in advance, treat it as a meal slot with a target range, as in party day. Never moralize about the choice.

### 7.6 TRAVEL_DAY

Trigger: the user is traveling and may have limited food choices or irregular meal times.

Rules. Relax the menu constraint: the user may eat from outside and special foods. Offer a simple flexible plan: protein and fiber priorities, hydration reminders, portable snack suggestions drawn from database foods, and a looser calorie range. Meal windows are shifted to the user's actual times. Do not penalize the day for missing the mess menu or for lower tracking completeness.

### 7.7 EXAM_DAY

Trigger: the user declares an exam day or a period of exams.

Rules. Favor steady energy: moderate-glycemic-load foods, adequate protein, regular meal timing, hydration, and avoid heavy, very fatty or very sugary meals before the exam. Suggest light, familiar foods before the exam and a recovery meal after it. If the exam falls at a meal time the user can mark the meal as skipped or shifted, and the planning logic for skipped meals applies. Caffeine suggestions are conservative and never replace meals.

### 7.8 GYM_DAY

Trigger: the user declares a gym day or workout, optionally with timing and intensity.

Rules. Increase protein and hydration targets. Increase calories modestly, for example by a small percentage or fixed amount configured by goal, unless the user is on Weight Loss, in which case the increase is smaller and mostly carbohydrate and protein around the workout. Suggest a pre-workout meal or snack with easily digestible carbohydrates and a post-workout meal rich in protein from high protein quality sources. Plan the meal timing relative to the workout. Muscle Gain and Lean Bulk users receive higher increases. Conditions such as Kidney Disease limit protein increases.

## 8. Combining events

If several events are active, apply them in this order: fasting or religious rules (constraints), skipped meals, travel, party or outside food, exam, gym. Conflicts are resolved by safety first. Examples: a gym day with a fasting day triggers a warning and a conservative plan; a party day with a skipped lunch is not allowed to bank beyond the cap and the engine instead recommends a normal lunch. When events make a plan impossible, the engine reports the conflict and asks the user to choose which event to prioritize.

## 9. Recalculation triggers

Recalculate when: a meal is logged, edited or deleted; a meal is marked skipped; an event is added or removed; the user changes goals or conditions; the menu changes; the time passes a meal window without a log (after a gentle prompt); or the user asks the coach to plan. Recalculation is idempotent: running it twice with the same inputs gives the same plan.

## 10. Hydration and timing

Hydration is planned across the day with reminders based on target and events. Meal timing guidance avoids very long gaps, particularly for Diabetes, and avoids very late heavy meals when possible.

## 11. Fallbacks

If the menu for a meal is unavailable, the engine produces category-level guidance ("a protein-rich vegetarian option with a vegetable side") rather than specific dishes. If nutrition data is missing for a food, it is excluded from precise planning and mentioned as unplanned. If the user has no goal set, Maintenance is used.

## 12. Plan lifecycle

Plans are suggestions. The user can accept, modify or dismiss them. Accepted plans become reminders. Dismissing a plan has no penalty. A plan expires at the end of the nutrition day. The reasons and inputs behind each plan are stored so the coach can explain it.

## 13. Quality checks

Before a plan is shown, the engine verifies: no allergen conflicts, no excluded foods, safety floors respected, protein distribution within range, every suggested food on the menu, and quantities in natural units. A plan failing any check is regenerated or presented as a partial plan with the failure explained.

## 14. Acceptance tests (behavioral)

A user skipping breakfast receives updated lunch, snacks, dinner and protein targets, with total calories not below the floor. A user declaring a religious day excluding chicken, egg and fish receives a vegetarian plan with no excluded foods. A user with a party tonight receives banking guidance capped at the configured share and no instruction to skip meals. A user logging pizza receives a recalculated remainder of the day and a non-judgmental note. A user declaring a gym day sees higher protein and hydration targets. A user with Diabetes declaring a skipped meal receives a snack suggestion rather than a long gap.
