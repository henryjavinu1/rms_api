import { Router } from 'express';
import {
  create,
  getById,
  getFilters,
  remove,
  setAvailability,
  toggleStatus,
  update,
} from '@/controllers/inventory/products.controller';
import { validateDto, validateQueryDto } from '@/middlewares/validationsDto.middleware';
import {
  CreateProductDto,
  GetProductsFiltersDto,
  SetProductAvailabilityDto,
  ToggleProductStatusDto,
  UpdateProductDto,
} from '@/models/inventory/products.dto';
import productImagesRoutes from '@/routes/inventory/productImages.routes';
import productModifierGroupsRoutes from '@/routes/inventory/productModifierGroups.routes';

const router = Router();

router.get('/', validateQueryDto(GetProductsFiltersDto), getFilters);
router.get('/:id', getById);
router.post('/', validateDto(CreateProductDto), create);
router.patch('/:id', validateDto(UpdateProductDto), update);
router.patch('/:id/status', validateDto(ToggleProductStatusDto), toggleStatus);
router.patch('/:id/availability', validateDto(SetProductAvailabilityDto), setAvailability);
router.delete('/:id', remove);

/**
 * PR-05 PRODUCT IMAGES, nested under its owning product — images belong to
 * a product (`fn_get_product_images`/`ps_add_product_image` both filter/
 * scope by `p_id_product`), so `/products/:idProduct/images` mirrors that
 * ownership instead of a flat `/product-images?idProduct=...` route.
 */
router.use('/:idProduct/images', productImagesRoutes);

/**
 * PR-07 PRODUCT ↔ MODIFIER GROUPS, nested under its owning product —
 * `fn_get_product_modifier_groups`/`ps_set_product_modifier_groups` both
 * filter/scope by `p_id_product`, same ownership criterion already used
 * for `/images` above.
 */
router.use('/:idProduct/modifier-groups', productModifierGroupsRoutes);

export default router;
