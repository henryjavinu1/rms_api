import { describe, expect, it } from 'vitest';
import { fail, ok } from '@/helpers/response.helper';

describe('response.helper', () => {
  it('ok() returns a success envelope with default status 200', () => {
    expect(ok({ foo: 'bar' })).toEqual({
      success: true,
      status: 200,
      data: { foo: 'bar' },
    });
  });

  it('ok() honors an explicit status', () => {
    expect(ok({ created: true }, 201)).toEqual({
      success: true,
      status: 201,
      data: { created: true },
    });
  });

  it('fail() returns an error envelope with default status 400', () => {
    expect(fail('bad request')).toEqual({
      success: false,
      status: 400,
      data: null,
      message: 'bad request',
    });
  });

  it('fail() honors an explicit status', () => {
    expect(fail('not found', 404)).toEqual({
      success: false,
      status: 404,
      data: null,
      message: 'not found',
    });
  });
});
