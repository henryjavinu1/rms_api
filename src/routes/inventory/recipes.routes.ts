import { Router } from 'express';
import {
  getByProduct,
  getCost,
  getUsage,
  recalculateCosts,
  upsert,
} from '@/controllers/inventory/recipes.controller';
import { validateDto } from '@/middlewares/validationsDto.middleware';
import { UpsertRecipeDto } from '@/models/inventory/recipes.dto';

/**
 * RECIPES [RMS Módulo 5], mounted flat under `/inventory/recipes` (not
 * nested under `/products/:idProduct/recipes` like PR-05's product-images)
 * — `fn_calculate_recipe_cost`/`ps_recalculate_recipe_costs` operate on
 * `id_recipe`/the whole table respectively, not scoped by `id_product`, so
 * a single flat router covers every function's actual filter shape without
 * forcing an artificial parent-product prefix on routes that don't need
 * one.
 *
 * `POST /recalculate-costs` registered before `/by-product/:idProduct` and
 * `/usage/:idIngredient` use static path segments first specifically to
 * avoid any literal-vs-param route ordering ambiguity (Express resolves in
 * registration order, but static segments never collide with `:param`
 * segments here regardless — kept explicit for readability).
 */
const router = Router();

router.get('/by-product/:idProduct', getByProduct);
router.get('/:idRecipe/cost', getCost);
router.put('/by-product/:idProduct', validateDto(UpsertRecipeDto), upsert);
router.post('/recalculate-costs', recalculateCosts);
router.get('/usage/:idIngredient', getUsage);

export default router;
