import { afterEach, describe, expect, it, vi } from 'vitest';

process.env.DB_HOST = process.env.DB_HOST ?? 'localhost';
process.env.DB_NAME = process.env.DB_NAME ?? 'test_db';
process.env.DB_USER = process.env.DB_USER ?? 'test_user';
process.env.DB_PASSWORD = process.env.DB_PASSWORD ?? 'test_password';
process.env.JWT_SECRET = process.env.JWT_SECRET ?? 'test_secret';
process.env.PORT = process.env.PORT ?? '0';

vi.mock('@/helpers/db.helper', () => ({
  query: vi.fn(),
}));

import { query } from '@/helpers/db.helper';
import {
  createProduct,
  deleteProduct,
  getProductByIdFull,
  getProductsFilters,
  setProductAvailability,
  toggleProductStatus,
  updateProduct,
} from '@/services/inventory/products.service';

const mockedQuery = vi.mocked(query);

describe('products.service', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('getProductByIdFull calls fn_get_product_by_id_full and reads rows[0].result (scalar json)', async () => {
    const product = {
      id_product: 'p-1',
      product_code: 'COD-1',
      barcode: null,
      name: 'Hamburguesa',
      description: 'Con queso',
      id_category: 'c-1',
      category_name: 'Platillos',
      id_unit: null,
      unit_abbr: null,
      price: 50,
      cost: 20,
      wholesale_price: null,
      id_tax_rate: null,
      product_type: 'PLATILLO',
      id_station: 's-1',
      station_name: 'Cocina',
      show_in_menu: true,
      is_available: true,
      prep_time_minutes: 10,
      cost_source: 'MANUAL',
      manage_batches: false,
      is_perishable: false,
      is_service: false,
      is_active: true,
      has_recipe: false,
      images: [],
    };
    mockedQuery.mockResolvedValueOnce([{ result: product }]);

    const result = await getProductByIdFull('p-1');

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT inventory.fn_get_product_by_id_full($1) AS result',
      ['p-1'],
    );
    expect(result).toEqual(product);
  });

  it('getProductsFilters forwards coerced filters to fn_get_products_filters', async () => {
    mockedQuery.mockResolvedValueOnce([]);

    await getProductsFilters({
      name: 'Hambur',
      productCode: 'COD',
      idCategory: 'c-1',
      productType: 'PLATILLO',
      idStation: 's-1',
      showInMenu: 'true',
      isActive: 'false',
      limit: '10',
      page: '2',
    });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM inventory.fn_get_products_filters($1, $2, $3, $4, $5, $6, $7, $8, $9)',
      ['Hambur', 'COD', 'c-1', 'PLATILLO', 's-1', true, false, 10, 2],
    );
  });

  it('getProductsFilters defaults every optional filter to null when omitted', async () => {
    mockedQuery.mockResolvedValueOnce([]);

    await getProductsFilters({});

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM inventory.fn_get_products_filters($1, $2, $3, $4, $5, $6, $7, $8, $9)',
      [null, null, null, null, null, null, null, null, null],
    );
  });

  it('createProduct calls ps_create_product and reads rows[0].result (scalar uuid)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'p-1' }]);

    const result = await createProduct({
      idCategory: 'c-1',
      productCode: 'COD-1',
      name: 'Hamburguesa',
      description: 'Con queso',
      productType: 'PLATILLO',
      idStation: 's-1',
      costSource: 'MANUAL',
      price: 50,
      cost: 20,
    });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT inventory.ps_create_product($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18) AS result',
      [
        'c-1',
        'COD-1',
        'Hamburguesa',
        'Con queso',
        'PLATILLO',
        null,
        null,
        50,
        20,
        null,
        null,
        's-1',
        null,
        null,
        'MANUAL',
        null,
        null,
        null,
      ],
    );
    expect(result).toBe('p-1');
  });

  it('updateProduct calls ps_update_product and reads rows[0].result (scalar uuid)', async () => {
    mockedQuery.mockResolvedValueOnce([{ result: 'p-1' }]);

    const result = await updateProduct('p-1', { name: 'Hamburguesa doble' });

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT inventory.ps_update_product($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) AS result',
      ['p-1', null, 'Hamburguesa doble', null, null, null, null, null, null, null, null, null],
    );
    expect(result).toBe('p-1');
  });

  it('toggleProductStatus calls ps_toggle_product_status and reads rows[0] directly (RETURNS TABLE)', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_id_product: 'p-1', o_is_active: false }]);

    const result = await toggleProductStatus('p-1', false);

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM inventory.ps_toggle_product_status($1, $2)',
      ['p-1', false],
    );
    expect(result).toEqual({ o_id_product: 'p-1', o_is_active: false });
  });

  it('setProductAvailability calls ps_set_product_availability and reads rows[0] directly (RETURNS TABLE)', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_id_product: 'p-1', o_is_available: false }]);

    const result = await setProductAvailability('p-1', false);

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM inventory.ps_set_product_availability($1, $2)',
      ['p-1', false],
    );
    expect(result).toEqual({ o_id_product: 'p-1', o_is_available: false });
  });

  it('deleteProduct calls ps_delete_product and reads rows[0] directly (RETURNS TABLE)', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_id_product: 'p-1' }]);

    const result = await deleteProduct('p-1');

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM inventory.ps_delete_product($1)',
      ['p-1'],
    );
    expect(result).toEqual({ o_id_product: 'p-1' });
  });
});
