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
  closePhysicalTake,
  createPhysicalTake,
  getPhysicalTakeProducts,
  registerPhysicalCount,
} from '@/services/inventory/physicalTake.service';

const mockedQuery = vi.mocked(query);

const ID_PHYSICAL_TAKE = '11111111-1111-4111-a111-111111111111';
const ID_BRANCH = '22222222-2222-4222-a222-222222222222';
const ID_WAREHOUSE = '33333333-3333-4333-a333-333333333333';
const ID_PRODUCT_1 = '44444444-4444-4444-a444-444444444444';
const ID_PRODUCT_2 = '55555555-5555-4555-a555-555555555555';
const ID_LOCATION = '66666666-6666-4666-a666-666666666666';

describe('physicalTake.service', () => {
  afterEach(() => {
    mockedQuery.mockReset();
  });

  it('createPhysicalTake forwards idUser (not from the dto) and reads rows[0].id', async () => {
    mockedQuery.mockResolvedValueOnce([{ id: ID_PHYSICAL_TAKE }]);

    const result = await createPhysicalTake(
      { idBranch: ID_BRANCH, idWarehouse: ID_WAREHOUSE, name: 'Toma enero', startDate: '2026-01-01' },
      'u-1',
    );

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT inventory.ps_create_physical_take($1, $2, $3, $4, $5, $6, $7) AS id',
      [ID_BRANCH, ID_WAREHOUSE, 'Toma enero', '2026-01-01', 'u-1', null, null],
    );
    expect(result).toEqual(ID_PHYSICAL_TAKE);
  });

  it('createPhysicalTake forwards optional idLocation/descriptions when provided', async () => {
    mockedQuery.mockResolvedValueOnce([{ id: ID_PHYSICAL_TAKE }]);

    await createPhysicalTake(
      {
        idBranch: ID_BRANCH,
        idWarehouse: ID_WAREHOUSE,
        name: 'Toma enero',
        startDate: '2026-01-01',
        idLocation: ID_LOCATION,
        descriptions: 'Toma mensual de insumos',
      },
      'u-1',
    );

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT inventory.ps_create_physical_take($1, $2, $3, $4, $5, $6, $7) AS id',
      [ID_BRANCH, ID_WAREHOUSE, 'Toma enero', '2026-01-01', 'u-1', ID_LOCATION, 'Toma mensual de insumos'],
    );
  });

  it('getPhysicalTakeProducts forwards idPhysicalTake and reads the full rows array', async () => {
    const rows = [
      {
        id_product: ID_PRODUCT_1,
        product_code: 'P001',
        product_name: 'Papa',
        unit_abbr: 'kg',
        system_quantity: 10,
        counted_quantity: null,
        has_count: false,
        difference: null,
      },
    ];
    mockedQuery.mockResolvedValueOnce(rows);

    const result = await getPhysicalTakeProducts(ID_PHYSICAL_TAKE);

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM inventory.fn_get_physical_take_products($1)',
      [ID_PHYSICAL_TAKE],
    );
    expect(result).toEqual(rows);
  });

  it('registerPhysicalCount validates + serializes details and forwards idUser (not from the dto)', async () => {
    mockedQuery.mockResolvedValueOnce([{ o_registered_count: 2 }]);

    const result = await registerPhysicalCount(
      ID_PHYSICAL_TAKE,
      [
        { idProduct: ID_PRODUCT_1, countedQuantity: 8 },
        {
          idProduct: ID_PRODUCT_2,
          idLocation: ID_LOCATION,
          countedQuantity: 3.5,
          observations: 'Caja dañada',
        },
      ],
      'u-1',
    );

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM inventory.ps_register_physical_count($1, $2, $3)',
      [
        ID_PHYSICAL_TAKE,
        'u-1',
        JSON.stringify([
          { id_product: ID_PRODUCT_1, id_location: null, counted_quantity: 8, observations: null },
          {
            id_product: ID_PRODUCT_2,
            id_location: ID_LOCATION,
            counted_quantity: 3.5,
            observations: 'Caja dañada',
          },
        ]),
      ],
    );
    expect(result).toEqual({ o_registered_count: 2 });
  });

  it('registerPhysicalCount throws a P0001-coded error (not reaching Postgres) when details is empty', async () => {
    await expect(registerPhysicalCount(ID_PHYSICAL_TAKE, [], 'u-1')).rejects.toMatchObject({
      code: 'P0001',
    });

    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('registerPhysicalCount throws a P0001-coded error when a detail item has an invalid idProduct', async () => {
    await expect(
      registerPhysicalCount(
        ID_PHYSICAL_TAKE,
        [{ idProduct: 'not-a-uuid', countedQuantity: 1 }],
        'u-1',
      ),
    ).rejects.toMatchObject({ code: 'P0001' });

    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('registerPhysicalCount throws a P0001-coded error when details is missing/undefined', async () => {
    await expect(registerPhysicalCount(ID_PHYSICAL_TAKE, undefined, 'u-1')).rejects.toMatchObject({
      code: 'P0001',
    });

    expect(mockedQuery).not.toHaveBeenCalled();
  });

  it('closePhysicalTake forwards idPhysicalTake/idUser/closingObservations and reads rows[0]', async () => {
    mockedQuery.mockResolvedValueOnce([
      { o_id_physical_take: ID_PHYSICAL_TAKE, o_status: 'CLOSED', o_adjustments_posted: 3 },
    ]);

    const result = await closePhysicalTake(ID_PHYSICAL_TAKE, 'u-1', 'Cierre sin novedades');

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM inventory.ps_close_physical_take($1, $2, $3)',
      [ID_PHYSICAL_TAKE, 'u-1', 'Cierre sin novedades'],
    );
    expect(result).toEqual({
      o_id_physical_take: ID_PHYSICAL_TAKE,
      o_status: 'CLOSED',
      o_adjustments_posted: 3,
    });
  });

  it('closePhysicalTake defaults closingObservations to null when omitted', async () => {
    mockedQuery.mockResolvedValueOnce([
      { o_id_physical_take: ID_PHYSICAL_TAKE, o_status: 'CLOSED', o_adjustments_posted: 0 },
    ]);

    await closePhysicalTake(ID_PHYSICAL_TAKE, 'u-1', undefined);

    expect(mockedQuery).toHaveBeenCalledWith(
      'SELECT * FROM inventory.ps_close_physical_take($1, $2, $3)',
      [ID_PHYSICAL_TAKE, 'u-1', null],
    );
  });
});
