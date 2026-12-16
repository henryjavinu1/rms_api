import dotenv from 'dotenv';
import { Server } from '@/index';

dotenv.config();

new Server().start();
