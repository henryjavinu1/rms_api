import { Router } from 'express';
import { login, loginByPin } from '@/controllers/security/auth.controller';
import { validateDto } from '@/middlewares/validationsDto.middleware';
import { LoginByPinDto } from '@/models/security/loginByPin.dto';
import { LoginDto } from '@/models/security/login.dto';

const router = Router();

router.post('/login', validateDto(LoginDto), login);
router.post('/login-pin', validateDto(LoginByPinDto), loginByPin);

export default router;
