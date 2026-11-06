# HealthMate Future Menu Intelligence

Version 1.0 draft. Future Menu Intelligence is the part of HealthMate that looks ahead. It reads tomorrow's menu and this week's menu, combines them with the user's goals, conditions and favorite foods, and produces proactive suggestions so the student can make good decisions before the meal, not after it.

## 1. Purpose

Most trackers explain what already happened. This module answers "what should I do now because of what is coming?" Examples: paneer is on tomorrow's dinner, so keep today's dinner lighter; a high-protein menu is coming, so there is no need to over-eat protein today; the festival menu on Friday is heavy on sweets, so plan the week around it.

## 2. Inputs

Menu data: tomorrow's menu by meal, this week's menu where published, with item names mapped to food database records. Each record supplies nutrition, glycemic index and category, satiety, protein quality, priority (core, occasional, treat), menu type (regular, special, festival), occasion tags, allergens, religious diet tags and condition tags.

User data: goal, targets, medical conditions, allergies, dietary choice, disliked foods, favorite foods, typical eating pattern, current day totals and active life events.

History: recent days' intake, how often the user eats each food, and past accepted or dismissed suggestions.

Menu certainty: each menu entry carries a status of published, tentative or unknown, and a last updated time.

## 3. Outputs

Tomorrow preview: for each meal, a short list of recommended items from the menu, items to be careful with, any allergen or condition warnings, and an expected calorie and protein range.

Proactive suggestions for today: adjustments to today's remaining meals in light of tomorrow, only when worthwhile.

Weekly strategy: a short outlook that highlights key days (festival, favorite foods, heavy menus, low-protein days) with a plan, not just a warning.

Alerts: notifications for favorites and important days, within notification limits.

Every output has a short reason and can be dismissed.

## 4. Menu scoring

Each upcoming menu item is evaluated for the user and given one of these labels internally: great fit, fine, limit, avoid, or blocked.

Blocked: contains an allergen of the user, or violates a declared dietary choice or religious rule. Blocked items are never recommended and a warning is shown.

Avoid: tagged avoid for one of the user's conditions. Shown with a clear caution and a safer alternative from the same meal if one exists.

Limit: a treat or occasional food, high in calories, sugar, sodium or fat for the user's goal, or high glycemic for users with Diabetes or PCOS.

Fine: neither helps nor hurts.

Great fit: matches the goal, for example high protein quality and high satiety for weight loss, or high protein for muscle gain, or low glycemic for Diabetes and PCOS.

The score uses goal, condition, priority, satiety, protein quality, glycemic category and calorie density, and favorite foods give a mild bonus. Disliked foods get a mild penalty and are not recommended.

## 5. Meal combination suggestions

For each meal the module proposes a plate built from the menu: one staple, one protein main or side, one vegetable side and an accompaniment where available, using each food's meal component. It chooses combinations that hit the meal's share of the targets, and it shows the expected calories and protein in natural units. If the menu has no good protein option, it says so and suggests the best available mix.

## 6. Calorie banking

Calorie banking means making a small, safe reduction earlier so that a planned higher-calorie event later fits the day or week.

FM-01. Banking is only offered when a specific higher-calorie item or event is known (for example a festival menu, a favorite treat or a party) or when the user asks.

FM-02. Banking never goes below the calorie floor. The default cap is 15 to 20 percent of the day's target, spread across meals, and never taken from a single meal in a way that creates a very long fast or a skipped meal.

FM-03. Banking is not offered to users on a restricted profile, to users with signs of disordered eating, or to users with conditions where large swings are risky without a note to follow clinician advice (for example Diabetes).

FM-04. Banking can be done over one day or across several days. Across days, the maximum daily reduction stays within the cap and the total over the week stays within a safe limit (default 7 to 10 percent of weekly calories).

FM-05. Prefer cutting low-satiety and low-value calories first (sugary drinks, fried snacks), keeping protein and fiber intact.

FM-06. Calories are never borrowed "from the future". After a heavy day the plan returns to normal; there is no punishment day.

