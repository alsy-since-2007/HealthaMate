import { DayOfWeek, FoodItem, MealType, MonthlyMenu } from './types';
import { INITIAL_FOOD_DATABASE, INITIAL_MONTHLY_MENU } from './seed-data';

export interface MenuMappingResult {
  genericClass: string;
  mappedFood: FoodItem;
  menuMatchFound: boolean;
  dishCategory: string;
  rationale: string;
}

/**
 * Maps a generic AI-detected food class (e.g. "Rice", "Dal", "Paneer")
 * directly to the exact dish scheduled in the IIM Sambalpur Mess Menu
 * for the given day and meal slot.
 */
export function mapDetectedFoodToMenu(
  genericClass: string,
  dayOfWeek: DayOfWeek,
  mealType: MealType,
  menu: MonthlyMenu = INITIAL_MONTHLY_MENU
): MenuMappingResult {
  const normalizedClass = genericClass.toLowerCase().trim();

  // Find the day's menu
  const dayMenu = menu.days.find(d => d.dayOfWeek === dayOfWeek);
  const meal = dayMenu?.meals.find(m => m.mealType === mealType);

  if (meal && meal.items.length > 0) {
    // 1. Check if the generic class matches a category or food name in the current meal
    for (const item of meal.items) {
      const food = item.foodItem;
      const foodNameLower = food.name.toLowerCase();
      const foodCategoryLower = food.category.toLowerCase();
      const itemCategoryLower = item.category.toLowerCase();

      // Rice match
      if (
        (normalizedClass.includes('rice') || normalizedClass === 'grain') &&
        (foodCategoryLower === 'rice' || foodNameLower.includes('rice') || foodNameLower.includes('biryani') || foodNameLower.includes('pulao'))
      ) {
        return {
          genericClass,
          mappedFood: food,
          menuMatchFound: true,
          dishCategory: 'Rice',
          rationale: `Mapped to "${food.name}" from today's ${dayOfWeek} ${mealType} mess menu.`
        };
      }

      // Dal / Lentil match
      if (
        (normalizedClass.includes('dal') || normalizedClass.includes('lentil') || normalizedClass.includes('sambar')) &&
        (foodCategoryLower === 'dal' || foodNameLower.includes('dal') || foodNameLower.includes('sambar'))
      ) {
        return {
          genericClass,
          mappedFood: food,
          menuMatchFound: true,
          dishCategory: 'Dal',
          rationale: `Mapped to "${food.name}" from today's ${dayOfWeek} ${mealType} mess menu.`
        };
      }

      // Paneer match
      if (
        normalizedClass.includes('paneer') &&
        (foodCategoryLower === 'paneer' || foodNameLower.includes('paneer'))
      ) {
        return {
          genericClass,
          mappedFood: food,
          menuMatchFound: true,
          dishCategory: 'Paneer',
          rationale: `Mapped to "${food.name}" from today's ${dayOfWeek} ${mealType} mess menu.`
        };
      }

      // Sabji / Vegetable match
      if (
        (normalizedClass.includes('vegetable') || normalizedClass.includes('sabji') || normalizedClass.includes('curry')) &&
        (foodCategoryLower === 'sabji' || itemCategoryLower === 'vegetable' || foodNameLower.includes('mix') || foodNameLower.includes('gobhi') || foodNameLower.includes('bhindi'))
      ) {
        return {
          genericClass,
          mappedFood: food,
          menuMatchFound: true,
          dishCategory: 'Vegetable',
          rationale: `Mapped to "${food.name}" from today's ${dayOfWeek} ${mealType} mess menu.`
        };
      }

      // Bread / Roti match
      if (
        (normalizedClass.includes('roti') || normalizedClass.includes('bread') || normalizedClass.includes('phulka') || normalizedClass.includes('paratha')) &&
        (foodCategoryLower === 'bread' || foodNameLower.includes('roti') || foodNameLower.includes('paratha') || foodNameLower.includes('poori'))
      ) {
        return {
          genericClass,
          mappedFood: food,
          menuMatchFound: true,
          dishCategory: 'Bread',
          rationale: `Mapped to "${food.name}" from today's ${dayOfWeek} ${mealType} mess menu.`
        };
      }

      // Curd / Dairy / Chaach match
      if (
        (normalizedClass.includes('curd') || normalizedClass.includes('yogurt') || normalizedClass.includes('chaach') || normalizedClass.includes('raita')) &&
        (foodCategoryLower === 'dairy' || foodNameLower.includes('curd') || foodNameLower.includes('chaach') || foodNameLower.includes('raita'))
      ) {
        return {
          genericClass,
          mappedFood: food,
          menuMatchFound: true,
          dishCategory: 'Dairy',
          rationale: `Mapped to "${food.name}" from today's ${dayOfWeek} ${mealType} mess menu.`
        };
      }

      // Salad match
      if (
        normalizedClass.includes('salad') &&
        (foodCategoryLower === 'salad' || foodNameLower.includes('salad'))
      ) {
        return {
          genericClass,
          mappedFood: food,
          menuMatchFound: true,
          dishCategory: 'Salad',
          rationale: `Mapped to "${food.name}" from today's ${dayOfWeek} ${mealType} mess menu.`
        };
      }

      // Dessert match
      if (
        (normalizedClass.includes('sweet') || normalizedClass.includes('dessert') || normalizedClass.includes('jamun') || normalizedClass.includes('kheer')) &&
        (foodCategoryLower === 'dessert' || foodNameLower.includes('jamun') || foodNameLower.includes('kheer'))
      ) {
        return {
          genericClass,
          mappedFood: food,
          menuMatchFound: true,
          dishCategory: 'Dessert',
          rationale: `Mapped to "${food.name}" from today's ${dayOfWeek} ${mealType} mess menu.`
        };
      }

      // Non-Veg match
      if (
        (normalizedClass.includes('chicken') || normalizedClass.includes('egg') || normalizedClass.includes('meat')) &&
        (foodCategoryLower === 'non-veg' || foodNameLower.includes('chicken') || foodNameLower.includes('egg'))
      ) {
        return {
          genericClass,
          mappedFood: food,
          menuMatchFound: true,
          dishCategory: 'Non-Veg',
          rationale: `Mapped to "${food.name}" from today's ${dayOfWeek} ${mealType} mess menu.`
        };
      }
    }
  }

  // Fallback: If not in today's menu, search global food database
  const fallbackMatch = INITIAL_FOOD_DATABASE.find(item => {
    const itemLower = item.name.toLowerCase();
    return itemLower.includes(normalizedClass) || normalizedClass.includes(item.category.toLowerCase());
  }) || INITIAL_FOOD_DATABASE[0];

  return {
    genericClass,
    mappedFood: fallbackMatch,
    menuMatchFound: false,
    dishCategory: fallbackMatch.category,
    rationale: `General database fallback to "${fallbackMatch.name}" (not found on today's ${dayOfWeek} ${mealType} menu).`
  };
}
