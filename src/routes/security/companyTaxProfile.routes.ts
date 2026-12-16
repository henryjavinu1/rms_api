import { Router } from 'express';
import {
  clearLogo,
  getProfile,
  setLogo,
  upsertProfile,
} from '@/controllers/security/companyTaxProfile.controller';
import {
  ALLOWED_LOGO_MIME_TYPES,
  LOGO_MAX_SIZE_MB,
} from '@/services/security/companyTaxProfile.service';
import { uploadSingle } from '@/middlewares/upload.middleware';
import { validateDto } from '@/middlewares/validationsDto.middleware';
import { UpsertCompanyTaxProfileDto } from '@/models/security/companyTaxProfile.dto';

const router = Router();

/**
 * `uploadSingle('logo', ...)` rejects disallowed mimetypes / oversized
 * files by calling `next(err)` with a plain Error (no `statusCode`) —
 * `errorHandler` defaults unset `statusCode` to 400, so both rejection
 * paths already resolve to 400 without any extra try/catch here.
 */
const uploadLogo = uploadSingle('logo', {
  maxSizeMb: LOGO_MAX_SIZE_MB,
  allowedMimeTypes: [...ALLOWED_LOGO_MIME_TYPES],
});

router.get('/', getProfile);
router.put('/', validateDto(UpsertCompanyTaxProfileDto), upsertProfile);
router.post('/logo', uploadLogo, setLogo);
router.delete('/logo', clearLogo);

export default router;