FM-07. For muscle gain goals, banking is not about reducing; it is about making sure the user is not under-eating before a heavy training day or a light-menu day, and the plan can encourage extra protein when menus are weak.

## 6.1 Example in words

If paneer is available tomorrow and the user loves it, the module might suggest keeping today's dinner light, for example dal, vegetables and one roti, so that tomorrow's paneer dish fits comfortably. It shows the calorie difference, confirms the user wants this, and lets them dismiss it.

## 7. Favorite foods

FM-08. When a favorite food is on an upcoming menu, the module notifies the user once (within notification limits) and shows how to fit it in.

FM-09. If the favorite food is tagged avoid for the user's condition, the module still tells them it is coming, explains the concern and suggests a portion or a substitute, without shaming.

FM-10. Favorites are never used to override constraints.

FM-11. Favorite lists are limited to meaningful items and are editable by the user. The system can also learn favorites from repeated logging, only after asking the user to confirm.

## 8. Weekly strategy

The weekly outlook groups the week into patterns: protein-rich days, low-protein days, treat or festival days, repetitive menus and days with limited compliant options for religious or dietary rules.

For each pattern, the module suggests a simple strategy: spread protein across the week, prepare for a festival day by keeping the preceding days balanced, or plan to supplement with outside options on days where the mess has little for a vegetarian or condition-specific diet.

The weekly strategy is advisory. It never creates mandatory restrictions and it never sets targets below the floor. It updates when the menu changes.

## 9. Festival, special and holiday menus

The module reads menu type (regular, special, festival) and occasion tags. For festival menus it shows a "festival day" view with treat foods labeled, suggests a plan that enjoys the occasion within healthy limits, and offers a gentle plan for before and after. It never moralizes about festival food. For fasting festivals it uses religious diet tags and fasting-friendly flags to create a compliant outlook. If a festival menu is announced late, the module still treats it as a special event and recalculates.

## 10. Medical-condition awareness

For each condition the future view applies extra rules. Diabetes and PCOS: highlight high glycemic items and recommend balancing with protein and fiber. Hypertension: highlight high sodium items. High Cholesterol: highlight foods high in saturated fat. Kidney Disease: caution on protein, potassium and sodium. Food Allergies: blocked items are always highlighted. Where the database does not yet have a nutrient (for example saturated fat or phosphorus), the module says its guidance is limited.

## 11. Menu uncertainty and changes

FM-12. Tentative or unknown menus produce softer suggestions ("if paneer is served...").

FM-13. If the menu changes after a suggestion is shown, the module updates and tells the user that the plan changed, once, without repeated notifications.

FM-14. If the menu is missing, the module shows no item-specific suggestions and only general guidance based on the user's targets.

## 12. Notification rules

At most one future-menu notification per day by default. Notifications are sent at a time the user chooses, include a reason, and can be turned off. Weekly strategy is a weekly summary, not a daily alert. No notification uses guilt or pressure.

## 13. Interaction with the planning engine and coach

The module provides the planning engine with "upcoming context" (heavy day tomorrow, favorite tomorrow, festival Friday). The planning engine decides how to use it within its safety rules. The AI Coach uses the module to answer "What should I eat tomorrow?" and "Is tomorrow's menu OK for me?". The module never changes logged data and never changes targets by itself.

## 14. Data quality requirements

Menu items must map to food database records. Unmapped items are flagged to the data team and treated as unknown foods in the meantime. Scoring columns must be reviewed by a nutritionist. Menu updates must carry timestamps so the module knows what is current.

## 15. Success measures

Share of suggestions accepted, share of users who open tomorrow's preview, change in weekly protein consistency, reduction in end-of-day overshoot after heavy menu days, and user ratings of usefulness. Safety measure: zero recommendations of blocked items.

## 16. Acceptance criteria

When a favorite food appears tomorrow, the user can receive one notification that offers to adjust today. When tomorrow's menu contains an allergen for the user, the item is flagged and never recommended. Banking suggestions never reduce the day below the calorie floor and never exceed the cap. A festival menu produces a festival day view with labeled treat foods. A tentative menu produces conditional wording. A user on a restricted profile receives no banking suggestions.
